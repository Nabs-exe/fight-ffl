import { useEffect, useRef, useCallback } from "react";
import { io, type Socket } from "socket.io-client";
import { useAuthStore } from "@/store/authStore";

interface SocketCallbacks {
  onDraftPick?: (data: any) => void;
  onDraftTimer?: (data: any) => void;
  onDraftComplete?: (data: any) => void;
  onFightUpdate?: (data: any) => void;
  onFightResult?: (data: any) => void;
  onScoreUpdate?: (data: any) => void;
  onLeagueJoined?: (data: any) => void;
  onLeagueStarted?: (data: any) => void;
}

export function useSocket(leagueId: string, callbacks: SocketCallbacks = {}) {
  const socketRef = useRef<Socket | null>(null);
  const token = useAuthStore((s) => s.token);
  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 10;
  const reconnectDelay = useRef(1000);

  const connect = useCallback(() => {
    if (socketRef.current?.connected) return;

    const socket = io(
      typeof window !== "undefined" ? window.location.origin : "",
      {
        path: "/api/socketio",
        auth: { token },
        query: { league_id: leagueId },
        transports: ["websocket", "polling"],
        reconnection: false, // We handle reconnection manually
      }
    );

    socket.on("connect", () => {
      reconnectAttempts.current = 0;
      reconnectDelay.current = 1000;

      // Join the league room
      socket.emit("league:join", { league_id: leagueId });
    });

    socket.on("disconnect", (reason) => {
      if (
        reason !== "io client disconnect" &&
        reconnectAttempts.current < maxReconnectAttempts
      ) {
        const delay = Math.min(
          reconnectDelay.current * Math.pow(1.5, reconnectAttempts.current),
          30000
        );
        reconnectAttempts.current++;
        setTimeout(connect, delay);
      }
    });

    socket.on("connect_error", () => {
      if (reconnectAttempts.current < maxReconnectAttempts) {
        const delay = Math.min(
          reconnectDelay.current * Math.pow(1.5, reconnectAttempts.current),
          30000
        );
        reconnectAttempts.current++;
        setTimeout(connect, delay);
      }
    });

    // Draft events
    socket.on("draft:pick", (data) => {
      callbacksRef.current.onDraftPick?.(data);
    });

    socket.on("draft:timer", (data) => {
      callbacksRef.current.onDraftTimer?.(data);
    });

    socket.on("draft:complete", (data) => {
      callbacksRef.current.onDraftComplete?.(data);
    });

    // Fight events
    socket.on("fight:update", (data) => {
      callbacksRef.current.onFightUpdate?.(data);
    });

    socket.on("fight:result", (data) => {
      callbacksRef.current.onFightResult?.(data);
    });

    // Score events
    socket.on("score:update", (data) => {
      callbacksRef.current.onScoreUpdate?.(data);
    });

    // League events
    socket.on("league:joined", (data) => {
      callbacksRef.current.onLeagueJoined?.(data);
    });

    socket.on("league:started", (data) => {
      callbacksRef.current.onLeagueStarted?.(data);
    });

    socketRef.current = socket;
  }, [leagueId, token]);

  useEffect(() => {
    connect();

    return () => {
      if (socketRef.current) {
        socketRef.current.emit("league:leave", { league_id: leagueId });
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [connect, leagueId]);

  const emit = useCallback((event: string, data: any) => {
    socketRef.current?.emit(event, data);
  }, []);

  return {
    socket: socketRef.current,
    emit,
    connected: socketRef.current?.connected ?? false,
  };
}
