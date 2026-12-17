import { NextResponse } from "next/server";
import { getStats } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const includeRehearsal = new URL(req.url).searchParams.get("rehearsal") === "1";
  try {
    return NextResponse.json(await getStats({ includeRehearsal }));
  } catch (e) {
    console.error("[stats]", e);
    return NextResponse.json({ error: "Stats unavailable" }, { status: 502 });
  }
}
