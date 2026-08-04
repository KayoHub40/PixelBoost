import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { inventory } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const playerId = parseInt(searchParams.get("playerId") || "0", 10);

    if (!playerId) {
      return NextResponse.json({ error: "playerId required" }, { status: 400 });
    }

    const items = await db
      .select()
      .from(inventory)
      .where(eq(inventory.playerId, playerId));

    return NextResponse.json(items);
  } catch (e: unknown) {
    console.error("Inventory error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
