// ElevenLabs text-to-speech, shared by the Vite dev server and the Vercel function.
// The key stays server-side; the browser only ever gets audio.
const DEFAULT_VOICE = 'N2lVS1w4EtoT3dr4eOWO' // "Callum": husky, gruff male

export async function synth(text: string, key?: string, voice?: string): Promise<ArrayBuffer | null> {
  if (!key || !text?.trim()) return null
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice || DEFAULT_VOICE}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: text.slice(0, 400),
      model_id: 'eleven_flash_v2_5',
      voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.75 },
    }),
  })
  if (!r.ok) {
    console.warn('[tts] ElevenLabs', r.status, (await r.text()).slice(0, 200))
    return null
  }
  return r.arrayBuffer()
}
