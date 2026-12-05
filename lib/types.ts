/**
 * Shared domain types for the Leonida atlas.
 */

export const REGIONS = [
  "Vice City",
  "Leonida Keys",
  "Grassrivers",
  "Port Gellhorn",
  "Ambrosia",
  "Mount Kalaga National Park",
] as const;

export type Region = (typeof REGIONS)[number];

export type MapLayer = "day" | "satellite" | "gtadb";

export type Poi = {
  id: string;
  name: string;
  district: string;
  region: Region;
  category: string;
  x: number;
  y: number;
};

export type ChapterMission = {
  name: string;
  completed: boolean;
};

export type Chapter = {
  id: string;
  index: number;
  title: string;
  title_card: string;
  protagonist: string;
  region: string;
  mission_count: number;
  mission_count_note?: string;
  missions: string[];
  additional_missions_documented?: {
    name: string;
    position: string;
    status: string;
  }[];
  name_variants?: Record<string, string>;
  opens_with: string;
  ends_with: string;
  safehouse_unlocked?: string;
  point_of_no_return?: string;
  trophy?: string;
};

export type Safehouse = {
  chapter: number;
  name: string;
  location: string;
  unlocked_by: string;
  lost_after: string;
  owner?: string;
  features?: string;
};

export type Garage = {
  name: string;
  location: string;
  unlock: string;
  slots?: number;
};

export type GatedContent = {
  item: string;
  gate: string;
};

/**
 * Progress snapshot persisted on the device.
 *
 * Career percentage, checklist, wallet, notes, and map view all persist on
 * this device. Moving the percentage updates missions in story order; checking
 * a mission recalculates the percentage from the checklist.
 */
export type Progress = {
  careerPercent: number;
  completedMissions: string[];
  visitedPois: string[];
  wallet: {
    /** Cash on hand in the in-game wallet. */
    balance: number;
    /** Cash deposited in the BuckMe Checking account. */
    bankBalance: number;
    /** Cash moved into BuckMe Family Savings. Never comes back out. */
    familySavings: number;
    /** Money spent on Shark Cards / upgrades, in real currency. */
    realMoneySpent: number;
    currency: string;
  };
  activeChapter: string | null;
  notes: Record<string, string>;
  mapPreferences: {
    layer: MapLayer;
    region: Region | null;
    category: string | null;
    search: string;
  };
};

export const DEFAULT_PROGRESS: Progress = {
  careerPercent: 0,
  completedMissions: [],
  visitedPois: [],
  wallet: {
    balance: 0,
    bankBalance: 0,
    familySavings: 0,
    realMoneySpent: 0,
    currency: "USD",
  },
  activeChapter: null,
  notes: {},
  mapPreferences: {
    layer: "day",
    region: null,
    category: null,
    search: "",
  },
};
