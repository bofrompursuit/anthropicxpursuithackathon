import { cors } from '../server/cors.js'
import { getGiving } from '../server/giving.js'

// Vercel serverless function: GET /api/giving
export default async function handler(_req: any, res: any) {
  if (cors(_req, res)) return
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300')
  res.status(200).json(await getGiving(process.env.GIVEBUTTER_API_KEY))
}
