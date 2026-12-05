"use client";

import { useMemo } from "react";

/**
 * The property tracker.
 *
 * GTA VI has no purchasable businesses. The only property you can buy is a
 * garage for storing vehicles, so the tracker covers those and the
 * safehouses the story gives you.
 */

export type GarageEntry = {
  name: string;
  location: string;
  unlock: string;
  slots?: number;
};

export type SafehouseEntry = {
  chapter: number;
  name: string;
  location: string;
  unlocked_by: string;
  lost_after: string;
};

export default function PropertyTracker({
  garages,
  safehouses,
  ownedGarages,
  ownedSafehouses,
  onToggleGarage,
  onToggleSafehouse,
}: {
  garages: GarageEntry[];
  safehouses: SafehouseEntry[];
  ownedGarages: string[];
  ownedSafehouses: string[];
  onToggleGarage: (name: string) => void;
  onToggleSafehouse: (name: string) => void;
}) {
  const owned = useMemo(() => new Set(ownedGarages), [ownedGarages]);
  const ownedHouses = useMemo(() => new Set(ownedSafehouses), [ownedSafehouses]);

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h4 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
            Garages
          </h4>
          <span className="font-mono text-[11px] tabular-nums text-[#687785]">
            {owned.size}/{garages.length}
          </span>
        </div>
        <p className="mt-1 font-mono text-[10px] leading-relaxed text-[#8a97a6]">
          The only property you can buy in GTA VI. Prices run from about
          $4,000 to $40,000 each.
        </p>
        <ul className="mt-2.5 space-y-1.5">
          {garages.map((garage) => {
            const isOwned = owned.has(garage.name);
            return (
              <li key={garage.name}>
                <button
                  type="button"
                  onClick={() => onToggleGarage(garage.name)}
                  className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
                    isOwned
                      ? "border-[#8bb99d] bg-[#e9f6ef]"
                      : "border-[#dce4ea] bg-white hover:border-[#a9b8c4]"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] text-[#233544]">
                      {garage.name}
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[10px] ${
                        isOwned ? "text-[#246b46]" : "text-[#8a97a6]"
                      }`}
                    >
                      {isOwned ? "Owned" : garage.slots ? `${garage.slots} slots` : ""}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] text-[#8a97a6]">
                    {garage.location}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h4 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
            Safehouses
          </h4>
          <span className="font-mono text-[11px] tabular-nums text-[#687785]">
            {ownedHouses.size}/{safehouses.length}
          </span>
        </div>
        <p className="mt-1 font-mono text-[10px] leading-relaxed text-[#8a97a6]">
          One per chapter. Each is unlocked by a mission, and each is lost
          after a later one.
        </p>
        <ul className="mt-2.5 space-y-1.5">
          {safehouses.map((house) => {
            const isOwned = ownedHouses.has(house.name);
            return (
              <li key={house.name}>
                <button
                  type="button"
                  onClick={() => onToggleSafehouse(house.name)}
                  className={`w-full rounded-md border px-3 py-2 text-left transition-colors ${
                    isOwned
                      ? "border-[#8bb99d] bg-[#e9f6ef]"
                      : "border-[#dce4ea] bg-white hover:border-[#a9b8c4]"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] text-[#233544]">
                      {house.name}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-[#8a97a6]">
                      Ch {house.chapter}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] text-[#8a97a6]">
                    {house.location}
                  </p>
                  <p className="mt-1 font-mono text-[10px] leading-snug text-[#71808e]">
                    Unlocked by {house.unlocked_by}
                  </p>
                  {house.lost_after && (
                    <p className="mt-0.5 font-mono text-[10px] leading-snug text-[#a08b6b]">
                      Lost after {house.lost_after}
                    </p>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
