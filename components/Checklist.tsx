"use client";

import { useMemo } from "react";
import type { Poi } from "@/lib/types";

/**
 * A checklist of the things worth finding.
 *
 * The community map already groups locations into families: stunt jumps,
 * collectible cards, robberies, WAiNK locations and so on. Each one is a
 * set the player ticks off, so this turns the visited-POI flag into a
 * progress figure per set.
 */
export default function Checklist({
  groups,
  pois,
  visitedPoiIds,
  onSelect,
}: {
  groups: { name: string; pois: Poi[] }[];
  pois: Poi[];
  visitedPoiIds: Set<string>;
  onSelect: (poi: Poi) => void;
}) {
  const rows = useMemo(
    () =>
      groups
        .map((group) => {
          const found = group.pois.filter((poi) => visitedPoiIds.has(poi.id)).length;
          return {
            name: group.name,
            total: group.pois.length,
            found,
            percent: group.pois.length
              ? Math.round((found / group.pois.length) * 100)
              : 0,
            sample: group.pois.slice(0, 4),
          };
        })
        .filter((row) => row.total > 0)
        .sort((a, b) => b.percent - a.percent || b.total - a.total),
    [groups, visitedPoiIds],
  );

  const overall = useMemo(() => {
    const total = rows.reduce((sum, row) => sum + row.total, 0);
    const found = rows.reduce((sum, row) => sum + row.found, 0);
    return {
      total,
      found,
      percent: total ? Math.round((found / total) * 100) : 0,
    };
  }, [rows]);

  if (!rows.length) {
    return (
      <p className="text-[12px] leading-relaxed text-[#667685]">
        No checklist groups in this dataset.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[#e2e9ee] bg-[#f8fafb] p-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#687785]">
            Overall
          </span>
          <span className="font-mono text-lg font-bold tabular-nums text-[#172431]">
            {overall.percent}%
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e4e9ed]">
          <div
            className="h-full rounded-full bg-[#2c8a58] transition-[width] duration-200"
            style={{ width: `${overall.percent}%` }}
          />
        </div>
        <p className="mt-1.5 font-mono text-[10px] text-[#71808e]">
          {overall.found} of {overall.total} marked as found
        </p>
      </div>

      <ul className="space-y-2">
        {rows.map((row) => (
          <li
            key={row.name}
            className="rounded-lg border border-[#e2e9ee] bg-white px-3 py-2.5"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[12.5px] text-[#233544]">
                {row.name}
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#687785]">
                {row.found}/{row.total}
              </span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#e4e9ed]">
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${row.percent}%`,
                  background: row.percent === 100 ? "#2c8a58" : "#d8547a",
                }}
              />
            </div>
            {row.sample.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {row.sample.map((poi) => {
                  const found = visitedPoiIds.has(poi.id);
                  return (
                    <button
                      key={poi.id}
                      type="button"
                      onClick={() => onSelect(poi)}
                      className={`max-w-[9rem] truncate rounded px-1.5 py-0.5 font-mono text-[9px] transition-colors ${
                        found
                          ? "bg-[#e9f6ef] text-[#246b46]"
                          : "bg-[#f1f4f6] text-[#71808e] hover:bg-[#e6ebef] hover:text-[#536474]"
                      }`}
                      title={poi.name}
                    >
                      {found ? "✓ " : ""}
                      {poi.name}
                    </button>
                  );
                })}
                {row.total > row.sample.length && (
                  <span className="rounded bg-[#f1f4f6] px-1.5 py-0.5 font-mono text-[9px] text-[#8a97a6]">
                    +{row.total - row.sample.length} more
                  </span>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
