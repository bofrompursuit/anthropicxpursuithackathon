"use client";

import type { Stats } from "@/lib/types";
import { LEVELS, type Level } from "./Pigeon";

export interface OrgInfo {
  ein: string;
  name: string;
  city: string;
  fact: string;
  revenue_label: string | null;
  latest_filing_year: number | null;
  propublica_url: string;
  source: "live" | "cache";
}

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hr ago`;
  return `${Math.round(s / 86400)}d ago`;
}

const fmt = (h: number) => (Number.isInteger(h) ? String(h) : h.toFixed(2).replace(/0$/, ""));

export function MissionBoard({ stats, orgs, level, rehearsal }: { stats: Stats | null; orgs: OrgInfo[]; level: Level; rehearsal: boolean }) {
  const total = stats?.total_hours ?? 0;
  const goal = stats?.goal_hours ?? 12;
  const pct = Math.min(100, (total / goal) * 100);
  const maxOrg = Math.max(1, ...(stats?.by_org.map((o) => o.hours) ?? [1]));

  return (
    <aside className="board" aria-label="Mission Board">
      <h2 className="board-title">Mission Board</h2>
      {rehearsal && <div className="rehearsal-tag">REHEARSAL: these rows are hidden from the real counter</div>}

      <section className="board-card">
        <div className="big-num">
          <span>{fmt(total)}</span>
          <small>of {goal} hrs</small>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={total} aria-label="Queens Challenge hours">
          <div style={{ width: `${pct}%` }} />
        </div>
        <p className="board-sub">
          <b>{stats?.total_checkins ?? 0}</b> check-in{stats?.total_checkins === 1 ? "" : "s"} ·{" "}
          {total >= goal ? "Goal smashed. The pigeon is moved." : `${fmt(Math.max(0, goal - total))} hrs to go`}
        </p>
        <p className="board-status">
          You: <b>{LEVELS[level]}</b>
        </p>
      </section>

      <section className="board-card">
        <h3>HOURS BY ORG</h3>
        {(stats?.by_org ?? []).map((o) => (
          <div className="org-bar" key={o.ein}>
            <div className="org-bar-label">
              <span>{o.org_name}</span>
              <b>{fmt(o.hours)}h</b>
            </div>
            <div className="org-bar-track">
              <div style={{ width: `${(o.hours / maxOrg) * 100}%` }} />
            </div>
          </div>
        ))}
        {!stats && <p className="muted">Loading…</p>}
      </section>

      <section className="board-card">
        <h3>PROPUBLICA INTEL</h3>
        <ul className="intel">
          {orgs.map((o) => (
            <li key={o.ein}>
              <a href={o.propublica_url} target="_blank" rel="noreferrer">
                {o.name}
              </a>
              <div className="intel-meta">
                EIN {o.ein} · {o.city}
                {o.revenue_label && o.latest_filing_year ? ` · ${o.revenue_label} revenue (${o.latest_filing_year})` : ""}
              </div>
              <span className={`src ${o.source}`}>{o.source === "live" ? "LIVE" : "CACHED"}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="board-card">
        <h3>RECENT CHECK-INS</h3>
        {stats && stats.recent.length === 0 && <p className="muted">No check-ins yet. Be the first. The pigeon is waiting.</p>}
        <ul className="recent" aria-live="polite">
          {(stats?.recent ?? []).map((r, i) => (
            <li key={r.created_at + i}>
              <span className="avatar" aria-hidden>
                {r.team_name
                  .split(/\s+/)
                  .filter((w) => !/^team$/i.test(w))
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase() || "?"}
              </span>
              <span>
                <b>{r.team_name}</b> · {fmt(r.hours)} hr{r.hours === 1 ? "" : "s"} · {r.org_name} · {ago(r.created_at)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {stats?.storage === "memory" && <p className="local-mode">Local mode: check-ins aren&apos;t shared. Add Supabase env vars to share across devices.</p>}
    </aside>
  );
}
