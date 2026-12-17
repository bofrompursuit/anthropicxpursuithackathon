import { contactEmail, findOrg, formatRevenue, orgFact, verifiedNotes } from "./orgs";
import type { Intent, Lane, OrgRecord, Quest, QuestDraft } from "./types";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const VERIFY_NOTE = "Confirm shift times with the org before you go.";

/* ---------------- parsing helpers ---------------- */

export function parseDay(text = ""): string | null {
  const t = text.toLowerCase();
  if (/\bweekend\b/.test(t)) return "Saturday";
  return DAYS.find((d) => new RegExp(`\\b(${d.toLowerCase()}|${d.slice(0, 3).toLowerCase()})s?\\b`).test(t)) ?? null;
}

export function parseMinutes(text = ""): number | null {
  const t = text.toLowerCase();
  const h = t.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/);
  if (h) return Math.round(parseFloat(h[1]) * 60);
  if (/\b(an|one)\s+hour\b/.test(t)) return 60;
  if (/\bhalf (an )?hour\b/.test(t)) return 30;
  const m = t.match(/(\d+)\s*(?:minutes?|mins?|m)\b/);
  if (m) return parseInt(m[1], 10);
  return null;
}

function newId() {
  return "q-" + Math.random().toString(36).slice(2, 8);
}

function short(o: OrgRecord) {
  return o.short_name || o.display_name;
}

function isFoodOrg(o: OrgRecord) {
  return o.propublica.ntee_code?.startsWith("K3") ?? false;
}

function durationText(min: number) {
  if (min < 60) return `${min} minutes`;
  const h = min / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} hour${h === 1 ? "" : "s"}`;
}

/* ---------------- grounded templates (fallback + field repair) ---------------- */

export function groundedTake(o: OrgRecord): string {
  const p = o.propublica;
  const rev = formatRevenue(p.latest_revenue);
  if (isFoodOrg(o)) return "Neighborhood food help. Show up when you say you will.";
  if (rev && p.latest_revenue && p.latest_revenue >= 20_000_000)
    return `Big operation by its filings (${rev} revenue in ${p.latest_filing_year}). Organized. Ask where they need hands.`;
  if (rev) return `${p.city} nonprofit, about ${rev} a year by its ${p.latest_filing_year} filing. Ask where they need hands.`;
  return `${p.city} nonprofit on ProPublica. Ask what they actually need before you show up.`;
}

const LINES: Record<Intent, (o: OrgRecord, min: number) => string> = {
  free_text: (_o, m) => `Coo. ${durationText(m)}? I've waited longer for the 7. Here's your move.`,
  hands_on: () => "Coo. Hands-on. Respect. Your sneakers are about to earn their keep.",
  people: () => "Coo. A people person. Rare. Most folks out here won't even make eye contact with a pigeon.",
  local: (o) => `Coo. Local is the only way I travel. ${o.propublica.city} it is.`,
  fifteen: () => "Coo. Fifteen minutes. That's one bodega coffee. Make it count.",
  another: (o) => `Coo. Picky. Fine. Try ${short(o)}.`,
  reroll: () => "Coo? Too ambitious? Fine, here's the soft launch.",
  bagel: () => "Coo. You threw carbs at a bird. Bold. I'm keeping it. Here's your penance.",
};

export function templateQuest(
  o: OrgRecord,
  intent: Intent,
  opts: { minutes?: number | null; day?: string | null } = {},
): QuestDraft {
  const name = short(o);
  const day = opts.day ?? null;
  let minutes = opts.minutes ?? 120;
  let title: string;
  let steps: string;

  switch (intent) {
    case "fifteen":
      minutes = 15;
      title = "15-Minute Recon";
      steps = `Bookmark ${name}'s site, send one email asking how new volunteers get started, and block a slot on your calendar.`;
      break;
    case "reroll":
      minutes = Math.min(30, Math.max(15, Math.round((opts.minutes ?? 60) / 4 / 5) * 5));
      title = "Soft Launch Recon";
      steps = `Send ${name} one short email: "Where do you need hands?" That's it. Asking counts.`;
      break;
    case "people":
      minutes = opts.minutes ?? 90;
      title = "People-Person Recon";
      steps = `Email ${name}, say you like talking to people, and ask where a friendly face helps most. Block ${durationText(minutes)} once they reply.`;
      break;
    default:
      title = day ? `${day} Hands-On Recon` : "Hands-On Recon";
      if (isFoodOrg(o)) title = day ? `${day} Pantry Recon` : "Pantry Recon";
      steps = `Email ${name} to ask what hands-on volunteer roles they have${day ? ` on ${day}` : ""}, then block ${durationText(minutes)} on your calendar.`;
  }

  return {
    pigeon_line: LINES[intent](o, minutes),
    ein: o.ein,
    quest_title: title,
    quest_steps: steps,
    time_minutes: minutes,
    suggested_day: day,
    lane: "Giving time",
    pigeon_take: groundedTake(o),
  };
}

