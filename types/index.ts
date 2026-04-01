// ─── Enums ───────────────────────────────────────────────────────────────────

export enum UserRole {
  USER = "USER",
  ADMIN = "ADMIN",
}

export enum EventStatus {
  UPCOMING = "UPCOMING",
  LIVE = "LIVE",
  ENDED = "ENDED",
}

export enum FightStatus {
  SCHEDULED = "SCHEDULED",
  LIVE = "LIVE",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export enum LeagueStatus {
  OPEN = "OPEN",
  DRAFTING = "DRAFTING",
  ACTIVE = "ACTIVE",
  COMPLETED = "COMPLETED",
}

// ─── Model Types ─────────────────────────────────────────────────────────────

export interface User {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  avatar_url: string | null;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export interface Event {
  id: string;
  name: string;
  date_time: Date;
  status: EventStatus;
  venue: string;
  created_at: Date;
  updated_at: Date;
}

export interface Fighter {
  id: string;
  name: string;
  nickname: string | null;
  weight_class: string;
  ufc_ranking: number | null;
  created_at: Date;
  updated_at: Date;
}

export interface Fight {
  id: string;
  event_id: string;
  fighter_a_id: string;
  fighter_b_id: string;
  order_num: number;
  status: FightStatus;
  created_at: Date;
  updated_at: Date;
}

export interface League {
  id: string;
  name: string;
  event_id: string;
  invite_code: string;
  owner_id: string;
  draft_timer_secs: number;
  roster_size: number;
  status: LeagueStatus;
  created_at: Date;
  updated_at: Date;
}

export interface LeagueMembership {
  id: string;
  league_id: string;
  user_id: string;
  draft_order: number;
  created_at: Date;
}

export interface Roster {
  id: string;
  league_id: string;
  user_id: string;
  captain_fighter_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface DraftPick {
  id: string;
  roster_id: string;
  fighter_id: string;
  pick_number: number;
  round_number: number;
  created_at: Date;
}

export interface FightStat {
  id: string;
  fight_id: string;
  fighter_id: string;
  sig_strikes: number;
  takedowns: number;
  knockdowns: number;
  sub_attempts: number;
  control_secs: number;
  reversals: number;
  result: string;
  finish_round: number | null;
  created_at: Date;
  updated_at: Date;
}

export interface FantasyScoreRecord {
  id: string;
  roster_id: string;
  fighter_id: string;
  total_pts: number;
  breakdown_json: Record<string, unknown>;
  created_at: Date;
}

export interface ScoringRule {
  id: string;
  rule_key: string;
  value: number;
  description: string;
  created_at: Date;
  updated_at: Date;
}

export interface CustomFighter {
  id: string;
  user_id: string;
  name: string;
  style: string;
  weight_class: string;
  striking: number;
  wrestling: number;
  bjj: number;
  cardio: number;
  chin: number;
  coins_spent: number;
  created_at: Date;
  updated_at: Date;
}

export interface GameSession {
  id: string;
  user_id: string;
  opponent_type: string;
  winner: string | null;
  rounds_json: Record<string, unknown>[] | null;
  coins_earned: number;
  created_at: Date;
}

// ─── Relational / Expanded Types ─────────────────────────────────────────────

export interface FightWithFighters extends Fight {
  fighter_a: Fighter;
  fighter_b: Fighter;
  event: Event;
  fight_stats: FightStat[];
}

export interface EventWithFights extends Event {
  fights: FightWithFighters[];
}

export interface LeagueWithDetails extends League {
  event: Event;
  owner: Pick<User, "id" | "username" | "avatar_url">;
  memberships: (LeagueMembership & {
    user: Pick<User, "id" | "username" | "avatar_url">;
  })[];
}

export interface RosterWithPicks extends Roster {
  draft_picks: (DraftPick & { fighter: Fighter })[];
  score_records: FantasyScoreRecord[];
}

export interface LeaderboardEntry {
  user: Pick<User, "id" | "username" | "avatar_url">;
  roster_id: string;
  total_points: number;
  fighter_scores: {
    fighter: Fighter;
    points: number;
    is_captain: boolean;
  }[];
}

// ─── API Request Types ───────────────────────────────────────────────────────

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface CreateLeagueRequest {
  name: string;
  event_id: string;
  draft_timer_secs?: number;
  roster_size?: number;
}

export interface JoinLeagueRequest {
  invite_code: string;
}

export interface MakeDraftPickRequest {
  fighter_id: string;
}

export interface SetCaptainRequest {
  fighter_id: string;
}

export interface CreateCustomFighterRequest {
  name: string;
  style: string;
  weight_class: string;
  striking: number;
  wrestling: number;
  bjj: number;
  cardio: number;
  chin: number;
}

export interface StartGameSessionRequest {
  custom_fighter_id: string;
  opponent_type: string;
}

// ─── API Response Types ──────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface AuthResponse {
  user: Omit<User, "password_hash">;
  token: string;
  refresh_token: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export interface DraftState {
  league_id: string;
  current_pick: number;
  current_round: number;
  current_drafter_id: string;
  timer_remaining: number;
  available_fighters: Fighter[];
  picks: (DraftPick & { fighter: Fighter; user: Pick<User, "id" | "username"> })[];
  is_complete: boolean;
}

export interface LiveFightUpdate {
  fight_id: string;
  round: number;
  clock: string;
  stats: Omit<FightStat, "id" | "created_at" | "updated_at">;
}

export interface ScoreUpdate {
  league_id: string;
  roster_id: string;
  fighter_id: string;
  points_delta: number;
  total_points: number;
  breakdown: Record<string, number>;
}

// ─── WebSocket Event Types ───────────────────────────────────────────────────

export type WSEventType =
  | "draft:pick"
  | "draft:timer"
  | "draft:complete"
  | "fight:update"
  | "fight:result"
  | "score:update"
  | "league:joined"
  | "league:started";

export interface WSMessage<T = unknown> {
  type: WSEventType;
  payload: T;
  timestamp: number;
}
