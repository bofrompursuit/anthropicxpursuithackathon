export type Source = "live" | "cache";

export interface TeamNote {
  id: string;
  text: string;
  email?: string;
  source_url: string;
  verified: boolean;
}

export interface ProPublicaFields {
  name: string;
  city: string;
  state: string;
  zipcode: string | null;
  ntee_code: string | null;
  subsection_code: number | null;
  latest_filing_year: number | null;
  latest_revenue: number | null;
}

export interface OrgRecord {
  ein: string; // "86-2548475"
  display_name: string;
  short_name: string;
  propublica: ProPublicaFields;
  team_notes: TeamNote[];
  source: Source;
}

/** What Claude is allowed to see: ProPublica fields + verified notes only. */
export interface TrimmedRecord {
  ein: string;
  name: string;
  city: string;
  state: string;
  ntee_code: string | null;
  ntee_meaning: string | null;
  subsection: string | null;
  latest_filing_year: number | null;
  latest_revenue: number | null;
  verified_team_notes: { text: string; source_url: string }[];
  sparse: boolean;
}

export type Lane = "Giving time" | "Finding a cause";

/** Exactly what Claude sends via present_quest. */
export interface QuestDraft {
  pigeon_line: string;
  ein: string;
  quest_title: string;
  quest_steps: string;
  time_minutes: number;
  suggested_day: string | null;
  lane: Lane;
  pigeon_take: string;
}

/** Card the UI renders: draft + server-built grounded fields. */
export interface Quest extends QuestDraft {
  quest_id: string;
  org_name: string;
  org_fact: string;
  city: string;
  cost: "$0";
  verify_note: string;
  source: Source;
  contact_email: string | null;
  generated_by: "claude" | "fallback";
  fixes?: string[];
}

export type Intent =
  | "free_text"
  | "hands_on"
  | "people"
  | "local"
  | "fifteen"
  | "another"
  | "reroll"
  | "bagel";

export interface QuestRequest {
  message?: string;
  intent?: Intent;
  prev_ein?: string | null;
  prev_title?: string | null;
}

export interface CheckinInput {
  quest_id?: string | null;
  team_name: string;
  mode: "solo" | "group";
  org_ein: string;
  org_name?: string;
  quest_title?: string | null;
  lane?: Lane;
  hours: number;
  is_rehearsal?: boolean;
}

export interface CheckinRow extends Required<Omit<CheckinInput, "quest_id" | "quest_title">> {
  id: string;
  quest_id: string | null;
  quest_title: string | null;
  created_at: string;
}

export interface Stats {
  total_hours: number;
  total_checkins: number;
  goal_hours: number;
  by_org: { ein: string; org_name: string; hours: number }[];
  recent: { team_name: string; mode: string; org_name: string; hours: number; created_at: string }[];
  storage: "supabase" | "memory";
}
