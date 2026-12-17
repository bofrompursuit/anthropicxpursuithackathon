import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// Server-side Givebutter proxy: keeps the API key out of the browser.
// With GIVEBUTTER_API_KEY in .env.local it serves live data; without it, demo data.
const DEMO = {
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

// ElevenLabs text-to-speech proxy (free tier works). Key stays server-side.
function tts(key?: string, voice = 'pNInz6obpgDQGcFmaJgB'): Plugin {
  return {
    name: 'elevenlabs-tts',
    configureServer(server) {
      server.middlewares.use('/api/tts', async (req, res) => {
        if (!key) { res.statusCode = 501; return res.end('no key') }
        let body = ''
        for await (const c of req) body += c
        const { text } = JSON.parse(body || '{}')
        const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
          method: 'POST',
          headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
          body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5', voice_settings: { stability: 0.35, similarity_boost: 0.8, style: 0.6 } }),
        })
        if (!r.ok) { res.statusCode = r.status; return res.end(await r.text()) }
        res.setHeader('Content-Type', 'audio/mpeg')
        res.end(Buffer.from(await r.arrayBuffer()))
      })
    },
  }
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
  return { plugins: [react(), givebutter(env.GIVEBUTTER_API_KEY), tts(env.ELEVENLABS_API_KEY, env.ELEVENLABS_VOICE_ID || undefined)] }
})
