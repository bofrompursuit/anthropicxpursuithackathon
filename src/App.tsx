import { useEffect, useRef, useState } from 'react'

type Campaign = { id: number; title: string; raised: number; goal: number; donors: number }
type Gift = { name: string; amount: number; campaign: string }
type Data = { live: boolean; campaigns: Campaign[]; recent: Gift[] }

const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const pct = (c: Campaign) => (c.goal ? Math.min(100, Math.round((c.raised / c.goal) * 100)) : 0)

// Tiny intent matcher: free, offline "NLP" good enough for a demo voice assistant.
function answer(q: string, d: Data): string {
  const s = q.toLowerCase()
  const total = d.campaigns.reduce((a, c) => a + c.raised, 0)
  const donors = d.campaigns.reduce((a, c) => a + c.donors, 0)
  const named = d.campaigns.find((c) => s.includes(c.title.toLowerCase().split(' ')[0].toLowerCase()))
  if (named) return `${named.title} has raised ${usd(named.raised)} of ${usd(named.goal)}. That's ${pct(named)} percent, from ${named.donors} donors.`
  if (/(close|almost|nearest|finish)/.test(s)) {
    const c = [...d.campaigns].sort((a, b) => pct(b) - pct(a))[0]
    return `${c.title} is closest. Just ${usd(Math.max(0, c.goal - c.raised))} to go!`
  }
  if (/(top|biggest|best|most)/.test(s)) {
    const c = [...d.campaigns].sort((a, b) => b.raised - a.raised)[0]
    return `The top campaign is ${c.title}, with ${usd(c.raised)} raised.`
  }
  if (/(recent|latest|who|donor|thank)/.test(s)) {
    if (!d.recent.length) return 'No recent gifts yet. Be the first!'
    const names = d.recent.slice(0, 3).map((g) => `${g.name} with ${usd(g.amount)}`).join(', ')
    return `Coo! A big thank you to ${names}. Generosity is in the air!`
  }
  if (/(how much|total|raised|money)/.test(s)) return `Together we've raised ${usd(total)} from ${donors} donors across ${d.campaigns.length} campaigns.`
  if (/(hello|hi|hey|who are you)/.test(s)) return "Coo coo! I'm Pip, the Pigeon of Generosity. Ask me how much we've raised, who gave recently, or which campaign is closest to its goal."
  return "Coo? I didn't catch that. Try: how much have we raised, who gave recently, or which campaign is closest."
}

const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

export default function App() {
  const [data, setData] = useState<Data | null>(null)
  const [bubble, setBubble] = useState("Coo coo! Tap the mic and ask me about our giving.")
  const [listening, setListening] = useState(false)
  const [talking, setTalking] = useState(false)
  const [text, setText] = useState('')
  const rec = useRef<any>(null)

  useEffect(() => {
    fetch('/api/giving').then((r) => r.json()).then(setData)
  }, [])

  const say = (msg: string) => {
    setBubble(msg)
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(msg)
    u.pitch = 1.4
    u.rate = 1.05
    u.onstart = () => setTalking(true)
    u.onend = () => setTalking(false)
    speechSynthesis.speak(u)
  }

  const ask = (q: string) => data && q.trim() && say(answer(q, data))

  const listen = () => {
    if (!SR) return say("Your browser can't hear me. Try Chrome, or type your question below.")
    if (listening) return rec.current?.stop()
    const r = new SR()
    r.lang = 'en-US'
    r.onresult = (e: any) => {
      const q = e.results[0][0].transcript
      setText(q)
      ask(q)
    }
    r.onend = () => setListening(false)
    rec.current = r
    setListening(true)
    r.start()
  }

  const total = data?.campaigns.reduce((a, c) => a + c.raised, 0) ?? 0

  return (
    <main>
      <header>
        <h1>Pigeon of Generosity</h1>
        {data && <span className={`badge ${data.live ? 'live' : ''}`}>{data.live ? '● Live from Givebutter' : 'Demo data'}</span>}
      </header>

      <section className="hero">
        <div className={`pigeon ${talking ? 'talking' : ''}`} aria-hidden>🕊️</div>
        <div className="bubble" aria-live="polite">{bubble}</div>
        <div className="controls">
          <button className={`mic ${listening ? 'on' : ''}`} onClick={listen}>{listening ? 'Listening…' : '🎤 Ask Pip'}</button>
          <form onSubmit={(e) => { e.preventDefault(); ask(text) }}>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="…or type: how much have we raised?" />
          </form>
        </div>
        <div className="chips">
          {['How much have we raised?', 'Who gave recently?', 'Which campaign is closest?'].map((q) => (
            <button key={q} onClick={() => { setText(q); ask(q) }}>{q}</button>
          ))}
        </div>
      </section>

      {data && (
        <>
          <p className="total"><strong>{usd(total)}</strong> raised together</p>
          <section className="grid">
            {data.campaigns.map((c) => (
              <article key={c.id} className="card" onClick={() => ask(c.title)}>
                <h3>{c.title}</h3>
                <div className="bar"><span style={{ width: `${pct(c)}%` }} /></div>
                <p>{usd(c.raised)} of {usd(c.goal)} · {pct(c)}%</p>
                <small>{c.donors} donors · tap to hear</small>
              </article>
            ))}
          </section>
          <section className="feed">
            <h2>Recent flock 🪶</h2>
            {data.recent.map((g, i) => (
              <div key={i} className="gift"><span>{g.name}</span><span>{usd(g.amount)}</span><small>{g.campaign}</small></div>
            ))}
          </section>
        </>
      )}
    </main>
  )
}
