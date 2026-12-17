import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { getGiving } from './server/giving.js'

// Dev-server twin of api/giving.ts (Vercel). Key stays server-side.
function givebutter(key?: string): Plugin {
  return {
    name: 'givebutter-proxy',
    configureServer(server) {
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
    plugins: [react(), givebutter(env.GIVEBUTTER_API_KEY)],
    optimizeDeps: { exclude: ['@diffusionstudio/vits-web'] },
  }
})
