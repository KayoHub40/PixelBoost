import type { GameState, PlayerState, BulletState, Pickup, Obstacle } from "./game-types";
import { GAME_MAPS } from "./maps";
import { SKINS, PLAYER_RADIUS, BULLET_RADIUS } from "./game-types";

const skinColors = new Map(SKINS.map((s) => [s.id, s.color]));

interface Camera {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  zoom: number;
  shake: number;
}

const particles: Array<{
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; color: string; size: number;
}> = [];

function addParticles(x: number, y: number, color: string, count: number) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 3;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 30 + Math.random() * 20,
      maxLife: 50,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  clientId: string | null,
  camera: Camera,
  canvasWidth: number,
  canvasHeight: number
) {
  const map = GAME_MAPS[state.mapId];
  if (!map) return;

  // Update camera
  const me = clientId ? state.players[clientId] : null;
  if (me) {
    camera.targetX = me.x - canvasWidth / 2;
    camera.targetY = me.y - canvasHeight / 2;
  } else {
    camera.targetX = map.width / 2 - canvasWidth / 2;
    camera.targetY = map.height / 2 - canvasHeight / 2;
  }
  camera.x += (camera.targetX - camera.x) * 0.1;
  camera.y += (camera.targetY - camera.y) * 0.1;

  // Clamp camera
  camera.x = Math.max(0, Math.min(map.width - canvasWidth, camera.x));
  camera.y = Math.max(0, Math.min(map.height - canvasHeight, camera.y));

  // Screen shake
  let shakeX = 0, shakeY = 0;
  if (camera.shake > 0) {
    shakeX = (Math.random() - 0.5) * camera.shake * 4;
    shakeY = (Math.random() - 0.5) * camera.shake * 4;
    camera.shake *= 0.9;
    if (camera.shake < 0.1) camera.shake = 0;
  }

  ctx.save();
  ctx.translate(-camera.x + shakeX, -camera.y + shakeY);

  // Background
  ctx.fillStyle = map.bgColor;
  ctx.fillRect(0, 0, map.width, map.height);

  // Grid
  ctx.strokeStyle = map.gridColor;
  ctx.lineWidth = 0.5;
  const gridSize = 40;
  for (let x = 0; x <= map.width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, map.height);
    ctx.stroke();
  }
  for (let y = 0; y <= map.height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(map.width, y);
    ctx.stroke();
  }

  // Border
  ctx.strokeStyle = "#6366f1";
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, map.width, map.height);

  // Obstacles
  for (const obs of map.obstacles) {
    drawObstacle(ctx, obs, state.tick);
  }

  // Pickups
  for (const pickup of state.pickups) {
    if (pickup.active) {
      drawPickup(ctx, pickup, state.tick);
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    p.vx *= 0.95;
    p.vy *= 0.95;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Bullets
  for (const bullet of state.bullets) {
    drawBullet(ctx, bullet);
  }

  // Players
  const playerArr = Object.values(state.players);
  for (const player of playerArr) {
    drawPlayer(ctx, player, player.id === clientId, state.tick);
  }

  ctx.restore();

  // HUD
  drawHUD(ctx, state, clientId, canvasWidth, canvasHeight);
}

function drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, tick: number) {
  let x = obs.x;
  let y = obs.y;

  if (obs.moving && obs.moveRange && obs.moveSpeed) {
    const offset = Math.sin(tick * 0.02 * obs.moveSpeed) * obs.moveRange;
    if (obs.moveAxis === "x") x += offset;
    else y += offset;
  }

  if (obs.type === "hazard") {
    const pulse = 0.7 + Math.sin(tick * 0.1) * 0.3;
    ctx.fillStyle = obs.color;
    ctx.globalAlpha = pulse;
    ctx.fillRect(x, y, obs.w, obs.h);
    ctx.globalAlpha = 1;
    // Glow
    ctx.shadowColor = obs.color;
    ctx.shadowBlur = 15;
    ctx.fillRect(x, y, obs.w, obs.h);
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = obs.color;
    ctx.fillRect(x, y, obs.w, obs.h);

    // Highlight
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(x, y, obs.w, 3);
    ctx.fillRect(x, y, 3, obs.h);

    // Border
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, obs.w, obs.h);
  }
}

function drawPickup(ctx: CanvasRenderingContext2D, pickup: Pickup, tick: number) {
  const bobY = Math.sin(tick * 0.05) * 4;
  const x = pickup.x;
  const y = pickup.y + bobY;
  const size = 12;

  let color: string;
  let icon: string;
  switch (pickup.type) {
    case "health": color = "#22c55e"; icon = "+"; break;
    case "speed": color = "#eab308"; icon = "⚡"; break;
    case "shield": color = "#3b82f6"; icon = "🛡"; break;
    case "coin": color = "#f59e0b"; icon = "●"; break;
    default: color = "#fff"; icon = "?";
  }

  // Glow
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Icon
  ctx.fillStyle = "#fff";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(icon, x, y);
}

