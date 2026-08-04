import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { dailyMissions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { DAILY_MISSION_POOL } from "@/lib/achievements-data";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const playerId = parseInt(searchParams.get("playerId") || "0", 10);

    if (!playerId) {
      return NextResponse.json({ error: "playerId required" }, { status: 400 });
    }

    let missions = await db
      .select()
      .from(dailyMissions)
      .where(eq(dailyMissions.playerId, playerId));

    // Generate missions if none exist
    if (missions.length === 0) {
      const shuffled = [...DAILY_MISSION_POOL].sort(() => Math.random() - 0.5);
      const selected = shuffled.slice(0, 3);

      for (const m of selected) {
        await db.insert(dailyMissions).values({
          playerId,
          missionKey: m.key,
          description: m.description,
          target: m.target,
          xpReward: m.xpReward,
          coinReward: m.coinReward,
        });
      }

      missions = await db
        .select()
        .from(dailyMissions)
        .where(eq(dailyMissions.playerId, playerId));
    }

    return NextResponse.json(missions);
  } catch (e: unknown) {
    console.error("Missions error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
