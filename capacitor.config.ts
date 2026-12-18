import type { CapacitorConfig } from '@capacitor/cli'

// Bundles the static build (dist/) into the iOS app.
// API calls (voice, Claude, Givebutter) go to the live Vercel site via VITE_API_BASE.
const config: CapacitorConfig = {
  appId: 'org.pursuit.pigeonofgenerosity',
  appName: 'Pigeon of Generosity',
  webDir: 'dist',
  ios: { contentInset: 'never', backgroundColor: '#15171b' },
}

export default config
