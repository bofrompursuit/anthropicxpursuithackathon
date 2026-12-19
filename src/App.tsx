// Rebuilt from the published Figma Make prototype (growth-book-81073387.figma.site),
// plus: the pigeon talks (Web Speech API) and a Givebutter fundraising panel.
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'

type OrgKey = 'astoria' | 'sunnyside' | 'commonpoint'
type Quest = { id: string; title: string; org: OrgKey; minutes: number; take: string; task?: string }
type Msg = { id: string; kind: 'pigeon' | 'user'; text: string } | { id: string; kind: 'quest'; quest: Quest }
type Checkin = { id: string; who: string; hrs: number; org: OrgKey; when: string }
type Campaign = { id: number; title: string; raised: number; goal: number; donors: number }
type Gift = { name: string; amount: number; campaign: string }
type Giving = { live: boolean; campaigns: Campaign[]; recent: Gift[] }

const ORGS: Record<OrgKey, { name: string; ein: string; city: string; status: 'Live' | 'Cached'; take: string }> = {
  astoria: { name: 'Astoria Food Pantry Inc', ein: '86-2548475', city: 'Astoria, NY', status: 'Live', take: 'Neighborhood food help. Show up when you say you will.' },
  sunnyside: { name: 'Sunnyside Community Services Inc', ein: '51-0189327', city: 'Sunnyside, NY', status: 'Live', take: "Western Queens community org that's been around. Ask where they need hands." },
  commonpoint: { name: 'Commonpoint NY Inc', ein: '11-3071518', city: 'Forest Hills, NY', status: 'Cached', take: 'Queens community org. Tell them you like talking to people and ask where that helps.' },
}
const ORG_KEYS: OrgKey[] = ['astoria', 'sunnyside', 'commonpoint']
const LEVELS = ['Suspect', 'Stepping Up', 'Fresh Kicks', 'Bodega Boss']
const PIGEON_IMGS = ['/pigeon/pigeon-suspect.png', '/pigeon/pigeon-stepping-up.png', '/pigeon/pigeon-fresh-kicks.png', '/pigeon/pigeon-bodega-boss.png']
const PIGEON_ALTS = [
  'The pigeon, in a red and green beanie and scarf, eyes you suspiciously next to a half-eaten bagel',
  'The pigeon stands a little taller, still unimpressed',
  'The pigeon gives a reluctant thumbs up',
  'The pigeon wears a gold crown and holds up a bagel',
]
const GOAL = 50
const BG = '/bg/street-bg-v2.jpg'
// Empty on the web (same origin); the iOS app build points this at the live site.
const API = import.meta.env.VITE_API_BASE ?? ''
let seq = 0
const uid = (p: string) => `${p}-${++seq}`
const QUESTS: Record<OrgKey, [string, number]> = {
  astoria: ['Saturday Pantry Recon', 120],
  sunnyside: ['Sunnyside Hands Check', 60],
  commonpoint: ['People-Person Patrol', 90],
}
const quest = (org: OrgKey): Quest => ({ id: uid('q'), title: QUESTS[org][0], org, minutes: QUESTS[org][1], take: ORGS[org].take })
const softQuest = (org: OrgKey): Quest => ({ id: uid('q'), title: 'Soft Launch Recon', org, minutes: 15, take: ORGS[org].take, task: 'Bookmark them and email one question about volunteering.' })
const propublica = (ein: string) => `https://projects.propublica.org/nonprofits/organizations/${ein.replace('-', '')}`
const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

function useReducedMotion() {
  const [r, setR] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => setR(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return r
}

function useTween(target: number, reduced: boolean, ms = 1100) {
  const [v, setV] = useState(target)
  const cur = useRef(target)
  useEffect(() => {
    if (reduced) { cur.current = target; setV(target); return }
    const from = cur.current, t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 3, x = from + (target - from) * e
      cur.current = x; setV(x)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, reduced, ms])
  return v
}

function nextSaturday() {
  const d = new Date()
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7))
  return d
}
const ymd = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`

function downloadIcs(q: Quest) {
  const o = ORGS[q.org], start = nextSaturday(), end = new Date(start)
  end.setDate(end.getDate() + 1)
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pigeon of Generosity//EN', 'BEGIN:VEVENT',
    `UID:${q.id}-${Date.now()}@pigeon-of-generosity`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
    `DTSTART;VALUE=DATE:${ymd(start)}`, `DTEND;VALUE=DATE:${ymd(end)}`,
    `SUMMARY:${q.title} - ${o.name}`,
    `DESCRIPTION:${q.minutes} min volunteer quest. ${o.name} (EIN ${o.ein}). Source: ProPublica. Confirm shift times with the org before you go.`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${q.title.replace(/\s+/g, '-').toLowerCase()}.ics`
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function openEmail(q: Quest) {
  const o = ORGS[q.org]
  const body = encodeURIComponent(`Hi ${o.name} team,\n\nI'd like to volunteer with you. Where could you use an extra pair of hands, and how do I sign up?\n\nThanks!`)
  window.open(`mailto:?subject=Volunteering%20question&body=${body}`, '_blank', 'noopener')
}

