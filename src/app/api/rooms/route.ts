import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { eq, and, ne } from "drizzle-orm";
import { nanoid } from "nanoid";

export async function GET() {
  try {
    const publicRooms = await db
      .select()
      .from(rooms)
      .where(and(eq(rooms.isPrivate, false), ne(rooms.status, "finished")))
      .limit(50);

    return NextResponse.json(publicRooms);
  } catch (e: unknown) {
    console.error("Rooms GET error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, hostId, mapId, gameMode, maxPlayers, isPrivate, password, region } = body;

    if (!name || !hostId) {
      return NextResponse.json({ error: "Name and hostId are required" }, { status: 400 });
    }

    const code = nanoid(6).toUpperCase();

    const [room] = await db
      .insert(rooms)
      .values({
        code,
        name,
        hostId,
        mapId: mapId || "arena_1",
        gameMode: gameMode || "deathmatch",
        maxPlayers: maxPlayers || 8,
        isPrivate: isPrivate || false,
        password: password || null,
        region: region || "auto",
        currentPlayers: 1,
      })
      .returning();

    return NextResponse.json(room);
  } catch (e: unknown) {
    console.error("Rooms POST error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
