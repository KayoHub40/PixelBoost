import { NextRequest, NextResponse } from "next/server";
import {
  createGameState,
  addPlayer,
  removePlayer,
  processInput,
  updateBullets,
  updatePickups,
  respawnPlayers,
  getWinner,
} from "@/lib/game-engine";
import type { GameState, PlayerInput } from "@/lib/game-types";
import { db } from "@/db";
import { players, rooms, matches } from "@/db/schema";
import { eq } from "drizzle-orm";
import { sql } from "drizzle-orm";

// In-memory game rooms for the server process
const gameRooms = new Map<
  string,
  {
    state: GameState;
    lastUpdate: number;
    interval: ReturnType<typeof setInterval> | null;
    playerDbIds: Map<string, number>;
    spectators: Set<string>;
  }
>();

function getOrCreateRoom(roomCode: string, mapId: string) {
  if (!gameRooms.has(roomCode)) {
    const state = createGameState(mapId);
    const room = {
      state,
      lastUpdate: Date.now(),
      interval: null as ReturnType<typeof setInterval> | null,
      playerDbIds: new Map<string, number>(),
      spectators: new Set<string>(),
    };
    gameRooms.set(roomCode, room);
  }
  return gameRooms.get(roomCode)!;
}

function tickRoom(roomCode: string) {
  const room = gameRooms.get(roomCode);
  if (!room) return;
  const now = Date.now();
  const state = room.state;

  if (state.status === "playing") {
    updateBullets(state, now);
    updatePickups(state, now);
    respawnPlayers(state, now);
    state.tick++;

    const elapsed = (now - room.lastUpdate) / 1000;
    if (elapsed >= 1) {
      state.timeLeft = Math.max(0, state.timeLeft - Math.floor(elapsed));
      room.lastUpdate = now;
    }

    if (state.timeLeft <= 0) {
      state.status = "finished";
      // Save match results
      saveMatchResults(roomCode).catch(console.error);
    }
  }
}

async function saveMatchResults(roomCode: string) {
  const room = gameRooms.get(roomCode);
  if (!room) return;
  const state = room.state;
  const winner = getWinner(state);
  const playerList = Object.values(state.players);

  try {
    await db.insert(matches).values({
      roomCode,
      mapId: state.mapId,
      gameMode: "deathmatch",
      winnerId: winner ? (room.playerDbIds.get(winner.id) || 0) : null,
      duration: 180 - state.timeLeft,
      playerCount: playerList.length,
      results: JSON.stringify(
        playerList.map((p) => ({
          id: p.id,
          name: p.name,
          kills: p.kills,
          deaths: p.deaths,
          score: p.score,
        }))
      ),
    });

    // Update player stats
    for (const p of playerList) {
      const dbId = room.playerDbIds.get(p.id);
      if (!dbId) continue;
      const isWinner = winner?.id === p.id;
      await db
        .update(players)
        .set({
          totalKills: sql`${players.totalKills} + ${p.kills}`,
          totalDeaths: sql`${players.totalDeaths} + ${p.deaths}`,
          totalMatches: sql`${players.totalMatches} + 1`,
          totalWins: isWinner ? sql`${players.totalWins} + 1` : players.totalWins,
          totalLosses: !isWinner ? sql`${players.totalLosses} + 1` : players.totalLosses,
          xp: sql`${players.xp} + ${p.kills * 25 + (isWinner ? 100 : 20)}`,
          coins: sql`${players.coins} + ${p.kills * 5 + (isWinner ? 20 : 5)}`,
        })
        .where(eq(players.id, dbId));
    }

    await db
      .update(rooms)
      .set({ status: "finished" })
      .where(eq(rooms.code, roomCode));
  } catch (e) {
    console.error("Save match error:", e);
  }
}

// Cleanup old rooms periodically
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of gameRooms) {
    if (
      Object.keys(room.state.players).length === 0 &&
      now - room.lastUpdate > 60000
    ) {
      if (room.interval) clearInterval(room.interval);
      gameRooms.delete(code);
    }
  }
}, 30000);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, roomCode, playerId, playerName, playerSkin, mapId, input, dbPlayerId } = body;

    switch (action) {
      case "join": {
        const room = getOrCreateRoom(roomCode, mapId || "arena_1");
        const clientId = playerId || `p_${Date.now()}`;
        if (!room.state.players[clientId]) {
          addPlayer(room.state, clientId, playerName || "Player", playerSkin || "default");
          if (dbPlayerId) {
            room.playerDbIds.set(clientId, dbPlayerId);
          }
        }
        // Start tick loop if not running
        if (!room.interval) {
          room.interval = setInterval(() => tickRoom(roomCode), 1000 / 30);
        }
        return NextResponse.json({ clientId, state: room.state });
      }

      case "spectate": {
        const room = gameRooms.get(roomCode);
        if (!room) {
          return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }
        const specId = playerId || `spec_${Date.now()}`;
        room.spectators.add(specId);
        return NextResponse.json({ clientId: specId, state: room.state });
      }

      case "input": {
        const room = gameRooms.get(roomCode);
        if (!room) {
          return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }
        if (input && playerId) {
          processInput(room.state, playerId, input as PlayerInput, Date.now());
        }
        return NextResponse.json({ state: room.state });
      }

      case "poll": {
        const room = gameRooms.get(roomCode);
        if (!room) {
          return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }
        return NextResponse.json({ state: room.state });
      }

      case "start": {
        const room = gameRooms.get(roomCode);
        if (!room) {
          return NextResponse.json({ error: "Room not found" }, { status: 404 });
        }
        if (room.state.status === "waiting") {
          room.state.status = "countdown";
          room.state.countdownValue = 3;
          room.lastUpdate = Date.now();

          let countdown = 3;
          const cdInterval = setInterval(() => {
            countdown--;
            room.state.countdownValue = countdown;
            if (countdown <= 0) {
              clearInterval(cdInterval);
              room.state.status = "playing";
              room.lastUpdate = Date.now();
            }
          }, 1000);

          await db
            .update(rooms)
            .set({ status: "playing" })
            .where(eq(rooms.code, roomCode));
        }
        return NextResponse.json({ state: room.state });
      }

      case "leave": {
        const room = gameRooms.get(roomCode);
        if (!room) {
          return NextResponse.json({ ok: true });
        }
        if (playerId) {
          removePlayer(room.state, playerId);
          room.playerDbIds.delete(playerId);
          room.spectators.delete(playerId);

          await db
            .update(rooms)
            .set({ currentPlayers: sql`GREATEST(${rooms.currentPlayers} - 1, 0)` })
            .where(eq(rooms.code, roomCode));
        }
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e: unknown) {
    console.error("Game API error:", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
