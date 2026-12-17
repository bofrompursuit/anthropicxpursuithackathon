# Demo cue sheet (about 90 seconds, solo presenter)

**Setup:** Deployed URL open on the laptop (no `?rehearsal=1`). Phone open to the same URL for the second device. Supabase table editor open in a second tab. Rehearsal rows deleted. Counter at 0.

| # | Do | Say / judges see | If it breaks |
| --- | --- | --- | --- |
| 1 | Load the app | Pigeon: "Coo. Saw you eyeing that half-eaten bagel…" Meter: SUSPECT. Board at 0 / 12. | Reload; snapshot data loads on its own. |
| 2 | Type "2 hours Saturday in Astoria", press Coo | Quest card for Astoria Food Pantry Inc, EIN, "Registered 501(c)(3) in Astoria, NY · Source: ProPublica". | If Claude is slow, a grounded template quest appears ("offline quest" tag). Keep going. |
| 3 | Point at the badge, click it | "That fact line comes from ProPublica's API by EIN, not the model. The server builds it, so Claude can't make it up." ProPublica page opens. | Show `/api/orgs` JSON. |
| 4 | Click **I'll do this** | Meter: STEPPING UP. | n/a |
| 5 | Click **Calendar invite**, then **Draft email** | .ics downloads for Saturday 10:00 with "Confirm shift times" in it; mail app opens prefilled. Meter: FRESH KICKS. | Click "Show the text" under the buttons. |
| 6 | Click **Log hours for this quest** → Solo, 2 hrs → Submit | Feathers. Header: 2 / 12 HRS · **1 check-in**. Meter: BODEGA BOSS. | Optimistic count stays even if Wi-Fi lags. |
| 7 | On the phone: tap **Show me another org**, then **Log hours for this quest** → Group, "Team Queens Tech" | Sunnyside or Commonpoint card; laptop counter ticks to **2 check-ins** within 5 s. | Refresh the laptop. |
| 8 | On the laptop: header **+ Log Hours** → Group, 1 hr | **3 check-ins**. Switch to Supabase tab: three new rows. | Show the Supabase rows directly. |
| 9 | Close | "Three real orgs, live data, one shared number. That's how a room gives back together." | |

**Q&A ammo**
- *What stops it inventing facts?* Prompt rules, plus a server-side validator that replaces any field containing times, addresses, distances, unsupported service claims or wrong dollar figures; plus the org name and fact line are never model-written.
- *Why only 3 orgs?* Scope for the build; the ProPublica search endpoint is the path to more.
- *Real tool use?* Claude calls `lookup_nonprofit` (answered from ProPublica data), then `present_quest`. Claude never writes to the database; the Log Hours button does, through our `/api/checkin` webhook.
