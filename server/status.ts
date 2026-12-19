import { getGiving } from './giving.js'

// Compact, widget-ready snapshot: challenge hours + fundraising. Used by /api/status,
// the /widget.html card, and the manifest widget (Adaptive Card data).
export const CHALLENGE = { name: 'Queens Challenge', goal: 50, baselineHours: 6 }

export async function getStatus(gbKey?: string) {
  const g = await getGiving(gbKey)
  const raised = g.campaigns.reduce((a: number, c: { raised: number }) => a + c.raised, 0)
  const top = [...g.campaigns].sort((a: { raised: number }, b: { raised: number }) => b.raised - a.raised)[0]
  const hours = CHALLENGE.baselineHours
  return {
    title: 'Pigeon of Generosity',
    challenge: CHALLENGE.name,
    hours,
    goal: CHALLENGE.goal,
    hoursPct: Math.round((hours / CHALLENGE.goal) * 100),
    raised,
    raisedLabel: raised.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }),
    topCampaign: top?.title ?? null,
    latestGift: g.recent[0] ? `${g.recent[0].name} gave $${g.recent[0].amount}` : null,
    pigeonSays: hours >= CHALLENGE.goal ? 'Coo. Bodega Boss crew.' : 'Coo. Log some hours, ya bum.',
    live: g.live,
    updated: new Date().toISOString(),
  }
}
