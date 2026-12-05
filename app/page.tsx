"use client";

import { useCallback, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useProgressStore } from "@/lib/store";
import { categoryColor } from "@/lib/category-colors";
import type { Chapter, MapLayer, Poi } from "@/lib/types";
import { REGIONS } from "@/lib/types";
import chaptersRaw from "@/data/chapters.json";
import poisRaw from "@/data/pois.json";

const LeonidaMap = dynamic(() => import("@/components/LeonidaMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#0b1016]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1e2a35] border-t-[#e0567a]" />
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#5b6b7a]">
          Loading Leonida
        </p>
      </div>
    </div>
  ),
});

type ChapterDoc = {
  chapters: Chapter[];
  safehouses: {
    list: {
      chapter: number;
      name: string;
      location: string;
      unlocked_by: string;
      lost_after: string;
    }[];
  };
  properties: {
    garages_purchasable?: {
      count: number;
      unlock: string;
      price_range: string;
      total_cost: string;
    };
    garages_free_from_story?: { name: string; location: string; unlock: string }[];
  };
};

const chaptersDoc = chaptersRaw as unknown as ChapterDoc;
const pois = (poisRaw as unknown as { pois: Poi[] }).pois;

const LAYER_LABELS: Record<MapLayer, string> = {
  day: "In-game",
  satellite: "Satellite",
  gtadb: "Atlas",
};

