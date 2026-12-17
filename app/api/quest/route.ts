import { NextResponse } from "next/server";
import { generateQuest } from "@/lib/quest";
import type { Intent, QuestRequest } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

const INTENTS: Intent[] = ["free_text", "hands_on", "people", "local", "fifteen", "another", "reroll", "bagel"];

export async function POST(req: Request) {
  let body: QuestRequest = {};
  try {
    body = await req.json();
  } catch {
    /* empty body is fine */
  }
  const intent = INTENTS.includes(body.intent as Intent) ? (body.intent as Intent) : "free_text";
  const message = typeof body.message === "string" ? body.message.slice(0, 500) : "";
  if (intent === "free_text" && !message.trim()) {
    return NextResponse.json({ error: "Say something to the pigeon." }, { status: 400 });
  }
  const quest = await generateQuest({
    intent,
    message,
    prev_ein: typeof body.prev_ein === "string" ? body.prev_ein : null,
    prev_title: typeof body.prev_title === "string" ? body.prev_title.slice(0, 80) : null,
  });
  return NextResponse.json(quest);
}