/* ---------------- validator ---------------- */

type Check = { name: string; re: RegExp };

const ALWAYS_BANNED: Check[] = [
  { name: "clock time", re: /\b\d{1,2}(:\d{2})?\s?(a\.?m\.?|p\.?m\.?)(?![a-z])/i },
  { name: "clock time", re: /\b\d{1,2}:\d{2}\b/ },
  { name: "distance", re: /\b(\d+|a few|a couple( of)?|two|three|four|five|six)\s+blocks?\b/i },
  { name: "transit directions", re: /\b[A-Z1-7]\s+(train|line)\b|\b(take|catch|ride|hop on) the\b|\bexit (at|the)\b/ },
  { name: "address", re: /\b\d{1,5}(-\d{1,3})?\s+[A-Za-z0-9]+\s+(st|street|ave|avenue|blvd|boulevard|road|rd|place|pl)\b/i },
  { name: "address", re: /\b\d+(st|nd|rd|th)\s+(st|street|ave|avenue|rd|road|blvd|drive|dr)\b/i },
  { name: "percentage", re: /\d\s?%|\bpercent\b/i },
  { name: "invented claim", re: /mutual aid|no bosses|100\s?%|crate|forest hills|food bank for new york/i },
  { name: "spending", re: /\b(buy|donate|purchase|spend|bring cash|venmo)\b/i },
  { name: "invented role", re: /(?<!\b(if|whether|ask|asking)\s)\b(they|it) (needs?|is looking for|wants?) (volunteers|helpers|people)\b/i },
];

const FOOD_WORDS: Check = { name: "unsupported food claim", re: /\b(food|pantry|pantries|meals?|groceries|soup kitchen|hunger)\b/i };
const SERVICE_WORDS: Check = {
  name: "unsupported service claim",
  re: /\b(seniors?|older adults?|elderly|kids|children|youth|immigrants?|homeless|tutoring|after-school|shelter)\b/i,
};

function moneyOk(text: string, o: OrgRecord) {
  const allowed = new Set(["$0"]);
  const rev = o.propublica.latest_revenue;
  if (rev != null) {
    allowed.add(formatRevenue(rev)!);
    allowed.add("$" + rev.toLocaleString("en-US"));
    allowed.add(`$${Math.round(rev / 1_000_000)}M`);
    allowed.add(`$${(rev / 1_000_000).toFixed(1)}M`);
    allowed.add(`$${Math.round(rev / 1_000)}K`);
  }
  const tokens = text.match(/\$\s?[\d,.]+\s?(million|[MKk])?/g) ?? [];
  return tokens.every((t) => {
    const norm = t.replace(/\s/g, "").replace(/million/i, "M").replace(/k$/, "K");
    return allowed.has(norm);
  });
}

