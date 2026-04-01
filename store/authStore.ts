import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "@/types";

type SafeUser = Omit<User, "password_hash">;

interface AuthState {
  user: SafeUser | null;
  token: string | null;
  isLoading: boolean;

  login: (user: SafeUser, token: string) => void;
  logout: () => void;
  setUser: (user: SafeUser) => void;
  setLoading: (loading: boolean) => void;
  fetchMe: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: false,

      login: (user, token) => {
        set({ user, token, isLoading: false });
      },

      logout: () => {
        set({ user: null, token: null });
      },

      setUser: (user) => {
        set({ user });
      },

      setLoading: (isLoading) => {
        set({ isLoading });
      },

      fetchMe: async () => {
        const { token } = get();
        if (!token) return;

        set({ isLoading: true });
        try {
          const res = await fetch("/api/auth/me", {
            headers: { Authorization: `Bearer ${token}` },
          });
          const data = await res.json();
          if (data.success && data.data) {
            set({ user: data.data, isLoading: false });
          } else {
            // Token expired or invalid
            set({ user: null, token: null, isLoading: false });
          }
        } catch {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: "ffl-auth",
      partialize: (state) => ({
        user: state.user,
        token: state.token,
      }),
    }
  )
);
