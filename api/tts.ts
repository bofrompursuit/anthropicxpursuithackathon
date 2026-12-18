import { cors } from '../server/cors.js'
import { synth } from '../server/tts.js'

// Vercel serverless function: POST /api/tts { text } -> audio/mpeg
export default async function handler(req: any, res: any) {
  if (cors(req, res)) return
  if (req.method !== 'POST') return res.status(405).end()
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
  const audio = await synth(body?.text, process.env.ELEVENLABS_API_KEY, process.env.ELEVENLABS_VOICE_ID)
  if (!audio) return res.status(503).json({ error: 'tts unavailable' })
  res.setHeader('Content-Type', 'audio/mpeg')
  res.status(200).send(Buffer.from(audio))
}
