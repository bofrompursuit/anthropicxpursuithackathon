"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Intent, Quest, Stats } from "@/lib/types";
import { OPENING_LINE } from "@/lib/prompt";
import { Pigeon, LEVELS, type Level } from "./Pigeon";
import { QuestCard } from "./QuestCard";
import { LogHoursModal, type LogPayload } from "./LogHoursModal";
import { MissionBoard, type OrgInfo } from "./MissionBoard";

type Msg = { id: string; role: "pigeon" | "user"; text: string; quest?: Quest };

const CHIPS: { label: string; intent: Intent }[] = [
  { label: "Put me to work", intent: "hands_on" },
  { label: "I like talking to people", intent: "people" },
  { label: "Keep it local", intent: "local" },
  { label: "I've only got 15 minutes", intent: "fifteen" },
  { label: "Show me another org", intent: "another" },
  { label: "Reroll", intent: "reroll" },
  { label: "Toss Bagel 🥯", intent: "bagel" },
];

const LEVEL_LINES = [
  "I've seen pigeons with better intentions.",
  "Alright, you're looking less like a tourist.",
  "Respect. Your shoes might actually survive the sidewalk.",
  "You can have half my bagel. Respect.",
];

const FALLBACK_ORGS: OrgInfo[] = [
  { ein: "86-2548475", name: "Astoria Food Pantry Inc", city: "Astoria", fact: "", revenue_label: null, latest_filing_year: null, propublica_url: "https://projects.propublica.org/nonprofits/organizations/862548475", source: "cache" },
  { ein: "11-3071518", name: "Commonpoint NY Inc", city: "Little Neck", fact: "", revenue_label: null, latest_filing_year: null, propublica_url: "https://projects.propublica.org/nonprofits/organizations/113071518", source: "cache" },
  { ein: "51-0189327", name: "Sunnyside Community Services Inc", city: "Sunnyside", fact: "", revenue_label: null, latest_filing_year: null, propublica_url: "https://projects.propublica.org/nonprofits/organizations/510189327", source: "cache" },
];

let uid = 0;
const nextId = () => `m${++uid}`;

