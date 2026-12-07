import { create } from "zustand";
import type { User } from "@/lib/types";

type AuthState = {
  user: User | null;
  /** Kept in memory only; the refresh token lives in an httpOnly cookie. */
  accessToken: string | null;
  status: "loading" | "authenticated" | "guest";
  setSession: (accessToken: string, user: User) => void;
  setUser: (user: User) => void;
  clearSession: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  status: "loading",
  setSession: (accessToken, user) => set({ accessToken, user, status: "authenticated" }),
  setUser: (user) => set({ user }),
  clearSession: () => set({ accessToken: null, user: null, status: "guest" }),
}));
