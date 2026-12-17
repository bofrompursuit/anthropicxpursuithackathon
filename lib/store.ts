import { cachedOrgs, findOrg } from "./orgs";
import type { CheckinInput, CheckinRow, Stats } from "./types";

const TABLE = "pigeon_checkins";
const url = () => process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = () => process.env.SUPABASE_SERVICE_ROLE_KEY;
export const storageMode = (): Stats["storage"] => (url() && key() ? "supabase" : "memory");
export const goalHours = () => Number(process.env.GOAL_HOURS) || 12;

/* ---------- validation ---------- */

const BLOCKLIST = /\b(fuck\w*|shit\w*|bitch\w*|cunt\w*|nigg\w*|fag\w*|retard\w*|slut\w*|whore\w*|dick|cock|pussy|nazi\w*)\b/i;

export class ValidationError extends Error {}

export function validateCheckin(body: unknown): CheckinInput {
  const b = (body ?? {}) as Record<string, unknown>;
  const org = findOrg(String(b.org_ein ?? b.nonprofit_ein ?? ""));
  if (!org) throw new ValidationError("org_ein must be one of the 3 Pigeon orgs");

  const team = String(b.team_name ?? "").trim().replace(/\s+/g, " ");
  if (!team || team.length > 40) throw new ValidationError("team_name must be 1–40 characters");
  if (BLOCKLIST.test(team)) throw new ValidationError("The pigeon has standards. Pick another team name.");

  const hours = Math.round(Number(b.hours) * 4) / 4;
  if (!Number.isFinite(hours) || hours < 0.25 || hours > 12) throw new ValidationError("hours must be between 0.25 and 12");

  const mode = b.mode === "solo" ? "solo" : "group";
  const lane = b.lane === "Finding a cause" ? "Finding a cause" : "Giving time";
  const qt = typeof b.quest_title === "string" ? b.quest_title.trim().slice(0, 80) : null;
  const qid = typeof b.quest_id === "string" && /^q-[a-z0-9]{3,12}$/.test(b.quest_id) ? b.quest_id : null;

  return {
    quest_id: qid,
    team_name: team,
    mode,
    org_ein: org.ein,
    org_name: org.display_name, // never trust the client's name
    quest_title: qt || null,
    lane,
    hours,
    is_rehearsal: b.is_rehearsal === true,
  };
}

/* ---------- rate limit (best effort, per instance) ---------- */

const hits = new Map<string, number[]>();
export function rateLimited(ip: string, max = 10, windowMs = 60_000) {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > max;
}

/* ---------- memory store (local dev only) ---------- */

const g = globalThis as unknown as { __pigeonRows?: CheckinRow[] };
const mem = () => (g.__pigeonRows ??= []);

/* ---------- Supabase REST ---------- */

async function sb(path: string, init: RequestInit = {}) {
  const res = await fetch(`${url()}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      apikey: key()!,
      Authorization: `Bearer ${key()}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

export async function insertCheckin(c: CheckinInput): Promise<CheckinRow> {
  if (storageMode() === "memory") {
    const row: CheckinRow = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      quest_id: c.quest_id ?? null,
      quest_title: c.quest_title ?? null,
      team_name: c.team_name,
      mode: c.mode,
      org_ein: c.org_ein,
      org_name: c.org_name!,
      lane: c.lane ?? "Giving time",
      hours: c.hours,
      is_rehearsal: !!c.is_rehearsal,
    };
    mem().push(row);
    return row;
  }
  const rows = await sb(TABLE, { method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify(c) });
  return rows[0];
}

export async function getStats(opts: { includeRehearsal?: boolean } = {}): Promise<Stats> {
  let rows: Pick<CheckinRow, "team_name" | "mode" | "org_ein" | "org_name" | "hours" | "created_at" | "is_rehearsal">[];
  if (storageMode() === "memory") {
    rows = mem();
  } else {
    const filter = opts.includeRehearsal ? "" : "&is_rehearsal=eq.false";
    rows = await sb(`${TABLE}?select=team_name,mode,org_ein,org_name,hours,created_at,is_rehearsal${filter}&order=created_at.desc&limit=1000`);
  }
  if (!opts.includeRehearsal) rows = rows.filter((r) => !r.is_rehearsal);
  rows = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));

  const byOrg = new Map(cachedOrgs().map((o) => [o.ein, { ein: o.ein, org_name: o.display_name, hours: 0 }]));
  let total = 0;
  for (const r of rows) {
    const h = Number(r.hours) || 0;
    total += h;
    const slot = byOrg.get(r.org_ein);
    if (slot) slot.hours += h;
  }
  return {
    total_hours: Math.round(total * 100) / 100,
    total_checkins: rows.length,
    goal_hours: goalHours(),
    by_org: [...byOrg.values()].sort((a, b) => b.hours - a.hours),
    recent: rows.slice(0, 6).map((r) => ({
      team_name: r.team_name,
      mode: r.mode,
      org_name: r.org_name,
      hours: Number(r.hours),
      created_at: r.created_at,
    })),
    storage: storageMode(),
  };
}
