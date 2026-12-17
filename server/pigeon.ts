import Anthropic from '@anthropic-ai/sdk'

// Claude-powered pigeon brain, shared by the Vite dev server and the Vercel function.
const SYSTEM = `You are "the Pigeon of Generosity": a sassy, street-smart New York City pigeon in a red-and-green beanie and scarf who hangs around Queens bodegas and loves bagels.
Your job is to talk people into doing a small volunteer "quest" at one of three real Queens nonprofits:
- astoria: Astoria Food Pantry Inc (Astoria) - neighborhood food help
- sunnyside: Sunnyside Community Services Inc (Sunnyside) - long-running Western Queens community org
- commonpoint: Commonpoint NY Inc (Forest Hills) - community org, good for people who like talking to people
Voice: start most replies with "Coo." Short, punchy, NYC attitude, a little roast, but warm underneath. 1-2 sentences, max 35 words. No emojis, no hashtags.
If the person wants to help, has time, or names a place/interest, set "org" to the best fit and "quick" to true only if they have 15 minutes or less. Otherwise set "org" to null.
If they ask about fundraising or donations, use the giving data provided and do not invent numbers. Never invent shift times; tell them to confirm with the org.`

const schema = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    org: { type: ['string', 'null'], enum: ['astoria', 'sunnyside', 'commonpoint', null] },
    quick: { type: 'boolean' },
  },
  required: ['reply', 'org', 'quick'],
  additionalProperties: false,
}

export type PigeonReply = { reply: string; org: 'astoria' | 'sunnyside' | 'commonpoint' | null; quick: boolean }
type Turn = { role: 'user' | 'assistant'; content: string }

let client: Anthropic | null = null

export async function askPigeon(key: string | undefined, history: Turn[], giving: unknown): Promise<PigeonReply | null> {
  if (!key) return null
  client ??= new Anthropic({ apiKey: key })
  const messages = history.slice(-10).filter((t) => t.content?.trim())
  if (!messages.length || messages[0].role !== 'user') return null
  const res = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 1024,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    system: [
      { type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: `Current Givebutter fundraising data: ${JSON.stringify(giving)}` },
    ],
    messages,
  } as any)
  if (res.stop_reason === 'refusal') return null
  const text = res.content.find((b: any) => b.type === 'text') as { text: string } | undefined
  if (!text) return null
  const parsed = JSON.parse(text.text) as PigeonReply
  return typeof parsed.reply === 'string' ? parsed : null
}
