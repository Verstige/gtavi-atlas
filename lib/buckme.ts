/**
 * BuckMe: the in-game banking app.
 *
 * BuckMe is Fleeca's payment app. It holds two accounts, and both behave
 * differently from each other in ways that matter when you are tracking
 * money:
 *
 * - **Checking** is the bank balance. You fill it at an ATM. It has a hard
 *   cap that only the main story raises, in four tiers.
 * - **Family Savings** is the second account. Money moves into it from
 *   Checking with "Buck Yourself" and it never comes back out. It pays
 *   interest each time you hit a savings goal.
 *
 * Pocket cash is separate again: $20,000 per character, and it is the only
 * money you lose when you get wasted or busted.
 */

export type BuckMeTierId = "standard" | "silver" | "gold" | "black";

export type BuckMeTier = {
  id: BuckMeTierId;
  /** Name on the app card. */
  label: string;
  /** The tier's name when Rockstar writes about it. */
  shortLabel: string;
  /** Maximum Checking balance. */
  limit: number;
  /** Chapter that approves this tier. */
  unlockChapter: number;
  /** The perk listed on the app's Perks tab. */
  perk: string | null;
  /** Card face treatment. */
  accent: string;
  face: string;
  faceEdge: string;
  ink: string;
};

export const BUCKME_TIERS: BuckMeTier[] = [
  {
    id: "standard",
    label: "Standard Checking",
    shortLabel: "Standard",
    limit: 15_000,
    unlockChapter: 1,
    perk: null,
    accent: "#8a97a6",
    face: "linear-gradient(135deg, #e8edf2 0%, #cdd6df 55%, #b6c1cc 100%)",
    faceEdge: "#9aa7b4",
    ink: "#1b2733",
  },
  {
    id: "silver",
    label: "Silver Checking",
    shortLabel: "Silver",
    limit: 100_000,
    unlockChapter: 2,
    perk: "20% off all RydeMe journeys",
    accent: "#7f8b99",
    face: "linear-gradient(135deg, #f4f7fa 0%, #d3dbe3 48%, #aab6c2 100%)",
    faceEdge: "#8d99a6",
    ink: "#16222e",
  },
  {
    id: "gold",
    label: "Gold Checking",
    shortLabel: "Gold",
    limit: 500_000,
    unlockChapter: 3,
    perk: "20% off garage purchases",
    accent: "#b98b2e",
    face: "linear-gradient(135deg, #f7e7bd 0%, #e0be73 48%, #c39c48 100%)",
    faceEdge: "#a8813a",
    ink: "#3a2a0c",
  },
  {
    id: "black",
    label: "Premium Checking",
    shortLabel: "Black",
    limit: 2_000_000,
    unlockChapter: 4,
    perk: "10% off liveries",
    accent: "#5b4a86",
    face: "linear-gradient(135deg, #35303f 0%, #191720 52%, #0d0c11 100%)",
    faceEdge: "#4a4160",
    ink: "#f2eef8",
  },
];

export function tierForChapter(chapterIndex: number): BuckMeTier {
  if (chapterIndex >= 4) return BUCKME_TIERS[3];
  if (chapterIndex === 3) return BUCKME_TIERS[2];
  if (chapterIndex === 2) return BUCKME_TIERS[1];
  return BUCKME_TIERS[0];
}

/**
 * Family Savings works toward one goal at a time, in a fixed ladder. The
 * account refuses any transfer that would push it past the current goal.
 */
export type SavingsGoal = {
  amount: number;
  /** Goal name shown in the app. */
  name: string | null;
  /** Interest paid on reaching it. Only the first goal's payout is documented. */
  interest: number | null;
};

export const FAMILY_SAVINGS_GOALS: SavingsGoal[] = [
  { amount: 5_000, name: "Buckin' Broke", interest: 2_000 },
  { amount: 100_000, name: "Bucked Dry", interest: null },
  { amount: 500_000, name: null, interest: null },
  { amount: 1_000_000, name: "Buckin' Set", interest: null },
  { amount: 2_000_000, name: "Rich as Buck", interest: null },
];

/** Title shown once every savings goal has been met. */
export const ALL_GOALS_TITLE = "Buckin' Max";

/** Maximum pocket cash a character can carry. */
export const POCKET_CASH_CAP = 20_000;

/** Checking balance a new account opens with. */
export const WELCOME_DEPOSIT = 100;

/** Stores taken in cash before a purchase pulls from BuckMe instead. */
export const CASH_PURCHASE_CAP = 1_000;

/**
 * The savings goal currently being worked toward, given a balance.
 *
 * The ladder is fixed and the app refuses to go past the current goal, so
 * this is the first goal the balance has not yet reached.
 */
export function currentSavingsGoal(balance: number): SavingsGoal | null {
  return (
    FAMILY_SAVINGS_GOALS.find((goal) => balance < goal.amount) ?? null
  );
}

/** The savings goal most recently reached, if any. */
export function completedSavingsGoal(balance: number): SavingsGoal | null {
  const reached = [...FAMILY_SAVINGS_GOALS]
    .reverse()
    .find((goal) => balance >= goal.amount);
  return reached ?? null;
}

export function allGoalsMet(balance: number): boolean {
  return balance >= FAMILY_SAVINGS_GOALS[FAMILY_SAVINGS_GOALS.length - 1].amount;
}

export function formatGameBalance(value: number): string {
  return `$${Math.floor(Math.max(0, value)).toLocaleString("en-US")}`;
}
