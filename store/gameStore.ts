import { create } from "zustand";
import type { CustomFighter } from "@/types";

export type GamePhase =
  | "standUp"
  | "grapple"
  | "submission"
  | "roundEnd"
  | "fightEnd";

export interface Move {
  id: string;
  name: string;
  type: "strike" | "grapple" | "submission" | "escape";
  staminaCost: number;
  baseDamage: number;
  stat: string;
}

interface LogEntry {
  text: string;
  type: "player" | "cpu" | "system" | "ko" | "submission";
}

interface GameState {
  phase: GamePhase;
  round: number;
  playerFighter: CustomFighter | null;
  cpuFighter: CustomFighter | null;
  playerHP: number;
  cpuHP: number;
  playerMaxHP: number;
  cpuMaxHP: number;
  playerStamina: number;
  cpuStamina: number;
  isPlayerTurn: boolean;
  winner: "player" | "cpu" | null;
  battleLog: LogEntry[];

  setPhase: (phase: GamePhase) => void;
  setRound: (round: number) => void;
  setPlayerHP: (hp: number) => void;
  setCpuHP: (hp: number) => void;
  setPlayerStamina: (stamina: number) => void;
  setCpuStamina: (stamina: number) => void;
  setIsPlayerTurn: (turn: boolean) => void;
  setWinner: (winner: "player" | "cpu" | null) => void;
  addLog: (entry: LogEntry) => void;
  initFight: (player: CustomFighter, cpu: CustomFighter) => void;
  reset: () => void;
}

function calcMaxHP(fighter: CustomFighter): number {
  return 100 + fighter.chin * 10 + fighter.cardio * 3;
}

const initialState = {
  phase: "standUp" as GamePhase,
  round: 1,
  playerFighter: null as CustomFighter | null,
  cpuFighter: null as CustomFighter | null,
  playerHP: 100,
  cpuHP: 100,
  playerMaxHP: 100,
  cpuMaxHP: 100,
  playerStamina: 100,
  cpuStamina: 100,
  isPlayerTurn: true,
  winner: null as "player" | "cpu" | null,
  battleLog: [] as LogEntry[],
};

export const useGameStore = create<GameState>()((set) => ({
  ...initialState,

  setPhase: (phase) => set({ phase }),
  setRound: (round) => set({ round }),
  setPlayerHP: (playerHP) => set({ playerHP }),
  setCpuHP: (cpuHP) => set({ cpuHP }),
  setPlayerStamina: (playerStamina) => set({ playerStamina }),
  setCpuStamina: (cpuStamina) => set({ cpuStamina }),
  setIsPlayerTurn: (isPlayerTurn) => set({ isPlayerTurn }),
  setWinner: (winner) => set({ winner }),

  addLog: (entry) =>
    set((state) => ({
      battleLog: [...state.battleLog, entry],
    })),

  initFight: (player, cpu) => {
    const pMaxHP = calcMaxHP(player);
    const cMaxHP = calcMaxHP(cpu);
    set({
      ...initialState,
      playerFighter: player,
      cpuFighter: cpu,
      playerHP: pMaxHP,
      cpuHP: cMaxHP,
      playerMaxHP: pMaxHP,
      cpuMaxHP: cMaxHP,
      battleLog: [
        {
          text: `${player.name} vs ${cpu.name} - FIGHT!`,
          type: "system",
        },
      ],
    });
  },

  reset: () => set(initialState),
}));
