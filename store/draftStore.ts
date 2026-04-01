import { create } from "zustand";
import type { Fighter, DraftPick, User } from "@/types";

interface DraftPickWithDetails extends DraftPick {
  fighter: Fighter;
  user: Pick<User, "id" | "username">;
}

interface DraftState {
  picks: DraftPickWithDetails[];
  currentPick: number;
  currentRound: number;
  currentDrafterId: string;
  timerRemaining: number;
  availableFighters: Fighter[];
  isComplete: boolean;

  setPicks: (picks: DraftPickWithDetails[]) => void;
  addPick: (pick: DraftPickWithDetails) => void;
  setCurrentPick: (pick: number) => void;
  setCurrentRound: (round: number) => void;
  setCurrentDrafterId: (id: string) => void;
  setTimerRemaining: (time: number) => void;
  setAvailableFighters: (fighters: Fighter[]) => void;
  setIsComplete: (complete: boolean) => void;
  removeFighterFromAvailable: (fighterId: string) => void;
  reset: () => void;
}

const initialState = {
  picks: [] as DraftPickWithDetails[],
  currentPick: 1,
  currentRound: 1,
  currentDrafterId: "",
  timerRemaining: 60,
  availableFighters: [] as Fighter[],
  isComplete: false,
};

export const useDraftStore = create<DraftState>()((set) => ({
  ...initialState,

  setPicks: (picks) => set({ picks }),

  addPick: (pick) =>
    set((state) => ({
      picks: [...state.picks, pick],
    })),

  setCurrentPick: (currentPick) => set({ currentPick }),

  setCurrentRound: (currentRound) => set({ currentRound }),

  setCurrentDrafterId: (currentDrafterId) => set({ currentDrafterId }),

  setTimerRemaining: (timerRemaining) => set({ timerRemaining }),

  setAvailableFighters: (availableFighters) => set({ availableFighters }),

  setIsComplete: (isComplete) => set({ isComplete }),

  removeFighterFromAvailable: (fighterId) =>
    set((state) => ({
      availableFighters: state.availableFighters.filter(
        (f) => f.id !== fighterId
      ),
    })),

  reset: () => set(initialState),
}));