/* ---------- Voice: free, built into the browser ---------- */
const SpeechRec: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'))
  return vs.find((v) => /Reed \(English \(US|Rocko \(English \(US|Eddy \(English \(US|Google US English|Alex|Daniel/.test(v.name)) ?? vs[0]
}
// Free neural voice (Piper "Ryan", runs in the browser, no API key).
// The free browser voice covers the few seconds while the model downloads.
const NEURAL_VOICE = 'en_US-ryan-medium'
let audio: HTMLAudioElement | null = null
let neural: typeof import('@diffusionstudio/vits-web') | null = null
let neuralLoading: Promise<void> | null = null
let speakSeq = 0
export function warmVoice() {
  neuralLoading ??= import('@diffusionstudio/vits-web')
    .then(async (m) => { await m.download(NEURAL_VOICE); neural = m })
    .catch((e) => console.warn('[voice] neural voice unavailable, using browser voice', e))
  return neuralLoading
}
function stopSpeaking() { speakSeq++; audio?.pause(); window.speechSynthesis?.cancel() }
// Spell lines the way a Queens pigeon says them, so any voice leans into the accent.
const QUEENS: [RegExp, string][] = [
  [/\btalker\b/gi, 'tawkah'], [/\btalking\b/gi, 'tawkin'], [/\btalk\b/gi, 'tawk'],
  [/\bcoffee\b/gi, 'cawfee'], [/\bdog\b/gi, 'dawg'], [/\bover\b/gi, 'ovah'], [/\bhere\b/gi, 'heah'],
  [/\bgoing to\b/gi, 'gonna'], [/\bsomething\b/gi, 'somethin'], [/\bnothing\b/gi, 'nothin'],
  [/\bsidewalk\b/gi, 'sidewawk'], [/\bbetter\b/gi, 'bettah'], [/\bnever\b/gi, 'nevah'], [/\bafter\b/gi, 'aftah'],
  [/\bYou\b/g, 'Ya'], [/\byou\b/g, 'ya'], [/\byour\b/gi, 'ya'],
]
function nyc(text: string) {
  let t = text.replace(/^Coo[.!?]?\s*/, 'Coo... ')
  for (const [re, s] of QUEENS) t = t.replace(re, s)
  return t
}
function browserSpeak(text: string) {
  if (!('speechSynthesis' in window)) return
  const u = new SpeechSynthesisUtterance(text)
  const v = pickVoice()
  if (v) u.voice = v
  u.pitch = 0.8
  u.rate = 1.1
  speechSynthesis.speak(u)
}
let cloudVoice = true // ElevenLabs via /api/tts; off only if the server says it's unavailable
// One reusable <audio> element, unlocked on the first tap, so iOS lets later lines play.
const player = typeof Audio !== 'undefined' ? new Audio() : null
if (player) { player.preload = 'auto'; (player as any).playsInline = true }
export function unlockAudio() {
  if (!player) return
  player.src = 'data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQxAADB8AhSmxhIIEVCSiJrDCQBTcu3UrAIwUdkRgQbFAZC1CQEwTJ9mjRvBA4UOLD8nKVOWfh+UlK3z/177OXrfOdKl7pyn3Xf//WreyTRUoAWgBgkOAGbZHBgG1OF6zM82DWbZaUmMBptgQhGjsyYqc9ae9XFz280948NMBWInljyzsNRFLPWdnZGWrddDsjK1unuSrVN9jJsK8KuQtQCtMBjCEtImISdNKJOopIpBFpNSMbIHCSRpRR5iakjTiyzLhchUUBwCgyKiweBv/7UsQbg8isVNoMPMjAAAA0gAAABEVFGmgqK////9bP/6XCykxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq'
  player.play().catch(() => {})
}
async function speak(text: string) {
  stopSpeaking()
  const my = speakSeq
  const line = nyc(text)
  if (cloudVoice && player) {
    try {
      const r = await fetch(`${API}/api/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: line }) })
      if (my !== speakSeq) return
      if (r.ok) {
        const blob = await r.blob()
        if (my !== speakSeq) return
        player.src = URL.createObjectURL(blob)
        audio = player
        await player.play()
        return
      }
      if (r.status === 503) cloudVoice = false
    } catch (e) { console.warn('[voice] ElevenLabs playback failed, using backup voice', e) }
  }
  if (neural) {
    try {
      const wav = await neural.predict({ text: line, voiceId: NEURAL_VOICE })
      if (my !== speakSeq) return
      audio = new Audio(URL.createObjectURL(wav))
      audio.playbackRate = 1.08
      await audio.play()
      return
    } catch (e) { console.warn('[voice]', e) }
  }
  browserSpeak(line)
}

/* ---------- UI pieces ---------- */
function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1.5 py-1" aria-label="Pigeon is typing">
      {[0, 1, 2].map((i) => <span key={i} className="typing-dot size-2.5 rounded-full bg-ink" style={{ animationDelay: `${i * 0.15}s` }} />)}
    </span>
  )
}

function RespectMeter({ level }: { level: number }) {
  return (
    <div className="glass comic flex flex-col gap-2 px-4 py-3" aria-label={`Pigeon respect: ${LEVELS[level]}`}>
      <p className="font-display text-[17px] font-semibold tracking-wide uppercase">Pigeon respect: <span className="text-scarf-red">{LEVELS[level]}</span></p>
      <ol className="flex gap-1.5">
        {LEVELS.map((l, i) => (
          <li key={l} aria-current={i === level ? 'step' : undefined}
            className={`rounded-full border-2 border-ink px-2.5 py-0.5 text-[13px] font-extrabold tracking-wide whitespace-nowrap uppercase transition-colors duration-300 ${i === level ? 'bg-taxi text-ink' : i < level ? 'bg-ink/80 text-white' : 'bg-white/70 text-ink/55'}`}>{l}</li>
        ))}
      </ol>
    </div>
  )
}

function Bubble({ text, typing, tail }: { text: string; typing: boolean; tail: 'left' | 'center' }) {
  return (
    <div className="relative">
      <div className="comic relative rounded-[22px] bg-white px-5 py-4 text-[19px] leading-snug font-bold" role="status" aria-live="polite">
        {typing ? <TypingDots /> : <p key={text} className="anim-pop-in">{text}</p>}
      </div>
      <svg className={`absolute top-full -mt-[3px] ${tail === 'left' ? 'left-9' : 'left-1/2 -translate-x-1/2'}`} width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <path d={tail === 'left' ? 'M2 1 L30 1 L8 32 Z' : 'M2 1 L32 1 L17 30 Z'} fill="white" stroke="#15171b" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="4" y="0" width={tail === 'left' ? 24 : 26} height="2.6" fill="white" />
      </svg>
    </div>
  )
}

function Pigeon({ level, reduced }: { level: number; reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (!reduced) ref.current?.animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(-12px)', offset: 0.45 }, { transform: 'translateY(0)' }],
      { duration: 380, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)' })
  }, [level, reduced])
  return (
    <div className="absolute inset-0">
      <div aria-hidden="true" className="absolute left-[30%] h-[6%] w-[40%] rounded-[50%] bg-black/45 blur-[6px]" style={{ top: '87.5%' }} />
      <div ref={ref} className="absolute inset-0">
        {PIGEON_IMGS.map((src, i) => (
          <img key={src} src={src} alt={i === level ? PIGEON_ALTS[i] : ''} aria-hidden={i !== level || undefined} draggable={false}
            className="absolute inset-0 size-full object-contain transition-opacity duration-200 ease-out select-none" style={{ opacity: +(i === level) }} />
        ))}
      </div>
    </div>
  )
}

function Bagel({ size = 0.45 }: { size?: number }) {
  return <div aria-hidden="true" style={{ width: 230 * size, height: 135 * size, backgroundImage: `url(${PIGEON_IMGS[0]})`, backgroundSize: `${1024 * size}px ${1024 * size}px`, backgroundPosition: `${-650 * size}px ${-830 * size}px` }} />
}

function Feathers() {
  const colors = ['#FFFDF7', '#A9B1BA', '#7C8590', '#F5C518', '#D2382F', '#2E8B57']
  const [fs] = useState(() => Array.from({ length: 42 }, (_, i) => ({
    i, left: Math.random() * 100, delay: Math.random() * 0.6, dur: 2 + Math.random() * 1.3,
    sway: (Math.random() * 80 - 40).toFixed(0), r0: Math.random() * 360, scale: 0.7 + Math.random() * 0.7, color: colors[i % colors.length],
  })))
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden="true">
      {fs.map((f) => (
        <svg key={f.i} className="feather absolute top-0" width={16 * f.scale} height={40 * f.scale} viewBox="0 0 16 40"
          style={{ left: `${f.left}%`, '--delay': `${f.delay}s`, '--dur': `${f.dur}s`, '--sway': `${f.sway}px`, '--r0': `${f.r0}deg`, '--r1': `${f.r0 + 120}deg`, '--r2': `${f.r0 + 260}deg` } as React.CSSProperties}>
          <path d="M8 1 C15 9 15 25 8 35 C1 25 1 9 8 1 Z" fill={f.color} stroke="#15171b" strokeWidth="1.4" />
          <path d="M8 4 L8 39" stroke="#15171b" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      ))}
    </div>
  )
}

function Btn({ children, onClick, variant = 'yellow', className = '', type = 'button', disabled }: {
  children: ReactNode; onClick?: () => void; variant?: 'yellow' | 'white' | 'ink'; className?: string; type?: 'button' | 'submit'; disabled?: boolean
}) {
  const v = { yellow: 'bg-taxi text-ink', white: 'bg-white text-ink', ink: 'bg-ink text-white' }[variant]
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`comic inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-[17px] font-semibold transition-transform duration-100 hover:-translate-y-0.5 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${v} ${className}`}>
      {children}
    </button>
  )
}

const CalIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="round" /></svg>
const MailIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" strokeLinejoin="round" /></svg>

function QuestCard({ quest: q, onCommit, onCalendar, onEmail }: { quest: Quest; onCommit: () => void; onCalendar: () => void; onEmail: () => void }) {
  const o = ORGS[q.org]
  return (
    <article className="glass comic anim-slide-in w-full p-5">
      <div className="mb-1 flex items-start justify-between gap-3">
        <p className="font-display text-[14px] font-semibold tracking-[0.12em] text-scarf-green uppercase">Volunteer quest</p>
        <a href={propublica(o.ein)} target="_blank" rel="noreferrer" className="shrink-0 rounded-full border-2 border-ink bg-white px-2.5 py-0.5 text-[13px] font-extrabold tracking-wide uppercase hover:bg-taxi">Source: ProPublica</a>
      </div>
      <h3 className="font-display text-[26px] leading-tight font-bold">{q.title}</h3>
      <p className="mt-1 text-[18px] font-bold">{o.name} <span className="text-ink/50">·</span> EIN {o.ein}</p>
      <p className="text-[18px] text-ink/75">Registered nonprofit in {o.city}</p>
      {q.task && <p className="mt-2 text-[18px] font-bold">{q.task}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full border-2 border-ink bg-taxi px-3 py-0.5 text-[16px] font-extrabold">{q.minutes} min</span>
        <span className="rounded-full border-2 border-ink bg-white px-3 py-0.5 text-[16px] font-extrabold">$0</span>
      </div>
      <p className="mt-2 text-[16px] text-ink/70 italic">Confirm shift times with the org before you go.</p>
      <div className="mt-3 -rotate-[0.8deg] border-2 border-ink bg-[#FFE66B] px-4 py-3 text-[18px] leading-snug font-bold shadow-[3px_3px_0_#15171b]" style={{ borderRadius: '4px 4px 14px 4px' }}>
        <span className="font-display tracking-wide text-scarf-red">PIGEON TAKE:</span> {q.take}
      </div>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Btn variant="ink" onClick={onCommit}>I'll do this</Btn>
        <Btn onClick={onCalendar}><CalIcon /> Grab Calendar Invite (.ics)</Btn>
        <Btn variant="white" onClick={onEmail}><MailIcon /> Email them</Btn>
      </div>
    </article>
  )
}

function Ring({ value }: { value: number }) {
  const c = 2 * Math.PI * 52, p = Math.min(1, value / GOAL)
  return (
    <svg width="132" height="132" viewBox="0 0 132 132" className="shrink-0" aria-hidden="true">
      <circle cx="66" cy="66" r={52} fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth="14" />
      <circle cx="66" cy="66" r={52} fill="none" stroke="#F5C518" strokeWidth="14" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform="rotate(-90 66 66)" />
      <text x="66" y="66" textAnchor="middle" fill="white" fontFamily="Fredoka" fontWeight="700" fontSize="34">{Math.round(value)}</text>
      <text x="66" y="88" textAnchor="middle" fill="rgb(255 255 255 / 0.7)" fontFamily="Nunito" fontWeight="700" fontSize="14">of {GOAL} hrs</text>
    </svg>
  )
}

const SectionTitle = ({ children }: { children: ReactNode }) => <h2 className="mb-3 font-display text-[15px] font-semibold tracking-[0.14em] text-taxi uppercase">{children}</h2>

function GivebutterPanel({ giving }: { giving: Giving | null }) {
  if (!giving) return null
  const total = giving.campaigns.reduce((a, c) => a + c.raised, 0)
  return (
    <section>
      <SectionTitle>Givebutter fundraising <span className={`gb-badge ${giving.live ? 'live' : ''}`}>{giving.live ? '● Live' : 'Demo'}</span></SectionTitle>
      <p className="font-display text-[22px] leading-tight font-semibold">{usd(total)} raised</p>
      <p className="mt-1 mb-3 text-[15px] text-white/65">Dollars and hours, same crew.</p>
      {giving.campaigns.map((c) => (
        <div key={c.id}>
          <div className="gb-row"><span className="font-bold">{c.title}</span><span className="font-display font-semibold text-taxi tabular-nums">{usd(c.raised)}</span></div>
          <div className="gb-bar"><div style={{ width: `${c.goal ? Math.min(100, (c.raised / c.goal) * 100) : 0}%` }} /></div>
        </div>
      ))}
      {giving.recent.slice(0, 3).map((g, i) => (
        <p key={i} className="text-[15px] text-white/75">🪶 <span className="font-bold text-white">{g.name}</span> gave {usd(g.amount)}</p>
      ))}
    </section>
  )
}

function MissionBoard({ hours, total, checkins, giving }: { hours: Record<OrgKey, number>; total: number; checkins: Checkin[]; giving: Giving | null }) {
  const max = Math.max(8, ...Object.values(hours))
  return (
    <aside className="scroll-thin flex flex-col gap-7 border-t-[3px] border-ink bg-asphalt p-6 text-white lg:h-full lg:w-[30%] lg:overflow-y-auto lg:border-t-0 lg:border-l-[3px]">
      <div>
        <p className="font-display text-[26px] leading-none font-bold">Mission Board</p>
        <div className="mt-4 flex items-center gap-5">
          <Ring value={total} />
          <div>
            <p className="font-display text-[22px] leading-tight font-semibold">{Math.round(total)} of {GOAL} hrs</p>
            <p className="mt-1 text-[18px] text-white/75">Queens Challenge, logged by the crew so far.</p>
          </div>
        </div>
      </div>
      <section>
        <SectionTitle>Hours by org</SectionTitle>
        <ul className="flex flex-col gap-3.5">
          {ORG_KEYS.map((k) => (
            <li key={k}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[18px]">
                <span className="font-bold">{ORGS[k].name}</span>
                <span className="font-display font-semibold text-taxi tabular-nums">{hours[k]}h</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-white/12">
                <div className="h-full rounded-full bg-taxi transition-[width] duration-[1100ms] ease-out" style={{ width: `${(hours[k] / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
      <GivebutterPanel giving={giving} />
      <section>
        <SectionTitle>ProPublica intel</SectionTitle>
        <ul className="flex flex-col gap-2.5">
          {ORG_KEYS.map((k) => {
            const o = ORGS[k], live = o.status === 'Live'
            return (
              <li key={k}>
                <a href={propublica(o.ein)} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 rounded-xl border-2 border-white/15 bg-white/[0.06] px-4 py-2.5 transition-colors hover:border-taxi">
                  <span className="min-w-0">
                    <span className="block truncate text-[18px] font-bold">{o.name}</span>
                    <span className="block text-[15px] text-white/65 tabular-nums">EIN {o.ein}</span>
                  </span>
                  <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-extrabold tracking-wide uppercase ${live ? 'bg-scarf-green text-white' : 'bg-white/15 text-white/80'}`}>
                    <span className={`size-2 rounded-full ${live ? 'bg-white' : 'bg-white/60'}`} />{o.status}
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      </section>
      <section>
        <SectionTitle>Recent check-ins</SectionTitle>
        <ul className="flex flex-col">
          {checkins.map((c, i) => (
            <li key={c.id} className={`flex gap-3 border-white/10 py-3 ${i ? 'border-t' : ''} ${c.when === 'just now' ? 'anim-slide-in' : ''}`}>
              <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-taxi font-display text-[14px] font-bold text-ink">
                {c.who.split(' ').filter((w) => w !== 'Team').map((w) => w[0]).join('').slice(0, 2)}
              </span>
              <p className="text-[18px] leading-snug">
                <span className="font-bold">{c.who}</span> · {c.hrs} {c.hrs === 1 ? 'hr' : 'hrs'} · {ORGS[c.org].name} · <span className={c.when === 'just now' ? 'font-bold text-taxi' : 'text-white/60'}>{c.when}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  )
}

function LogHours({ onClose, onSubmit }: { onClose: () => void; onSubmit: (v: { team: string; mode: string; org: OrgKey; hours: number }) => void }) {
  const [team, setTeam] = useState('Team Queens Tech')
  const [mode, setMode] = useState('Group')
  const [org, setOrg] = useState<OrgKey>('astoria')
  const [hours, setHours] = useState(2)
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    ref.current?.focus()
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const label = 'mb-1.5 block font-display text-[15px] font-semibold tracking-wide uppercase'
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/55 p-4" onMouseDown={onClose}>
      <form role="dialog" aria-modal="true" aria-labelledby="log-title" onMouseDown={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSubmit({ team: team.trim() || 'Anonymous pigeon fan', mode, org, hours }) }}
        className="comic anim-slide-in w-full max-w-[460px] rounded-2xl bg-card p-6">
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 id="log-title" className="font-display text-[28px] leading-tight font-bold">Log hours</h2>
            <p className="text-[18px] text-ink/70">The pigeon is watching. Be honest.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 cursor-pointer place-items-center rounded-full border-2 border-ink bg-white text-[22px] leading-none hover:bg-taxi">×</button>
        </div>
        <label className="mb-4 block">
          <span className={label}>Team name</span>
          <input ref={ref} value={team} onChange={(e) => setTeam(e.target.value)} className="w-full rounded-xl border-2 border-ink bg-white px-4 py-2.5 text-[18px] font-semibold" />
        </label>
        <div className="mb-4">
          <span className={label} id="mode-label">Who showed up</span>
          <div role="radiogroup" aria-labelledby="mode-label" className="grid grid-cols-2 rounded-xl border-2 border-ink bg-white p-1">
            {['Solo', 'Group'].map((m) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
                className={`cursor-pointer rounded-lg py-2 font-display text-[17px] font-semibold transition-colors ${mode === m ? 'bg-ink text-white' : 'text-ink/70 hover:bg-ink/5'}`}>{m}</button>
            ))}
          </div>
        </div>
        <label className="mb-4 block">
          <span className={label}>Org</span>
          <select value={org} onChange={(e) => setOrg(e.target.value as OrgKey)} className="w-full cursor-pointer rounded-xl border-2 border-ink bg-white px-4 py-2.5 text-[18px] font-semibold">
            {ORG_KEYS.map((k) => <option key={k} value={k}>{ORGS[k].name}</option>)}
          </select>
        </label>
        <div className="mb-6">
          <span className={label} id="hours-label">Hours</span>
          <div className="flex items-center gap-3" role="group" aria-labelledby="hours-label">
            <button type="button" aria-label="Fewer hours" onClick={() => setHours((h) => Math.max(1, h - 1))} className="comic grid size-11 cursor-pointer place-items-center rounded-xl bg-white font-display text-[24px] font-bold">−</button>
            <output aria-live="polite" className="w-14 text-center font-display text-[30px] font-bold tabular-nums">{hours}</output>
            <button type="button" aria-label="More hours" onClick={() => setHours((h) => Math.min(12, h + 1))} className="comic grid size-11 cursor-pointer place-items-center rounded-xl bg-white font-display text-[24px] font-bold">+</button>
          </div>
        </div>
        <Btn type="submit" className="w-full py-3 text-[19px]">Submit</Btn>
      </form>
    </div>
  )
}

function Splash({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="splash-backdrop" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Welcome" className="comic anim-slide-in splash-card" onMouseDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="splash-x">×</button>
        <img src="/assets/nyc-pigeon.jpeg" alt="A pigeon in a Yankees cap and Timberland boots leaning on a wall. NYC pigeons are built different. Chirping ya heard." />
        <Btn onClick={onClose} className="w-full py-3 text-[19px]">Let's get to work</Btn>
      </div>
    </div>
  )
}

/* ---------- App ---------- */
const CHIPS = ['Put me to work', 'I like talking to people', 'Keep it local', "I've only got 15 minutes", 'Show me another org', 'Reroll', 'Toss Bagel', "Who's donating?"]
const BUILDERS = ['Jillian Krebsbach', 'Eric Liu', 'Anastasiya Glegg', 'Kamal Mohamed', 'Bo Moldenhauer']
const GREETING = 'Coo. Saw you eyeing that half-eaten bagel. Respect. Now do something nice before I judge your sneakers.'
type Turn = { user?: string; reply: string; quest?: Quest; level?: number; delay?: number }

function givingReply(g: Giving | null) {
  if (!g || !g.campaigns.length) return "Coo. Fundraising data's stuck in traffic. Try again in a sec."
  const total = g.campaigns.reduce((a, c) => a + c.raised, 0)
  const top = [...g.campaigns].sort((a, b) => b.raised - a.raised)[0]
  const names = g.recent.slice(0, 2).map((r) => r.name).join(' and ')
  return `Coo. The crew raised ${usd(total)} on Givebutter. ${top.title} is leading at ${usd(top.raised)}.${names ? ` Shout out to ${names}. Real ones.` : ''}`
}

export default function App() {
  const reduced = useReducedMotion()
  const [level, setLevel] = useState(0)
  const [msgs, setMsgs] = useState<Msg[]>([{ id: uid('m'), kind: 'pigeon', text: GREETING }])
  const [typing, setTyping] = useState(false)
  const [hours, setHours] = useState<Record<OrgKey, number>>({ astoria: 2, sunnyside: 1, commonpoint: 3 })
  const [checkins, setCheckins] = useState<Checkin[]>([
    { id: 'c1', who: 'Team Queens Tech', hrs: 3, org: 'commonpoint', when: '2 days ago' },
    { id: 'c2', who: 'Team Queens Tech', hrs: 2, org: 'astoria', when: '4 days ago' },
    { id: 'c3', who: 'Team Queens Tech', hrs: 1, org: 'sunnyside', when: 'last week' },
  ])
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [confetti, setConfetti] = useState(0)
  const [bagel, setBagel] = useState(0)
  const [input, setInput] = useState('')
  const [voiceOn, setVoiceOn] = useState(true)
  const [splash, setSplash] = useState(true)
  const [sessionHours, setSessionHours] = useState(0)
  const [listening, setListening] = useState(false)
  const [giving, setGiving] = useState<Giving | null>(null)
  const lastOrg = useRef<OrgKey>('astoria')
  const timers = useRef<number[]>([])
  const scroller = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [narrowInput, setNarrowInput] = useState(false)
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setNarrowInput(el.clientWidth < 340))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const recRef = useRef<any>(null)
  const voiceRef = useRef(voiceOn)
  voiceRef.current = voiceOn

  const totalHours = hours.astoria + hours.sunnyside + hours.commonpoint
  const tweened = useTween(totalHours, reduced)

  useEffect(() => { fetch(`${API}/api/giving`).then((r) => r.json()).then(setGiving).catch(() => {}) }, [])

  // Quick actions: PWA manifest shortcuts (?action=...) and iOS home-screen long-press (native calls window.pigeonAction).
  const actionRef = useRef<(a: string, tries?: number) => void>(() => {})
  actionRef.current = (a, tries = 0) => {
    setSplash(false)
    if (a === 'log') setLogOpen(true)
    else if (a === 'work') chip('Put me to work')
    else if (a === 'donate') {
      if (!giving && tries < 10) { window.setTimeout(() => actionRef.current(a, tries + 1), 400); return }
      chip("Who's donating?")
    } else if (a === 'board') document.querySelector('aside')?.scrollIntoView({ behavior: 'smooth' })
  }
  useEffect(() => {
    const w = window as any
    w.pigeonAction = (a: string) => actionRef.current(a)
    const pending = new URLSearchParams(location.search).get('action') || w.__pigeonAction
    if (pending) {
      w.__pigeonAction = undefined
      window.history.replaceState(null, '', location.pathname)
      window.setTimeout(() => actionRef.current(pending), 300)
    }
  }, [])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => { speechSynthesis?.getVoices(); warmVoice() }, [])
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }

  const lastPigeon = [...msgs].reverse().find((m) => m.kind === 'pigeon') as { id: string; text: string } | undefined
  const history = msgs.filter((m) => m.id !== lastPigeon?.id)
  const bubbleText = lastPigeon?.text ?? GREETING

  // The pigeon talks: speak every new pigeon line.
  const spokenId = useRef<string | null>(null)
  useEffect(() => {
    if (lastPigeon && lastPigeon.id !== spokenId.current) {
      const isFirst = spokenId.current === null
      spokenId.current = lastPigeon.id
      if (!isFirst && voiceRef.current) speak(lastPigeon.text)
    }
  }, [lastPigeon])

  // New message: scroll to the bottom, unless the newest card is taller than the feed;
  // then align its top so the heading is never cut off.
  useEffect(() => {
    const el = scroller.current
    const last = el?.firstElementChild?.lastElementChild as HTMLElement | null | undefined
    if (!el) return
    const tall = last && last.offsetHeight > el.clientHeight - 16
    const top = tall ? last!.offsetTop - 8 : el.scrollHeight
    requestAnimationFrame(() => el.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' }))
  }, [history.length, reduced])

  const bumpLevel = (l: number) => setLevel((c) => Math.max(c, l))
  const showToast = useCallback((text: string) => {
    const id = Date.now()
    setToast({ id, text })
    window.setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 2600)
  }, [])

  const turn = (t: Turn) => {
    if (t.user) setMsgs((m) => [...m, { id: uid('m'), kind: 'user', text: t.user! }])
    setTyping(true)
    later(() => {
      setTyping(false)
      setMsgs((m) => [...m, { id: uid('m'), kind: 'pigeon', text: t.reply }, ...(t.quest ? [{ id: uid('m'), kind: 'quest' as const, quest: t.quest }] : [])])
      if (t.quest) lastOrg.current = t.quest.org
      if (t.level !== undefined) bumpLevel(t.level)
    }, t.delay ?? 1000)
  }

  const chip = (c: string) => {
    if (typing) return
    switch (c) {
      case 'Put me to work': return turn({ user: 'I have 2 hours Saturday in Astoria', reply: 'Coo. Two free hours on a Saturday? Look at you.', quest: quest('astoria') })
      case 'I like talking to people': return turn({ user: c, reply: 'Coo. A talker. I respect a bird with opinions. Go use that mouth for good.', quest: quest('commonpoint') })
      case 'Keep it local': return turn({ user: c, reply: 'Coo. Stay in the neighborhood. I never leave my block either.', quest: quest('sunnyside') })
      case "I've only got 15 minutes": return turn({ user: c, reply: "Coo. Fifteen minutes. That's one pigeon lunch. Doable.", quest: softQuest('astoria') })
      case 'Show me another org': {
        const next = ORG_KEYS[(ORG_KEYS.indexOf(lastOrg.current) + 1) % ORG_KEYS.length]
        return turn({ user: c, reply: 'Coo. Picky. Fine. Try these folks.', quest: quest(next) })
      }
      case 'Reroll': return turn({ user: c, reply: "Coo? Too ambitious? Fine, here's the soft launch.", quest: softQuest(lastOrg.current) })
      case "Who's donating?": return turn({ user: c, reply: givingReply(giving) })
      case 'Toss Bagel': {
        setMsgs((m) => [...m, { id: uid('m'), kind: 'user', text: 'Toss Bagel' }])
        if (!reduced) setBagel((b) => b + 1)
        const org = ORG_KEYS[Math.floor(Math.random() * ORG_KEYS.length)]
        setTyping(true)
        later(() => { setTyping(false); setMsgs((m) => [...m, { id: uid('m'), kind: 'pigeon', text: 'Coo! Sesame? Real New Yorker move.' }]) }, 1100)
        later(() => { const q = quest(org); lastOrg.current = org; setMsgs((m) => [...m, { id: uid('m'), kind: 'quest', quest: q }]) }, 1900)
        later(() => setBagel(0), 2000)
      }
    }
  }

  // Scripted replies: instant, offline fallback when Claude is unavailable.
  const scripted = (t: string): Turn => {
    const s = t.toLowerCase()
    if (/donat|raised|money|fundrais|givebutter|dollar/.test(s)) return { user: t, reply: givingReply(giving) }
    if (s.includes('sunnyside') || s.includes('local')) return { user: t, reply: 'Coo. Close to home. Smart bird.', quest: quest('sunnyside') }
    if (s.includes('talk') || s.includes('people')) return { user: t, reply: 'Coo. A talker. Go use that mouth for good.', quest: quest('commonpoint') }
    if (s.includes('15') || s.includes('fifteen') || s.includes('minute') || s.includes('quick')) return { user: t, reply: "Coo. Fifteen minutes. That's one pigeon lunch.", quest: softQuest('astoria') }
    if (s.includes('astoria') || s.includes('hour') || s.includes('saturday')) return { user: t, reply: 'Coo. Two free hours on a Saturday? Look at you.', quest: quest('astoria') }
    return { user: t, reply: "Coo. Couldn't hear you over the bus. Here's something anyway.", quest: quest(lastOrg.current) }
  }

  // Free text goes to Claude (in character); falls back to the scripted pigeon on any failure.
  const handleText = async (raw: string) => {
    const t = raw.trim()
    if (!t || typing) return
    setInput('')
    setMsgs((m) => [...m, { id: uid('m'), kind: 'user', text: t }])
    setTyping(true)
    const history = [...msgs, { kind: 'user', text: t } as Msg]
      .filter((m): m is Extract<Msg, { text: string }> => m.kind !== 'quest')
      .map((m) => ({ role: m.kind === 'user' ? 'user' : 'assistant', content: m.text }))
    while (history.length && history[0].role !== 'user') history.shift()
    let next: Turn
    try {
      const r = await fetch(`${API}/api/pigeon`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ history }) })
      if (!r.ok) throw new Error(String(r.status))
      const p = (await r.json()) as { reply: string; org: OrgKey | null; quick: boolean }
      next = { reply: p.reply, quest: p.org ? (p.quick ? softQuest(p.org) : quest(p.org)) : undefined, delay: 0 }
    } catch {
      next = { ...scripted(t), user: undefined, delay: 600 }
    }
    setTyping(false)
    turn(next)
  }

  const onSend = (e: FormEvent) => { e.preventDefault(); handleText(input) }

  const toggleMic = () => {
    if (!SpeechRec) return showToast('Voice input needs Chrome or Edge')
    if (listening) return recRef.current?.stop()
    stopSpeaking()
    const r = new SpeechRec()
    r.lang = 'en-US'
    r.interimResults = true
    r.onresult = (e: any) => {
      const res = e.results[e.results.length - 1]
      setInput(res[0].transcript)
      if (res.isFinal) handleText(res[0].transcript)
    }
    r.onerror = () => setListening(false)
    r.onend = () => setListening(false)
    recRef.current = r
    setListening(true)
    r.start()
  }

  const commitQuest = (q: Quest) => {
    lastOrg.current = q.org
    showToast('Quest accepted')
    turn({ reply: "Coo. Look who's steppin' up. Now lock it in: grab the invite or email 'em.", level: 1, delay: 600 })
  }

  const questAction = (q: Quest, kind: 'ics' | 'email') => {
    if (kind === 'ics') { downloadIcs(q); showToast('Invite downloaded') } else { openEmail(q); showToast('Email draft opened') }
    lastOrg.current = q.org
    turn({ reply: 'Respect. Your shoes might actually survive the sidewalk.', level: 2, delay: 700 })
  }

  const submitHours = (v: { team: string; org: OrgKey; hours: number }) => {
    setLogOpen(false)
    if (!reduced) setConfetti((c) => c + 1)
    later(() => setConfetti(0), 3800)
    setHours((h) => ({ ...h, [v.org]: h[v.org] + v.hours }))
    setCheckins((c) => [{ id: uid('c'), who: v.team, hrs: v.hours, org: v.org, when: 'just now' }, ...c])
    setTyping(false)
    const logged = sessionHours + v.hours
    setSessionHours(logged)
    const boss = logged >= 2
    setMsgs((m) => [...m, { id: uid('m'), kind: 'pigeon', text: boss ? 'You can have half my bagel. Respect. Bodega Boss.' : "Coo. One hour's a start. Log another and we tawk crowns." }])
    if (boss) bumpLevel(3)
    showToast(`${v.hours} ${v.hours === 1 ? 'hr' : 'hrs'} logged`)
  }

  return (
    <div className="app-root flex min-h-screen flex-col bg-card lg:h-screen lg:overflow-hidden">
      <header className="app-header relative z-30 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b-[3px] border-ink bg-card px-5 py-3 lg:h-[72px] lg:flex-nowrap lg:px-6 lg:py-0">
        <p className="font-display text-[22px] leading-none font-bold tracking-wide lg:text-[24px]">
          PIGEON <span className="text-[15px] font-semibold text-ink/55">OF</span> <span className="text-scarf-red">GENER</span><span className="text-scarf-green">OSITY</span>
        </p>
        <div className="order-3 flex w-full items-center gap-3 lg:order-none lg:w-[380px]">
          <p className="font-display text-[17px] font-semibold whitespace-nowrap">QUEENS CHALLENGE: <span className="tabular-nums">{Math.round(tweened)}</span> / {GOAL} HRS</p>
          <div className="h-4 flex-1 overflow-hidden rounded-full border-2 border-ink bg-white" role="progressbar" aria-valuemin={0} aria-valuemax={GOAL} aria-valuenow={totalHours} aria-label="Queens challenge hours">
            <div className="h-full bg-taxi" style={{ width: `${(tweened / GOAL) * 100}%` }} />
          </div>
        </div>
        <Btn onClick={() => setLogOpen(true)}>+ Log Hours</Btn>
      </header>

      <main className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        <section className="theater relative overflow-hidden lg:h-full lg:w-[70%]" aria-label="Chat with the pigeon">
          <img src={BG} alt="" className="absolute inset-0 size-full object-cover object-[50%_100%] select-none" draggable={false} />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-t from-black/40 via-black/20 to-transparent" />
          <button type="button" className="comic voice-toggle" onClick={() => { if (voiceOn) stopSpeaking(); setVoiceOn((v) => !v) }} aria-pressed={voiceOn}>
            {voiceOn ? '🔊 Pigeon talks' : '🔇 Muted'}
          </button>
          <div className="pigeon-stage absolute z-10 hidden lg:block">
            <div className="pigeon-bubble absolute"><Bubble text={bubbleText} typing={typing} tail="left" /></div>
            <Pigeon level={level} reduced={reduced} />
          </div>
          <div className="relative z-20 flex flex-col gap-4 p-4 sm:p-5 lg:pointer-events-none lg:h-full lg:p-6">
            <div className="chat-col flex w-full flex-col gap-3 lg:pointer-events-auto lg:h-full lg:min-h-0 lg:overflow-hidden lg:w-[58%] lg:max-w-[560px]">
              <div className="shrink-0"><RespectMeter level={level} /></div>
              <div className="flex flex-col items-center lg:hidden">
                <div className="w-full max-w-[420px]"><Bubble text={bubbleText} typing={typing} tail="center" /></div>
                <div className="relative mt-3 size-[272px]"><Pigeon level={level} reduced={reduced} /></div>
              </div>
              <div ref={scroller} className="chat-feed scroll-thin relative max-h-[560px] min-h-0 overflow-y-auto lg:max-h-none lg:flex-1" aria-live="polite">
                <div className="flex min-h-full flex-col justify-end gap-3">
                  {history.length === 0 && !typing && <p className="glass self-start px-4 py-2 text-[16px] font-semibold text-ink/70">Earlier messages stack up here. Tap a chip below.</p>}
                  {history.map((m) =>
                    m.kind === 'quest' ? <QuestCard key={m.id} quest={m.quest} onCommit={() => commitQuest(m.quest)} onCalendar={() => questAction(m.quest, 'ics')} onEmail={() => questAction(m.quest, 'email')} />
                    : m.kind === 'user' ? <p key={m.id} className="comic anim-slide-in max-w-[85%] self-end rounded-2xl rounded-br-md bg-taxi px-4 py-2.5 text-[18px] font-bold">{m.text}</p>
                    : <p key={m.id} className="glass comic anim-slide-in max-w-[85%] self-start rounded-2xl rounded-bl-md px-4 py-2.5 text-[18px] font-semibold"><span className="mr-1.5 font-display text-[14px] font-semibold tracking-wide text-scarf-green uppercase">Pigeon</span>{m.text}</p>,
                  )}
                </div>
              </div>
              <div className="chat-pills glass comic shrink-0 p-3">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Quick replies">
                  {CHIPS.map((c) => (
                    <button key={c} type="button" onClick={() => chip(c)} disabled={typing}
                      className={`cursor-pointer rounded-full border-2 border-ink px-3.5 py-1.5 font-display text-[16px] font-semibold transition-all duration-100 hover:-translate-y-0.5 hover:bg-taxi disabled:cursor-wait disabled:opacity-55 disabled:hover:translate-y-0 ${c === 'Put me to work' ? 'bg-taxi' : c === 'Toss Bagel' ? 'bg-[#F3D9B0]' : 'bg-white'}`}>{c}</button>
                  ))}
                </div>
              </div>
              <form onSubmit={onSend} className="glass comic flex shrink-0 items-center gap-2 p-2">
                <label htmlFor="msg" className="sr-only">Message the pigeon</label>
                <button type="button" onClick={toggleMic} className={`comic mic-btn ${listening ? 'on' : ''}`} aria-label={listening ? 'Stop listening' : 'Talk to the pigeon'} aria-pressed={listening}>🎤</button>
                <input ref={inputRef} id="msg" value={input} onChange={(e) => setInput(e.target.value)} placeholder={listening ? 'Listening… go ahead, coo.' : (narrowInput ? 'e.g. 2 hrs Saturday' : 'Message the pigeon… e.g. 2 hrs Saturday')}
                  className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[18px] font-semibold placeholder:text-ink/50 focus:outline-none" />
                <Btn type="submit" variant="ink" disabled={!input.trim() || typing} className="shrink-0 px-4 py-2">Send</Btn>
              </form>
            </div>
          </div>
          {bagel > 0 && (
            <div key={bagel} className="pointer-events-none absolute inset-x-0 bottom-16 z-30 h-0">
              <div className="bagel-x absolute bottom-0"><div className="bagel-y drop-shadow-[0_6px_6px_rgba(0,0,0,0.35)]"><Bagel /></div></div>
            </div>
          )}
        </section>
        <MissionBoard hours={hours} total={tweened} checkins={checkins} giving={giving} />
      </main>

      <footer className="app-footer">
        Builders:{' '}
        {BUILDERS.map((b, i) => <Fragment key={b}><span className="whitespace-nowrap">{b}</span>{i < BUILDERS.length - 1 ? ' | ' : ''}</Fragment>)}
      </footer>

      {splash && <Splash onClose={() => { unlockAudio(); setSplash(false); speak(GREETING) }} />}
      {logOpen && <LogHours onClose={() => setLogOpen(false)} onSubmit={submitHours} />}
      {confetti > 0 && <Feathers key={confetti} />}
      {toast && <div key={toast.id} role="status" className="comic anim-toast fixed bottom-6 left-1/2 z-[70] rounded-full bg-ink px-5 py-3 font-display text-[18px] font-semibold text-white">{toast.text}</div>}
    </div>
  )
}
