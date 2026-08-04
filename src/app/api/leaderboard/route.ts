import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players } from "@/db/schema";
import { desc } from "drizzle-orm";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sortBy = searchParams.get("sort") || "score";

    let orderCol;
    switch (sortBy) {
      case "kills": orderCol = players.totalKills; break;
      case "wins": orderCol = players.totalWins; break;
      case "level": orderCol = players.level; break;
      default: orderCol = players.totalWins;
    }

    const topPlayers = await db
      .select({
        id: players.id,
        username: players.username,
        displayName: players.displayName,
        level: players.level,
        totalWins: players.totalWins,
        totalKills: players.totalKills,
        totalMatches: players.totalMatches,
        title: players.title,
      })
      .from(players)
      .orderBy(desc(orderCol))
      .limit(50);

    return NextResponse.json(
      topPlayers.map((p, i) => ({
        rank: i + 1,
        ...p,
      }))
    );
  } catch (e: unknown) {
    console.error("Leaderboard error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
