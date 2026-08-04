// ─── Game Constants ───
export const TICK_RATE = 60;
export const CANVAS_WIDTH = 1200;
export const CANVAS_HEIGHT = 800;
export const PLAYER_RADIUS = 18;
export const PLAYER_SPEED = 4.5;
export const PLAYER_MAX_HP = 100;
export const BULLET_SPEED = 12;
export const BULLET_RADIUS = 4;
export const BULLET_DAMAGE = 15;
export const BULLET_COOLDOWN = 200;
export const RESPAWN_TIME = 3000;
export const MATCH_DURATION = 180;
export const XP_PER_KILL = 25;
export const XP_PER_WIN = 100;
export const COINS_PER_KILL = 5;
export const COINS_PER_WIN = 20;
export const XP_PER_LEVEL = 200;

// ─── Types ───
export interface Vec2 {
  x: number;
  y: number;
}

export interface PlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  kills: number;
  deaths: number;
  score: number;
  skin: string;
  alive: boolean;
  respawnAt: number;
  lastShot: number;
}

export interface BulletState {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  createdAt: number;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  type: "wall" | "box" | "hazard" | "platform";
  color: string;
  moving?: boolean;
  moveAxis?: "x" | "y";
  moveRange?: number;
  moveSpeed?: number;
}

export interface Pickup {
  id: string;
  x: number;
  y: number;
  type: "health" | "speed" | "shield" | "coin";
  active: boolean;
  respawnAt: number;
}

export interface GameMapData {
  id: string;
  name: string;
  description: string;
  width: number;
  height: number;
  obstacles: Obstacle[];
  spawnPoints: Vec2[];
  pickups: Pickup[];
  theme: string;
  bgColor: string;
  gridColor: string;
}

export interface GameState {
  tick: number;
  players: Record<string, PlayerState>;
  bullets: BulletState[];
  pickups: Pickup[];
  timeLeft: number;
  status: "waiting" | "countdown" | "playing" | "finished";
  countdownValue: number;
  mapId: string;
}

export interface RoomInfo {
  id: number;
  code: string;
  name: string;
  hostId: number;
  mapId: string;
  gameMode: string;
  maxPlayers: number;
  currentPlayers: number;
  isPrivate: boolean;
  region: string;
  status: string;
  players: RoomPlayer[];
}

export interface RoomPlayer {
  id: number;
  username: string;
  displayName: string;
  level: number;
  skin: string;
  isReady: boolean;
  isHost: boolean;
  isSpectator: boolean;
}

export interface PlayerInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  shoot: boolean;
  angle: number;
  tick: number;
}

export interface PlayerProfile {
  id: number;
  username: string;
  displayName: string;
  level: number;
  xp: number;
  coins: number;
  gems: number;
  totalWins: number;
  totalLosses: number;
  totalKills: number;
  totalDeaths: number;
  totalMatches: number;
  title: string;
  equippedSkin: string;
  isAdmin: boolean;
}

export interface Achievement {
  key: string;
  name: string;
  description: string;
  icon: string;
  xpReward: number;
  coinReward: number;
  requirement: number;
  category: string;
  progress: number;
  completed: boolean;
}

export interface DailyMission {
  id: number;
  missionKey: string;
  description: string;
  target: number;
  progress: number;
  xpReward: number;
  coinReward: number;
  completed: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  playerName: string;
  score: number;
  playerId: number;
}

export interface ChatMessage {
  id: number;
  channel: string;
  playerId: number;
  playerName: string;
  message: string;
  createdAt: string;
}

export const GAME_MODES = [
  { id: "deathmatch", name: "Deathmatch", description: "Free for all - most kills wins" },
  { id: "survival", name: "Survival", description: "Last player standing" },
  { id: "team_dm", name: "Team Deathmatch", description: "Team vs Team combat" },
] as const;

export const REGIONS = [
  { id: "auto", name: "Auto (Best)" },
  { id: "na", name: "North America" },
  { id: "eu", name: "Europe" },
  { id: "asia", name: "Asia Pacific" },
] as const;

export const SKINS: readonly { id: string; name: string; color: string; cost: number }[] = [
  { id: "default", name: "Default", color: "#3b82f6", cost: 0 },
  { id: "flame", name: "Flame", color: "#ef4444", cost: 100 },
  { id: "toxic", name: "Toxic", color: "#22c55e", cost: 100 },
  { id: "royal", name: "Royal", color: "#a855f7", cost: 200 },
  { id: "golden", name: "Golden", color: "#eab308", cost: 500 },
  { id: "ice", name: "Ice", color: "#06b6d4", cost: 200 },
  { id: "shadow", name: "Shadow", color: "#1e293b", cost: 300 },
  { id: "neon", name: "Neon", color: "#f0abfc", cost: 400 },
  { id: "crimson", name: "Crimson", color: "#dc2626", cost: 250 },
  { id: "ocean", name: "Ocean", color: "#0284c7", cost: 150 },
];

export const TITLES: readonly { id: string; name: string; cost: number }[] = [
  { id: "Rookie", name: "Rookie", cost: 0 },
  { id: "Warrior", name: "Warrior", cost: 200 },
  { id: "Veteran", name: "Veteran", cost: 500 },
  { id: "Champion", name: "Champion", cost: 1000 },
  { id: "Legend", name: "Legend", cost: 2500 },
  { id: "Destroyer", name: "Destroyer", cost: 800 },
  { id: "Phantom", name: "Phantom", cost: 600 },
  { id: "Ace", name: "Ace", cost: 1500 },
];
