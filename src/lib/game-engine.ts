import {
  type GameState,
  type PlayerState,
  type BulletState,
  type PlayerInput,
  type Pickup,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_MAX_HP,
  BULLET_SPEED,
  BULLET_RADIUS,
  BULLET_DAMAGE,
  BULLET_COOLDOWN,
  RESPAWN_TIME,
  MATCH_DURATION,
} from "./game-types";
import { GAME_MAPS } from "./maps";
import { v4 as uuid } from "uuid";

export function createGameState(mapId: string): GameState {
  return {
    tick: 0,
    players: {},
    bullets: [],
    pickups: JSON.parse(JSON.stringify(GAME_MAPS[mapId]?.pickups || [])),
    timeLeft: MATCH_DURATION,
    status: "waiting",
    countdownValue: 3,
    mapId,
  };
}

export function addPlayer(state: GameState, id: string, name: string, skin: string): void {
  const map = GAME_MAPS[state.mapId];
  if (!map) return;
  const spawnIdx = Object.keys(state.players).length % map.spawnPoints.length;
  const spawn = map.spawnPoints[spawnIdx];
  state.players[id] = {
    id,
    name,
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    angle: 0,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    kills: 0,
    deaths: 0,
    score: 0,
    skin,
    alive: true,
    respawnAt: 0,
    lastShot: 0,
  };
}

export function removePlayer(state: GameState, id: string): void {
  delete state.players[id];
  state.bullets = state.bullets.filter((b) => b.ownerId !== id);
}

export function processInput(state: GameState, playerId: string, input: PlayerInput, now: number): void {
  const player = state.players[playerId];
  if (!player || !player.alive || state.status !== "playing") return;
  const map = GAME_MAPS[state.mapId];
  if (!map) return;

  let vx = 0;
  let vy = 0;
  if (input.left) vx -= PLAYER_SPEED;
  if (input.right) vx += PLAYER_SPEED;
  if (input.up) vy -= PLAYER_SPEED;
  if (input.down) vy += PLAYER_SPEED;

  if (vx !== 0 && vy !== 0) {
    const diag = Math.SQRT1_2;
    vx *= diag;
    vy *= diag;
  }

  player.vx = vx;
  player.vy = vy;
  player.angle = input.angle;

  let newX = player.x + vx;
  let newY = player.y + vy;

  // Boundary
  newX = Math.max(PLAYER_RADIUS, Math.min(map.width - PLAYER_RADIUS, newX));
  newY = Math.max(PLAYER_RADIUS, Math.min(map.height - PLAYER_RADIUS, newY));

  // Obstacle collision
  for (const obs of map.obstacles) {
    if (obs.type === "hazard") {
      if (circleRectCollision(newX, newY, PLAYER_RADIUS, obs.x, obs.y, obs.w, obs.h)) {
        player.hp -= 2;
        if (player.hp <= 0) {
          killPlayer(state, playerId, null, now);
        }
      }
      continue;
    }
    if (circleRectCollision(newX, newY, PLAYER_RADIUS, obs.x, obs.y, obs.w, obs.h)) {
      // Push out
      const cx = obs.x + obs.w / 2;
      const cy = obs.y + obs.h / 2;
      const dx = newX - cx;
      const dy = newY - cy;
      if (Math.abs(dx) / obs.w > Math.abs(dy) / obs.h) {
        newX = dx > 0 ? obs.x + obs.w + PLAYER_RADIUS : obs.x - PLAYER_RADIUS;
      } else {
        newY = dy > 0 ? obs.y + obs.h + PLAYER_RADIUS : obs.y - PLAYER_RADIUS;
      }
    }
  }

  player.x = newX;
  player.y = newY;

  // Shoot
  if (input.shoot && now - player.lastShot >= BULLET_COOLDOWN) {
    player.lastShot = now;
    const cos = Math.cos(input.angle);
    const sin = Math.sin(input.angle);
    state.bullets.push({
      id: uuid(),
      ownerId: playerId,
      x: player.x + cos * (PLAYER_RADIUS + 5),
      y: player.y + sin * (PLAYER_RADIUS + 5),
      vx: cos * BULLET_SPEED,
      vy: sin * BULLET_SPEED,
      damage: BULLET_DAMAGE,
      createdAt: now,
    });
  }
}

