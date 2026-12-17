// Givebutter data, shared by the Vite dev server and the Vercel function.
export const DEMO = {
  live: false,
  campaigns: [
    { id: 1, title: 'Queens Pantry Fund', raised: 4820, goal: 7500, donors: 96 },
    { id: 2, title: 'Winter Coat Drive', raised: 3150, goal: 5000, donors: 71 },
    { id: 3, title: 'Bagels for Volunteers', raised: 640, goal: 800, donors: 38 },
  ],
  recent: [
    { name: 'Maya R.', amount: 50, campaign: 'Winter Coat Drive' },
    { name: 'Andre T.', amount: 250, campaign: 'Queens Pantry Fund' },
    { name: 'Priya S.', amount: 25, campaign: 'Bagels for Volunteers' },
    { name: 'Jordan K.', amount: 100, campaign: 'Winter Coat Drive' },
  ],
}


export async function getGiving(key?: string) {
  if (!key) return DEMO
  const gb = async (path: string) => {
    const r = await fetch(`https://api.givebutter.com/v1/${path}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
    })
    if (!r.ok) throw new Error(`Givebutter ${r.status}`)
    return ((await r.json()) as any).data ?? []
  }
  try {
    const [camps, txns] = await Promise.all([gb('campaigns'), gb('transactions').catch(() => [])])
    const titles = new Map(camps.map((c: any) => [c.id, c.title]))
    return {
      live: true,
      campaigns: camps.map((c: any) => ({ id: c.id, title: c.title, raised: Number(c.raised ?? 0), goal: Number(c.goal ?? 0), donors: Number(c.donors ?? 0) })),
      recent: txns.slice(0, 6).map((t: any) => ({
        name: [t.first_name, t.last_name?.[0] && t.last_name[0] + '.'].filter(Boolean).join(' ') || 'Anonymous',
        amount: Number(t.amount ?? 0),
        campaign: titles.get(t.campaign_id) ?? '',
      })),
    }
  } catch (e) {
    console.warn('[givebutter] falling back to demo data:', (e as Error).message)
    return DEMO
  }
}
