"use client";

import { useEffect, useRef, useState } from "react";
import type { Quest } from "@/lib/types";

export interface OrgOption {
  ein: string;
  name: string;
}

export interface LogPayload {
  quest_id: string | null;
  quest_title: string | null;
  team_name: string;
  mode: "solo" | "group";
  org_ein: string;
  org_name: string;
  lane: "Giving time" | "Finding a cause";
  hours: number;
}

interface Props {
  open: boolean;
  quest: Quest | null; // set when opened from a card
  defaultEin: string;
  orgs: OrgOption[];
  error: string | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (p: LogPayload) => void;
}

const TEAM_KEY = "pigeon.team";
const MODE_KEY = "pigeon.mode";

export function LogHoursModal({ open, quest, defaultEin, orgs, error, submitting, onClose, onSubmit }: Props) {
  const [team, setTeam] = useState("Team Queens Tech");
  const [mode, setMode] = useState<"solo" | "group">("group");
  const [ein, setEin] = useState(defaultEin);
  const [hours, setHours] = useState(2);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    try {
      setTeam(localStorage.getItem(TEAM_KEY) || "Team Queens Tech");
      const m = localStorage.getItem(MODE_KEY);
      if (m === "solo" || m === "group") setMode(m);
    } catch {
      /* storage blocked */
    }
    setEin(quest?.ein ?? defaultEin);
    setHours(quest ? Math.min(12, Math.max(0.25, Math.round((quest.time_minutes / 60) * 4) / 4)) : 2);
    setTimeout(() => firstField.current?.focus(), 30);
  }, [open, quest, defaultEin]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const step = (d: number) => setHours((h) => Math.min(12, Math.max(0.25, Math.round((h + d) * 4) / 4)));
  const org = orgs.find((o) => o.ein === ein) ?? orgs[0];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(TEAM_KEY, team.trim());
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      /* ignore */
    }
    onSubmit({
      quest_id: quest && quest.ein === ein ? quest.quest_id : null,
      quest_title: quest && quest.ein === ein ? quest.quest_title : null,
      team_name: team.trim(),
      mode,
      org_ein: org.ein,
      org_name: org.name,
      lane: quest?.lane ?? "Giving time",
      hours,
    });
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="log-title" onSubmit={submit}>
        <div className="modal-head">
          <h2 id="log-title">Log hours</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <p className="modal-sub">The pigeon is watching. Be honest.</p>
        {quest && quest.ein === ein && (
          <p className="modal-quest">
            For: <b>{quest.quest_title}</b>
          </p>
        )}

        <label className="field">
          <span>{mode === "solo" ? "YOUR NAME" : "TEAM NAME"}</span>
          <input ref={firstField} value={team} maxLength={40} required onChange={(e) => setTeam(e.target.value)} />
        </label>

        <div className="field">
          <span>WHO SHOWED UP</span>
          <div className="seg" role="radiogroup" aria-label="Who showed up">
            {(["solo", "group"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>
                {m === "solo" ? "Solo" : "Group"}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>ORG</span>
          <select value={ein} onChange={(e) => setEin(e.target.value)}>
            {orgs.map((o) => (
              <option key={o.ein} value={o.ein}>
                {o.name}
              </option>
            ))}
          </select>
        </label>

        <div className="field">
          <span>HOURS</span>
          <div className="stepper">
            <button type="button" aria-label="Fewer hours" onClick={() => step(-0.25)}>
              −
            </button>
            <output aria-live="polite">{hours} hr{hours === 1 ? "" : "s"}</output>
            <button type="button" aria-label="More hours" onClick={() => step(0.25)}>
              +
            </button>
          </div>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? "Logging…" : "Submit"}
        </button>
      </form>
    </div>
  );
}
