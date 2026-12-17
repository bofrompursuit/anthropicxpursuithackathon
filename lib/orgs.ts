import snapshot from "@/data/orgs.json";
import type { OrgRecord, ProPublicaFields, TrimmedRecord } from "./types";

const LIVE_TIMEOUT_MS = 3000;
const CACHE_TTL_MS = 10 * 60 * 1000;

export const WESTERN_QUEENS = new Set([
  "astoria",
  "sunnyside",
  "long island city",
  "woodside",
  "jackson heights",
  "maspeth",
  "elmhurst",
]);

const NTEE_MEANINGS: Record<string, string> = {
  K31: "food bank / food pantry",
  P270: "human services",
};

type SnapshotOrg = Omit<OrgRecord, "source">;
const SNAPSHOT: SnapshotOrg[] = (snapshot as { orgs: SnapshotOrg[] }).orgs;

let memo: { at: number; orgs: OrgRecord[] } | null = null;

export const ALL_EINS = SNAPSHOT.map((o) => o.ein);
export const einDigits = (ein: string) => ein.replace(/\D/g, "");

export function snapshotOrgs(): OrgRecord[] {
  return SNAPSHOT.map((o) => ({ ...o, source: "cache" as const }));
}

async function fetchLive(ein: string, signal: AbortSignal): Promise<ProPublicaFields> {
  const res = await fetch(
    `https://projects.propublica.org/nonprofits/api/v2/organizations/${einDigits(ein)}.json`,
    { signal, headers: { "User-Agent": "pigeon-of-generosity-hackathon" }, cache: "no-store" },
  );
  if (!res.ok) throw new Error(`ProPublica ${res.status}`);
  const j = await res.json();
  const o = j.organization ?? {};
  // Newest filing that actually has numbers, not the newest filing.
  const withData = Array.isArray(j.filings_with_data) ? j.filings_with_data : [];
  const latest = withData
    .filter((f: { totrevenue?: number }) => typeof f.totrevenue === "number")
    .sort((a: { tax_prd_yr: number }, b: { tax_prd_yr: number }) => b.tax_prd_yr - a.tax_prd_yr)[0];
  if (!o.name) throw new Error("ProPublica: empty record");
  return {
    name: o.name,
    city: titleCase(o.city ?? ""),
    state: o.state ?? "NY",
    zipcode: o.zipcode ?? null,
    ntee_code: o.ntee_code || null,
    subsection_code: typeof o.subsection_code === "number" ? o.subsection_code : null,
    latest_filing_year: latest?.tax_prd_yr ?? null,
    latest_revenue: latest?.totrevenue ?? null,
  };
}

function titleCase(s: string) {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Live first (3 s budget for all three), per-org fallback to the snapshot. */
export async function getOrgs(opts: { fresh?: boolean } = {}): Promise<OrgRecord[]> {
  if (!opts.fresh && memo && Date.now() - memo.at < CACHE_TTL_MS) return memo.orgs;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), LIVE_TIMEOUT_MS);
  try {
    const results = await Promise.allSettled(SNAPSHOT.map((o) => fetchLive(o.ein, ctrl.signal)));
    const orgs = SNAPSHOT.map((o, i): OrgRecord => {
      const r = results[i];
      if (r.status === "fulfilled") {
        // Keep snapshot values where live is blank (e.g. no filing with data yet).
        const live = r.value;
        return {
          ...o,
          propublica: {
            ...o.propublica,
            ...Object.fromEntries(Object.entries(live).filter(([, v]) => v !== null && v !== "")),
          } as ProPublicaFields,
          source: "live",
        };
      }
      return { ...o, source: "cache" };
    });
    memo = { at: Date.now(), orgs };
    return orgs;
  } finally {
    clearTimeout(timer);
  }
}

/** Memoised orgs if we have them, snapshot otherwise. Never touches the network. */
export function cachedOrgs(): OrgRecord[] {
  return memo?.orgs ?? snapshotOrgs();
}

export function findOrg(ein: string, orgs: OrgRecord[] = cachedOrgs()): OrgRecord | undefined {
  const d = einDigits(ein ?? "");
  return orgs.find((o) => einDigits(o.ein) === d);
}

export function isWesternQueens(o: OrgRecord) {
  return WESTERN_QUEENS.has(o.propublica.city.toLowerCase());
}

export function verifiedNotes(o: OrgRecord) {
  return o.team_notes.filter((n) => n.verified && n.source_url && (n.text || n.email));
}

export function contactEmail(o: OrgRecord): string | null {
  const n = verifiedNotes(o).find((n) => n.id === "contact_email" && n.email);
  return n?.email ?? null;
}

export function trim(o: OrgRecord): TrimmedRecord {
  const p = o.propublica;
  const ntee = p.ntee_code;
  return {
    ein: o.ein,
    name: o.display_name,
    city: p.city,
    state: p.state,
    ntee_code: ntee,
    ntee_meaning: ntee ? NTEE_MEANINGS[ntee] ?? null : null,
    subsection: p.subsection_code ? `501(c)(${p.subsection_code})` : null,
    latest_filing_year: p.latest_filing_year,
    latest_revenue: p.latest_revenue,
    verified_team_notes: verifiedNotes(o)
      .filter((n) => n.text)
      .map((n) => ({ text: n.text, source_url: n.source_url })),
    sparse: !ntee,
  };
}

export function formatRevenue(n: number | null): string | null {
  if (n == null) return null;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${n}`;
}

/** The one grounded fact line on every card. Built by the server, never by Claude. */
export function orgFact(o: OrgRecord): string {
  const p = o.propublica;
  const kind = p.subsection_code === 3 ? "Registered 501(c)(3)" : "Registered nonprofit";
  return `${kind} in ${p.city}, ${p.state}`;
}
