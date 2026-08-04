"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { usePlayer, useGameClient } from "@/lib/hooks";
import { renderGame, createCamera } from "@/lib/renderer";
import { MAP_LIST } from "@/lib/maps";
import {
  GAME_MODES,
  REGIONS,
  SKINS,
  TITLES,
  XP_PER_LEVEL,
  type PlayerProfile,
  type Achievement,
  type DailyMission,
  type LeaderboardEntry,
  type ChatMessage,
} from "@/lib/game-types";

// ═══════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════
export default function App() {
  const { player, loading, login, register, playAsGuest, logout, refreshProfile } = usePlayer();
  const [view, setView] = useState<string>("lobby");
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [roomMapId, setRoomMapId] = useState("arena_1");
  const [isSpectating, setIsSpectating] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const showNotification = useCallback((msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3000);
  }, []);

  const handleQuickMatch = async () => {
    if (!player) return;
    try {
      const res = await fetch("/api/rooms/quickmatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: player.id }),
      });
      const room = await res.json();
      if (room.code) {
        setRoomCode(room.code);
        setRoomMapId(room.mapId);
        setIsSpectating(false);
        setView("game");
      }
    } catch {
      showNotification("Failed to find match");
    }
  };

  const handleCreateRoom = async (opts: {
    name: string;
    mapId: string;
    gameMode: string;
    maxPlayers: number;
    isPrivate: boolean;
    password: string;
    region: string;
  }) => {
    if (!player) return;
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...opts, hostId: player.id }),
      });
      const room = await res.json();
      if (room.code) {
        setRoomCode(room.code);
        setRoomMapId(room.mapId);
        setIsSpectating(false);
        setView("game");
        showNotification(`Room created: ${room.code}`);
      }
    } catch {
      showNotification("Failed to create room");
    }
  };

  const handleJoinRoom = async (code: string) => {
    if (!player) return;
    try {
      const res = await fetch("/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, playerId: player.id }),
      });
      const room = await res.json();
      if (room.error) {
        showNotification(room.error);
        return;
      }
      setRoomCode(room.code);
      setRoomMapId(room.mapId);
      setIsSpectating(false);
      setView("game");
    } catch {
      showNotification("Failed to join room");
    }
  };

  const handleSpectate = (code: string, mapId: string) => {
    setRoomCode(code);
    setRoomMapId(mapId);
    setIsSpectating(true);
    setView("game");
  };

  const handleBackToLobby = () => {
    setView("lobby");
    setRoomCode(null);
    if (player) refreshProfile();
  };

  if (loading) return <LoadingScreen />;
  if (!player) return <AuthScreen onLogin={login} onRegister={register} onGuest={playAsGuest} />;

  return (
    <div className="min-h-screen">
      {notification && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] animate-fade-in">
          <div className="bg-primary/90 text-white px-6 py-3 rounded-xl shadow-lg font-medium">{notification}</div>
        </div>
      )}

      {view === "lobby" && (
        <LobbyScreen
          player={player}
          onQuickMatch={handleQuickMatch}
          onCreateRoom={() => setView("create-room")}
          onJoinRoom={() => setView("join-room")}
          onBrowseRooms={() => setView("browse-rooms")}
          onProfile={() => setView("profile")}
          onShop={() => setView("shop")}
          onLeaderboard={() => setView("leaderboard")}
          onAchievements={() => setView("achievements")}
          onFriends={() => setView("friends")}
          onSettings={() => setView("settings")}
          onAdmin={() => setView("admin")}
          onLogout={logout}
        />
      )}

      {view === "create-room" && (
        <CreateRoomScreen onBack={() => setView("lobby")} onCreate={handleCreateRoom} />
      )}

      {view === "join-room" && (
        <JoinRoomScreen onBack={() => setView("lobby")} onJoin={handleJoinRoom} />
      )}

      {view === "browse-rooms" && (
        <BrowseRoomsScreen
          onBack={() => setView("lobby")}
          onJoin={handleJoinRoom}
          onSpectate={handleSpectate}
        />
      )}

      {view === "game" && roomCode && (
        <GameScreen
          player={player}
          roomCode={roomCode}
          mapId={roomMapId}
          isSpectator={isSpectating}
          onBack={handleBackToLobby}
        />
      )}

      {view === "profile" && (
        <ProfileScreen player={player} onBack={() => setView("lobby")} onRefresh={refreshProfile} />
      )}

      {view === "shop" && (
        <ShopScreen player={player} onBack={() => setView("lobby")} onRefresh={refreshProfile} showNotification={showNotification} />
      )}

      {view === "leaderboard" && <LeaderboardScreen onBack={() => setView("lobby")} />}
      {view === "achievements" && <AchievementsScreen player={player} onBack={() => setView("lobby")} />}
      {view === "friends" && <FriendsScreen player={player} onBack={() => setView("lobby")} showNotification={showNotification} />}
      {view === "settings" && <SettingsScreen onBack={() => setView("lobby")} />}
      {view === "admin" && player.isAdmin && <AdminScreen onBack={() => setView("lobby")} />}
    </div>
  );
}

// ═══════════════════════════════════════════
// LOADING SCREEN
// ═══════════════════════════════════════════
function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0f0d1a]">
      <div className="text-center animate-fade-in">
        <div className="text-6xl mb-4 animate-float">⚡</div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
          PROJECT VELOCITY
        </h1>
        <p className="text-slate-400 mt-2">Loading...</p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// AUTH SCREEN
