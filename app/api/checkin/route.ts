import { NextResponse } from "next/server";
import { getStats, insertCheckin, rateLimited, validateCheckin, ValidationError } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (rateLimited(ip)) return NextResponse.json({ ok: false, error: "Easy. The pigeon counts slower than that." }, { status: 429 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const input = validateCheckin(body);
    const row = await insertCheckin(input);
    const stats = await getStats({ includeRehearsal: input.is_rehearsal });
    return NextResponse.json({ ok: true, row, total_hours: stats.total_hours, total_checkins: stats.total_checkins, stats });
  } catch (e) {
    if (e instanceof ValidationError) return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
    console.error("[checkin]", e);
    return NextResponse.json({ ok: false, error: "Couldn't save that check-in." }, { status: 502 });
  }
}
