import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { friends, players } from "@/db/schema";
import { eq, and, or } from "drizzle-orm";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const playerId = parseInt(searchParams.get("playerId") || "0", 10);

    if (!playerId) {
      return NextResponse.json({ error: "playerId required" }, { status: 400 });
    }

    const friendList = await db
      .select()
      .from(friends)
      .where(
        or(eq(friends.playerId, playerId), eq(friends.friendId, playerId))
      );

    // Get friend details
    const friendIds = friendList.map((f) =>
      f.playerId === playerId ? f.friendId : f.playerId
    );

    if (friendIds.length === 0) {
      return NextResponse.json([]);
    }

    const friendDetails = [];
    for (const fid of friendIds) {
      const [p] = await db
        .select({
          id: players.id,
          username: players.username,
          displayName: players.displayName,
          level: players.level,
          isOnline: players.isOnline,
        })
        .from(players)
        .where(eq(players.id, fid))
        .limit(1);
      if (p) {
        const rel = friendList.find(
          (f) =>
            (f.playerId === playerId && f.friendId === fid) ||
            (f.friendId === playerId && f.playerId === fid)
        );
        friendDetails.push({ ...p, status: rel?.status || "pending" });
      }
    }

    return NextResponse.json(friendDetails);
  } catch (e: unknown) {
    console.error("Friends error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { playerId, friendUsername, action } = body;

    if (!playerId || !friendUsername) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const [friend] = await db
      .select()
      .from(players)
      .where(eq(players.username, friendUsername.toLowerCase()))
      .limit(1);

    if (!friend) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    if (friend.id === playerId) {
      return NextResponse.json({ error: "Cannot add yourself" }, { status: 400 });
    }

    if (action === "accept") {
      await db
        .update(friends)
        .set({ status: "accepted" })
        .where(
          and(eq(friends.playerId, friend.id), eq(friends.friendId, playerId))
        );
      return NextResponse.json({ success: true });
    }

    // Check existing
    const existing = await db
      .select()
      .from(friends)
      .where(
        or(
          and(eq(friends.playerId, playerId), eq(friends.friendId, friend.id)),
          and(eq(friends.playerId, friend.id), eq(friends.friendId, playerId))
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ error: "Already friends or pending" }, { status: 400 });
    }

    await db.insert(friends).values({
      playerId,
      friendId: friend.id,
      status: "pending",
    });

    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    console.error("Friends POST error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