// ═══════════════════════════════════════════
function AuthScreen({
  onLogin,
  onRegister,
  onGuest,
}: {
  onLogin: (u: string, p?: string) => Promise<unknown>;
  onRegister: (u: string, p?: string, d?: string) => Promise<unknown>;
  onGuest: () => Promise<unknown>;
}) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await onLogin(username, password || undefined);
      } else {
        await onRegister(username, password || undefined, username);
      }
    } catch (err: unknown) {
      setError((err as Error).message);
    }
    setLoading(false);
  };

  const handleGuest = async () => {
    setLoading(true);
    try { await onGuest(); } catch { setError("Failed to create guest account"); }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0f0d1a] p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8 animate-fade-in">
          <div className="text-7xl mb-4 animate-float">⚡</div>
          <h1 className="text-4xl font-extrabold bg-gradient-to-r from-indigo-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
            PROJECT VELOCITY
          </h1>
          <p className="text-slate-400 mt-2">Fast-Paced Multiplayer Arena</p>
        </div>

        <div className="card animate-fade-in" style={{ animationDelay: "0.1s" }}>
          <div className="flex mb-6 bg-surface-dark rounded-lg p-1">
            <button
              className={`flex-1 py-2 rounded-md text-sm font-semibold transition ${mode === "login" ? "bg-primary text-white" : "text-slate-400"}`}
              onClick={() => setMode("login")}
            >
              Login
            </button>
            <button
              className={`flex-1 py-2 rounded-md text-sm font-semibold transition ${mode === "register" ? "bg-primary text-white" : "text-slate-400"}`}
              onClick={() => setMode("register")}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm text-slate-400 mb-1 block">Username</label>
              <input
                type="text"
                className="input-field"
                placeholder="Enter username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={20}
              />
            </div>
            <div>
              <label className="text-sm text-slate-400 mb-1 block">Password (optional)</label>
              <input
                type="password"
                className="input-field"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-red-400 text-sm">{error}</p>}
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? "Loading..." : mode === "login" ? "Login" : "Create Account"}
            </button>
          </form>

          <div className="mt-4 flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-700" />
            <span className="text-slate-500 text-sm">or</span>
            <div className="flex-1 h-px bg-slate-700" />
          </div>

          <button className="btn-secondary w-full mt-4" onClick={handleGuest} disabled={loading}>
            🎮 Play as Guest
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// LOBBY SCREEN
// ═══════════════════════════════════════════
function LobbyScreen({
  player,
  onQuickMatch,
  onCreateRoom,
  onJoinRoom,
  onBrowseRooms,
  onProfile,
  onShop,
  onLeaderboard,
  onAchievements,
  onFriends,
  onSettings,
  onAdmin,
  onLogout,
}: {
  player: PlayerProfile;
  onQuickMatch: () => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onBrowseRooms: () => void;
  onProfile: () => void;
  onShop: () => void;
  onLeaderboard: () => void;
  onAchievements: () => void;
  onFriends: () => void;
  onSettings: () => void;
  onAdmin: () => void;
  onLogout: () => void;
}) {
  const [missions, setMissions] = useState<DailyMission[]>([]);
  const xpProgress = (player.xp % XP_PER_LEVEL) / XP_PER_LEVEL;

  useEffect(() => {
    fetch(`/api/missions?playerId=${player.id}`)
      .then((r) => r.json())
      .then(setMissions)
      .catch(() => {});
  }, [player.id]);

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-7xl mx-auto">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 mb-6 animate-fade-in">
        <div className="flex items-center gap-3">
          <span className="text-4xl">⚡</span>
          <div>
            <h1 className="text-2xl font-extrabold bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              PROJECT VELOCITY
            </h1>
            <p className="text-xs text-slate-500">Real-Time Multiplayer Arena</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={onProfile} className="flex items-center gap-2 card px-3 py-2 cursor-pointer hover:border-primary/50">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white font-bold text-sm">
              {player.displayName[0].toUpperCase()}
            </div>
            <div className="text-left">
              <div className="text-sm font-semibold">{player.displayName}</div>
              <div className="text-xs text-slate-400">Lvl {player.level} • {player.title}</div>
            </div>
          </button>
          <div className="flex gap-2 text-sm">
            <span className="badge bg-yellow-500/20 text-yellow-400">🪙 {player.coins}</span>
            <span className="badge bg-purple-500/20 text-purple-400">💎 {player.gems}</span>
          </div>
        </div>
      </header>

      {/* XP Bar */}
      <div className="card mb-6 animate-fade-in" style={{ animationDelay: "0.05s" }}>
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-semibold">Level {player.level}</span>
          <span className="text-xs text-slate-400">{player.xp % XP_PER_LEVEL} / {XP_PER_LEVEL} XP</span>
        </div>
        <div className="progress-bar">
          <div className="progress-bar-fill" style={{ width: `${xpProgress * 100}%` }} />
        </div>
      </div>

      {/* Main Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <button
          onClick={onQuickMatch}
          className="card py-8 text-center cursor-pointer hover:border-primary/60 transition-all group animate-fade-in animate-pulse-glow"
          style={{ animationDelay: "0.1s" }}
        >
          <div className="text-5xl mb-3 group-hover:scale-110 transition-transform">🚀</div>
          <div className="text-xl font-bold text-white">PLAY NOW</div>
          <div className="text-sm text-slate-400 mt-1">Quick Matchmaking</div>
        </button>

        <button
          onClick={onCreateRoom}
          className="card py-8 text-center cursor-pointer hover:border-accent/60 transition-all group animate-fade-in"
          style={{ animationDelay: "0.15s" }}
        >
          <div className="text-5xl mb-3 group-hover:scale-110 transition-transform">🏗️</div>
          <div className="text-xl font-bold text-white">Create Room</div>
          <div className="text-sm text-slate-400 mt-1">Custom game settings</div>
        </button>

        <button
          onClick={onJoinRoom}
          className="card py-8 text-center cursor-pointer hover:border-green-500/60 transition-all group animate-fade-in"
          style={{ animationDelay: "0.2s" }}
        >
          <div className="text-5xl mb-3 group-hover:scale-110 transition-transform">🔗</div>
          <div className="text-xl font-bold text-white">Join Room</div>
          <div className="text-sm text-slate-400 mt-1">Enter room code</div>
        </button>
      </div>

      {/* Secondary Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
        {[
          { icon: "🌐", label: "Browse Rooms", action: onBrowseRooms },
          { icon: "🏆", label: "Leaderboard", action: onLeaderboard },
          { icon: "⭐", label: "Achievements", action: onAchievements },
          { icon: "👥", label: "Friends", action: onFriends },
          { icon: "🛒", label: "Shop", action: onShop },
          { icon: "⚙️", label: "Settings", action: onSettings },
        ].map((item, i) => (
          <button
            key={item.label}
            onClick={item.action}
            className="card py-4 text-center cursor-pointer hover:border-primary/40 transition-all animate-fade-in"
            style={{ animationDelay: `${0.25 + i * 0.05}s` }}
          >
            <div className="text-2xl mb-1">{item.icon}</div>
            <div className="text-xs font-semibold">{item.label}</div>
          </button>
        ))}
      </div>

      {/* Daily Missions */}
      <div className="card mb-6 animate-fade-in" style={{ animationDelay: "0.55s" }}>
        <h3 className="text-lg font-bold mb-3 flex items-center gap-2">📋 Daily Missions</h3>
        {missions.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {missions.map((m) => (
              <div key={m.id} className={`p-3 rounded-lg ${m.completed ? "bg-green-500/10 border border-green-500/30" : "bg-surface-dark"}`}>
                <div className="text-sm font-semibold">{m.description}</div>
                <div className="flex justify-between mt-2 text-xs text-slate-400">
                  <span>{m.progress}/{m.target}</span>
                  <span>+{m.xpReward}XP +{m.coinReward}🪙</span>
                </div>
                <div className="progress-bar mt-2">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${Math.min(100, (m.progress / m.target) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-400 text-sm">Loading missions...</p>
        )}
      </div>

      {/* Stats Summary */}
      <div className="card animate-fade-in" style={{ animationDelay: "0.6s" }}>
        <h3 className="text-lg font-bold mb-3">📊 Your Stats</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: "Matches", value: player.totalMatches },
            { label: "Wins", value: player.totalWins },
            { label: "Kills", value: player.totalKills },
            { label: "Deaths", value: player.totalDeaths },
            {
              label: "K/D Ratio",
              value: player.totalDeaths > 0
                ? (player.totalKills / player.totalDeaths).toFixed(2)
                : player.totalKills.toString(),
            },
          ].map((s) => (
            <div key={s.label} className="text-center">
              <div className="text-2xl font-bold text-white">{s.value}</div>
              <div className="text-xs text-slate-400">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 flex flex-wrap gap-3 justify-between items-center animate-fade-in" style={{ animationDelay: "0.65s" }}>
        <div className="flex gap-2">
          {player.isAdmin && (
            <button onClick={onAdmin} className="btn-secondary text-sm">🔧 Admin Panel</button>
          )}
        </div>
        <button onClick={onLogout} className="text-sm text-slate-500 hover:text-red-400 transition">Logout</button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// CREATE ROOM
// ═══════════════════════════════════════════
function CreateRoomScreen({
  onBack,
  onCreate,
}: {
  onBack: () => void;
  onCreate: (opts: {
    name: string;
    mapId: string;
    gameMode: string;
    maxPlayers: number;
    isPrivate: boolean;
    password: string;
    region: string;
  }) => void;
}) {
  const [name, setName] = useState("My Room");
  const [mapId, setMapId] = useState("arena_1");
  const [gameMode, setGameMode] = useState("deathmatch");
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [isPrivate, setIsPrivate] = useState(false);
  const [password, setPassword] = useState("");
  const [region, setRegion] = useState("auto");

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-2xl mx-auto">
      <button onClick={onBack} className="btn-secondary mb-6">← Back</button>
      <div className="card animate-fade-in">
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">🏗️ Create Room</h2>
        <div className="space-y-4">
          <div>
            <label className="text-sm text-slate-400 mb-1 block">Room Name</label>
            <input className="input-field" value={name} onChange={(e) => setName(e.target.value)} maxLength={32} />
          </div>
          <div>
            <label className="text-sm text-slate-400 mb-1 block">Map</label>
            <select className="select-field" value={mapId} onChange={(e) => setMapId(e.target.value)}>
              {MAP_LIST.map((m) => <option key={m.id} value={m.id}>{m.name} - {m.description}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-400 mb-1 block">Game Mode</label>
            <select className="select-field" value={gameMode} onChange={(e) => setGameMode(e.target.value)}>
              {GAME_MODES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm text-slate-400 mb-1 block">Max Players: {maxPlayers}</label>
            <input
              type="range"
              min={2}
              max={16}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(parseInt(e.target.value))}
              className="w-full"
            />
          </div>
          <div>
            <label className="text-sm text-slate-400 mb-1 block">Region</label>
            <select className="select-field" value={region} onChange={(e) => setRegion(e.target.value)}>
              {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              className="w-4 h-4"
              id="private"
            />
            <label htmlFor="private" className="text-sm">Private Room</label>
          </div>
          {isPrivate && (
            <div>
              <label className="text-sm text-slate-400 mb-1 block">Password</label>
              <input className="input-field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          )}
          <button
            className="btn-primary w-full text-lg py-4"
            onClick={() => onCreate({ name, mapId, gameMode, maxPlayers, isPrivate, password, region })}
          >
            🚀 Create Room
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// JOIN ROOM
// ═══════════════════════════════════════════
function JoinRoomScreen({
  onBack,
  onJoin,
}: {
  onBack: () => void;
  onJoin: (code: string) => void;
}) {
  const [code, setCode] = useState("");

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-md mx-auto flex flex-col justify-center">
      <button onClick={onBack} className="btn-secondary mb-6 self-start">← Back</button>
      <div className="card animate-fade-in text-center">
        <div className="text-5xl mb-4">🔗</div>
        <h2 className="text-2xl font-bold mb-2">Join Room</h2>
        <p className="text-slate-400 text-sm mb-6">Enter the room code to join</p>
        <input
          className="input-field text-center text-2xl tracking-[0.3em] uppercase font-mono mb-4"
          placeholder="AB3F9Q"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          maxLength={8}
        />
        <button className="btn-primary w-full" onClick={() => onJoin(code)} disabled={code.length < 4}>
          Join Game
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// BROWSE ROOMS
// ═══════════════════════════════════════════
function BrowseRoomsScreen({
  onBack,
  onJoin,
  onSpectate,
}: {
  onBack: () => void;
  onJoin: (code: string) => void;
  onSpectate: (code: string, mapId: string) => void;
}) {
  const [roomList, setRoomList] = useState<Array<{
    id: number; code: string; name: string; mapId: string; gameMode: string;
    maxPlayers: number; currentPlayers: number; status: string; region: string;
  }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/rooms")
      .then((r) => r.json())
      .then((data) => { setRoomList(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-4xl mx-auto">
      <button onClick={onBack} className="btn-secondary mb-6">← Back</button>
      <div className="card animate-fade-in">
        <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">🌐 Public Rooms</h2>
        {loading ? (
          <p className="text-slate-400">Loading rooms...</p>
        ) : roomList.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-4xl mb-3">🏜️</div>
            <p className="text-slate-400">No public rooms available</p>
            <p className="text-slate-500 text-sm mt-1">Create one or use Quick Match!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {roomList.map((room) => (
              <div key={room.id} className="flex flex-wrap items-center justify-between gap-3 p-4 bg-surface-dark rounded-lg">
                <div>
                  <div className="font-semibold">{room.name}</div>
                  <div className="text-xs text-slate-400 flex gap-3 mt-1">
                    <span>Code: {room.code}</span>
                    <span>{MAP_LIST.find((m) => m.id === room.mapId)?.name || room.mapId}</span>
                    <span>{room.gameMode}</span>
                    <span>{room.currentPlayers}/{room.maxPlayers} players</span>
                    <span className={`badge ${room.status === "waiting" ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-400"}`}>
                      {room.status}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {room.status === "waiting" && room.currentPlayers < room.maxPlayers && (
                    <button className="btn-primary text-sm py-2 px-4" onClick={() => onJoin(room.code)}>Join</button>
                  )}
                  <button className="btn-secondary text-sm py-2 px-4" onClick={() => onSpectate(room.code, room.mapId)}>Spectate</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// GAME SCREEN
// ═══════════════════════════════════════════
function GameScreen({
  player,
  roomCode,
  mapId,
  isSpectator,
  onBack,
}: {
  player: PlayerProfile;
  roomCode: string;
  mapId: string;
  isSpectator: boolean;
  onBack: () => void;
}) {
  const { gameState, clientId, connected, inputRef, joinRoom, startGame, leaveRoom } = useGameClient(roomCode, player);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef(createCamera());
  const animRef = useRef<number>(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMsg, setChatMsg] = useState("");
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // Join on mount
  useEffect(() => {
    joinRoom(mapId, isSpectator);
    return () => { leaveRoom(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Input handling
  useEffect(() => {
    if (isSpectator) return;
    const keyMap: Record<string, string> = {
      w: "up", arrowup: "up",
      s: "down", arrowdown: "down",
      a: "left", arrowleft: "left",
      d: "right", arrowright: "right",
      " ": "shoot",
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (chatOpen) return;
      const key = e.key.toLowerCase();
      if (key === "escape") {
        if (gameState?.status === "finished") {
          onBack();
        }
        return;
      }
      const mapped = keyMap[key];
      if (mapped && inputRef.current) {
        const inp = inputRef.current as unknown as Record<string, unknown>;
        inp[mapped] = true;
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mapped = keyMap[key];
      if (mapped && inputRef.current) {
        const inp = inputRef.current as unknown as Record<string, unknown>;
        inp[mapped] = false;
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      const canvas = canvasRef.current;
      if (!canvas || !inputRef.current || !gameState || !clientId) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const mx = (e.clientX - rect.left) * scaleX + cameraRef.current.x;
      const my = (e.clientY - rect.top) * scaleY + cameraRef.current.y;
      const me = gameState.players[clientId];
      if (me) {
        inputRef.current.angle = Math.atan2(my - me.y, mx - me.x);
      }
    };

    const handleMouseDown = () => {
      if (inputRef.current) inputRef.current.shoot = true;
    };
    const handleMouseUp = () => {
      if (inputRef.current) inputRef.current.shoot = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isSpectator, chatOpen, gameState, clientId, inputRef, onBack]);

  // Touch input
  useEffect(() => {
    if (isSpectator) return;
    let touchStartX = 0;
    let touchStartY = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
        if (inputRef.current) inputRef.current.shoot = true;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0 && inputRef.current) {
        const touch = e.touches[0];
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        const threshold = 15;
        inputRef.current.left = dx < -threshold;
        inputRef.current.right = dx > threshold;
        inputRef.current.up = dy < -threshold;
        inputRef.current.down = dy > threshold;

        // Aim
        const canvas = canvasRef.current;
        if (canvas && clientId && gameState) {
          const rect = canvas.getBoundingClientRect();
          const scaleX = canvas.width / rect.width;
          const scaleY = canvas.height / rect.height;
          const mx = (touch.clientX - rect.left) * scaleX + cameraRef.current.x;
          const my = (touch.clientY - rect.top) * scaleY + cameraRef.current.y;
          const me = gameState.players[clientId];
          if (me) {
            inputRef.current.angle = Math.atan2(my - me.y, mx - me.x);
          }
        }
        e.preventDefault();
      }
    };

    const handleTouchEnd = () => {
      if (inputRef.current) {
        inputRef.current.left = false;
        inputRef.current.right = false;
        inputRef.current.up = false;
        inputRef.current.down = false;
        inputRef.current.shoot = false;
      }
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: false });
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleTouchEnd);

    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [isSpectator, gameState, clientId, inputRef]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const render = () => {
      if (gameState) {
        // Resize canvas
        const parent = canvas.parentElement;
        if (parent) {
          canvas.width = parent.clientWidth;
          canvas.height = parent.clientHeight;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        renderGame(ctx, gameState, clientId, cameraRef.current, canvas.width, canvas.height);
      }
      animRef.current = requestAnimationFrame(render);
    };

    animRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animRef.current);
  }, [gameState, clientId]);

  // Load chat
  useEffect(() => {
    const loadChat = () => {
      fetch(`/api/chat?channel=room_${roomCode}`)
        .then((r) => r.json())
        .then((msgs) => { if (Array.isArray(msgs)) setChatMessages(msgs); })
        .catch(() => {});
    };
    loadChat();
    const interval = setInterval(loadChat, 5000);
    return () => clearInterval(interval);
  }, [roomCode]);

  const sendChat = async () => {
    if (!chatMsg.trim()) return;
    await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channel: `room_${roomCode}`,
        playerId: player.id,
        playerName: player.displayName,
        message: chatMsg.trim(),
      }),
    });
    setChatMsg("");
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-black relative overflow-hidden">
      {/* Top bar */}
      <div className="absolute top-2 left-2 z-10 flex gap-2">
        <button onClick={onBack} className="bg-black/60 text-white px-3 py-1 rounded-lg text-sm hover:bg-black/80 transition">
          ← Leave
        </button>
        <span className="bg-black/60 text-slate-300 px-3 py-1 rounded-lg text-sm">
          Room: {roomCode}
        </span>
        {isSpectator && (
          <span className="bg-purple-500/60 text-white px-3 py-1 rounded-lg text-sm">👁 Spectating</span>
        )}
        {gameState?.status === "waiting" && !isSpectator && (
          <button onClick={startGame} className="bg-green-500 text-white px-4 py-1 rounded-lg text-sm font-semibold hover:bg-green-600 transition">
            ▶ START
          </button>
        )}
      </div>

      {/* Game Canvas */}
      <div className="flex-1 relative">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>

      {/* Chat toggle */}
      <button
        onClick={() => setChatOpen(!chatOpen)}
        className="absolute bottom-4 right-4 z-10 bg-black/60 text-white w-10 h-10 rounded-full flex items-center justify-center text-lg hover:bg-black/80"
      >
        💬
      </button>

      {/* Chat panel */}
      {chatOpen && (
        <div className="absolute bottom-16 right-4 z-10 w-72 bg-surface/95 rounded-xl border border-white/10 overflow-hidden animate-slide-in">
          <div className="p-3 border-b border-white/10 text-sm font-semibold">Room Chat</div>
          <div className="h-48 overflow-y-auto p-3 space-y-1">
            {chatMessages.map((m) => (
              <div key={m.id} className="text-xs">
                <span className="text-indigo-400 font-semibold">{m.playerName}: </span>
                <span className="text-slate-300">{m.message}</span>
              </div>
            ))}
          </div>
          <div className="p-2 border-t border-white/10 flex gap-2">
            <input
              className="input-field text-sm py-1"
              placeholder="Type..."
              value={chatMsg}
              onChange={(e) => setChatMsg(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendChat()}
            />
            <button className="btn-primary py-1 px-3 text-sm" onClick={sendChat}>Send</button>
          </div>
        </div>
      )}

      {/* Mobile controls hint */}
      <div className="absolute bottom-4 left-4 z-10 text-xs text-slate-500 hidden md:block">
        WASD to move • Mouse to aim • Click to shoot • ESC to leave
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// PROFILE SCREEN
// ═══════════════════════════════════════════
function ProfileScreen({
  player,
  onBack,
  onRefresh,
}: {
  player: PlayerProfile;
  onBack: () => void;
  onRefresh: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(player.displayName);
  const kdRatio = player.totalDeaths > 0 ? (player.totalKills / player.totalDeaths).toFixed(2) : player.totalKills.toString();
  const winRate = player.totalMatches > 0 ? ((player.totalWins / player.totalMatches) * 100).toFixed(1) : "0";

  const handleSave = async () => {
    await fetch(`/api/player/${player.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName }),
    });
    onRefresh();
    setEditing(false);
  };

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-3xl mx-auto">
      <button onClick={onBack} className="btn-secondary mb-6">← Back</button>
      <div className="card animate-fade-in">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white text-3xl font-bold">
            {player.displayName[0].toUpperCase()}
          </div>
          <div>
            {editing ? (
              <div className="flex gap-2">
                <input className="input-field" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                <button className="btn-primary text-sm" onClick={handleSave}>Save</button>
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-bold">{player.displayName}</h2>
                <p className="text-slate-400 text-sm">@{player.username}</p>
                <div className="flex gap-2 mt-1">
                  <span className="badge bg-indigo-500/20 text-indigo-400">Lvl {player.level}</span>
                  <span className="badge bg-yellow-500/20 text-yellow-400">{player.title}</span>
                </div>
                <button className="text-xs text-indigo-400 mt-1" onClick={() => setEditing(true)}>Edit</button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Total Matches", value: player.totalMatches, icon: "🎮" },
            { label: "Wins", value: player.totalWins, icon: "🏆" },
            { label: "Total Kills", value: player.totalKills, icon: "⚔️" },
            { label: "K/D Ratio", value: kdRatio, icon: "📊" },
            { label: "Win Rate", value: `${winRate}%`, icon: "📈" },
            { label: "Coins", value: player.coins, icon: "🪙" },
            { label: "Gems", value: player.gems, icon: "💎" },
            { label: "XP", value: player.xp, icon: "⭐" },
          ].map((s) => (
            <div key={s.label} className="p-3 bg-surface-dark rounded-lg text-center">
              <div className="text-lg">{s.icon}</div>
              <div className="text-lg font-bold">{s.value}</div>
              <div className="text-xs text-slate-400">{s.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// SHOP
// ═══════════════════════════════════════════
function ShopScreen({
  player,
  onBack,
  onRefresh,
  showNotification,
}: {
  player: PlayerProfile;
  onBack: () => void;
  onRefresh: () => void;
  showNotification: (msg: string) => void;
}) {
  const [ownedItems, setOwnedItems] = useState<string[]>([]);
  const [tab, setTab] = useState<"skins" | "titles">("skins");

  useEffect(() => {
    fetch(`/api/inventory?playerId=${player.id}`)
      .then((r) => r.json())
      .then((items) => {
        if (Array.isArray(items)) {
          setOwnedItems(items.map((i: { itemKey: string }) => i.itemKey));
        }
      })
      .catch(() => {});
  }, [player.id]);

  const buyItem = async (type: string, key: string) => {
    const res = await fetch("/api/shop/buy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: player.id, itemType: type, itemKey: key }),
    });
    const data = await res.json();
    if (data.success) {
      showNotification("Purchase successful!");
      setOwnedItems([...ownedItems, key]);
      onRefresh();
    } else {
      showNotification(data.error || "Purchase failed");
    }
  };

  const equipItem = async (type: string, key: string) => {
    const field = type === "skin" ? "equippedSkin" : "title";
    await fetch(`/api/player/${player.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: key }),
    });
    onRefresh();
    showNotification(`Equipped ${key}!`);
  };

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <button onClick={onBack} className="btn-secondary">← Back</button>
        <span className="badge bg-yellow-500/20 text-yellow-400 text-sm">🪙 {player.coins}</span>
      </div>

      <div className="flex gap-2 mb-6">
        <button
          className={`px-4 py-2 rounded-lg font-semibold ${tab === "skins" ? "bg-primary text-white" : "bg-surface text-slate-400"}`}
          onClick={() => setTab("skins")}
        >
          🎨 Skins
        </button>
        <button
          className={`px-4 py-2 rounded-lg font-semibold ${tab === "titles" ? "bg-primary text-white" : "bg-surface text-slate-400"}`}
          onClick={() => setTab("titles")}
        >
          🏷️ Titles
        </button>
      </div>

      {tab === "skins" && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 animate-fade-in">
          {SKINS.map((skin) => {
            const owned = ownedItems.includes(skin.id) || skin.cost === 0;
            const equipped = player.equippedSkin === skin.id;
            return (
              <div key={skin.id} className={`card text-center ${equipped ? "border-primary" : ""}`}>
                <div
                  className="w-16 h-16 rounded-full mx-auto mb-3"
                  style={{ background: skin.color, boxShadow: `0 0 20px ${skin.color}40` }}
                />
                <div className="font-semibold text-sm">{skin.name}</div>
                {equipped ? (
                  <span className="text-xs text-green-400">Equipped</span>
                ) : owned ? (
                  <button className="btn-secondary text-xs py-1 px-3 mt-2" onClick={() => equipItem("skin", skin.id)}>Equip</button>
                ) : (
                  <button
                    className="btn-primary text-xs py-1 px-3 mt-2"
                    onClick={() => buyItem("skin", skin.id)}
                    disabled={player.coins < skin.cost}
                  >
                    🪙 {skin.cost}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "titles" && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 animate-fade-in">
          {TITLES.map((title) => {
            const owned = ownedItems.includes(title.id) || title.cost === 0;
            const equipped = player.title === title.id;
            return (
              <div key={title.id} className={`card text-center ${equipped ? "border-primary" : ""}`}>
                <div className="text-lg font-bold mb-1">{title.name}</div>
                {equipped ? (
                  <span className="text-xs text-green-400">Active</span>
                ) : owned ? (
                  <button className="btn-secondary text-xs py-1 px-3 mt-2" onClick={() => equipItem("title", title.id)}>Use</button>
                ) : (
                  <button
                    className="btn-primary text-xs py-1 px-3 mt-2"
                    onClick={() => buyItem("title", title.id)}
                    disabled={player.coins < title.cost}
                  >
                    🪙 {title.cost}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════
// LEADERBOARD
// ═══════════════════════════════════════════
function LeaderboardScreen({ onBack }: { onBack: () => void }) {
  const [entries, setEntries] = useState<Array<{
    rank: number; username: string; displayName: string; level: number;
    totalWins: number; totalKills: number; totalMatches: number; title: string;
  }>>([]);
  const [sort, setSort] = useState("wins");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboard?sort=${sort}`)
      .then((r) => r.json())
      .then((data) => { setEntries(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [sort]);

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-3xl mx-auto">
      <button onClick={onBack} className="btn-secondary mb-6">← Back</button>
      <div className="card animate-fade-in">
        <h2 className="text-2xl font-bold mb-4">🏆 Leaderboard</h2>
        <div className="flex gap-2 mb-4">
          {[
            { id: "wins", label: "Wins" },
            { id: "kills", label: "Kills" },
            { id: "level", label: "Level" },
          ].map((s) => (
            <button
              key={s.id}
              className={`px-3 py-1 rounded-lg text-sm font-semibold ${sort === s.id ? "bg-primary text-white" : "bg-surface-dark text-slate-400"}`}
              onClick={() => setSort(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="text-slate-400">Loading...</p>
        ) : entries.length === 0 ? (
          <p className="text-slate-400">No entries yet. Play some matches!</p>
        ) : (
          <div className="space-y-2">
            {entries.map((e) => (
              <div key={e.rank} className={`flex items-center gap-3 p-3 rounded-lg ${
                e.rank <= 3 ? "bg-yellow-500/10" : "bg-surface-dark"
              }`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                  e.rank === 1 ? "bg-yellow-500 text-black" :
                  e.rank === 2 ? "bg-slate-300 text-black" :
                  e.rank === 3 ? "bg-amber-700 text-white" :
                  "bg-surface text-slate-400"
                }`}>
                  {e.rank}
                </div>
                <div className="flex-1">
                  <div className="font-semibold">{e.displayName}</div>
                  <div className="text-xs text-slate-400">Lvl {e.level} • {e.title}</div>
                </div>
                <div className="text-right text-sm">
                  <div className="font-bold">{sort === "kills" ? e.totalKills : sort === "level" ? `Lvl ${e.level}` : e.totalWins}</div>
                  <div className="text-xs text-slate-400">{e.totalMatches} matches</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// ACHIEVEMENTS
// ═══════════════════════════════════════════
function AchievementsScreen({
  player,
  onBack,
}: {
  player: PlayerProfile;
  onBack: () => void;
}) {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    fetch(`/api/achievements?playerId=${player.id}`)
      .then((r) => r.json())
      .then(setAchievements)
      .catch(() => {});
  }, [player.id]);

  const filtered = filter === "all"
    ? achievements
    : filter === "completed"
    ? achievements.filter((a) => a.completed)
    : achievements.filter((a) => a.category === filter);

  const completedCount = achievements.filter((a) => a.completed).length;

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-4xl mx-auto">
      <button onClick={onBack} className="btn-secondary mb-6">← Back</button>
      <div className="card animate-fade-in">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold">⭐ Achievements</h2>
          <span className="text-sm text-slate-400">{completedCount}/{achievements.length} completed</span>
        </div>

        <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
          {["all", "completed", "combat", "victory", "milestone", "progression", "social", "special"].map((cat) => (
            <button
              key={cat}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${filter === cat ? "bg-primary text-white" : "bg-surface-dark text-slate-400"}`}
              onClick={() => setFilter(cat)}
            >
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((a) => (
            <div
              key={a.key}
              className={`p-4 rounded-lg flex items-start gap-3 ${a.completed ? "bg-green-500/10 border border-green-500/30" : "bg-surface-dark"}`}
            >
              <span className="text-2xl">{a.icon}</span>
              <div className="flex-1">
                <div className="font-semibold">{a.name}</div>
                <div className="text-xs text-slate-400">{a.description}</div>
                <div className="flex justify-between mt-2 text-xs">
                  <span className="text-slate-500">{a.progress}/{a.requirement}</span>
                  <span className="text-indigo-400">+{a.xpReward}XP +{a.coinReward}🪙</span>
                </div>
                <div className="progress-bar mt-1">
                  <div
                    className="progress-bar-fill"
                    style={{ width: `${Math.min(100, (a.progress / a.requirement) * 100)}%` }}
                  />
                </div>
              </div>
              {a.completed && <span className="text-green-400">✓</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// FRIENDS
// ═══════════════════════════════════════════
function FriendsScreen({
  player,
  onBack,
  showNotification,
}: {
  player: PlayerProfile;
  onBack: () => void;
  showNotification: (msg: string) => void;
}) {
  const [friends, setFriends] = useState<Array<{
    id: number; username: string; displayName: string; level: number; isOnline: boolean; status: string;
  }>>([]);
  const [addUsername, setAddUsername] = useState("");

  useEffect(() => {
    loadFriends();
  }, [player.id]);

  const loadFriends = () => {
    fetch(`/api/friends?playerId=${player.id}`)
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setFriends(data); })
      .catch(() => {});
  };

  const addFriend = async () => {
    if (!addUsername.trim()) return;
    const res = await fetch("/api/friends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerId: player.id, friendUsername: addUsername.trim() }),
    });
    const data = await res.json();
    if (data.success) {
      showNotification("Friend request sent!");
      setAddUsername("");
      loadFriends();
    } else {
      showNotification(data.error || "Failed to add friend");
    }
  };

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-2xl mx-auto">
      <button onClick={onBack} className="btn-secondary mb-6">← Back</button>
      <div className="card animate-fade-in">
        <h2 className="text-2xl font-bold mb-4">👥 Friends</h2>

        <div className="flex gap-2 mb-6">
          <input
            className="input-field"
            placeholder="Username to add..."
            value={addUsername}
            onChange={(e) => setAddUsername(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addFriend()}
          />
          <button className="btn-primary" onClick={addFriend}>Add</button>
        </div>

        {friends.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-4xl mb-3">👋</div>
            <p className="text-slate-400">No friends yet. Add some!</p>
          </div>
        ) : (
          <div className="space-y-2">
            {friends.map((f) => (
              <div key={f.id} className="flex items-center gap-3 p-3 bg-surface-dark rounded-lg">
                <div className={`w-3 h-3 rounded-full ${f.isOnline ? "bg-green-400" : "bg-slate-600"}`} />
                <div className="flex-1">
                  <div className="font-semibold">{f.displayName}</div>
                  <div className="text-xs text-slate-400">Lvl {f.level} • {f.status}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// SETTINGS
// ═══════════════════════════════════════════
function SettingsScreen({ onBack }: { onBack: () => void }) {
  const [volume, setVolume] = useState(80);
  const [sfx, setSfx] = useState(100);
  const [sensitivity, setSensitivity] = useState(50);
  const [showFps, setShowFps] = useState(false);

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-2xl mx-auto">
      <button onClick={onBack} className="btn-secondary mb-6">← Back</button>
      <div className="card animate-fade-in">
        <h2 className="text-2xl font-bold mb-6">⚙️ Settings</h2>

        <div className="space-y-6">
          <div>
            <h3 className="font-semibold mb-3 text-indigo-400">🔊 Audio</h3>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Music Volume: {volume}%</label>
                <input type="range" className="w-full" min={0} max={100} value={volume} onChange={(e) => setVolume(parseInt(e.target.value))} />
              </div>
              <div>
                <label className="text-sm text-slate-400 mb-1 block">SFX Volume: {sfx}%</label>
                <input type="range" className="w-full" min={0} max={100} value={sfx} onChange={(e) => setSfx(parseInt(e.target.value))} />
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-3 text-indigo-400">🎮 Controls</h3>
            <div className="space-y-3">
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Mouse Sensitivity: {sensitivity}%</label>
                <input type="range" className="w-full" min={10} max={100} value={sensitivity} onChange={(e) => setSensitivity(parseInt(e.target.value))} />
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-3 text-indigo-400">📊 Display</h3>
            <div className="flex items-center gap-3">
              <input type="checkbox" checked={showFps} onChange={(e) => setShowFps(e.target.checked)} id="fps" className="w-4 h-4" />
              <label htmlFor="fps" className="text-sm">Show FPS Counter</label>
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-3 text-indigo-400">⌨️ Key Bindings</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {[
                { action: "Move Up", key: "W / ↑" },
                { action: "Move Down", key: "S / ↓" },
                { action: "Move Left", key: "A / ←" },
                { action: "Move Right", key: "D / →" },
                { action: "Shoot", key: "Click / Space" },
                { action: "Leave Game", key: "ESC" },
              ].map((b) => (
                <div key={b.action} className="flex justify-between p-2 bg-surface-dark rounded">
                  <span className="text-slate-400">{b.action}</span>
                  <span className="font-mono text-xs bg-surface px-2 py-0.5 rounded">{b.key}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════
// ADMIN PANEL
// ═══════════════════════════════════════════
function AdminScreen({ onBack }: { onBack: () => void }) {
  const [overview, setOverview] = useState<{
    players: number; rooms: number; matches: number; reports: number;
  } | null>(null);
  const [section, setSection] = useState("overview");
  const [playersList, setPlayersList] = useState<Array<Record<string, unknown>>>([]);
  const [matchesList, setMatchesList] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    fetch("/api/admin?section=overview")
      .then((r) => r.json())
      .then(setOverview)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (section === "players") {
      fetch("/api/admin?section=players")
        .then((r) => r.json())
        .then(setPlayersList)
        .catch(() => {});
    } else if (section === "matches") {
      fetch("/api/admin?section=matches")
        .then((r) => r.json())
        .then(setMatchesList)
        .catch(() => {});
    }
  }, [section]);

  const handleBan = async (id: number, banned: boolean) => {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: banned ? "unban" : "ban", targetId: id }),
    });
    // Refresh
    fetch("/api/admin?section=players")
      .then((r) => r.json())
      .then(setPlayersList)
      .catch(() => {});
  };

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-5xl mx-auto">
      <button onClick={onBack} className="btn-secondary mb-6">← Back</button>
      <div className="card animate-fade-in">
        <h2 className="text-2xl font-bold mb-4">🔧 Admin Panel</h2>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {["overview", "players", "matches"].map((s) => (
            <button
              key={s}
              className={`px-4 py-2 rounded-lg font-semibold ${section === s ? "bg-primary text-white" : "bg-surface-dark text-slate-400"}`}
              onClick={() => setSection(s)}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>

        {section === "overview" && overview && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Players", value: overview.players, icon: "👥" },
              { label: "Active Rooms", value: overview.rooms, icon: "🏠" },
              { label: "Total Matches", value: overview.matches, icon: "⚔️" },
              { label: "Reports", value: overview.reports, icon: "🚩" },
            ].map((s) => (
              <div key={s.label} className="p-4 bg-surface-dark rounded-lg text-center">
                <div className="text-2xl mb-1">{s.icon}</div>
                <div className="text-2xl font-bold">{s.value}</div>
                <div className="text-xs text-slate-400">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {section === "players" && (
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {playersList.map((p) => (
              <div key={p.id as number} className="flex items-center justify-between p-3 bg-surface-dark rounded-lg">
                <div>
                  <div className="font-semibold">{p.displayName as string}</div>
                  <div className="text-xs text-slate-400">@{p.username as string} • Lvl {p.level as number} • {p.totalMatches as number} matches</div>
                </div>
                <div className="flex gap-2">
                  {p.isBanned ? (
                    <button className="btn-secondary text-xs py-1 px-3" onClick={() => handleBan(p.id as number, true)}>Unban</button>
                  ) : (
                    <button className="btn-danger text-xs py-1 px-3" onClick={() => handleBan(p.id as number, false)}>Ban</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {section === "matches" && (
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {matchesList.map((m) => (
              <div key={m.id as number} className="p-3 bg-surface-dark rounded-lg">
                <div className="flex justify-between">
                  <span className="font-semibold">Match #{m.id as number}</span>
                  <span className="text-xs text-slate-400">{m.gameMode as string} on {m.mapId as string}</span>
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {m.playerCount as number} players • {m.duration as number}s duration • Room: {m.roomCode as string}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
