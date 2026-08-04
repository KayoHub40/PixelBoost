import { NextResponse } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";

export async function POST() {
  try {
    const guestNum = Math.floor(Math.random() * 99999);
    const username = `guest_${guestNum}`;
    const displayName = `Guest ${guestNum}`;

    const [player] = await db
      .insert(players)
      .values({
        username,
        displayName,
        authProvider: "guest",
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
    console.error("Guest error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
