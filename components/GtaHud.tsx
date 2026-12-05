"use client";

import { formatGameBalance } from "@/lib/buckme";

/**
 * The money readout in the top right of the screen.
 *
 * The game puts pocket cash in green next to a wallet and BuckMe in purple
 * next to a "b". This is the same information, arranged the same way.
 *
 * The typeface is a system stack rather than Rockstar's Pricedown, which is
 * proprietary. The condensed proportions are approximated with a horizontal
 * scale, which keeps the right-aligned figures flush with the edge.
 */
export default function GtaHud({
  cash,
  buckMe,
  onShare,
  shareLabel,
}: {
  cash: number;
  buckMe: number;
  onShare: () => void;
  shareLabel: string;
}) {
  return (
    <div className="safe-top absolute right-3 z-[600] flex flex-col items-end gap-1.5">
      <div className="flex flex-col items-end gap-1 rounded-lg border border-[#dce4ea] bg-white/95 px-3 py-2.5 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="shrink-0 text-[#2f9e5f]"
          >
            <path
              fill="currentColor"
              d="M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-11Zm13.5 3.25a1.75 1.75 0 0 0 0 3.5h2.5v-3.5h-2.5Z"
            />
          </svg>
          <span
            className="font-mono text-[15px] font-bold tabular-nums text-[#2f9e5f]"
            style={{ transform: "scaleX(0.92)", transformOrigin: "right center" }}
          >
            {formatGameBalance(cash)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-full bg-[#8b5cf6] font-mono text-[11px] font-bold leading-none text-white"
          >
            b
          </span>
          <span
            className="font-mono text-[15px] font-bold tabular-nums text-[#7c4dd6]"
            style={{ transform: "scaleX(0.92)", transformOrigin: "right center" }}
          >
            {formatGameBalance(buckMe)}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onShare}
        className="flex items-center gap-1.5 rounded-lg border border-[#dce4ea] bg-white/95 px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#536474] shadow-md backdrop-blur-md transition-colors hover:border-[#8c9dad] hover:text-[#172431] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#358355]"
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            fill="currentColor"
            d="M13 3a1 1 0 0 1 1 1v7.6l2.3-2.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4l2.3 2.3V4a1 1 0 0 1 1-1Z"
          />
          <path
            fill="currentColor"
            d="M5 15a1 1 0 0 1 1 1v2h12v-2a1 1 0 1 1 2 0v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z"
          />
        </svg>
        {shareLabel}
      </button>
    </div>
  );
}