export default function PigeonApp() {
  const [messages, setMessages] = useState<Msg[]>([{ id: "m0", role: "pigeon", text: OPENING_LINE }]);
  const [level, setLevelRaw] = useState<Level>(0);
  const [committed, setCommitted] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [orgs, setOrgs] = useState<OrgInfo[]>(FALLBACK_ORGS);
  const [modal, setModal] = useState<{ open: boolean; quest: Quest | null }>({ open: false, quest: null });
  const [logError, setLogError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sessionHours, setSessionHours] = useState(0);
  const [confetti, setConfetti] = useState(0);
  const [rehearsal, setRehearsal] = useState(false);
  const stackEnd = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const pendingOptimistic = useRef(0);

  const quests = messages.filter((m) => m.quest).map((m) => m.quest!);
  const current = quests[quests.length - 1] ?? null;
  const latestPigeon = [...messages].reverse().find((m) => m.role === "pigeon");

  const raise = useCallback((to: Level) => setLevelRaw((l) => (to > l ? to : l)), []);

  /* ---------- data ---------- */

  useEffect(() => {
    setRehearsal(new URLSearchParams(window.location.search).get("rehearsal") === "1");
  }, []);

  useEffect(() => {
    fetch("/api/orgs")
      .then((r) => r.json())
      .then((j) => j.orgs && setOrgs(j.orgs))
      .catch(() => {});
  }, []);

  const loadStats = useCallback(async () => {
    if (pendingOptimistic.current > 0) return; // don't clobber an in-flight optimistic bump
    try {
      const r = await fetch(`/api/stats${rehearsal ? "?rehearsal=1" : ""}`, { cache: "no-store" });
      if (r.ok) setStats(await r.json());
    } catch {
      /* keep last known */
    }
  }, [rehearsal]);

  useEffect(() => {
    loadStats();
    const t = setInterval(loadStats, 5000);
    return () => clearInterval(t);
  }, [loadStats]);

  // Scroll so the newest message starts at the top of the chat stack (cards are tall).
  useEffect(() => {
    const stack = stackRef.current;
    if (!stack) return;
    const items = stack.querySelectorAll<HTMLElement>(".bubble, .pigeon-msg");
    const last = loading ? stackEnd.current : items[items.length - 1];
    if (!last) return;
    stack.scrollTo({ top: Math.max(0, last.offsetTop - 8), behavior: "smooth" });
  }, [messages, loading]);

  /* ---------- talking to the pigeon ---------- */

  const ask = async (intent: Intent, label: string, message = "") => {
    if (loading) return;
    setMessages((m) => [...m, { id: nextId(), role: "user", text: label }]);
    setLoading(true);
    try {
      const r = await fetch("/api/quest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent, message, prev_ein: current?.ein ?? null, prev_title: current?.quest_title ?? null }),
      });
      const q = await r.json();
      if (!r.ok) throw new Error(q.error || "The pigeon flew off.");
      setMessages((m) => [...m, { id: nextId(), role: "pigeon", text: q.pigeon_line, quest: q }]);
    } catch (e) {
      setMessages((m) => [...m, { id: nextId(), role: "pigeon", text: `Coo. ${e instanceof Error ? e.message : "Something broke."} Try again.` }]);
    } finally {
      setLoading(false);
    }
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const t = input.trim();
    if (!t) return;
    setInput("");
    ask("free_text", t, t);
  };

  /* ---------- quest actions ---------- */

  const commit = (q: Quest) => {
    setCommitted((s) => new Set(s).add(q.quest_id));
    raise(1);
  };

  const artifact = (q: Quest) => {
    setCommitted((s) => new Set(s).add(q.quest_id));
    raise(2);
  };

  const submitLog = async (p: LogPayload) => {
    setLogError(null);
    setSubmitting(true);
    const before = stats;
    // Optimistic bump so the counter never stalls on venue Wi-Fi.
    pendingOptimistic.current++;
    setStats((s) =>
      s
        ? {
            ...s,
            total_hours: s.total_hours + p.hours,
            total_checkins: s.total_checkins + 1,
            by_org: s.by_org.map((o) => (o.ein === p.org_ein ? { ...o, hours: o.hours + p.hours } : o)),
            recent: [{ team_name: p.team_name, mode: p.mode, org_name: p.org_name, hours: p.hours, created_at: new Date().toISOString() }, ...s.recent].slice(0, 6),
          }
        : s,
    );
    try {
      const r = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...p, is_rehearsal: rehearsal }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.error || "Couldn't save that.");
      pendingOptimistic.current--;
      setStats(j.stats);
      setModal({ open: false, quest: null });
      const total = sessionHours + p.hours;
      setSessionHours(total);
      if (total >= 2) raise(3);
      setConfetti((c) => c + 1);
      setMessages((m) => [
        ...m,
        {
          id: nextId(),
          role: "pigeon",
          text:
            total >= 2
              ? `Coo. ${p.hours} hr${p.hours === 1 ? "" : "s"} for ${p.org_name}, logged. ${LEVEL_LINES[3]}`
              : `Coo. ${p.hours} hr${p.hours === 1 ? "" : "s"} logged. Every bit counts. Even pigeon-sized bits.`,
        },
      ]);
    } catch (e) {
      pendingOptimistic.current--;
      setStats(before);
      setLogError(e instanceof Error ? e.message : "Couldn't save that.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- render ---------- */

  const total = stats?.total_hours ?? 0;
  const goal = stats?.goal_hours ?? 12;
  const fmt = (h: number) => (Number.isInteger(h) ? String(h) : h.toFixed(2).replace(/0$/, ""));

  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">
          <span className="logo-mark" aria-hidden>
            🪶
          </span>
          <span>
            PIGEON <small>OF</small>
            <br />
            <em>GENEROSITY</em>
          </span>
        </div>
        <div className="challenge" aria-live="polite">
          <span className="challenge-label">QUEENS CHALLENGE:</span>{" "}
          <b className="challenge-num">
            {fmt(total)} / {goal} HRS
          </b>
          <span className="checkin-chip">
            {stats?.total_checkins ?? 0} check-in{stats?.total_checkins === 1 ? "" : "s"}
          </span>
          {rehearsal && <span className="checkin-chip rehearsal">REHEARSAL</span>}
        </div>
        <button className="btn btn-primary btn-log" onClick={() => setModal({ open: true, quest: null })}>
          + Log Hours
        </button>
      </header>

      <main className="layout">
        <section className="theater" aria-label="Pigeon Chat Theater">
          <div className="chat-col">
            <div className="meter panel" aria-label="Pigeon respect meter">
              <div className="meter-head">
                PIGEON RESPECT: <b>{LEVELS[level]}</b>
              </div>
              <ol className="meter-steps">
                {LEVELS.map((l, i) => (
                  <li key={l} className={i <= level ? "on" : ""} aria-current={i === level ? "step" : undefined}>
                    {l}
                  </li>
                ))}
              </ol>
              <div className="meter-line">“{LEVEL_LINES[level]}”</div>
            </div>

            <div className="stack panel" ref={stackRef} role="log" aria-live="polite" aria-label="Conversation">
              {messages.map((m) => {
                const isLatestPigeon = m.id === latestPigeon?.id;
                if (m.role === "user")
                  return (
                    <div key={m.id} className="bubble user">
                      {m.text}
                    </div>
                  );
                return (
                  <div key={m.id} className="pigeon-msg">
                    {/* newest line lives in the big speech bubble; keep it here only for screen readers on small screens */}
                    <div className={`bubble pigeon ${isLatestPigeon ? "latest" : ""}`}>
                      <span className="who">PIGEON</span>
                      {m.text}
                    </div>
                    {m.quest && (
                      <QuestCard
                        quest={m.quest}
                        active={m.quest.quest_id === current?.quest_id}
                        committed={committed.has(m.quest.quest_id)}
                        onCommit={() => commit(m.quest!)}
                        onArtifact={() => artifact(m.quest!)}
                        onLog={(q) => setModal({ open: true, quest: q })}
                      />
                    )}
                  </div>
                );
              })}
              {loading && (
                <div className="bubble pigeon typing" aria-label="The pigeon is thinking">
                  <span className="who">PIGEON</span>
                  <span className="dots">
                    <i />
                    <i />
                    <i />
                  </span>
                </div>
              )}
              <div ref={stackEnd} />
            </div>

            <div className="composer panel">
              <div className="chips" role="group" aria-label="Quick replies">
                {CHIPS.map((c) => (
                  <button key={c.intent} type="button" className={`chip ${c.intent === "hands_on" ? "chip-hot" : ""}`} disabled={loading} onClick={() => ask(c.intent, c.label.replace(" 🥯", ""))}>
                    {c.label}
                  </button>
                ))}
              </div>
              <form className="input-row" onSubmit={send}>
                <label className="sr-only" htmlFor="msg">
                  Message the pigeon
                </label>
                <input id="msg" value={input} maxLength={400} placeholder='Message the pigeon… e.g. "2 hours Saturday in Astoria"' onChange={(e) => setInput(e.target.value)} disabled={loading} />
                <button className="btn btn-primary" disabled={loading || !input.trim()}>
                  Coo
                </button>
              </form>
            </div>
          </div>

          <div className="pigeon-zone">
            <div className="speech" aria-hidden>
              {loading ? "Coo… thinking." : latestPigeon?.text}
            </div>
            <Pigeon level={level} />
          </div>
        </section>

        <MissionBoard stats={stats} orgs={orgs} level={level} rehearsal={rehearsal} />
      </main>

      <LogHoursModal
        open={modal.open}
        quest={modal.quest}
        defaultEin={current?.ein ?? orgs[0].ein}
        orgs={orgs.map((o) => ({ ein: o.ein, name: o.name }))}
        error={logError}
        submitting={submitting}
        onClose={() => {
          setModal({ open: false, quest: null });
          setLogError(null);
        }}
        onSubmit={submitLog}
      />

      {confetti > 0 && <Feathers key={confetti} />}
    </div>
  );
}

function Feathers() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 2200);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="feathers" aria-hidden>
      {Array.from({ length: 18 }).map((_, i) => (
        <span key={i} style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i % 6) * 0.08}s`, transform: `rotate(${(i * 47) % 360}deg)` }}>
          🪶
        </span>
      ))}
    </div>
  );
}
