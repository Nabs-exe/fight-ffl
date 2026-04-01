import { Server as HTTPServer } from "http";
import { Server as SocketIOServer, Socket } from "socket.io";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DraftPickPayload {
  leagueId: string;
  memberId: string;
  fighterId: string;
  pickNumber: number;
  round: number;
}

export interface DraftTurnPayload {
  leagueId: string;
  memberId: string;
  pickNumber: number;
  round: number;
  expiresAt: string; // ISO timestamp
}

export interface DraftTimerWarningPayload {
  leagueId: string;
  memberId: string;
  secondsRemaining: number;
}

export interface DraftAutoPickedPayload {
  leagueId: string;
  memberId: string;
  fighterId: string;
  pickNumber: number;
}

export interface DraftLockedPayload {
  leagueId: string;
}

export interface ScoreUpdatePayload {
  leagueId: string;
  rosterId: string;
  fighterId: string;
  points: number;
  totalPoints: number;
}

export interface LeaderboardUpdatePayload {
  leagueId: string;
  standings: Array<{
    memberId: string;
    rank: number;
    totalPoints: number;
  }>;
}

export interface FightEventPayload {
  eventId: string;
  fightId: string;
  type: string; // e.g. "knockdown", "submission_attempt", "finish"
  fighterId: string;
  data: Record<string, unknown>;
}

export interface EventStatusChangedPayload {
  eventId: string;
  status: string; // e.g. "upcoming", "live", "completed"
}

// ---------------------------------------------------------------------------
// WebSocket event names
// ---------------------------------------------------------------------------

export const WS_EVENTS = {
  DRAFT_PICK_MADE: "draft:pick_made",
  DRAFT_TURN_CHANGED: "draft:turn_changed",
  DRAFT_TIMER_WARNING: "draft:timer_warning",
  DRAFT_AUTO_PICKED: "draft:auto_picked",
  DRAFT_LOCKED: "draft:locked",
  SCORE_UPDATE: "score:update",
  LEADERBOARD_UPDATE: "leaderboard:update",
  FIGHT_EVENT: "fight:event",
  EVENT_STATUS_CHANGED: "event:status_changed",
} as const;

// ---------------------------------------------------------------------------
// Singleton IO instance
// ---------------------------------------------------------------------------

let io: SocketIOServer | null = null;

export function getIO(): SocketIOServer {
  if (!io) {
    throw new Error(
      "Socket.io has not been initialised. Call initSocketServer first."
    );
  }
  return io;
}

// ---------------------------------------------------------------------------
// Initialise the Socket.io server
// ---------------------------------------------------------------------------

export function initSocketServer(httpServer: HTTPServer): SocketIOServer {
  if (io) return io;

  io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
      methods: ["GET", "POST"],
    },
    path: "/api/ws",
  });

  io.on("connection", (socket: Socket) => {
    console.log(`[WS] Client connected: ${socket.id}`);

    // ---- Room management (scoped by league) ----

    socket.on("join_league", (leagueId: string) => {
      socket.join(`league:${leagueId}`);
      console.log(`[WS] ${socket.id} joined league:${leagueId}`);
    });

    socket.on("leave_league", (leagueId: string) => {
      socket.leave(`league:${leagueId}`);
      console.log(`[WS] ${socket.id} left league:${leagueId}`);
    });

    // ---- Event room management ----

    socket.on("join_event", (eventId: string) => {
      socket.join(`event:${eventId}`);
      console.log(`[WS] ${socket.id} joined event:${eventId}`);
    });

    socket.on("leave_event", (eventId: string) => {
      socket.leave(`event:${eventId}`);
      console.log(`[WS] ${socket.id} left event:${eventId}`);
    });

    // ---- Disconnection ----

    socket.on("disconnect", (reason: string) => {
      console.log(`[WS] Client disconnected: ${socket.id} (${reason})`);
    });
  });

  return io;
}

// ---------------------------------------------------------------------------
// Emitter helpers (used by API routes / background workers)
// ---------------------------------------------------------------------------

export function emitDraftPickMade(payload: DraftPickPayload): void {
  getIO()
    .to(`league:${payload.leagueId}`)
    .emit(WS_EVENTS.DRAFT_PICK_MADE, payload);
}

export function emitDraftTurnChanged(payload: DraftTurnPayload): void {
  getIO()
    .to(`league:${payload.leagueId}`)
    .emit(WS_EVENTS.DRAFT_TURN_CHANGED, payload);
}

export function emitDraftTimerWarning(payload: DraftTimerWarningPayload): void {
  getIO()
    .to(`league:${payload.leagueId}`)
    .emit(WS_EVENTS.DRAFT_TIMER_WARNING, payload);
}

export function emitDraftAutoPicked(payload: DraftAutoPickedPayload): void {
  getIO()
    .to(`league:${payload.leagueId}`)
    .emit(WS_EVENTS.DRAFT_AUTO_PICKED, payload);
}

export function emitDraftLocked(payload: DraftLockedPayload): void {
  getIO()
    .to(`league:${payload.leagueId}`)
    .emit(WS_EVENTS.DRAFT_LOCKED, payload);
}

export function emitScoreUpdate(payload: ScoreUpdatePayload): void {
  getIO()
    .to(`league:${payload.leagueId}`)
    .emit(WS_EVENTS.SCORE_UPDATE, payload);
}

export function emitLeaderboardUpdate(payload: LeaderboardUpdatePayload): void {
  getIO()
    .to(`league:${payload.leagueId}`)
    .emit(WS_EVENTS.LEADERBOARD_UPDATE, payload);
}

export function emitFightEvent(payload: FightEventPayload): void {
  getIO()
    .to(`event:${payload.eventId}`)
    .emit(WS_EVENTS.FIGHT_EVENT, payload);
}

export function emitEventStatusChanged(
  payload: EventStatusChangedPayload
): void {
  getIO()
    .to(`event:${payload.eventId}`)
    .emit(WS_EVENTS.EVENT_STATUS_CHANGED, payload);
}
