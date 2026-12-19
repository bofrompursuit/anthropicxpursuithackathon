import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { getGiving } from './server/giving.js'
import { askPigeon } from './server/pigeon.js'
import { synth } from './server/tts.js'
import { getStatus } from './server/status.js'

// Dev-server twin of api/giving.ts (Vercel). Key stays server-side.
function pigeon(key?: string, gbKey?: string): Plugin {
  return {
    name: 'pigeon-brain',
    configureServer(server) {
      server.middlewares.use('/api/pigeon', async (req, res) => {
        let body = ''
        for await (const c of req) body += c
        res.setHeader('Content-Type', 'application/json')
        try {
          const out = await askPigeon(key, JSON.parse(body || '{}').history ?? [], await getGiving(gbKey))
          res.statusCode = out ? 200 : 503
          res.end(JSON.stringify(out ?? { error: 'pigeon offline' }))
        } catch (e) {
          console.error('[pigeon]', e)
          res.statusCode = 502
          res.end(JSON.stringify({ error: 'pigeon error' }))
        }
      })
    },
  }
}

function tts(key?: string, voice?: string): Plugin {
  return {
    name: 'elevenlabs-tts',
    configureServer(server) {
      server.middlewares.use('/api/tts', async (req, res) => {
        let body = ''
        for await (const c of req) body += c
        const audio = await synth(JSON.parse(body || '{}').text, key, voice).catch(() => null)
        if (!audio) { res.statusCode = 503; return res.end('tts unavailable') }
        res.setHeader('Content-Type', 'audio/mpeg')
        res.end(Buffer.from(audio))
      })
    },
  }
}

function givebutter(key?: string): Plugin {
  return {
    name: 'givebutter-proxy',
    configureServer(server) {
      server.middlewares.use('/api/status', async (_req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(await getStatus(key)))
      })
      server.middlewares.use('/api/giving', async (_req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(await getGiving(key)))
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), givebutter(env.GIVEBUTTER_API_KEY), pigeon(env.ANTHROPIC_API_KEY, env.GIVEBUTTER_API_KEY), tts(env.ELEVENLABS_API_KEY, env.ELEVENLABS_VOICE_ID)],
    optimizeDeps: { exclude: ['@diffusionstudio/vits-web'] },
  }
})
