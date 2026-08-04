import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { username, password, displayName } = body;

    if (!username || username.length < 3 || username.length > 20) {
      return NextResponse.json({ error: "Username must be 3-20 characters" }, { status: 400 });
    }

    const existing = await db.select().from(players).where(eq(players.username, username.toLowerCase())).limit(1);
    if (existing.length > 0) {
      return NextResponse.json({ error: "Username already taken" }, { status: 409 });
    }

    const hash = password ? await bcrypt.hash(password, 10) : null;
    const [player] = await db
      .insert(players)
      .values({
        username: username.toLowerCase(),
        displayName: displayName || username,
        passwordHash: hash,
        authProvider: password ? "email" : "guest",
      })
      .returning();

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
    console.error("Register error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
