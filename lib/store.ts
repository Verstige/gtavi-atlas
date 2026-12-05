"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MapLayer, Progress, Region } from "./types";
import { DEFAULT_PROGRESS } from "./types";

type ProgressStore = Progress & {
  setCareerProgress: (value: number, missionOrder: string[]) => void;
  toggleMission: (mission: string, totalMissions: number) => void;
  togglePoi: (id: string) => void;
  setWallet: (wallet: Progress["wallet"]) => void;
  setNote: (key: string, value: string) => void;
  setLayer: (layer: MapLayer) => void;
  setRegion: (region: Region | null) => void;
  setCategory: (category: string | null) => void;
  setSearch: (search: string) => void;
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

      setCareerProgress: (value, missionOrder) => {
        const careerPercent = Math.max(0, Math.min(100, value));
        const completedCount = Math.round((careerPercent / 100) * missionOrder.length);
        set({
          careerPercent,
          completedMissions: missionOrder.slice(0, completedCount),
        });
      },

      toggleMission: (mission, totalMissions) =>
        set((state) => {
          const completedMissions = state.completedMissions.includes(mission)
            ? state.completedMissions.filter((m) => m !== mission)
            : [...state.completedMissions, mission];
          return {
            completedMissions,
            careerPercent: totalMissions
              ? Math.round((completedMissions.length / totalMissions) * 100)
              : 0,
          };
        }),

      togglePoi: (id) =>
        set((state) => ({
          visitedPois: state.visitedPois.includes(id)
            ? state.visitedPois.filter((p) => p !== id)
            : [...state.visitedPois, id],
        })),

      setWallet: (wallet) =>
        set({
          wallet: {
            balance: Math.max(0, wallet.balance),
            bankBalance: Math.max(0, wallet.bankBalance),
            familySavings: Math.max(0, wallet.familySavings ?? 0),
            realMoneySpent: Math.max(0, wallet.realMoneySpent),
            currency: wallet.currency,
          },
        }),

      setNote: (key, value) =>
        set((state) => {
          const notes = { ...state.notes };
          if (value.trim()) notes[key] = value;
          else delete notes[key];
          return { notes };
        }),

      setLayer: (layer) =>
        set((state) => ({ mapPreferences: { ...state.mapPreferences, layer } })),

      setRegion: (region: Region | null) =>
        set((state) => ({ mapPreferences: { ...state.mapPreferences, region } })),

      setCategory: (category) =>
        set((state) => ({ mapPreferences: { ...state.mapPreferences, category } })),

      setSearch: (search) =>
        set((state) => ({ mapPreferences: { ...state.mapPreferences, search } })),

      setActiveChapter: (chapter) => set({ activeChapter: chapter }),

      reset: () => set({ ...DEFAULT_PROGRESS }),
    }),
    {
      name: "leonida-atlas-progress",
      version: 4,
      migrate: (persistedState) => {
        const state = persistedState as Partial<ProgressStore>;
        // v4 added BuckMe Family Savings. Wallets saved before that have no
        // such field, so default it rather than letting it come back
        // undefined and break every balance read.
        return {
          ...state,
          wallet: {
            ...DEFAULT_PROGRESS.wallet,
            ...state.wallet,
            familySavings: state.wallet?.familySavings ?? 0,
          },
        } as ProgressStore;
      },
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<ProgressStore>;
        return {
          ...currentState,
          ...persisted,
          wallet: { ...currentState.wallet, ...persisted.wallet },
          notes: { ...currentState.notes, ...persisted.notes },
          mapPreferences: {
            ...currentState.mapPreferences,
            ...persisted.mapPreferences,
          },
        };
      },
    },
  ),
);
