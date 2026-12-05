"use client";

import { useMemo, useState } from "react";
import { referenceFor, PLACE_DESCRIPTIONS, SAFE_CODES } from "@/lib/reference";
import type { Poi } from "@/lib/types";

/**
 * The detail card shown when a marker is selected.
 *
 * The order of the sections follows how specific the information is. The
 * player's own note comes first because it is theirs, then the marker's
 * own description, then the place entry from the NiaDB index, and finally
 * the category's reference card which explains the mechanic in general.
 */

function normalise(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const FLAG_LABELS: Record<string, { label: string; tone: string }> = {
  enterable: { label: "Enterable", tone: "#2c8a58" },
  unconfirmed: { label: "Unconfirmed", tone: "#b8860b" },
  demolished: { label: "Demolished", tone: "#c0392f" },
  closed: { label: "Closed", tone: "#c0392f" },
  construction: { label: "Under construction", tone: "#b8860b" },
  reused: { label: "Reused location", tone: "#687785" },
  mirrored: { label: "Mirrored", tone: "#687785" },
  events: { label: "Event venue", tone: "#7c4dd6" },
  gtav: { label: "From GTA Online", tone: "#687785" },
  fictional: { label: "Fictional", tone: "#687785" },
  service: { label: "Service", tone: "#687785" },
  cancelled: { label: "Cancelled", tone: "#c0392f" },
};

export default function PoiDetail({
  poi,
  visited,
  note,
  onToggleVisited,
  onSaveNote,
  onClose,
  onLocate,
}: {
  poi: Poi;
  visited: boolean;
  note: string;
  onToggleVisited: () => void;
  onSaveNote: (value: string) => void;
  onClose: () => void;
  onLocate: () => void;
}) {
  const [draft, setDraft] = useState(note);

  const reference = useMemo(() => referenceFor(poi.category), [poi.category]);

  const placeEntry = useMemo(() => {
    const byName = PLACE_DESCRIPTIONS.get(normalise(poi.name));
    if (byName) return byName;
    if (poi.address) {
      return PLACE_DESCRIPTIONS.get(normalise(poi.address));
    }
    return undefined;
  }, [poi.name, poi.address]);

  const safeCodes = useMemo(() => {
    if (poi.safeCodes?.length) return poi.safeCodes;
    const byName = SAFE_CODES.get(normalise(poi.name));
    if (byName) return byName;
    if (poi.address) {
      return SAFE_CODES.get(normalise(poi.address));
    }
    return undefined;
  }, [poi.name, poi.address, poi.safeCodes]);

  const flags = (poi.flags || []).filter((flag) => FLAG_LABELS[flag]);
  const markerDescription = (poi.description || "").trim();

  return (
    <div className="space-y-4">
      {/* ---- Header ---- */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-medium text-[#172431]">
            {poi.name}
          </h3>
          <p className="mt-0.5 font-mono text-[11px] text-[#687785]">
            {poi.category} · {poi.district} · {poi.region}
          </p>
        </div>
        <button
          onClick={onClose}
          className="shrink-0 rounded p-1 font-mono text-[#687785] transition-colors hover:text-[#172431]"
          aria-label="Close"
        >
          ✕
        </button>
      </div>

      {/* ---- Flags ---- */}
      {flags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {flags.map((flag) => {
            const meta = FLAG_LABELS[flag];
            return (
              <span
                key={flag}
                className="rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em]"
                style={{ color: meta.tone, borderColor: `${meta.tone}44` }}
              >
                {meta.label}
              </span>
            );
          })}
        </div>
      )}

      {/* ---- Addresses ---- */}
      {(poi.address || poi.realAddress) && (
        <dl className="space-y-1.5 rounded-lg border border-[#e2e9ee] bg-[#f8fafb] p-3">
          {poi.address && poi.address !== "?" && (
            <div>
              <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8a97a6]">
                In game
              </dt>
              <dd className="mt-0.5 text-[12px] leading-snug text-[#233544]">
                {poi.address}
              </dd>
            </div>
          )}
          {poi.realAddress && (
            <div>
              <dt className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#8a97a6]">
                Modelled on
              </dt>
              <dd className="mt-0.5 text-[12px] leading-snug text-[#233544]">
                {poi.realAddress}
              </dd>
            </div>
          )}
        </dl>
      )}

      {/* ---- Safe codes ---- */}
      {safeCodes && safeCodes.length > 0 && (
        <div className="rounded-lg border border-[#e6d9f2] bg-[#f8f4fd] p-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7c4dd6]">
            Safe code
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            {safeCodes.map((entry) => (
              <span
                key={`${entry.code}-${entry.owner}`}
                className="font-mono text-lg font-bold tabular-nums tracking-[0.12em] text-[#5b21b6]"
              >
                {entry.code}
              </span>
            ))}
            {safeCodes[0]?.owner && (
              <span className="font-mono text-[10px] text-[#8a78a8]">
                {safeCodes[0].owner}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ---- Descriptions, most specific first ---- */}
      {markerDescription && (
        <p className="text-[12.5px] leading-relaxed text-[#233544]">
          {markerDescription}
        </p>
      )}

      {placeEntry && (
        <p className="text-[12.5px] leading-relaxed text-[#233544]">
          {placeEntry.description}
        </p>
      )}

      {reference?.summary && !markerDescription && !placeEntry && (
        <p className="text-[12.5px] leading-relaxed text-[#233544]">
          {reference.summary}
        </p>
      )}

      {reference?.prose && reference.prose.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer list-none font-mono text-[10px] uppercase tracking-[0.12em] text-[#687785] transition-colors hover:text-[#172431]">
            <span className="group-open:hidden">About {poi.category}</span>
            <span className="hidden group-open:inline">Hide the details</span>
          </summary>
          <div className="mt-2 space-y-2">
            {reference.prose.split("\n\n").map((paragraph, index) => (
              <p
                key={index}
                className="text-[12px] leading-relaxed text-[#536474]"
              >
                {paragraph}
              </p>
            ))}
          </div>
          {reference.wikiUrl && (
            <a
              href={reference.wikiUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block font-mono text-[10px] text-[#7c4dd6] underline underline-offset-2"
            >
              {reference.wikiPage} on the GTA Wiki
            </a>
          )}
        </details>
      )}

      {reference?.rows && reference.rows.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer list-none font-mono text-[10px] uppercase tracking-[0.12em] text-[#687785] transition-colors hover:text-[#172431]">
            <span className="group-open:hidden">
              {reference.rows.length} listed {reference.rows.length === 1 ? "entry" : "entries"}
            </span>
            <span className="hidden group-open:inline">Hide the list</span>
          </summary>
          <ul className="mt-2 space-y-1">
            {reference.rows.slice(0, 25).map((row, index) => (
              <li
                key={index}
                className="border-l-2 border-[#e2e9ee] pl-2 text-[11.5px] leading-snug text-[#536474]"
              >
                {row}
              </li>
            ))}
          </ul>
        </details>
      )}

      {/* ---- Note ---- */}
      <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#667583]">
        Your note
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          rows={2}
          placeholder="Route, collectible, or reminder…"
          className="mt-1 w-full resize-y rounded-md border border-[#d6e0e7] bg-[#f8fafb] px-2.5 py-2 font-sans text-[12px] normal-case tracking-normal text-[#233544] outline-none focus:border-[#6a9a7c]"
        />
      </label>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSaveNote(draft)}
          className="rounded-md border border-[#c9d8cf] bg-[#f1f8f3] px-3 py-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-[#287d53]"
        >
          Save note
        </button>
        <button
          onClick={onToggleVisited}
          className={`flex-1 rounded-md border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
            visited
              ? "border-[#8bb99d] bg-[#e9f6ef] text-[#246b46]"
              : "border-[#d4dee6] text-[#536474] hover:text-[#172431]"
          }`}
        >
          {visited ? "Visited" : "Mark visited"}
        </button>
        <button
          onClick={onLocate}
          className="rounded-md border border-[#d4dee6] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#536474] transition-colors hover:border-[#8c9dad] hover:text-[#172431]"
        >
          Centre
        </button>
      </div>

      <p className="font-mono text-[10px] text-[#9aa7b4]">
        {Math.round(poi.x)}, {Math.round(poi.y)} game metres
      </p>
    </div>
  );
}
