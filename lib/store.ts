"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Progress } from "./types";
import { DEFAULT_PROGRESS } from "./types";

type ProgressStore = Progress & {
  setCareerPercent: (value: number) => void;
  toggleMission: (mission: string) => void;
  togglePoi: (id: string) => void;
  setBalance: (value: number) => void;
  addSpend: (amount: number) => void;
  setCurrency: (currency: string) => void;
  setActiveChapter: (chapter: string | null) => void;
  reset: () => void;
};

/**
 * Local-first progress store.
 *
 * Everything lives in localStorage so the app works offline on a phone with
 * no account. That is deliberate: the game has no public API, so the only
 * source of truth we can rely on is the player's own device.
 */
export const useProgressStore = create<ProgressStore>()(
  persist(
    (set) => ({
      ...DEFAULT_PROGRESS,

      setCareerPercent: (value) =>
        set({ careerPercent: Math.max(0, Math.min(100, value)) }),

      toggleMission: (mission) =>
        set((state) => ({
          completedMissions: state.completedMissions.includes(mission)
            ? state.completedMissions.filter((m) => m !== mission)
            : [...state.completedMissions, mission],
        })),

      togglePoi: (id) =>
        set((state) => ({
          visitedPois: state.visitedPois.includes(id)
            ? state.visitedPois.filter((p) => p !== id)
            : [...state.visitedPois, id],
        })),

      setBalance: (value) =>
        set((state) => ({
          wallet: { ...state.wallet, balance: Math.max(0, value) },
        })),

      addSpend: (amount) =>
        set((state) => ({
          wallet: {
            ...state.wallet,
            realMoneySpent: Math.max(0, state.wallet.realMoneySpent + amount),
          },
        })),

      setCurrency: (currency) =>
        set((state) => ({ wallet: { ...state.wallet, currency } })),

      setActiveChapter: (chapter) => set({ activeChapter: chapter }),

      reset: () => set({ ...DEFAULT_PROGRESS }),
    }),
    {
      name: "leonida-atlas-progress",
      version: 1,
    },
  ),
);