export function updateBullets(state: GameState, now: number): void {
  const map = GAME_MAPS[state.mapId];
  if (!map) return;
  const toRemove = new Set<string>();

  for (const bullet of state.bullets) {
    bullet.x += bullet.vx;
    bullet.y += bullet.vy;

    // Out of bounds
    if (bullet.x < -20 || bullet.x > map.width + 20 || bullet.y < -20 || bullet.y > map.height + 20) {
      toRemove.add(bullet.id);
      continue;
    }

    // Wall collision
    for (const obs of map.obstacles) {
      if (obs.type === "hazard") continue;
      if (circleRectCollision(bullet.x, bullet.y, BULLET_RADIUS, obs.x, obs.y, obs.w, obs.h)) {
        toRemove.add(bullet.id);
        break;
      }
    }

    if (toRemove.has(bullet.id)) continue;

    // Player collision
    for (const pid of Object.keys(state.players)) {
      if (pid === bullet.ownerId) continue;
      const target = state.players[pid];
      if (!target.alive) continue;
      const dx = target.x - bullet.x;
      const dy = target.y - bullet.y;
      if (dx * dx + dy * dy < (PLAYER_RADIUS + BULLET_RADIUS) ** 2) {
        target.hp -= bullet.damage;
        toRemove.add(bullet.id);
        if (target.hp <= 0) {
          killPlayer(state, pid, bullet.ownerId, now);
        }
        break;
      }
    }

    // Lifetime
    if (now - bullet.createdAt > 3000) {
      toRemove.add(bullet.id);
    }
  }

  state.bullets = state.bullets.filter((b) => !toRemove.has(b.id));
}

export function updatePickups(state: GameState, now: number): void {
  for (const pickup of state.pickups) {
    if (!pickup.active && now > pickup.respawnAt) {
      pickup.active = true;
    }
    if (!pickup.active) continue;

    for (const player of Object.values(state.players)) {
      if (!player.alive) continue;
      const dx = player.x - pickup.x;
      const dy = player.y - pickup.y;
      if (dx * dx + dy * dy < (PLAYER_RADIUS + 12) ** 2) {
        pickup.active = false;
        pickup.respawnAt = now + 10000;
        switch (pickup.type) {
          case "health":
            player.hp = Math.min(player.maxHp, player.hp + 30);
            break;
          case "speed":
            player.score += 5;
            break;
          case "shield":
            player.hp = Math.min(player.maxHp + 20, player.hp + 20);
            break;
          case "coin":
            player.score += 10;
            break;
        }
      }
    }
  }
}

export function respawnPlayers(state: GameState, now: number): void {
  const map = GAME_MAPS[state.mapId];
  if (!map) return;
  for (const player of Object.values(state.players)) {
    if (!player.alive && player.respawnAt > 0 && now >= player.respawnAt) {
      const spawnIdx = Math.floor(Math.random() * map.spawnPoints.length);
      const spawn = map.spawnPoints[spawnIdx];
      player.x = spawn.x;
      player.y = spawn.y;
      player.hp = PLAYER_MAX_HP;
      player.alive = true;
      player.vx = 0;
      player.vy = 0;
      player.respawnAt = 0;
    }
  }
}

function killPlayer(state: GameState, victimId: string, killerId: string | null, now: number): void {
  const victim = state.players[victimId];
  if (!victim) return;
  victim.alive = false;
  victim.hp = 0;
  victim.deaths += 1;
  victim.respawnAt = now + RESPAWN_TIME;

  if (killerId && state.players[killerId]) {
    state.players[killerId].kills += 1;
    state.players[killerId].score += 10;
  }
}

function circleRectCollision(
  cx: number, cy: number, cr: number,
  rx: number, ry: number, rw: number, rh: number
): boolean {
  const nearX = Math.max(rx, Math.min(cx, rx + rw));
  const nearY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - nearX;
  const dy = cy - nearY;
  return dx * dx + dy * dy < cr * cr;
}

export function getWinner(state: GameState): PlayerState | null {
  const players = Object.values(state.players);
  if (players.length === 0) return null;
  return players.sort((a, b) => b.score - a.score)[0];
}
