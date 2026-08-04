import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { players, inventory } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { SKINS, TITLES } from "@/lib/game-types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { playerId, itemType, itemKey } = body;

    if (!playerId || !itemType || !itemKey) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    // Check if already owned
    const owned = await db
      .select()
      .from(inventory)
      .where(and(eq(inventory.playerId, playerId), eq(inventory.itemKey, itemKey)))
      .limit(1);

    if (owned.length > 0) {
      return NextResponse.json({ error: "Already owned" }, { status: 400 });
    }

    // Get cost
    let cost = 0;
    if (itemType === "skin") {
      const skin = SKINS.find((s) => s.id === itemKey);
      cost = skin?.cost || 0;
    } else if (itemType === "title") {
      const title = TITLES.find((t) => t.id === itemKey);
      cost = title?.cost || 0;
    }

    // Check balance
    const [player] = await db.select().from(players).where(eq(players.id, playerId)).limit(1);
    if (!player || player.coins < cost) {
      return NextResponse.json({ error: "Not enough coins" }, { status: 400 });
    }

    // Deduct and add to inventory
    await db.update(players).set({ coins: sql`${players.coins} - ${cost}` }).where(eq(players.id, playerId));
    await db.insert(inventory).values({ playerId, itemType, itemKey });

    return NextResponse.json({ success: true, newBalance: player.coins - cost });
  } catch (e: unknown) {
    console.error("Shop buy error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
