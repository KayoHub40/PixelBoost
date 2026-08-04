import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { eq, and, lt } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { nanoid } from "nanoid";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { playerId } = body;

    if (!playerId) {
      return NextResponse.json({ error: "playerId is required" }, { status: 400 });
    }

    // Find an available public room
    const available = await db
      .select()
      .from(rooms)
      .where(
        and(
          eq(rooms.isPrivate, false),
          eq(rooms.status, "waiting"),
          sql`${rooms.currentPlayers} < ${rooms.maxPlayers}`
        )
      )
      .limit(1);

    if (available.length > 0) {
      const room = available[0];
      await db
        .update(rooms)
        .set({ currentPlayers: sql`${rooms.currentPlayers} + 1` })
        .where(eq(rooms.id, room.id));
      return NextResponse.json({ ...room, currentPlayers: room.currentPlayers + 1 });
    }

    // Create new room
    const mapIds = ["arena_1", "arena_2", "arena_3"];
    const mapId = mapIds[Math.floor(Math.random() * mapIds.length)];
    const code = nanoid(6).toUpperCase();

    const [room] = await db
      .insert(rooms)
      .values({
        code,
        name: `Quick Match ${code}`,
        hostId: playerId,
        mapId,
        gameMode: "deathmatch",
        maxPlayers: 8,
        isPrivate: false,
        currentPlayers: 1,
      })
      .returning();

    return NextResponse.json(room);
  } catch (e: unknown) {
    console.error("Quickmatch error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