export default function AtlasPage() {
  const [focusedPoi, setFocusedPoi] = useState<Poi | null>(null);
  const [panel, setPanel] = useState<"map" | "story" | "wallet">("map");

  const careerPercent = useProgressStore((s) => s.careerPercent);
  const setCareerProgress = useProgressStore((s) => s.setCareerProgress);
  const savedChapter = useProgressStore((s) => s.activeChapter);
  const setSavedChapter = useProgressStore((s) => s.setActiveChapter);
  const completedMissions = useProgressStore((s) => s.completedMissions);
  const toggleMission = useProgressStore((s) => s.toggleMission);
  const visitedPois = useProgressStore((s) => s.visitedPois);
  const togglePoi = useProgressStore((s) => s.togglePoi);
  const wallet = useProgressStore((s) => s.wallet);
  const setWallet = useProgressStore((s) => s.setWallet);
  const mapPreferences = useProgressStore((s) => s.mapPreferences);
  const setLayer = useProgressStore((s) => s.setLayer);
  const setRegion = useProgressStore((s) => s.setRegion);
  const setCategory = useProgressStore((s) => s.setCategory);
  const setSearchFilter = useProgressStore((s) => s.setSearch);
  const layer = mapPreferences.layer;
  const activeRegion = mapPreferences.region;
  const activeCategory = mapPreferences.category;
  const search = mapPreferences.search;
  const hasLocationFilters = Boolean(search.trim() || activeRegion || activeCategory);

  const [walletDraft, setWalletDraft] = useState<typeof wallet | null>(null);
  const [walletSaved, setWalletSaved] = useState(false);
  const displayedWallet = walletDraft ?? wallet;

  const visitedPoiIds = useMemo(() => new Set(visitedPois), [visitedPois]);

  const missionOrder = useMemo(
    () => chaptersDoc.chapters.flatMap((chapter) => chapter.missions),
    [],
  );
  const totalMissions = missionOrder.length;

  /**
   * Which chapters the player has reached, derived from career progress.
   * A chapter counts as reached once progress passes the midpoint of the
   * chapters that come before it.
   */
  const reachedChapters = useMemo(() => {
    const numbered = chaptersDoc.chapters.filter((c) => c.index > 0);
    return new Set(
      numbered
        .filter((c) => {
          const before = numbered
            .filter((o) => o.index < c.index)
            .reduce((sum, o) => sum + o.missions.length, 0);
          const total = numbered.reduce((sum, o) => sum + o.missions.length, 0);
          const threshold = ((before + c.missions.length / 2) / total) * 100;
          return careerPercent >= threshold;
        })
        .map((c) => c.id),
    );
  }, [careerPercent]);

  const activeChapterData = useMemo(
    () => chaptersDoc.chapters.find((c) => c.id === (savedChapter ?? "ch3")) ?? null,
    [savedChapter],
  );

  const storyProgress = useMemo(
    () => ({
      chapter: activeChapterData?.index ?? 0,
      completed:
        activeChapterData?.missions.filter((mission) =>
          completedMissions.includes(mission),
        ).length ?? 0,
      total: activeChapterData?.missions.length ?? 0,
      careerPercent,
      careerCompleted: completedMissions.length,
      careerTotal: totalMissions,
    }),
    [activeChapterData, careerPercent, completedMissions, totalMissions],
  );

  /**
   * Story locations for the active chapter, resolved to map coordinates.
   * District names are matched against the POI dataset, which carries
   * coordinates for every district centroid.
   */
  const storyMarkers = useMemo(() => {
    if (!activeChapterData) return [];
    const markers: {
      id: string;
      name: string;
      x: number;
      y: number;
      chapter: number;
    }[] = [];
    const seen = new Set<string>();

    const regionText = activeChapterData.region ?? "";

    for (const region of REGIONS) {
      if (!regionText.includes(region)) continue;
      const inRegion = pois.filter((p) => p.region === region);
      // One representative pin per district keeps the story layer legible.
      const byDistrict = new Map<string, Poi>();
      for (const poi of inRegion) {
        if (!byDistrict.has(poi.district)) byDistrict.set(poi.district, poi);
      }
      for (const [district, poi] of byDistrict) {
        if (seen.has(district)) continue;
        seen.add(district);
        markers.push({
          id: `story-${district}`,
          name: district,
          x: poi.x,
          y: poi.y,
          chapter: activeChapterData.index,
        });
      }
    }

    return markers;
  }, [activeChapterData]);

  const filteredPois = useMemo(() => {
    const query = search.trim().toLowerCase();
    return pois.filter((p) => {
      if (activeRegion && p.region !== activeRegion) return false;
      if (activeCategory && p.category !== activeCategory) return false;
      if (
        query &&
        !p.name.toLowerCase().includes(query) &&
        !p.district.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [search, activeRegion, activeCategory]);

  const visiblePoiIds = useMemo(
    () => new Set(filteredPois.map((p) => p.id)),
    [filteredPois],
  );

  const categories = useMemo(
    () => Array.from(new Set(pois.map((p) => p.category))).sort(),
    [],
  );

  const handleSelectPoi = useCallback((poi: Poi) => {
    setFocusedPoi(poi);
  }, []);

  const onCareerChange = useCallback(
    (value: number) => setCareerProgress(Math.round(value), missionOrder),
    [missionOrder, setCareerProgress],
  );

  const saveWallet = useCallback(() => {
    if (walletDraft) setWallet(walletDraft);
    setWalletDraft(null);
    setWalletSaved(true);
  }, [setWallet, walletDraft]);

  return (
    <main className="flex min-h-[100dvh] flex-col bg-[#0b1016] text-[#e6edf3] lg:h-[100dvh] lg:flex-row">
      {/* ---------------- Sidebar ---------------- */}
      <aside className="flex w-full shrink-0 flex-col overflow-hidden border-b border-[#1a232e] bg-[#0d141c] lg:h-full lg:w-[26rem] lg:border-b-0 lg:border-r">
        <header className="flex items-baseline justify-between gap-3 border-b border-[#1a232e] px-5 py-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#f0f4f8]">
              Leonida Atlas
            </h1>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#5b6b7a]">
              GTA VI companion map
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#5b6b7a]">
            {pois.length.toLocaleString()} POIs
          </span>
        </header>

        <nav className="flex shrink-0 border-b border-[#1a232e]">
          {(
            [
              ["map", "Map"],
              ["story", "Story"],
              ["wallet", "Wallet"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setPanel(key)}
              className={`relative flex-1 px-3 py-2.5 font-mono text-xs uppercase tracking-[0.14em] transition-colors ${
                panel === key
                  ? "text-[#f0f4f8]"
                  : "text-[#5b6b7a] hover:text-[#9aa7b4]"
              }`}
            >
              {label}
              {panel === key && (
                <span className="absolute inset-x-3 bottom-0 h-px bg-[#e0567a]" />
              )}
            </button>
          ))}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {panel === "map" && (
            <div className="space-y-5 px-5 py-4">
              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#5b6b7a]">
                  Search locations
                </label>
                <input
                  value={search}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Ocean Beach, barber, marina..."
                  className="w-full rounded-md border border-[#1e2a35] bg-[#101923] px-3 py-2 text-sm text-[#e6edf3] placeholder:text-[#4a5b6b] outline-none focus:border-[#2f4256]"
                />
              </div>

              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#5b6b7a]">
                  Region
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <FilterChip
                    active={activeRegion === null}
                    onClick={() => setRegion(null)}
                    label="All"
                  />
                  {REGIONS.map((r) => (
                    <FilterChip
                      key={r}
                      active={activeRegion === r}
                      onClick={() => setRegion(activeRegion === r ? null : r)}
                      label={r}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#5b6b7a]">
                  Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <FilterChip
                    active={activeCategory === null}
                    onClick={() => setCategory(null)}
                    label="All"
                  />
                  {categories.map((c) => (
                    <FilterChip
                      key={c}
                      active={activeCategory === c}
                      onClick={() => setCategory(activeCategory === c ? null : c)}
                      label={c}
                      dot={categoryColor(c)}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#5b6b7a]">
                  Map style
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(LAYER_LABELS) as MapLayer[]).map((key) => (
                    <button
                      key={key}
                      onClick={() => setLayer(key)}
                      className={`rounded-md border px-2 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
                        layer === key
                          ? "border-[#2f4256] bg-[#16212c] text-[#f0f4f8]"
                          : "border-[#1a232e] text-[#5b6b7a] hover:text-[#9aa7b4]"
                      }`}
                    >
                      {LAYER_LABELS[key]}
                    </button>
                  ))}
                </div>
              </div>

              {filteredPois.length === 0 ? (
                <div className="rounded-md border border-[#382c35] bg-[#17151c] px-3 py-3">
                  <p className="font-mono text-[11px] text-[#d9a6ba]">
                    No locations match these filters.
                  </p>
                  <button
                    onClick={() => {
                      setRegion(null);
                      setCategory(null);
                      setSearchFilter("");
                    }}
                    className="mt-2 rounded border border-[#493542] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#f0bfd0] hover:bg-[#241b23]"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <p className="font-mono text-[11px] leading-relaxed text-[#8b9aa8]">
                  {filteredPois.length.toLocaleString()} locations shown
                  {activeRegion ? ` in ${activeRegion}` : ""}
                  {activeCategory ? ` · ${activeCategory}` : ""}
                </p>
              )}
            </div>
          )}

          {panel === "story" && (
            <div className="space-y-5 px-5 py-4">
              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#5b6b7a]">
                  Current chapter
                </label>
                <div className="space-y-1.5">
                  {chaptersDoc.chapters.map((chapter) => {
                    const reached = reachedChapters.has(chapter.id);
                    const done = chapter.missions.filter((m) =>
                      completedMissions.includes(m),
                    ).length;
                    const isPrologue = chapter.index === 0;
                    return (
                      <button
                        key={chapter.id}
                        onClick={() => setSavedChapter(chapter.id)}
                        className={`w-full rounded-md border px-3 py-2.5 text-left transition-colors ${
                          (savedChapter ?? "ch3") === chapter.id
                            ? "border-[#2f4256] bg-[#16212c]"
                            : "border-[#1a232e] hover:border-[#243141]"
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm text-[#e6edf3]">
                            {isPrologue ? "Prologue" : `Chapter ${chapter.index}`}
                            <span className="ml-2 text-[#9aa7b4]">{chapter.title}</span>
                          </span>
                          {!isPrologue && (
                            <span className="shrink-0 font-mono text-[10px] text-[#5b6b7a]">
                              {done}/{chapter.missions.length}
                            </span>
                          )}
                        </div>
                        {!isPrologue && (
                          <div className="mt-1 flex items-center gap-2">
                            <span className="h-1 flex-1 overflow-hidden rounded-full bg-[#1a232e]">
                              <span
                                className="block h-full bg-[#e0567a]"
                                style={{
                                  width: `${(done / chapter.missions.length) * 100}%`,
                                }}
                              />
                            </span>
                            {!reached && (
                              <span className="font-mono text-[10px] text-[#4a5b6b]">
                                locked
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeChapterData && (
                <div className="space-y-3">
                  <div>
                    <h2 className="text-sm font-medium text-[#f0f4f8]">
                      {activeChapterData.title_card}
                    </h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#9aa7b4]">
                      {activeChapterData.protagonist}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#7b8a99]">
                      {activeChapterData.region}
                    </p>
                  </div>

                  {activeChapterData.point_of_no_return && (
                    <p className="rounded-md border border-[#3a2530] bg-[#1a1418] px-3 py-2 text-[12px] leading-relaxed text-[#c98fa0]">
                      {activeChapterData.point_of_no_return}
                    </p>
                  )}

                  <ul className="space-y-px">
                    {activeChapterData.missions.map((mission, i) => {
                      const done = completedMissions.includes(mission);
                      return (
                        <li key={`${mission}-${i}`}>
                          <button
                            onClick={() => toggleMission(mission, totalMissions)}
                            className="flex w-full items-center gap-2.5 rounded px-2 py-1.5 text-left transition-colors hover:bg-[#131c26]"
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border font-mono text-[10px] ${
                                done
                                  ? "border-[#5fae7c] bg-[#5fae7c] text-[#0b1016]"
                                  : "border-[#2a3846] text-transparent"
                              }`}
                            >
                              ✓
                            </span>
                            <span
                              className={`font-mono text-[10px] text-[#4a5b6b] ${
                                done ? "line-through opacity-50" : ""
                              }`}
                            >
                              {String(i + 1).padStart(2, "0")}
                            </span>
                            <span
                              className={`truncate text-[13px] ${
                                done ? "text-[#5b6b7a] line-through" : "text-[#cdd7e0]"
                              }`}
                            >
                              {mission}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          {panel === "wallet" && (
            <div className="space-y-5 px-5 py-4">
              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#5b6b7a]">
                  Career progress
                </label>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-3xl tabular-nums text-[#f0f4f8]">
                    {careerPercent}
                  </span>
                  <span className="font-mono text-sm text-[#5b6b7a]">%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={careerPercent}
                  onChange={(e) => onCareerChange(Number(e.target.value))}
                  className="mt-3 w-full accent-[#e0567a]"
                  aria-label="Career completion percentage"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-[#4a5b6b]">
                  <span>0%</span>
                  <span>
                    {completedMissions.length}/{totalMissions} missions logged
                  </span>
                  <span>100%</span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[#7b8a99]">
                  Moving this slider checks missions in chapter order. Marking
                  missions complete in Story also updates this percentage.
                </p>
              </div>

              <div className="border-t border-[#1a232e] pt-5">
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#5b6b7a]">
                  Wallet balance
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg text-[#5fae7c]">$</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={displayedWallet.balance || ""}
                    onChange={(e) => {
                      setWalletDraft((draft) => ({
                        ...(draft ?? wallet),
                        balance: Math.max(0, Number(e.target.value) || 0),
                      }));
                      setWalletSaved(false);
                    }}
                    placeholder="0"
                    className="w-full rounded-md border border-[#1e2a35] bg-[#101923] px-3 py-2 font-mono text-lg tabular-nums text-[#e6edf3] outline-none focus:border-[#2f4256]"
                  />
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#4a5b6b]">
                  Cash on hand in game
                </p>
              </div>

              <div className="border-t border-[#1a232e] pt-5">
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#5b6b7a]">
                  Real money spent
                </label>
                <div className="flex items-center gap-2">
                  <select
                    value={displayedWallet.currency}
                    onChange={(e) => {
                      setWalletDraft((draft) => ({
                        ...(draft ?? wallet),
                        currency: e.target.value,
                      }));
                      setWalletSaved(false);
                    }}
                    className="rounded-md border border-[#1e2a35] bg-[#101923] px-2 py-2 font-mono text-sm text-[#e6edf3] outline-none"
                  >
                    {["USD", "EUR", "GBP", "CAD", "AUD", "JPY"].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={displayedWallet.realMoneySpent || ""}
                    onChange={(e) => {
                      setWalletDraft((draft) => ({
                        ...(draft ?? wallet),
                        realMoneySpent: Math.max(0, Number(e.target.value) || 0),
                      }));
                      setWalletSaved(false);
                    }}
                    placeholder="0"
                    className="w-full rounded-md border border-[#1e2a35] bg-[#101923] px-3 py-2 font-mono text-lg tabular-nums text-[#e6edf3] outline-none focus:border-[#2f4256]"
                  />
                </div>
                <div className="mt-2 flex gap-1.5">
                  {[10, 25, 50, 100].map((amount) => (
                    <button
                      key={amount}
                      onClick={() => {
                        setWalletDraft((draft) => ({
                          ...(draft ?? wallet),
                          realMoneySpent: (draft ?? wallet).realMoneySpent + amount,
                        }));
                        setWalletSaved(false);
                      }}
                      className="flex-1 rounded-md border border-[#1a232e] py-1.5 font-mono text-[11px] text-[#9aa7b4] transition-colors hover:border-[#2f4256] hover:text-[#f0f4f8]"
                    >
                      +{amount}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setWalletDraft((draft) => ({
                        ...(draft ?? wallet),
                        realMoneySpent: 0,
                      }));
                      setWalletSaved(false);
                    }}
                    className="rounded-md border border-[#1a232e] px-2 py-1.5 font-mono text-[11px] text-[#5b6b7a] transition-colors hover:border-[#2f4256] hover:text-[#f0f4f8]"
                  >
                    Reset
                  </button>
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#4a5b6b]">
                  Shark Cards, upgrades and microtransactions
                </p>
              </div>

              <div className="border-t border-[#1a232e] pt-5">
                <button
                  type="button"
                  onClick={saveWallet}
                  className="w-full rounded-md border border-[#3d6958] bg-[#14231d] px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#a4e4c1] transition-colors hover:bg-[#1a3026] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6dc68b]"
                >
                  Save wallet
                </button>
                <p aria-live="polite" className="mt-2 min-h-4 text-center font-mono text-[10px] text-[#6dc68b]">
                  {walletSaved ? "Saved on this device" : "Changes are saved when you tap Save wallet"}
                </p>
              </div>

              <div className="border-t border-[#1a232e] pt-5">
                <p className="font-mono text-[11px] leading-relaxed text-[#4a5b6b]">
                  Career, missions, wallet, visited places, and map filters are
                  stored on this device. No account is required.
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* ---------------- Map ---------------- */}
      <section className="order-first relative min-h-[60dvh] flex-1 lg:order-none lg:min-h-0">
        <LeonidaMap
          pois={pois}
          visiblePoiIds={visiblePoiIds}
          visitedPoiIds={visitedPoiIds}
          focusedPoi={focusedPoi}
          storyMarkers={hasLocationFilters ? [] : storyMarkers}
          storyProgress={storyProgress}
          layer={layer}
          onSelectPoi={handleSelectPoi}
        />

        <div className="pointer-events-none absolute left-3 top-3 z-[500] rounded bg-[#0b1016]/85 px-2 py-1.5 font-mono text-[10px] text-[#d4dde6] backdrop-blur-sm">
          Unofficial fan map · Tiles © GTAdb.org contributors · CC BY 4.0
        </div>

        {!hasLocationFilters && storyProgress.total > 0 && (
          <div
            className="pointer-events-none absolute right-3 top-3 z-[500] w-36 rounded-md border border-[#45303a] bg-[#0b1016]/90 px-2.5 py-2 shadow-lg backdrop-blur-sm"
            aria-label={`Career progress ${storyProgress.careerPercent} percent, ${storyProgress.careerCompleted} of ${storyProgress.careerTotal} missions complete. Chapter ${storyProgress.chapter}: ${storyProgress.completed} of ${storyProgress.total} missions complete`}
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-[#d7a3b5]">
              <span>Career {storyProgress.careerPercent}%</span>
              <span>{storyProgress.careerCompleted}/{storyProgress.careerTotal}</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#30232a]">
              <div
                className="h-full rounded-full bg-[#f06f9b] transition-[width] duration-200"
                style={{ width: `${storyProgress.careerPercent}%` }}
              />
            </div>
            <p className="mt-1 font-mono text-[9px] text-[#8b7180]">
              Ch {storyProgress.chapter}: {storyProgress.completed}/{storyProgress.total} · story areas
            </p>
          </div>
        )}

        {focusedPoi && (
          <div className="absolute bottom-4 left-4 right-4 z-[1000] max-w-sm rounded-lg border border-[#1e2a35] bg-[#0d141c]/95 p-4 shadow-xl backdrop-blur">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-medium text-[#f0f4f8]">
                  {focusedPoi.name}
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-[#5b6b7a]">
                  {focusedPoi.district} · {focusedPoi.region}
                </p>
              </div>
              <button
                onClick={() => setFocusedPoi(null)}
                className="shrink-0 rounded p-1 font-mono text-[#5b6b7a] transition-colors hover:text-[#f0f4f8]"
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={() => togglePoi(focusedPoi.id)}
                className={`flex-1 rounded-md border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
                  visitedPoiIds.has(focusedPoi.id)
                    ? "border-[#2f6b52] bg-[#12251d] text-[#8ef0c0]"
                    : "border-[#1e2a35] text-[#9aa7b4] hover:text-[#f0f4f8]"
                }`}
              >
                {visitedPoiIds.has(focusedPoi.id) ? "Visited" : "Mark visited"}
              </button>
              <span className="font-mono text-[11px] text-[#4a5b6b]">
                {Math.round(focusedPoi.x)}, {Math.round(focusedPoi.y)}
              </span>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  dot,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  dot?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={active && dot ? { borderColor: dot } : undefined}
      className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors ${
        active
          ? "border-[#3a4c5e] bg-[#1a2531] text-[#f0f4f8]"
          : "border-[#1a232e] text-[#6b7a89] hover:border-[#243141] hover:text-[#9aa7b4]"
      }`}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: dot }}
          aria-hidden
        />
      )}
      {label}
    </button>
  );
}
