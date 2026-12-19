import { cors } from '../server/cors.js'
import { getStatus } from '../server/status.js'

// Vercel serverless function: GET /api/status (widget / StandBy data)
export default async function handler(req: any, res: any) {
  if (cors(req, res)) return
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300')
  res.status(200).json(await getStatus(process.env.GIVEBUTTER_API_KEY))
}
