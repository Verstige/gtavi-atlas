"use client";

import {
  allGoalsMet,
  completedSavingsGoal,
  currentSavingsGoal,
  FAMILY_SAVINGS_GOALS,
  formatGameBalance,
  ALL_GOALS_TITLE,
  type BuckMeTier,
} from "@/lib/buckme";

/**
 * The BuckMe card.
 *
 * BuckMe is Fleeca's in-game banking app. The card face reflects the tier
 * the player's account has reached, which the story raises automatically:
 * Standard in Chapter 1, then Silver, Gold and Black.
 */
export default function BuckMeCard({
  tier,
  checking,
  savings,
  perk,
  sharkCard,
  realSpent,
  currency,
}: {
  tier: BuckMeTier;
  checking: number;
  savings: number;
  perk: string | null;
  /** Real money spent on Shark Cards and upgrades. */
  sharkCard: number;
  /** The real money that has been spent. */
  realSpent: number;
  currency: string;
}) {
  const goal = currentSavingsGoal(savings);
  const reached = completedSavingsGoal(savings);
  const complete = allGoalsMet(savings);
  const goalProgress = goal
    ? Math.min(100, (savings / goal.amount) * 100)
    : 100;
  const overLimit = checking > tier.limit;

  return (
    <div>
      {/* ---- Card face ---- */}
      <div
        className="relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl p-5 shadow-lg"
        style={{ background: tier.face, border: `1px solid ${tier.faceEdge}` }}
      >
        {/* Faint holographic sweep */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              "linear-gradient(115deg, transparent 38%, rgba(255,255,255,0.55) 47%, transparent 56%)",
          }}
        />

        <div className="relative flex h-full flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p
                className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em]"
                style={{ color: tier.ink, opacity: 0.62 }}
              >
                BuckMe
              </p>
              <p
                className="mt-0.5 text-[15px] font-bold uppercase tracking-[0.04em]"
                style={{ color: tier.ink }}
              >
                {tier.shortLabel}
              </p>
            </div>

            {/* Chip */}
            <div
              aria-hidden="true"
              className="h-8 w-10 rounded-md"
              style={{
                background:
                  "linear-gradient(135deg, rgba(255,255,255,0.75), rgba(0,0,0,0.16))",
                border: "1px solid rgba(0,0,0,0.18)",
              }}
            />
          </div>

          <div>
            <p
              className="font-mono text-[10px] uppercase tracking-[0.18em]"
              style={{ color: tier.ink, opacity: 0.6 }}
            >
              Checking
            </p>
            <p
              className="mt-0.5 font-mono text-2xl font-bold tabular-nums"
              style={{
                color: tier.ink,
                transform: "scaleX(0.94)",
                transformOrigin: "left center",
              }}
            >
              {formatGameBalance(checking)}
            </p>
            <p
              className="mt-0.5 font-mono text-[10px] tabular-nums"
              style={{ color: tier.ink, opacity: 0.62 }}
            >
              Limit {formatGameBalance(tier.limit)}
            </p>
          </div>

          {/* Shark Card: the real money spent on the game. */}
          <div className="mt-3 border-t pt-2.5" style={{ borderColor: `${tier.ink}22` }}>
            <p
              className="font-mono text-[10px] uppercase tracking-[0.18em]"
              style={{ color: tier.ink, opacity: 0.6 }}
            >
              Shark Card
            </p>
            <p
              className="mt-0.5 font-mono text-lg font-bold tabular-nums"
              style={{
                color: tier.ink,
                transform: "scaleX(0.94)",
                transformOrigin: "left center",
              }}
            >
              {currency === "USD" ? "$" : ""}
              {sharkCard.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
              {currency === "USD" ? "" : ` ${currency}`}
            </p>
            {realSpent > 0 && (
              <p
                className="mt-0.5 font-mono text-[9px] leading-snug"
                style={{ color: tier.ink, opacity: 0.62 }}
              >
                Real money spent on the game.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ---- Account status ---- */}
      <div className="mt-3 space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#687785]">
            {tier.label}
          </span>
          <span
            className={`font-mono text-[11px] font-semibold ${
              overLimit ? "text-[#c0392f]" : "text-[#2c8a58]"
            }`}
          >
            {overLimit
              ? "Over limit"
              : `${formatGameBalance(tier.limit - checking)} room`}
          </span>
        </div>

        {perk && (
          <p className="font-mono text-[11px] leading-relaxed text-[#667685]">
            <span className="text-[#172431]">Perk:</span> {perk}
          </p>
        )}

        {/* ---- Family Savings ---- */}
        <div className="rounded-lg border border-[#dce4ea] bg-[#f8fafb] p-3">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#687785]">
              Family Savings
            </span>
            <span className="font-mono text-sm font-bold tabular-nums text-[#172431]">
              {formatGameBalance(savings)}
            </span>
          </div>

          {complete ? (
            <p className="mt-2 font-mono text-[11px] text-[#7c4dd6]">
              All five goals met — {ALL_GOALS_TITLE}
            </p>
          ) : goal ? (
            <>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#e4e9ed]">
                <div
                  className="h-full rounded-full bg-[#8b5cf6] transition-[width] duration-200"
                  style={{ width: `${goalProgress}%` }}
                />
              </div>
              <p className="mt-1.5 font-mono text-[10px] text-[#71808e]">
                {goal.name ? `Goal: ${goal.name}` : "Goal"} ·{" "}
                {formatGameBalance(goal.amount - savings)} to go
              </p>
            </>
          ) : null}

          {reached && reached.interest && (
            <p className="mt-1.5 font-mono text-[10px] text-[#2c8a58]">
              {reached.name} paid {formatGameBalance(reached.interest)} interest
            </p>
          )}

          <p className="mt-2 font-mono text-[10px] leading-relaxed text-[#8a97a6]">
            Moved in with Buck Yourself. It never comes back out.
          </p>
        </div>

        {/* ---- Goal ladder ---- */}
        <div>
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#687785]">
            Savings ladder
          </p>
          <ol className="space-y-1">
            {FAMILY_SAVINGS_GOALS.map((entry, index) => {
              const met = savings >= entry.amount;
              return (
                <li
                  key={entry.amount}
                  className="flex items-center justify-between gap-3 font-mono text-[11px]"
                >
                  <span className={met ? "text-[#2c8a58]" : "text-[#71808e]"}>
                    {met ? "✓" : index + 1}.{" "}
                    {entry.name ?? `Goal ${index + 1}`}
                  </span>
                  <span className="tabular-nums text-[#536474]">
                    {formatGameBalance(entry.amount)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
