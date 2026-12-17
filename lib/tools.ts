import type { Quest } from "./types";

export const LOOKUP_TOOL = {
  name: "lookup_nonprofit",
  description:
    "Look up one of the allowed Queens nonprofits by EIN. Returns its ProPublica Nonprofit Explorer record (name, city, NTEE category, 501(c) type, newest filing year and revenue) plus any verified team notes. You must use only these facts.",
  input_schema: {
    type: "object" as const,
    properties: {
      ein: { type: "string", description: "EIN with dash, e.g. 86-2548475. Must be one of the allowed EINs." },
    },
    required: ["ein"],
  },
};

export const PRESENT_QUEST_TOOL = {
  name: "present_quest",
  description:
    "Show the user exactly one grounded volunteer quest as a card. This is the only way you reply.",
  input_schema: {
    type: "object" as const,
    properties: {
      pigeon_line: { type: "string", description: "1-3 short deadpan sentences in the pigeon's voice." },
      ein: { type: "string", description: "EIN of the org you looked up." },
      quest_title: { type: "string", description: "Short, fun title, max 6 words. No times." },
      quest_steps: {
        type: "string",
        description:
          "1-2 sentences the user can do: email to ask what volunteer roles exist, bookmark/share, block calendar time. No clock times, addresses or invented roles.",
      },
      time_minutes: { type: "integer", description: "How long the quest takes, 5-240." },
      suggested_day: {
        type: ["string", "null"],
        description: "Weekday name like 'Saturday' if the user named one, else null.",
      },
      lane: { type: "string", enum: ["Giving time", "Finding a cause"] },
      pigeon_take: {
        type: "string",
        description: "One-line sticky-note take on the org, grounded only in the record.",
      },
    },
    required: ["pigeon_line", "ein", "quest_title", "quest_steps", "time_minutes", "suggested_day", "lane", "pigeon_take"],
  },
};

/** Lets the UI be built before any API works. Same shape as /api/quest. */
export const MOCK_QUEST: Quest = {
  quest_id: "q-mock01",
  pigeon_line: "Coo. Two free hours on a Saturday? Look at you.",
  ein: "86-2548475",
  org_name: "Astoria Food Pantry Inc",
  org_fact: "Registered 501(c)(3) in Astoria, NY",
  city: "Astoria",
  quest_title: "Saturday Pantry Recon",
  quest_steps: "Email Astoria Food Pantry to ask about Saturday volunteer openings, then block 2 hours on your calendar.",
  time_minutes: 120,
  suggested_day: "Saturday",
  cost: "$0",
  lane: "Giving time",
  verify_note: "Confirm shift times with the org before you go.",
  pigeon_take: "Neighborhood food help. Show up when you say you will.",
  source: "cache",
  contact_email: null,
  generated_by: "fallback",
};
