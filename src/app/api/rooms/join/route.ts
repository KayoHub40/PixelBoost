import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { eq, and, ne, lt } from "drizzle-orm";
import { sql } from "drizzle-orm";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { code, playerId } = body;

    if (!code || !playerId) {
      return NextResponse.json({ error: "Code and playerId are required" }, { status: 400 });
    }

    const [room] = await db
      .select()
      .from(rooms)
      .where(eq(rooms.code, code.toUpperCase()))
      .limit(1);

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    if (room.status === "finished") {
      return NextResponse.json({ error: "Match has ended" }, { status: 400 });
    }

    if (room.currentPlayers >= room.maxPlayers) {
      return NextResponse.json({ error: "Room is full" }, { status: 400 });
    }

    await db
      .update(rooms)
      .set({ currentPlayers: sql`${rooms.currentPlayers} + 1` })
      .where(eq(rooms.id, room.id));

    return NextResponse.json({ ...room, currentPlayers: room.currentPlayers + 1 });
  } catch (e: unknown) {
    console.error("Room join error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