function drawBullet(ctx: CanvasRenderingContext2D, bullet: BulletState) {
  ctx.fillStyle = "#facc15";
  ctx.shadowColor = "#facc15";
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(bullet.x, bullet.y, BULLET_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Trail
  ctx.strokeStyle = "rgba(250, 204, 21, 0.3)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bullet.x, bullet.y);
  ctx.lineTo(bullet.x - bullet.vx * 2, bullet.y - bullet.vy * 2);
  ctx.stroke();
}

function drawPlayer(ctx: CanvasRenderingContext2D, player: PlayerState, isMe: boolean, tick: number) {
  if (!player.alive) {
    // Death marker
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }

  const color = skinColors.get(player.skin) || "#3b82f6";

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS + 2, PLAYER_RADIUS * 0.8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = color;
  if (isMe) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 15;
  }
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Body highlight
  const grad = ctx.createRadialGradient(
    player.x - 5, player.y - 5, 2,
    player.x, player.y, PLAYER_RADIUS
  );
  grad.addColorStop(0, "rgba(255,255,255,0.25)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // Direction indicator (gun)
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(
    player.x + Math.cos(player.angle) * PLAYER_RADIUS * 0.5,
    player.y + Math.sin(player.angle) * PLAYER_RADIUS * 0.5
  );
  ctx.lineTo(
    player.x + Math.cos(player.angle) * (PLAYER_RADIUS + 10),
    player.y + Math.sin(player.angle) * (PLAYER_RADIUS + 10)
  );
  ctx.stroke();
  ctx.lineCap = "butt";

  // HP bar
  const hpW = 36;
  const hpH = 4;
  const hpX = player.x - hpW / 2;
  const hpY = player.y - PLAYER_RADIUS - 12;
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(hpX, hpY, hpW, hpH);
  const hpRatio = player.hp / player.maxHp;
  ctx.fillStyle = hpRatio > 0.5 ? "#22c55e" : hpRatio > 0.25 ? "#eab308" : "#ef4444";
  ctx.fillRect(hpX, hpY, hpW * hpRatio, hpH);

  // Name
  ctx.fillStyle = isMe ? "#fff" : "#cbd5e1";
  ctx.font = `bold 11px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(player.name, player.x, hpY - 3);

  // Score badge
  if (player.score > 0) {
    ctx.fillStyle = "rgba(250, 204, 21, 0.9)";
    ctx.font = "bold 9px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`${player.score}`, player.x, player.y + PLAYER_RADIUS + 4);
  }
}

function drawHUD(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  clientId: string | null,
  cw: number,
  ch: number
) {
  const me = clientId ? state.players[clientId] : null;

  // Timer
  const mins = Math.floor(state.timeLeft / 60);
  const secs = state.timeLeft % 60;
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(cw / 2 - 45, 8, 90, 32);
  ctx.fillStyle = state.timeLeft <= 30 ? "#ef4444" : "#fff";
  ctx.font = "bold 18px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${mins}:${secs.toString().padStart(2, "0")}`, cw / 2, 24);

  // Scoreboard (top right)
  const players = Object.values(state.players).sort((a, b) => b.score - a.score);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(cw - 180, 8, 170, 24 + players.length * 20);

  ctx.fillStyle = "#a78bfa";
  ctx.font = "bold 11px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("SCOREBOARD", cw - 170, 24);

  players.forEach((p, i) => {
    const y = 44 + i * 20;
    ctx.fillStyle = p.id === clientId ? "#facc15" : "#e2e8f0";
    ctx.font = `${p.id === clientId ? "bold " : ""}11px sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText(`${p.name}`, cw - 170, y);
    ctx.textAlign = "right";
    ctx.fillText(`${p.kills}K ${p.deaths}D ${p.score}P`, cw - 18, y);
  });

  // My HP (bottom)
  if (me) {
    const barW = 200;
    const barH = 16;
    const barX = cw / 2 - barW / 2;
    const barY = ch - 40;
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
    const ratio = me.hp / me.maxHp;
    ctx.fillStyle = ratio > 0.5 ? "#22c55e" : ratio > 0.25 ? "#eab308" : "#ef4444";
    ctx.fillRect(barX, barY, barW * ratio, barH);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`HP: ${me.hp}/${me.maxHp}`, cw / 2, barY + barH / 2);

    // Kill/Death display
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(8, ch - 40, 120, 32);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`K: ${me.kills}  D: ${me.deaths}`, 16, ch - 22);

    // Respawn overlay
    if (!me.alive) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = "#ef4444";
      ctx.font = "bold 36px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ELIMINATED", cw / 2, ch / 2 - 20);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "18px sans-serif";
      ctx.fillText("Respawning...", cw / 2, ch / 2 + 20);
    }
  }

  // Countdown overlay
  if (state.status === "countdown") {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 80px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(state.countdownValue > 0 ? `${state.countdownValue}` : "GO!", cw / 2, ch / 2);
  }

  // Finished overlay
  if (state.status === "finished") {
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(0, 0, cw, ch);

    const winner = players[0];
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 42px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("MATCH OVER", cw / 2, ch / 2 - 60);

    if (winner) {
      ctx.fillStyle = "#fff";
      ctx.font = "bold 28px sans-serif";
      ctx.fillText(`🏆 ${winner.name} wins!`, cw / 2, ch / 2);
      ctx.font = "16px sans-serif";
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(`${winner.kills} Kills | ${winner.score} Points`, cw / 2, ch / 2 + 35);
    }

    ctx.fillStyle = "#6366f1";
    ctx.font = "14px sans-serif";
    ctx.fillText("Press ESC to return to lobby", cw / 2, ch / 2 + 80);
  }

  // Waiting overlay
  if (state.status === "waiting") {
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "#a78bfa";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Waiting for players...", cw / 2, ch / 2 - 20);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px sans-serif";
    ctx.fillText(`${Object.keys(state.players).length} player(s) in room`, cw / 2, ch / 2 + 15);
    ctx.fillStyle = "#6366f1";
    ctx.font = "14px sans-serif";
    ctx.fillText("Host: Press START to begin", cw / 2, ch / 2 + 45);
  }
}

export function createCamera(): Camera {
  return { x: 0, y: 0, targetX: 0, targetY: 0, zoom: 1, shake: 0 };
}
