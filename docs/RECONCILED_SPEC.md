# Pigeon of Generosity — Reconciled Spec (solo build)

Supersedes the conflicting parts of the Dec 16 PRD and the two Figma Make mocks.
Where this file and the PRD disagree, this file wins.

## Source of truth

| Question | Decision |
| --- | --- |
| Which Figma mock? | **"Build Pigeon of Generosity app"** (mock 2) for layout and behaviour; it matches the PRD more closely (Toss Bagel gives a quest, quest steps on the card, Send button). |
| Background | **street-bg-v2.jpg** (brownstone street). Midtown is Manhattan; this is a Queens app. |
| Team / roles | One builder. The 4-builder split, branches, and minute-by-minute plan are dropped. Order of work is in "Build order" below. |
| Art | 4 poses + background are referenced at `public/pigeon/*.png` and `public/bg/street-bg-v2.jpg`. Until they're dropped in, the app draws a built-in SVG pigeon and a CSS street, so nothing blocks on art. |

## Org records (live ProPublica API, Dec 16 2026)

| Org | EIN | ProPublica city | NTEE | 501(c) | Latest filing with data |
| --- | --- | --- | --- | --- | --- |
| Astoria Food Pantry Inc | 86-2548475 | Astoria | K31 (food pantry) | 3 | FY2024, $272,752 |
| Commonpoint NY Inc | 11-3071518 | **Little Neck** (not Forest Hills) | P270 | 3 | FY2024, $81,771,501 |
| Sunnyside Community Services Inc | 51-0189327 | Sunnyside | none → sparse-record rules | 3 | FY2024, $19,118,877 |

- Revenue and year always come from the newest filing **that has data**, never the newest filing.
- ProPublica returns "Commonpoint Ny Inc"; we display the cleaned name "Commonpoint NY Inc" but keep the raw name in the record.
- "Food pantry" may be said only for Astoria (NTEE K31). Sunnyside gets the sparse-record treatment: name, city, EIN, 501(c)(3), revenue — nothing about services. "Been around" is dropped.
- Team notes (Digital Food Pantry, older-adult meals, contact emails) start `verified: false` and are invisible to Claude and the UI until verified with a `source_url`.

## Shared shapes (one version, used everywhere)

### Quest (present_quest tool input → card)

```json
{
  "pigeon_line": "Coo. Two free hours on a Saturday? Look at you.",
  "ein": "86-2548475",
  "quest_title": "Saturday Pantry Recon",
  "quest_steps": "Email them to ask about Saturday volunteer openings, then block 2 hours on your calendar.",
  "time_minutes": 120,
  "suggested_day": "Saturday",
  "lane": "Giving time",
  "pigeon_take": "Neighborhood food help. Show up when you say you will."
}
```

The **server** adds, after validation: `quest_id`, `org_name`, `org_fact`, `city`, `cost: "$0"`, `verify_note`, `source: "live" | "cache"`, `contact_email` (only if a verified team note exists), `generated_by: "claude" | "fallback"`.
Claude never writes `org_name` or `org_fact`; the server builds both from the record, so they can't drift.

### Check-in (POST /api/checkin body = table row)

```json
{
  "quest_id": "q-3f9a1c",
  "team_name": "Team Queens Tech",
  "mode": "group",
  "org_ein": "86-2548475",
  "org_name": "Astoria Food Pantry Inc",
  "quest_title": "Saturday Pantry Recon",
  "lane": "Giving time",
  "hours": 2,
  "is_rehearsal": false
}
```

