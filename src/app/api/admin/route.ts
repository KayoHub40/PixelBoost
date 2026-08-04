import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, rooms, matches, reports } from "@/db/schema";
import { eq, desc, count } from "drizzle-orm";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const section = searchParams.get("section") || "overview";

    switch (section) {
      case "overview": {
        const [playerCount] = await db.select({ count: count() }).from(players);
        const [roomCount] = await db.select({ count: count() }).from(rooms);
        const [matchCount] = await db.select({ count: count() }).from(matches);
        const [reportCount] = await db.select({ count: count() }).from(reports);
        return NextResponse.json({
          players: playerCount.count,
          rooms: roomCount.count,
          matches: matchCount.count,
          reports: reportCount.count,
        });
      }

      case "players": {
        const allPlayers = await db
          .select()
          .from(players)
          .orderBy(desc(players.createdAt))
          .limit(100);
        return NextResponse.json(allPlayers);
      }

      case "matches": {
        const recentMatches = await db
          .select()
          .from(matches)
          .orderBy(desc(matches.startedAt))
          .limit(50);
        return NextResponse.json(recentMatches);
      }

      case "reports": {
        const allReports = await db
          .select()
          .from(reports)
          .orderBy(desc(reports.createdAt))
          .limit(50);
        return NextResponse.json(allReports);
      }

      default:
        return NextResponse.json({ error: "Unknown section" }, { status: 400 });
    }
  } catch (e: unknown) {
    console.error("Admin GET error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, targetId } = body;

    switch (action) {
      case "ban": {
        await db.update(players).set({ isBanned: true }).where(eq(players.id, targetId));
        return NextResponse.json({ success: true });
      }
      case "unban": {
        await db.update(players).set({ isBanned: false }).where(eq(players.id, targetId));
        return NextResponse.json({ success: true });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e: unknown) {
    console.error("Admin POST error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
