import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { eq, desc } from "drizzle-orm";

const PROFANITY_WORDS = ["badword1", "badword2"];

function filterMessage(msg: string): string {
  let filtered = msg;
  for (const word of PROFANITY_WORDS) {
    filtered = filtered.replace(new RegExp(word, "gi"), "***");
  }
  return filtered.slice(0, 200);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const channel = searchParams.get("channel") || "lobby";

    const messages = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.channel, channel))
      .orderBy(desc(chatMessages.createdAt))
      .limit(50);

    return NextResponse.json(messages.reverse());
  } catch (e: unknown) {
    console.error("Chat GET error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { channel, playerId, playerName, message } = body;

    if (!channel || !playerId || !playerName || !message) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    if (message.length > 200) {
      return NextResponse.json({ error: "Message too long" }, { status: 400 });
    }

    const filtered = filterMessage(message);

    const [msg] = await db
      .insert(chatMessages)
      .values({ channel, playerId, playerName, message: filtered })
      .returning();

    return NextResponse.json(msg);
  } catch (e: unknown) {
    console.error("Chat POST error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
