import { useState, useEffect, useCallback, useRef } from "react";
import type { PlayerProfile, GameState, PlayerInput, RoomInfo } from "./game-types";

// ─── Auth / Player Store ───
export function usePlayer() {
  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem("pv_player");
    if (saved) {
      try {
        setPlayer(JSON.parse(saved));
      } catch {}
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (username: string, password?: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Login failed");
    }
    const data = await res.json();
    setPlayer(data);
    localStorage.setItem("pv_player", JSON.stringify(data));
    return data;
  }, []);

  const register = useCallback(async (username: string, password?: string, displayName?: string) => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, displayName }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || "Registration failed");
    }
    const data = await res.json();
    setPlayer(data);
    localStorage.setItem("pv_player", JSON.stringify(data));
    return data;
  }, []);

  const playAsGuest = useCallback(async () => {
    const res = await fetch("/api/auth/guest", { method: "POST" });
    if (!res.ok) throw new Error("Failed to create guest");
    const data = await res.json();
    setPlayer(data);
    localStorage.setItem("pv_player", JSON.stringify(data));
    return data;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!player) return;
    const res = await fetch(`/api/player/${player.id}`);
    if (res.ok) {
      const data = await res.json();
      setPlayer(data);
      localStorage.setItem("pv_player", JSON.stringify(data));
    }
  }, [player]);

  const logout = useCallback(() => {
    setPlayer(null);
    localStorage.removeItem("pv_player");
  }, []);

  return { player, loading, login, register, playAsGuest, logout, refreshProfile, setPlayer };
}

// ─── Game Client ───
export function useGameClient(roomCode: string | null, player: PlayerProfile | null) {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [clientId, setClientId] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const inputRef = useRef<PlayerInput>({
    up: false, down: false, left: false, right: false,
    shoot: false, angle: 0, tick: 0,
  });
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isSpectator = useRef(false);

  const sendAction = useCallback(async (action: string, extra?: Record<string, unknown>) => {
    if (!roomCode) return null;
    try {
      const res = await fetch("/api/game", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          roomCode,
          playerId: clientId,
          ...extra,
        }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, [roomCode, clientId]);

  const joinRoom = useCallback(async (mapId: string, spectate = false) => {
    if (!roomCode || !player) return;
    isSpectator.current = spectate;
    const action = spectate ? "spectate" : "join";
    const data = await sendAction(action, {
      playerName: player.displayName,
      playerSkin: player.equippedSkin,
      mapId,
      dbPlayerId: player.id,
      playerId: undefined,
    });
    if (data?.clientId) {
      setClientId(data.clientId);
      setGameState(data.state);
      setConnected(true);
    }
  }, [roomCode, player, sendAction]);

  const startGame = useCallback(async () => {
    const data = await sendAction("start");
    if (data?.state) setGameState(data.state);
  }, [sendAction]);

  const leaveRoom = useCallback(async () => {
    await sendAction("leave");
    setConnected(false);
    setClientId(null);
    setGameState(null);
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, [sendAction]);

  // Polling loop
  useEffect(() => {
    if (!connected || !roomCode || !clientId) return;

    const poll = async () => {
      const input = inputRef.current;
      const action = isSpectator.current ? "poll" : "input";
      const data = await sendAction(action, isSpectator.current ? {} : { input, playerId: clientId });
      if (data?.state) {
        setGameState(data.state);
      }
    };

    pollRef.current = setInterval(poll, 1000 / 20); // 20 Hz polling

    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [connected, roomCode, clientId, sendAction]);

  return {
    gameState,
    clientId,
    connected,
    inputRef,
    joinRoom,
    startGame,
    leaveRoom,
    isSpectator: isSpectator.current,
  };
}
