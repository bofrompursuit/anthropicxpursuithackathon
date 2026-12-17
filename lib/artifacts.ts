import type { Quest } from "./types";

export interface Slot {
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24h, local)
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Next date (not today) that falls on `day`, default Saturday, at 10:00. */
export function defaultSlot(day: string | null, now = new Date()): Slot {
  const target = Math.max(0, DAYS.indexOf(day ?? "Saturday"));
  const d = new Date(now);
  let add = (target - d.getDay() + 7) % 7;
  if (add === 0) add = 7;
  d.setDate(d.getDate() + add);
  return { date: toYMD(d), time: "10:00" };
}

function toYMD(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function slotLabel(s: Slot) {
  const [y, m, d] = s.date.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const [hh, mm] = s.time.split(":").map(Number);
  const h12 = ((hh + 11) % 12) + 1;
  const ampm = hh < 12 ? "AM" : "PM";
  const day = dt.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  return `${day} around ${h12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${ampm}`;
}

function icsEscape(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

/** RFC 5545 folding: lines over 75 octets continue with a leading space. */
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = " " + rest.slice(74);
  }
  out.push(rest);
  return out.join("\r\n");
}

function stamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Floating local time (no TZ), so it lands at the picked time in the user's own calendar. */
export function buildIcs(q: Quest, slot: Slot): string {
  const [y, m, d] = slot.date.split("-").map(Number);
  const [hh, mm] = slot.time.split(":").map(Number);
  const start = new Date(y, m - 1, d, hh, mm);
  const end = new Date(start.getTime() + Math.max(15, q.time_minutes) * 60_000);
  const local = (dt: Date) =>
    `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}T${String(dt.getHours()).padStart(2, "0")}${String(dt.getMinutes()).padStart(2, "0")}00`;

  const description =
    `Confirm shift times with ${q.org_name} first. EIN ${q.ein}. Don't flake. The pigeon is watching.\n\n` +
    `Quest: ${q.quest_title}\n${q.quest_steps}\n\n` +
    `ProPublica: https://projects.propublica.org/nonprofits/organizations/${q.ein.replace(/\D/g, "")}`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Pigeon of Generosity//Hackathon//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${q.quest_id}-${Date.now()}@pigeon-of-generosity`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${local(start)}`,
    `DTEND:${local(end)}`,
    `SUMMARY:${icsEscape(`[Pigeon Approved] Volunteer at ${q.org_name}`)}`,
    `DESCRIPTION:${icsEscape(description)}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT1H",
    "ACTION:DISPLAY",
    "DESCRIPTION:The pigeon is watching.",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n");
}

export function downloadIcs(q: Quest, slot: Slot) {
  const blob = new Blob([buildIcs(q, slot)], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `pigeon-${q.quest_title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function buildMailto(q: Quest, slot: Slot): string {
  const subject = `Volunteering with ${q.org_name}`;
  const body =
    `Hi! A very opinionated pigeon told me to help out. I'm free ${slotLabel(slot)}. ` +
    `Do you have volunteer openings, and where should I go?\n\nThanks!`;
  return `mailto:${q.contact_email ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
