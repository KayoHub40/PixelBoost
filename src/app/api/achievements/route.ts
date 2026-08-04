import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { playerAchievements } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { ACHIEVEMENT_DEFS } from "@/lib/achievements-data";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const playerId = parseInt(searchParams.get("playerId") || "0", 10);

    if (!playerId) {
      return NextResponse.json(ACHIEVEMENT_DEFS.map((a) => ({ ...a, progress: 0, completed: false })));
    }

    const playerAch = await db
      .select()
      .from(playerAchievements)
      .where(eq(playerAchievements.playerId, playerId));

    const achMap = new Map(playerAch.map((a) => [a.achievementKey, a]));

    const result = ACHIEVEMENT_DEFS.map((def) => {
      const pa = achMap.get(def.key);
      return {
        ...def,
        progress: pa?.progress || 0,
        completed: pa?.completed || false,
      };
    });

    return NextResponse.json(result);
  } catch (e: unknown) {
    console.error("Achievements error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
