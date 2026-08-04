import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const playerId = parseInt(id, 10);
    if (isNaN(playerId)) {
      return NextResponse.json({ error: "Invalid player ID" }, { status: 400 });
    }

    const [player] = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
    if (!player) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    return NextResponse.json({
      id: player.id,
      username: player.username,
      displayName: player.displayName,
      level: player.level,
      xp: player.xp,
      coins: player.coins,
      gems: player.gems,
      totalWins: player.totalWins,
      totalLosses: player.totalLosses,
      totalKills: player.totalKills,
      totalDeaths: player.totalDeaths,
      totalMatches: player.totalMatches,
      title: player.title,
      equippedSkin: player.equippedSkin,
      isAdmin: player.isAdmin,
    });
  } catch (e: unknown) {
    console.error("Player GET error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const playerId = parseInt(id, 10);
    if (isNaN(playerId)) {
      return NextResponse.json({ error: "Invalid player ID" }, { status: 400 });
    }

    const body = await req.json();
    const allowedFields: Record<string, boolean> = {
      displayName: true,
      title: true,
      equippedSkin: true,
      equippedEmote: true,
      settings: true,
    };

    const updates: Record<string, unknown> = {};
    for (const key of Object.keys(body)) {
      if (allowedFields[key]) {
        updates[key] = body[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
    }

    const [updated] = await db
      .update(players)
      .set(updates as Record<string, unknown>)
      .where(eq(players.id, playerId))
      .returning();

    return NextResponse.json({
      id: updated.id,
      username: updated.username,
      displayName: updated.displayName,
      level: updated.level,
      xp: updated.xp,
      coins: updated.coins,
      gems: updated.gems,
      totalWins: updated.totalWins,
      totalLosses: updated.totalLosses,
      totalKills: updated.totalKills,
      totalDeaths: updated.totalDeaths,
      totalMatches: updated.totalMatches,
      title: updated.title,
      equippedSkin: updated.equippedSkin,
      isAdmin: updated.isAdmin,
    });
  } catch (e: unknown) {
    console.error("Player PATCH error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
