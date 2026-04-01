import { create } from "zustand";
import type { LeagueWithDetails } from "@/types";

interface LeagueState {
  activeLeague: LeagueWithDetails | null;
  isLoading: boolean;
  error: string | null;

  setActiveLeague: (league: LeagueWithDetails | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  fetchLeague: (leagueId: string, token?: string | null) => Promise<void>;
  reset: () => void;
}

export const useLeagueStore = create<LeagueState>()((set) => ({
  activeLeague: null,
  isLoading: false,
  error: null,

  setActiveLeague: (activeLeague) => set({ activeLeague, error: null }),

  setLoading: (isLoading) => set({ isLoading }),

  setError: (error) => set({ error }),

  fetchLeague: async (leagueId, token) => {
    set({ isLoading: true, error: null });
    try {
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch(`/api/leagues/${leagueId}`, { headers });
      const data = await res.json();

      if (data.success) {
        set({ activeLeague: data.data, isLoading: false });
      } else {
        set({
          error: data.error ?? "Failed to load league",
          isLoading: false,
        });
      }
    } catch {
      set({ error: "Network error", isLoading: false });
    }
  },

  reset: () => set({ activeLeague: null, isLoading: false, error: null }),
}));
