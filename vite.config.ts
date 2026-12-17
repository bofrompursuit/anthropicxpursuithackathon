import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// Server-side Givebutter proxy: keeps the API key out of the browser.
// With GIVEBUTTER_API_KEY in .env.local it serves live data; without it, demo data.
const DEMO = {
  live: false,
  campaigns: [
    { id: 1, title: 'Winter Coat Drive', raised: 7420, goal: 10000, donors: 138 },
    { id: 2, title: 'Pursuit Fellows Laptop Fund', raised: 18350, goal: 25000, donors: 212 },
    { id: 3, title: 'Community Meal Night', raised: 2960, goal: 3000, donors: 61 },
  ],
  recent: [
    { name: 'Maya R.', amount: 50, campaign: 'Winter Coat Drive' },
    { name: 'Andre T.', amount: 250, campaign: 'Pursuit Fellows Laptop Fund' },
    { name: 'Priya S.', amount: 25, campaign: 'Community Meal Night' },
    { name: 'Jordan K.', amount: 100, campaign: 'Winter Coat Drive' },
  ],
}

function givebutter(key?: string): Plugin {
  const gb = async (path: string) => {
    const r = await fetch(`https://api.givebutter.com/v1/${path}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
    })
    if (!r.ok) throw new Error(`Givebutter ${r.status}`)
    return ((await r.json()) as any).data ?? []
  }
  return {
    name: 'givebutter-proxy',
    configureServer(server) {
      server.middlewares.use('/api/giving', async (_req, res) => {
        let body = DEMO
        if (key) {
          try {
            const [camps, txns] = await Promise.all([gb('campaigns'), gb('transactions').catch(() => [])])
            const titles = new Map(camps.map((c: any) => [c.id, c.title]))
            body = {
              live: true,
              campaigns: camps.map((c: any) => ({
                id: c.id, title: c.title, raised: Number(c.raised ?? 0),
                goal: Number(c.goal ?? 0), donors: Number(c.donors ?? 0),
              })),
              recent: txns.slice(0, 6).map((t: any) => ({
                name: [t.first_name, t.last_name?.[0] && t.last_name[0] + '.'].filter(Boolean).join(' ') || 'Anonymous',
                amount: Number(t.amount ?? 0),
                campaign: titles.get(t.campaign_id) ?? '',
              })),
            }
          } catch (e) {
            console.warn('[givebutter] falling back to demo data:', (e as Error).message)
          }
        }
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(body))
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return { plugins: [react(), givebutter(env.GIVEBUTTER_API_KEY)] }
})
