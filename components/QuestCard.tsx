"use client";

import { useState } from "react";
import type { Quest } from "@/lib/types";
import { buildMailto, defaultSlot, downloadIcs, slotLabel, type Slot } from "@/lib/artifacts";

interface Props {
  quest: Quest;
  active: boolean;
  committed: boolean;
  onCommit: () => void;
  onArtifact: (kind: "ics" | "email") => void;
  onLog: (q: Quest) => void;
}

function duration(min: number) {
  return min < 60 ? `${min} min` : `${+(min / 60).toFixed(2)} hr${min === 60 ? "" : "s"}`;
}

export function QuestCard({ quest: q, active, committed, onCommit, onArtifact, onLog }: Props) {
  const [slot, setSlot] = useState<Slot>(() => defaultSlot(q.suggested_day));
  const [shownText, setShownText] = useState<null | "ics" | "email">(null);

  const ics = () => {
    downloadIcs(q, slot);
    onArtifact("ics");
  };
  const email = () => {
    window.location.href = buildMailto(q, slot);
    onArtifact("email");
  };

  return (
    <article className={`quest-card ${active ? "" : "is-old"}`} aria-label={`Volunteer quest: ${q.quest_title}`}>
      <div className="qc-kicker">VOLUNTEER QUEST</div>
      <h3 className="qc-title">{q.quest_title}</h3>
      <div className="qc-org">
        <strong>{q.org_name}</strong> · EIN {q.ein}
      </div>
      <div className="qc-fact">
        <span>{q.org_fact}</span>
        <a
          className="badge-source"
          href={`https://projects.propublica.org/nonprofits/organizations/${q.ein.replace(/\D/g, "")}`}
          target="_blank"
          rel="noreferrer"
          title="Open this org's ProPublica record"
        >
          Source: ProPublica{q.source === "cache" ? " (cached)" : ""}
        </a>
      </div>

      <p className="qc-steps">{q.quest_steps}</p>

      <div className="qc-meta">
        <span className="pill">{duration(q.time_minutes)}</span>
        <span className="pill">{q.cost}</span>
        <span className="pill">{q.lane}</span>
      </div>

      <p className="qc-verify">⚠️ {q.verify_note}</p>

      <div className="sticky-note" aria-label="Pigeon take">
        <b>PIGEON TAKE:</b> {q.pigeon_take}
      </div>

      {active && (
        <>
          <fieldset className="qc-slot">
            <legend>When are you free?</legend>
            <label>
              Day
              <input type="date" value={slot.date} onChange={(e) => setSlot({ ...slot, date: e.target.value })} />
            </label>
            <label>
              Around
              <input type="time" step={900} value={slot.time} onChange={(e) => setSlot({ ...slot, time: e.target.value })} />
            </label>
          </fieldset>

          <div className="qc-actions">
            <button type="button" className={`btn ${committed ? "btn-done" : "btn-primary"}`} onClick={onCommit} disabled={committed}>
              {committed ? "✓ You're on it" : "I'll do this"}
            </button>
            <button type="button" className="btn" onClick={ics}>
              📅 Calendar invite (.ics)
            </button>
            <button type="button" className="btn" onClick={email}>
              ✉️ {q.contact_email ? "Email them" : "Draft email"}
            </button>
            <button type="button" className="btn btn-green" onClick={() => onLog(q)}>
              + Log hours for this quest
            </button>
          </div>
          {!q.contact_email && (
            <p className="qc-hint">No verified email for this org yet: add the address from their website before you hit send.</p>
          )}
          <button type="button" className="linkish" onClick={() => setShownText(shownText ? null : "ics")}>
            {shownText ? "Hide" : "Mail or calendar app not opening? Show the text"}
          </button>
          {shownText && (
            <pre className="qc-fallback">
              {`[Pigeon Approved] Volunteer at ${q.org_name}\n${slotLabel(slot)} · ${duration(q.time_minutes)}\nConfirm shift times with ${q.org_name} first. EIN ${q.ein}. Don't flake. The pigeon is watching.\n\n— Email —\nSubject: Volunteering with ${q.org_name}\nHi! A very opinionated pigeon told me to help out. I'm free ${slotLabel(slot)}. Do you have volunteer openings, and where should I go?`}
            </pre>
          )}
        </>
      )}
      {q.generated_by === "fallback" && <div className="qc-gen" title="Claude was unavailable; this quest came from grounded templates.">offline quest</div>}
    </article>
  );
}