Columns in `pigeon_checkins` are exactly these plus `id` and `created_at`. `neighborhood`, `status`, `completed_at`, and `quest_summary` from the old payload are dropped (created_at covers completed_at; every row is a completed check-in).
`quest_id` is optional (group check-ins from the header don't need a quest).
`is_rehearsal` is true when the page is opened with `?rehearsal=1`; stats exclude those rows.

Server validation: EIN must be one of the 3; org_name is overwritten from the EIN; hours 0.25–12 in 0.25 steps; team_name 1–40 chars, basic word filter; max 10 check-ins per IP per minute.

### Stats (GET /api/stats)

`{ total_hours, total_checkins, goal_hours, by_org: [{ein, org_name, hours}], recent: [{team_name, mode, org_name, hours, created_at}], storage: "supabase" | "memory" }`

## Behaviour decisions

| Topic | Decision |
| --- | --- |
| Header counter | Shows **hours / goal** *and* a check-in count chip ("3 check-ins"), so the 0→1→2→3 demo beat is visible. |
| Goal | `GOAL_HOURS`, default **12** (50 leaves the bar empty during a 3-check-in demo). |
| Meter | SUSPECT at start → **STEPPING UP** when the user taps **"I'll do this"** on a quest card → **FRESH KICKS** on .ics or Email click → **BODEGA BOSS** once the session has logged ≥ 2 hours. Levels never go down. Pure client state. |
| Chips | Send the chip's intent only — never a fabricated user sentence. The chat shows the chip label as the user's bubble. |
| Reroll | Same org, lighter quest (≤ 30 min). Prompt rule 6 is updated to match. |
| Show me another org | Next org that isn't the current one. |
| Keep it local | Western Queens only: Astoria and Sunnyside (city match against a fixed list). Commonpoint (Little Neck) is excluded. |
| I've only got 15 minutes | 15-minute quest: bookmark, email one question, or block a calendar slot. |
| Toss Bagel | Random org + a bagel joke + a quest (same as mock 2). |
| Every reply | Always a quest card. Claude replies only through present_quest. |
| Slot | The card has a day + start-time picker, prefilled from `suggested_day` (or next Saturday) at 10:00. The .ics uses that slot and `time_minutes`; the email says "I'm free {day} around {time}". The .ics description still says to confirm times with the org. |
| .ics | Title `[Pigeon Approved] Volunteer at {org_name}`; description per PRD; no LOCATION (no invented address). |
| mailto | Subject/body per PRD. `to:` only if a verified contact email exists; otherwise the button reads "Draft email" and the card says "Find their contact on their site", so no one expects it to send. |
| Log Hours | Opened from the card ("Log hours for this quest") → prefilled org, quest_title, lane, hours from time_minutes. Opened from the header → free group check-in, org picker defaults to the most recent quest's org. Hours stepper 0.25–12 in 0.25 steps. |
| Source badge | Sits on the org fact line ("Registered 501(c)(3) in Astoria, NY · Source: ProPublica"), not on the whole card, since quest copy is model-written. Reads "ProPublica (cached)" for snapshot data. |
| Mission Board | Every number from /api/stats. No seed rows, no fake names. Polls every 5 s. Per-org Live/Cached comes from /api/orgs. |

## Claude call (latency budget < 5 s)

1. Server decides any hard constraint from the chip (same EIN, exclude EIN, Western Queens, random) and tells Claude which EINs are allowed.
2. Call 1: `tool_choice = lookup_nonprofit`. Claude picks the EIN. The server answers from the in-memory org cache (already fetched by /api/orgs; no network on the hot path).
3. Call 2: `tool_choice = present_quest`.
4. The server validates the quest (EIN allowed and matches the lookup; no clock times, addresses, transit, percentages, or banned claims in any text field). On a violation, the offending field is replaced from a grounded template.
5. 9 s total timeout, no API key, or any error → a deterministic grounded quest from templates (`generated_by: "fallback"`). The demo never stalls.

Model: `claude-sonnet-5-5` (override with `ANTHROPIC_MODEL`).

## Storage

- Supabase via its REST API with the service-role key, server only. Table + stats view + grants + RLS in `supabase/schema.sql`.
- If `SUPABASE_URL` isn't set, the server uses an in-memory store and the board shows "local mode — not shared". Good for building; not for the demo.

## Build order (solo)

1. `npm run dev` with no env vars — everything works from the snapshot, templates, and memory store.
2. Add `ANTHROPIC_API_KEY` → real quests. Run `npm run eval` (grounding checks on 10 generated quests).
3. Create the Supabase table with `schema.sql`, add `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` → shared counter.
4. Drop in the pigeon PNGs and background.
5. Deploy to Vercel, set env vars, run the cue sheet with `?rehearsal=1`, then delete rehearsal rows.

## Non-goals (unchanged)

Shift booking, payments, accounts, anything beyond the 3 orgs, raw 990 line items.
