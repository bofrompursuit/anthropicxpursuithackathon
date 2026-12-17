# Pigeon of Generosity

A deadpan NYC pigeon matches you with one of three real Queens nonprofits (live from ProPublica), hands you one volunteer quest, and turns it into a calendar invite, an email draft, and a check-in on a shared group counter.

The decisions behind this build are in [`docs/RECONCILED_SPEC.md`](docs/RECONCILED_SPEC.md). Where that file and the original PRD disagree, the spec wins.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

It works with **no env vars**: org data comes from ProPublica (or the committed snapshot), quests come from grounded templates, and check-ins live in memory. Add keys to turn on each real piece:

| Env var | Turns on |
| --- | --- |
| `ANTHROPIC_API_KEY` | Real Claude quests (two tool calls: `lookup_nonprofit` → `present_quest`) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Shared counter across devices |
| `GOAL_HOURS` | Counter goal (default 12) |
| `ANTHROPIC_MODEL` | Model override (default `claude-sonnet-5-5`) |

Copy `.env.example` to `.env.local` for local dev; set the same vars in Vercel for deploys.

## Set up Supabase (5 min)

1. New project → SQL editor → paste and run `supabase/schema.sql`.
2. Run the commented smoke-test insert + select at the bottom of that file.
3. Project settings → API → copy the URL and the **service_role** key into `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`. The key stays on the server; the browser never talks to Supabase.

## Drop in the art

Put these in `public/` (the app draws a built-in SVG pigeon and a CSS street until they exist):

- `public/pigeon/pigeon-suspect.png`, `pigeon-stepping-up.png`, `pigeon-fresh-kicks.png`, `pigeon-bodega-boss.png` (transparent, square)
- `public/bg/street-bg-v2.jpg`

## Check grounding

```bash
npm run eval
```

Runs validator unit checks (the PRD's known bad copy must be caught) and, if `ANTHROPIC_API_KEY` is set, 10 live quests with timing and a repair count.

## How it fits together

```
app/page.tsx            → components/PigeonApp.tsx (chat theater, chips, meter, modal, board)
GET  /api/orgs          → lib/orgs.ts      ProPublica live (3 s budget) → data/orgs.json fallback, per org
POST /api/quest         → lib/quest.ts     Claude tool loop → lib/grounding.ts validator → template fallback
POST /api/checkin       → lib/store.ts     validate → Supabase REST (or memory) → new totals
GET  /api/stats         → lib/store.ts     totals, by org, recent (rehearsal rows excluded)
lib/artifacts.ts        .ics + mailto builders (client side)
```

Grounding guarantees, enforced in code rather than just the prompt:

- `org_name` and the fact line ("Registered 501(c)(3) in Little Neck, NY") are built by the server from the record. Claude can't write them.
- Every Claude text field is checked for clock times, distances, transit directions, addresses, percentages, unsourced dollar figures, food/service claims the record doesn't support, other orgs' names, and pressure to spend. A field that fails is replaced with its grounded template.
- Claude can only pick from the EINs the server allows for that chip (Reroll = same org, Keep it local = Astoria/Sunnyside, etc.).
- If Claude is slow (> 9 s), errors, or has no key, the user still gets a grounded quest instantly.

## Deploy (Vercel)

1. Push to GitHub, import in Vercel (framework auto-detected).
2. Set the env vars above in Project → Settings → Environment Variables.
3. Open `https://<your-app>/?rehearsal=1` to rehearse; those rows are flagged and hidden from the real counter.
4. Before the demo: `delete from pigeon_checkins where is_rehearsal;`

## Refresh the ProPublica snapshot

`data/orgs.json` was refreshed from the live API on Dec 16, 2026. To refresh it again, call `/api/orgs?fresh` and copy the values in, or edit the `propublica` blocks by hand. Team notes (contact emails, programs) stay invisible until you set `verified: true` **and** a `source_url` from the org's own site.
