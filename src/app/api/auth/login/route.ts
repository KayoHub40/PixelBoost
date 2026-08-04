import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { username, password } = body;

    if (!username) {
      return NextResponse.json({ error: "Username is required" }, { status: 400 });
    }

    const [player] = await db.select().from(players).where(eq(players.username, username.toLowerCase())).limit(1);
    if (!player) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    if (player.isBanned) {
      return NextResponse.json({ error: "Account is banned" }, { status: 403 });
    }

    if (player.passwordHash && password) {
      const valid = await bcrypt.compare(password, player.passwordHash);
      if (!valid) {
        return NextResponse.json({ error: "Invalid password" }, { status: 401 });
      }
    }

    await db.update(players).set({ isOnline: true, lastLoginAt: new Date() }).where(eq(players.id, player.id));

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
    console.error("Login error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