export function violations(text: string, o: OrgRecord, otherOrgs: OrgRecord[]): string[] {
  const out: string[] = [];
  const notes = verifiedNotes(o).map((n) => n.text.toLowerCase()).join(" ");
  for (const c of ALWAYS_BANNED) if (c.re.test(text)) out.push(c.name);
  if (!isFoodOrg(o) && FOOD_WORDS.re.test(text) && !FOOD_WORDS.re.test(notes)) out.push(FOOD_WORDS.name);
  if (SERVICE_WORDS.re.test(text)) {
    const words = text.match(new RegExp(SERVICE_WORDS.re.source, "gi")) ?? [];
    if (words.some((w) => !notes.includes(w.toLowerCase()))) out.push(SERVICE_WORDS.name);
  }
  if (!moneyOk(text, o)) out.push("unsourced dollar figure");
  for (const other of otherOrgs) {
    if (other.ein === o.ein) continue;
    const names = [other.short_name, other.display_name, other.propublica.name].map((s) => s.toLowerCase());
    if (names.some((n) => text.toLowerCase().includes(n))) out.push("mentions a different org");
  }
  return out;
}

/**
 * Validate a draft from Claude, repair any field that breaks a grounding rule
 * with its template version, and add the server-built grounded fields.
 */
export function finalizeQuest(
  draft: Partial<QuestDraft>,
  o: OrgRecord,
  intent: Intent,
  ctx: { allOrgs: OrgRecord[]; minutes?: number | null; day?: string | null; generated_by: "claude" | "fallback" },
): Quest {
  const tpl = templateQuest(o, intent, { minutes: ctx.minutes, day: ctx.day });
  const fixes: string[] = [];
  const pick = (field: "pigeon_line" | "quest_title" | "quest_steps" | "pigeon_take", max: number) => {
    const v = typeof draft[field] === "string" ? draft[field]!.trim() : "";
    if (!v) {
      if (ctx.generated_by === "claude") fixes.push(`${field}: missing`);
      return tpl[field];
    }
    const bad = violations(v, o, ctx.allOrgs);
    if (bad.length) {
      fixes.push(`${field}: ${[...new Set(bad)].join(", ")}`);
      return tpl[field];
    }
    return v.length > max ? v.slice(0, max - 1).trimEnd() + "…" : v;
  };

  let minutes = Number.isFinite(draft.time_minutes) ? Math.round(draft.time_minutes!) : tpl.time_minutes;
  minutes = Math.min(240, Math.max(5, minutes));
  const cap = intent === "fifteen" ? 15 : intent === "reroll" ? 30 : 240;
  const clamped = minutes > cap;
  minutes = Math.min(minutes, cap);
  // If we had to shorten the quest, the model's steps may still promise the longer block.
  if (clamped && ctx.generated_by === "claude") {
    fixes.push(`time_minutes: over ${cap} for ${intent}`);
    draft = { ...draft, quest_steps: tpl.quest_steps, quest_title: tpl.quest_title };
    minutes = Math.min(cap, tpl.time_minutes);
  }

  const day = typeof draft.suggested_day === "string" && DAYS.includes(draft.suggested_day) ? draft.suggested_day : tpl.suggested_day;
  const lane: Lane = draft.lane === "Finding a cause" ? "Finding a cause" : "Giving time";

  return {
    pigeon_line: pick("pigeon_line", 280),
    ein: o.ein,
    quest_title: pick("quest_title", 48),
    quest_steps: pick("quest_steps", 260),
    time_minutes: minutes,
    suggested_day: day,
    lane,
    pigeon_take: pick("pigeon_take", 160),
    quest_id: newId(),
    org_name: o.display_name,
    org_fact: orgFact(o),
    city: o.propublica.city,
    cost: "$0",
    verify_note: VERIFY_NOTE,
    source: o.source,
    contact_email: contactEmail(o),
    generated_by: ctx.generated_by,
    ...(fixes.length ? { fixes } : {}),
  };
}

export { findOrg };
