import { cors } from '../server/cors.js'
import { askPigeon } from '../server/pigeon.js'
import { getGiving } from '../server/giving.js'

// Vercel serverless function: POST /api/pigeon { history: [{role, content}] }
export default async function handler(req: any, res: any) {
  if (cors(req, res)) return
  if (req.method !== 'POST') return res.status(405).end()
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
    const out = await askPigeon(process.env.ANTHROPIC_API_KEY, body?.history ?? [], await getGiving(process.env.GIVEBUTTER_API_KEY))
    if (!out) return res.status(503).json({ error: 'pigeon offline' })
    res.status(200).json(out)
  } catch (e) {
    console.error('[pigeon]', e)
    res.status(502).json({ error: 'pigeon error' })
  }
}
