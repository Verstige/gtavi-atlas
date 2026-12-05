"use client";

import { useMemo, useState } from "react";
import type { Poi } from "@/lib/types";

/**
 * Distance and bearing between two points.
 *
 * The map's coordinates are game metres on a flat plane, so this is a
 * straight-line distance rather than a driving route. It is exact for
 * "how far across the state is that" and is labelled as such.
 */
export function measure(from: Poi, to: Poi) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const metres = Math.sqrt(dx * dx + dy * dy);

  // North is +y in the game's coordinate system.
  const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
  const normalised = (bearing + 360) % 360;

  const cardinal = cardinalDirection(normalised);
  return {
    metres: Math.round(metres),
    km: metres / 1000,
    bearing: Math.round(normalised),
    cardinal,
  };
}

function cardinalDirection(bearing: number): string {
  const points = [
    { label: "north", angle: 0 },
    { label: "north-east", angle: 45 },
    { label: "east", angle: 90 },
    { label: "south-east", angle: 135 },
    { label: "south", angle: 180 },
    { label: "south-west", angle: 225 },
    { label: "west", angle: 270 },
    { label: "north-west", angle: 315 },
  ];

  let best = points[0];
  let bestDelta = 360;
  for (const point of points) {
    // Shortest angular distance between the bearing and the point.
    const delta = Math.abs(((bearing - point.angle + 540) % 360) - 180);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = point;
    }
  }
  return best.label;
}

export function formatDistance(metres: number): string {
  if (metres < 1000) return `${metres} m`;
  return `${(metres / 1000).toFixed(metres < 10000 ? 1 : 0)} km`;
}

/**
 * The route panel.
 *
 * Pick a start and a destination and the app reports the distance and the
 * direction to travel. Both points are chosen from the map, so the panel
 * reads as a waypoint list rather than a form.
 */
export default function RoutePlanner({
  start,
  end,
  onPickStart,
  onPickEnd,
  onClear,
  onGoTo,
}: {
  start: Poi | null;
  end: Poi | null;
  onPickStart: () => void;
  onPickEnd: () => void;
  onClear: () => void;
  onGoTo: (poi: Poi) => void;
}) {
  const [picking, setPicking] = useState<"start" | "end" | null>(null);

  const measurement = useMemo(() => {
    if (!start || !end) return null;
    return measure(start, end);
  }, [start, end]);

  return (
    <div className="space-y-3">
      <p className="text-[12px] leading-relaxed text-[#667685]">
        Measure the distance between two places on the map. Distances are
        straight-line game metres, not a driving route.
      </p>

      {picking && (
        <p className="rounded-md border border-[#d8547a] bg-[#fdf2f6] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[#a83d5f]">
          Tap a marker to set the {picking === "start" ? "start" : "destination"}
        </p>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => {
            setPicking("start");
            onPickStart();
          }}
          className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
            start
              ? "border-[#c9d8cf] bg-[#f6faf7]"
              : "border-dashed border-[#c3cfd8] bg-[#f8fafb]"
          }`}
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#2c8a58]" />
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-[#8a97a6]">
              Start
            </span>
            <span className="block truncate text-[12.5px] text-[#233544]">
              {start ? start.name : "Choose a place"}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setPicking("end");
            onPickEnd();
          }}
          className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left transition-colors ${
            end
              ? "border-[#c9d8cf] bg-[#f6faf7]"
              : "border-dashed border-[#c3cfd8] bg-[#f8fafb]"
          }`}
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#d8547a]" />
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-[9px] uppercase tracking-[0.14em] text-[#8a97a6]">
              Destination
            </span>
            <span className="block truncate text-[12.5px] text-[#233544]">
              {end ? end.name : "Choose a place"}
            </span>
          </span>
        </button>
      </div>

      {measurement && start && end && (
        <div className="rounded-lg border border-[#e2e9ee] bg-[#f8fafb] p-3">
          <p className="font-mono text-2xl font-bold tabular-nums text-[#172431]">
            {formatDistance(measurement.metres)}
          </p>
          <p className="mt-1 text-[12px] text-[#536474]">
            {measurement.cardinal} of {start.name}, {measurement.bearing}° bearing
          </p>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => onGoTo(end)}
              className="rounded-md border border-[#d4dee6] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#536474] transition-colors hover:border-[#8c9dad] hover:text-[#172431]"
            >
              Go to destination
            </button>
            <button
              type="button"
              onClick={onClear}
              className="rounded-md border border-[#d4dee6] bg-white px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#687785] transition-colors hover:border-[#8c9dad] hover:text-[#172431]"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {(start || end) && !measurement && (
        <button
          type="button"
          onClick={onClear}
          className="rounded-md border border-[#d4dee6] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#687785] transition-colors hover:border-[#8c9dad] hover:text-[#172431]"
        >
          Clear
        </button>
      )}
    </div>
  );
}
