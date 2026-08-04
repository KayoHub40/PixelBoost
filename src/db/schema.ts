import {
  pgTable,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  jsonb,
  serial,
  bigint,
} from "drizzle-orm/pg-core";

// ─── Players ───
export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 32 }).notNull().unique(),
  displayName: varchar("display_name", { length: 64 }).notNull(),
  email: varchar("email", { length: 255 }),
  passwordHash: text("password_hash"),
  authProvider: varchar("auth_provider", { length: 20 }).default("guest"),
  avatarUrl: text("avatar_url"),
  level: integer("level").default(1).notNull(),
  xp: integer("xp").default(0).notNull(),
  coins: integer("coins").default(500).notNull(),
  gems: integer("gems").default(10).notNull(),
  totalWins: integer("total_wins").default(0).notNull(),
  totalLosses: integer("total_losses").default(0).notNull(),
  totalKills: integer("total_kills").default(0).notNull(),
  totalDeaths: integer("total_deaths").default(0).notNull(),
  totalMatches: integer("total_matches").default(0).notNull(),
  totalPlaytime: integer("total_playtime").default(0).notNull(),
  title: varchar("title", { length: 64 }).default("Rookie"),
  equippedSkin: varchar("equipped_skin", { length: 64 }).default("default"),
  equippedEmote: varchar("equipped_emote", { length: 64 }).default("wave"),
  settings: jsonb("settings").default({}),
  isOnline: boolean("is_online").default(false),
  isBanned: boolean("is_banned").default(false),
  isAdmin: boolean("is_admin").default(false),
  lastLoginAt: timestamp("last_login_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Friends ───
export const friends = pgTable("friends", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull(),
  friendId: integer("friend_id").notNull(),
  status: varchar("status", { length: 20 }).default("pending").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Rooms ───
export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 8 }).notNull().unique(),
  name: varchar("name", { length: 64 }).notNull(),
  hostId: integer("host_id").notNull(),
  mapId: varchar("map_id", { length: 32 }).default("arena_1").notNull(),
  gameMode: varchar("game_mode", { length: 32 }).default("deathmatch").notNull(),
  maxPlayers: integer("max_players").default(8).notNull(),
  currentPlayers: integer("current_players").default(0).notNull(),
  isPrivate: boolean("is_private").default(false),
  password: text("password"),
  region: varchar("region", { length: 20 }).default("auto"),
  status: varchar("status", { length: 20 }).default("waiting").notNull(),
  settings: jsonb("settings").default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Matches ───
export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  roomCode: varchar("room_code", { length: 8 }).notNull(),
  mapId: varchar("map_id", { length: 32 }).notNull(),
  gameMode: varchar("game_mode", { length: 32 }).notNull(),
  winnerId: integer("winner_id"),
  duration: integer("duration").default(0),
  playerCount: integer("player_count").default(0),
  results: jsonb("results").default([]),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  endedAt: timestamp("ended_at"),
});

// ─── Achievements ───
export const achievements = pgTable("achievements", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 8 }).default("🏆"),
  xpReward: integer("xp_reward").default(100),
  coinReward: integer("coin_reward").default(50),
  requirement: integer("requirement").default(1),
  category: varchar("category", { length: 32 }).default("general"),
});

// ─── Player Achievements ───
export const playerAchievements = pgTable("player_achievements", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull(),
  achievementKey: varchar("achievement_key", { length: 64 }).notNull(),
  progress: integer("progress").default(0).notNull(),
  completed: boolean("completed").default(false),
  completedAt: timestamp("completed_at"),
});

// ─── Inventory ───
export const inventory = pgTable("inventory", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull(),
  itemType: varchar("item_type", { length: 32 }).notNull(),
  itemKey: varchar("item_key", { length: 64 }).notNull(),
  acquiredAt: timestamp("acquired_at").defaultNow().notNull(),
});

// ─── Daily Missions ───
export const dailyMissions = pgTable("daily_missions", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull(),
  missionKey: varchar("mission_key", { length: 64 }).notNull(),
  description: text("description").notNull(),
  target: integer("target").default(1).notNull(),
  progress: integer("progress").default(0).notNull(),
  xpReward: integer("xp_reward").default(50).notNull(),
  coinReward: integer("coin_reward").default(25).notNull(),
  completed: boolean("completed").default(false),
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
});

// ─── Chat Messages ───
export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  channel: varchar("channel", { length: 64 }).notNull(),
  playerId: integer("player_id").notNull(),
  playerName: varchar("player_name", { length: 32 }).notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Reports ───
export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  reporterId: integer("reporter_id").notNull(),
  targetId: integer("target_id").notNull(),
  reason: varchar("reason", { length: 64 }).notNull(),
  details: text("details"),
  status: varchar("status", { length: 20 }).default("pending"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ─── Leaderboard (cached) ───
export const leaderboard = pgTable("leaderboard", {
  id: serial("id").primaryKey(),
  playerId: integer("player_id").notNull(),
  playerName: varchar("player_name", { length: 32 }).notNull(),
  period: varchar("period", { length: 20 }).notNull(),
  score: integer("score").default(0).notNull(),
  rank: integer("rank").default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
