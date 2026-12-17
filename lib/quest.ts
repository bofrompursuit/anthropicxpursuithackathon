import Anthropic from "@anthropic-ai/sdk";
import { MODEL, SYSTEM_PROMPT } from "./prompt";
import { LOOKUP_TOOL, PRESENT_QUEST_TOOL } from "./tools";
import { cachedOrgs, findOrg, getOrgs, isWesternQueens, trim } from "./orgs";
import { finalizeQuest, parseDay, parseMinutes } from "./grounding";
import type { Intent, OrgRecord, Quest, QuestDraft, QuestRequest } from "./types";

const TOTAL_TIMEOUT_MS = 9000;

const INTENT_TEXT: Record<Intent, string> = {
  free_text: "",
  hands_on: "User tapped 'Put me to work': they want a hands-on volunteer quest.",
  people: "User tapped 'I like talking to people': they prefer people-facing help.",
  local: "User tapped 'Keep it local': Western Queens only (Astoria / Sunnyside area).",
  fifteen: "User tapped 'I've only got 15 minutes': smallest possible quest, 15 minutes max (bookmark, email one question, calendar block).",
  another: "User tapped 'Show me another org': pick a different org than last time.",
  reroll: "User tapped 'Reroll': same org, lighter version (30 minutes or less).",
  bagel: "User tapped 'Toss Bagel': they threw a bagel at you. React with a bagel joke, then give a quest for the org you were handed.",
};

/** Decide which orgs are allowed for this request (hard constraints live here, not in the prompt). */
export function allowedOrgs(req: QuestRequest, orgs: OrgRecord[]): OrgRecord[] {
  const intent = req.intent ?? "free_text";
  const prev = req.prev_ein ? findOrg(req.prev_ein, orgs) : undefined;
  switch (intent) {
    case "reroll":
      return prev ? [prev] : orgs;
    case "another": {
      if (!prev) return orgs;
      const i = orgs.findIndex((o) => o.ein === prev.ein);
      return [orgs[(i + 1) % orgs.length]];
    }
    case "local": {
      const local = orgs.filter(isWesternQueens);
      const notPrev = local.filter((o) => o.ein !== prev?.ein);
      return notPrev.length ? notPrev : local;
    }
    case "bagel":
      return [orgs[Math.floor(Math.random() * orgs.length)]];
    case "free_text": {
      const t = (req.message ?? "").toLowerCase();
      const named = orgs.filter((o) => t.includes(o.propublica.city.toLowerCase()) || t.includes(o.short_name.toLowerCase().split(" ")[0]));
      if (named.length) return named;
      if (/western queens|\blic\b|woodside|jackson heights/.test(t)) return orgs.filter(isWesternQueens);
      return orgs;
    }
    default:
      return orgs;
  }
}

function fallbackOrg(allowed: OrgRecord[], req: QuestRequest): OrgRecord {
  if (allowed.length === 1) return allowed[0];
  const intent = req.intent ?? "free_text";
  if (intent === "people") return allowed.find((o) => o.short_name === "Commonpoint") ?? allowed[0];
  const notPrev = allowed.filter((o) => o.ein !== req.prev_ein);
  return (notPrev.length ? notPrev : allowed)[0];
}

export async function generateQuest(req: QuestRequest): Promise<Quest> {
  // Warm the org cache if empty; never blocks more than ProPublica's 3 s budget.
  let orgs = cachedOrgs();
  if (orgs.every((o) => o.source === "cache")) {
    try {
      orgs = await getOrgs();
    } catch {
      /* snapshot it is */
    }
  }
  const intent: Intent = req.intent ?? "free_text";
  const text = req.message ?? "";
  const minutes = intent === "fifteen" ? 15 : parseMinutes(text);
  const day = parseDay(text);
  const allowed = allowedOrgs(req, orgs);

  const fallback = (why: string): Quest => {
    const o = fallbackOrg(allowed, req);
    const q = finalizeQuest({}, o, intent, { allOrgs: orgs, minutes, day, generated_by: "fallback" });
    if (process.env.NODE_ENV !== "production") console.warn(`[quest] fallback: ${why}`);
    return q;
  };

  if (!process.env.ANTHROPIC_API_KEY) return fallback("no ANTHROPIC_API_KEY");

  const client = new Anthropic();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TOTAL_TIMEOUT_MS);

  try {
    const userText = [
      intent === "free_text" ? `User says: "${text.slice(0, 400)}"` : INTENT_TEXT[intent],
      intent !== "free_text" && text ? `They also typed: "${text.slice(0, 400)}"` : "",
      req.prev_title ? `Previous quest: "${req.prev_title}" (EIN ${req.prev_ein}).` : "",
      minutes ? `Time available: about ${minutes} minutes.` : "",
      day ? `Day mentioned: ${day}.` : "",
      `Allowed orgs for this reply (pick one EIN):`,
      ...allowed.map((o) => `- ${o.ein}: ${o.display_name} (${o.propublica.city}, ${o.propublica.state})`),
    ]
      .filter(Boolean)
      .join("\n");

    const messages: Anthropic.MessageParam[] = [{ role: "user", content: userText }];
    const tools = [LOOKUP_TOOL, PRESENT_QUEST_TOOL] as Anthropic.Tool[];

    // Call 1: Claude picks an org and looks it up.
    const r1 = await client.messages.create(
      { model: MODEL, max_tokens: 200, system: SYSTEM_PROMPT, tools, tool_choice: { type: "tool", name: "lookup_nonprofit" }, messages },
      { signal: ctrl.signal },
    );
    const lookup = r1.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === "lookup_nonprofit");
    if (!lookup) return fallback("no lookup call");

    let org = findOrg((lookup.input as { ein?: string }).ein ?? "", allowed);
    let note = "";
    if (!org) {
      org = fallbackOrg(allowed, req);
      note = `That EIN isn't allowed for this reply. Use ${org.ein} instead. `;
    }

    messages.push({ role: "assistant", content: r1.content as Anthropic.ContentBlockParam[] });
    messages.push({
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: lookup.id,
          content: note + JSON.stringify({ ...trim(org), source: org.source === "live" ? "ProPublica (live)" : "ProPublica (cached)" }),
        },
      ],
    });

    // Call 2: Claude presents the quest.
    const r2 = await client.messages.create(
      { model: MODEL, max_tokens: 500, system: SYSTEM_PROMPT, tools, tool_choice: { type: "tool", name: "present_quest" }, messages },
      { signal: ctrl.signal },
    );
    const present = r2.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === "present_quest");
    if (!present) return fallback("no present_quest call");

    const draft = present.input as Partial<QuestDraft>;
    if (draft.ein && findOrg(draft.ein)?.ein !== org.ein) return fallback(`present_quest EIN ${draft.ein} != looked-up ${org.ein}`);

    return finalizeQuest(draft, org, intent, { allOrgs: orgs, minutes, day, generated_by: "claude" });
  } catch (e) {
    return fallback(e instanceof Error ? e.message : String(e));
  } finally {
    clearTimeout(timer);
  }
}
