"use client";

import { useCallback, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import dynamic from "next/dynamic";
import { useProgressStore } from "@/lib/store";
import { categoryColor } from "@/lib/category-colors";
import { tierForChapter } from "@/lib/buckme";
import { shareWallet, type ShareResult } from "@/lib/share";
import type { Chapter, MapLayer, Poi } from "@/lib/types";
import { REGIONS } from "@/lib/types";
import chaptersRaw from "@/data/chapters.json";
import poisRaw from "@/data/pois.json";

const LeonidaMap = dynamic(() => import("@/components/LeonidaMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#f2f6f8]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#d4dee6] border-t-[#d8547a]" />
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#687785]">
          Loading Leonida
        </p>
      </div>
    </div>
  ),
});

const BuckMeCard = dynamic(() => import("@/components/BuckMeCard"));
const GtaHud = dynamic(() => import("@/components/GtaHud"));
const PoiDetail = dynamic(() => import("@/components/PoiDetail"));
const Checklist = dynamic(() => import("@/components/Checklist"));
const PropertyTracker = dynamic(() => import("@/components/PropertyTracker"));
const RoutePlanner = dynamic(() => import("@/components/RoutePlanner"));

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
    garages_free_from_story?: {
      name: string;
      location: string;
      unlock: string;
      slots?: number;
    }[];
    purchasable_garages_named?: {
      name: string;
      location: string;
      price: string;
      capacity: number;
      note?: string;
    }[];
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
  const [panel, setPanel] = useState<"map" | "story" | "collect" | "wallet">("map");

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
  const notes = useProgressStore((s) => s.notes);
  const setNote = useProgressStore((s) => s.setNote);
  const mapPreferences = useProgressStore((s) => s.mapPreferences);
  const setLayer = useProgressStore((s) => s.setLayer);
  const setRegion = useProgressStore((s) => s.setRegion);
  const setCategory = useProgressStore((s) => s.setCategory);
  const setSearchFilter = useProgressStore((s) => s.setSearch);
  const setMapFlag = useProgressStore((s) => s.setMapFlag);
  const ownedGarages = useProgressStore((s) => s.ownedGarages);
  const ownedSafehouses = useProgressStore((s) => s.ownedSafehouses);
  const toggleGarage = useProgressStore((s) => s.toggleGarage);
  const toggleSafehouse = useProgressStore((s) => s.toggleSafehouse);
  const routeStart = useProgressStore((s) => s.routeStart);
  const routeEnd = useProgressStore((s) => s.routeEnd);
  const setRoute = useProgressStore((s) => s.setRoute);
  const layer = mapPreferences.layer;
  const activeRegion = mapPreferences.region;
  const activeCategory = mapPreferences.category;
  const search = mapPreferences.search;
  const enterableOnly = mapPreferences.enterableOnly;
  const hideDemolished = mapPreferences.hideDemolished;
  const hasLocationFilters = Boolean(search.trim() || activeRegion || activeCategory);

  const [walletDraft, setWalletDraft] = useState<typeof wallet | null>(null);
  const [walletSaved, setWalletSaved] = useState(false);
  const displayedWallet = walletDraft ?? wallet;
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savedNoteKey, setSavedNoteKey] = useState<string | null>(null);
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(null);
  const [routePicking, setRoutePicking] = useState<"start" | "end" | null>(null);
  const [sheetCollapsed, setSheetCollapsed] = useState(true);
  const [sheetDrag, setSheetDrag] = useState<number | null>(null);
  const sheetPointerStart = useRef<number | null>(null);
  const sheetPointerTime = useRef<number>(0);
  const sheetRef = useRef<HTMLElement | null>(null);
  const suppressSheetClick = useRef(false);
  const missionBriefRef = useRef<HTMLDivElement | null>(null);

  const visitedPoiIds = useMemo(() => new Set(visitedPois), [visitedPois]);

  /**
   * Garages the player could own.
   *
   * GTA VI has no purchasable businesses. The only property for sale is a
   * garage for storing vehicles, and a few more are handed over by the
   * story. Both lists come from the compiled property data.
   */
  const garages = useMemo(() => {
    const props = chaptersDoc.properties;
    const forSale = (props.purchasable_garages_named ?? []).map((garage) => ({
      name: garage.name,
      location: `${garage.location} · ${garage.price}`,
      unlock: garage.note ?? "",
      slots: garage.capacity,
    }));
    const fromStory = (props.garages_free_from_story ?? []).map((garage) => ({
      name: garage.name,
      location: garage.location,
      unlock: garage.unlock,
      slots: garage.slots,
    }));
    return [...forSale, ...fromStory];
  }, []);

  const safehouses = useMemo(
    () => chaptersDoc.safehouses?.list ?? [],
    [],
  );

  /**
   * The sets of locations worth finding.
   *
   * The community map already groups its markers into families such as
   * Stunts, Collectible Cards and Robberies. Each group becomes a
   * checklist the player ticks off by marking places visited.
   */
  const checklistGroups = useMemo(() => {
    const byGroup = new Map<string, Poi[]>();
    for (const poi of pois) {
      const group = poi.group;
      if (!group) continue;
      const list = byGroup.get(group) ?? [];
      list.push(poi);
      byGroup.set(group, list);
    }
    return [...byGroup.entries()]
      .map(([name, groupPois]) => ({ name, pois: groupPois }))
      .sort((a, b) => b.pois.length - a.pois.length);
  }, [pois]);

  const routeStartPoi = useMemo(
    () => (routeStart ? (pois.find((p) => p.id === routeStart) ?? null) : null),
    [pois, routeStart],
  );
  const routeEndPoi = useMemo(
    () => (routeEnd ? (pois.find((p) => p.id === routeEnd) ?? null) : null),
    [pois, routeEnd],
  );

  const missionSequence = useMemo(
    () =>
      chaptersDoc.chapters.flatMap((chapter) =>
        chapter.missions.map((name, index) => ({
          id: `${chapter.id}:${index}`,
          name,
          index,
          chapterId: chapter.id,
          chapterIndex: chapter.index,
          chapterTitle: chapter.title,
          region: chapter.region,
          chapterMissionCount: chapter.missions.length,
        })),
      ),
    [],
  );
  const missionOrder = useMemo(() => missionSequence.map((mission) => mission.name), [missionSequence]);
  const totalMissions = missionOrder.length;

  const nextMission = missionSequence.find(
    (mission) => !completedMissions.includes(mission.name),
  ) ?? null;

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
    () => chaptersDoc.chapters.find((c) => c.id === (savedChapter ?? nextMission?.chapterId ?? "ch3")) ?? null,
    [nextMission, savedChapter],
  );

  const selectedMission =
    missionSequence.find((mission) => mission.id === selectedMissionId) ??
    missionSequence.find(
      (mission) =>
        mission.chapterId === activeChapterData?.id &&
        !completedMissions.includes(mission.name),
    ) ??
    nextMission;
  const selectedMissionPosition = selectedMission
    ? missionSequence.findIndex((mission) => mission.id === selectedMission.id)
    : -1;
  const nextAfterSelected = missionSequence
    .slice(Math.max(0, selectedMissionPosition + 1))
    .find((mission) => !completedMissions.includes(mission.name)) ?? null;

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
   * BuckMe tier.
   *
   * The story raises the Checking limit automatically: Standard in Chapter
   * 1, Silver in Chapter 2, Gold in Chapter 3, Black at the start of
   * Chapter 4. The player's own tier is therefore derived from the furthest
   * chapter they have reached rather than set by hand.
   */
  const buckMeTier = useMemo(() => {
    const reached = Math.max(
      1,
      ...[...reachedChapters].map((id) => {
        const chapter = chaptersDoc.chapters.find((c) => c.id === id);
        return chapter?.index ?? 0;
      }),
      activeChapterData?.index ?? 1,
    );
    return tierForChapter(reached);
  }, [reachedChapters, activeChapterData]);

  const [shareStatus, setShareStatus] = useState<ShareResult | null>(null);
  const shareTimer = useRef<number | null>(null);

  const handleShare = useCallback(async () => {
    const result = await shareWallet({
      cash: displayedWallet.balance,
      buckMe: displayedWallet.bankBalance,
      familySavings: displayedWallet.familySavings ?? 0,
      careerPercent,
      chapterLabel: activeChapterData?.title ?? "Prologue",
      tierLabel: buckMeTier.label,
      tierAccent: buckMeTier.accent,
    });
    setShareStatus(result);
    if (shareTimer.current) window.clearTimeout(shareTimer.current);
    shareTimer.current = window.setTimeout(() => setShareStatus(null), 4000);
  }, [
    displayedWallet.balance,
    displayedWallet.bankBalance,
    displayedWallet.familySavings,
    careerPercent,
    activeChapterData?.title,
    buckMeTier,
  ]);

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

      // Locations that no longer exist in the finished game are worth
      // hiding by default, because driving to one is a wasted trip.
      if (hideDemolished && p.flags?.includes("demolished")) return false;

      // Only locations the player can walk into.
      if (enterableOnly && !p.flags?.includes("enterable")) return false;

      if (
        query &&
        !p.name.toLowerCase().includes(query) &&
        !p.district.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [search, activeRegion, activeCategory, enterableOnly, hideDemolished]);

  const visiblePoiIds = useMemo(
    () => new Set(filteredPois.map((p) => p.id)),
    [filteredPois],
  );

  const categories = useMemo(
    () => Array.from(new Set(pois.map((p) => p.category))).sort(),
    [],
  );

  const handleSelectPoi = useCallback(
    (poi: Poi) => {
      setFocusedPoi(poi);
      // While the route planner is waiting for a waypoint, the next map
      // tap sets it rather than only opening the detail card.
      if (routePicking === "start") {
        setRoute(poi.id, routeEnd);
        setRoutePicking(null);
      } else if (routePicking === "end") {
        setRoute(routeStart, poi.id);
        setRoutePicking(null);
      }
    },
    [routePicking, routeStart, routeEnd, setRoute],
  );

  const onCareerChange = useCallback(
    (value: number) => setCareerProgress(Math.round(value), missionOrder),
    [missionOrder, setCareerProgress],
  );

  const selectMission = useCallback(
    (mission: (typeof missionSequence)[number]) => {
      setSavedChapter(mission.chapterId);
      setSelectedMissionId(mission.id);
      requestAnimationFrame(() =>
        missionBriefRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      );
    },
    [setSavedChapter],
  );

  const saveNote = useCallback(
    (key: string) => {
      setNote(key, noteDrafts[key] ?? notes[key] ?? "");
      setSavedNoteKey(key);
    },
    [noteDrafts, notes, setNote],
  );

  const finishSelectedMission = useCallback(() => {
    if (!selectedMission) return;
    const wasCompleted = completedMissions.includes(selectedMission.name);
    toggleMission(selectedMission.name, totalMissions);
    if (!wasCompleted && nextAfterSelected) {
      setSavedChapter(nextAfterSelected.chapterId);
    }
    setSelectedMissionId(null);
  }, [completedMissions, nextAfterSelected, selectedMission, setSavedChapter, toggleMission, totalMissions]);

  /**
   * Bottom sheet drag.
   *
   * Dragging the sheet down collapses it and reveals the map; dragging up
   * pulls it back. The sheet follows the finger while the drag is in
   * progress and snaps to whichever end it was heading for on release, so
   * a short flick works even when it did not travel far.
   *
   * The transform is written in pixels rather than left to the CSS class
   * because the drag has to start from wherever the sheet currently sits.
   * Overriding the class transform directly would make a collapsed sheet
   * jump to fully open the moment the drag began.
   */
  const SHEET_HANDLE_PX = 56;

  const handleSheetPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    sheetPointerStart.current = event.clientY;
    sheetPointerTime.current = performance.now();
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleSheetPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const start = sheetPointerStart.current;
    if (start === null) return;
    const delta = event.clientY - start;
    const height = sheetRef.current?.offsetHeight ?? 0;

    // The sheet travels between fully open (0) and collapsed (height minus
    // the handle strip). It may be dragged anywhere in that range and no
    // further, whichever end it started from.
    const maxOffset = Math.max(0, height - SHEET_HANDLE_PX);
    const base = sheetCollapsed ? maxOffset : 0;
    const next = Math.min(maxOffset, Math.max(0, base + delta));
    setSheetDrag(next);
  };

  const handleSheetPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const start = sheetPointerStart.current;
    sheetPointerStart.current = null;
    setSheetDrag(null);
    if (start === null) return;

    const delta = event.clientY - start;
    const elapsed = performance.now() - sheetPointerTime.current;
    const velocity = elapsed > 0 ? delta / elapsed : 0;

    // A decisive flick wins regardless of distance travelled.
    const flung = Math.abs(velocity) > 0.35;
    if (flung) {
      setSheetCollapsed(velocity > 0);
    } else {
      if (Math.abs(delta) < 28) return;
      setSheetCollapsed(delta > 0);
    }

    suppressSheetClick.current = true;
    window.setTimeout(() => {
      suppressSheetClick.current = false;
    }, 250);
  };

  const handleSheetClick = () => {
    if (suppressSheetClick.current) {
      suppressSheetClick.current = false;
      return;
    }
    setSheetCollapsed((collapsed) => !collapsed);
  };

  const saveWallet = useCallback(() => {
    if (walletDraft) setWallet(walletDraft);
    setWalletDraft(null);
    setWalletSaved(true);
  }, [setWallet, walletDraft]);

  return (
    <main className="relative flex h-[100dvh] flex-col overflow-hidden bg-[#f2f6f8] text-[#172431] lg:flex-row">
      {/* ---------------- Sidebar ---------------- */}
      <aside
        ref={sheetRef}
        style={
          sheetDrag !== null
            ? { transform: `translateY(${sheetDrag}px)` }
            : undefined
        }
        className={`mobile-sheet absolute inset-x-0 bottom-0 z-[1000] flex h-[76dvh] max-h-[82dvh] w-full shrink-0 flex-col overflow-hidden rounded-t-3xl border border-b-0 border-[#dce4ea] bg-white/95 shadow-[0_-12px_36px_rgba(19,36,52,0.14)] backdrop-blur-xl transition-transform duration-300 ease-out lg:static lg:z-auto lg:h-full lg:max-h-none lg:w-[26rem] lg:rounded-none lg:border-y-0 lg:border-l-0 lg:border-r lg:shadow-none ${sheetCollapsed ? "is-collapsed" : ""} ${sheetDrag !== null ? "is-dragging" : ""}`}
      >
        <div
          className="shrink-0 cursor-grab touch-none active:cursor-grabbing lg:hidden"
          onPointerDown={handleSheetPointerDown}
          onPointerMove={handleSheetPointerMove}
          onPointerUp={handleSheetPointerUp}
          onPointerCancel={() => {
            sheetPointerStart.current = null;
            setSheetDrag(null);
          }}
        >
          <button
            type="button"
            aria-expanded={!sheetCollapsed}
            aria-label={sheetCollapsed ? "Expand map controls" : "Collapse controls to view map"}
            onClick={handleSheetClick}
            className="flex h-14 w-full touch-none flex-col items-center justify-center gap-1.5 border-b border-[#dce4ea] text-[10px] font-semibold uppercase tracking-[0.16em] text-[#667583]"
          >
            <span className="h-1 w-10 rounded-full bg-[#b9c5cf]" />
            <span>{sheetCollapsed ? "Swipe up for map controls" : "Swipe down to focus on the map"}</span>
          </button>
        </div>
        <header className="flex items-baseline justify-between gap-3 border-b border-[#dce4ea] px-5 py-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#172431]">
              Leonida Atlas
            </h1>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
              GTA VI companion map
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#687785]">
            {pois.length.toLocaleString()} POIs
          </span>
        </header>

        <nav className="flex shrink-0 border-b border-[#dce4ea]">
          {(
            [
              ["map", "Map"],
              ["story", "Story"],
              ["collect", "Collect"],
              ["wallet", "Wallet"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setPanel(key)}
              className={`relative flex-1 px-3 py-2.5 font-mono text-xs uppercase tracking-[0.14em] transition-colors ${
                panel === key
                  ? "text-[#172431]"
                  : "text-[#687785] hover:text-[#536474]"
              }`}
            >
              {label}
              {panel === key && (
                <span className="absolute inset-x-3 bottom-0 h-px bg-[#d8547a]" />
              )}
            </button>
          ))}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain safe-bottom-sheet">
          {panel === "map" && (
            <div className="space-y-5 px-5 py-4">
              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  Search locations
                </label>
                <input
                  value={search}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Ocean Beach, barber, marina..."
                  className="w-full rounded-md border border-[#d4dee6] bg-[#f7f9fb] px-3 py-2 text-sm text-[#172431] placeholder:text-[#71808e] outline-none focus:border-[#8c9dad]"
                />
              </div>

              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  Show
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <FilterChip
                    active={hideDemolished}
                    onClick={() => setMapFlag("hideDemolished", !hideDemolished)}
                    label="Hide demolished"
                  />
                  <FilterChip
                    active={enterableOnly}
                    onClick={() => setMapFlag("enterableOnly", !enterableOnly)}
                    label="Enterable only"
                  />
                </div>
                <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-[#8a97a6]">
                  {filteredPois.length.toLocaleString()} of{" "}
                  {pois.length.toLocaleString()} shown
                </p>
              </div>

              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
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
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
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
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  Map style
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(LAYER_LABELS) as MapLayer[]).map((key) => (
                    <button
                      key={key}
                      onClick={() => setLayer(key)}
                      className={`rounded-md border px-2 py-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
                        layer === key
                          ? "border-[#8c9dad] bg-[#eef3f7] text-[#172431]"
                          : "border-[#dce4ea] text-[#687785] hover:text-[#536474]"
                      }`}
                    >
                      {LAYER_LABELS[key]}
                    </button>
                  ))}
                </div>
              </div>

              {filteredPois.length === 0 ? (
                <div className="rounded-md border border-[#ecd1db] bg-[#fff6f9] px-3 py-3">
                  <p className="font-mono text-[11px] text-[#9d4d69]">
                    No locations match these filters.
                  </p>
                  <button
                    onClick={() => {
                      setRegion(null);
                      setCategory(null);
                      setSearchFilter("");
                    }}
                    className="mt-2 rounded border border-[#e1bac8] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#93415e] hover:bg-[#fdeef3]"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <p className="font-mono text-[11px] leading-relaxed text-[#566879]">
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
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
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
                            ? "border-[#8c9dad] bg-[#eef3f7]"
                            : "border-[#dce4ea] hover:border-[#b9c6d0]"
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm text-[#172431]">
                            {isPrologue ? "Prologue" : `Chapter ${chapter.index}`}
                            <span className="ml-2 text-[#536474]">{chapter.title}</span>
                          </span>
                          {!isPrologue && (
                            <span className="shrink-0 font-mono text-[10px] text-[#687785]">
                              {done}/{chapter.missions.length}
                            </span>
                          )}
                        </div>
                        {!isPrologue && (
                          <div className="mt-1 flex items-center gap-2">
                            <span className="h-1 flex-1 overflow-hidden rounded-full bg-[#dce4ea]">
                              <span
                                className="block h-full bg-[#d8547a]"
                                style={{
                                  width: `${(done / chapter.missions.length) * 100}%`,
                                }}
                              />
                            </span>
                            {!reached && (
                              <span className="font-mono text-[10px] text-[#71808e]">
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
                    <h2 className="text-sm font-medium text-[#172431]">
                      {activeChapterData.title_card}
                    </h2>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#536474]">
                      {activeChapterData.protagonist}
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#667685]">
                      {activeChapterData.region}
                    </p>
                  </div>

                  {selectedMission && (
                    <section
                      ref={missionBriefRef}
                      className="scroll-mt-3 rounded-xl border border-[#d6e0e7] bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#2c8a58]">
                          {completedMissions.includes(selectedMission.name) ? "Selected mission" : "Up next"}
                        </p>
                        <span className="font-mono text-[10px] tabular-nums text-[#71808e]">
                          {selectedMission.index + 1}/{selectedMission.chapterMissionCount}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold leading-snug text-[#172431]">
                        {selectedMission.name}
                      </h3>
                      <p className="mt-1 font-mono text-[10px] text-[#667583]">
                        Chapter {selectedMission.chapterIndex} · {selectedMission.chapterTitle}
                      </p>
                      <p className="mt-2 text-[12px] leading-relaxed text-[#566879]">
                        Chapter area: {selectedMission.region}
                      </p>
                      {nextAfterSelected && (
                        <p className="mt-2 rounded-md bg-[#f1f5f7] px-2.5 py-2 text-[11px] text-[#526474]">
                          After this: <span className="font-semibold text-[#233544]">{nextAfterSelected.name}</span>
                          {nextAfterSelected.chapterId !== selectedMission.chapterId
                            ? ` · Chapter ${nextAfterSelected.chapterIndex}`
                            : ""}
                        </p>
                      )}
                      <a
                        href="https://www.pcgamer.com/games/grand-theft-auto/gta-6-mission-list/"
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex text-[11px] font-semibold text-[#287d53] underline decoration-[#9fceb0] underline-offset-2 hover:text-[#155a37]"
                      >
                        Open sourced mission summary ↗
                      </a>
                      <p className="mt-1 text-[10px] text-[#8794a0]">External guide may contain story spoilers.</p>

                      <label className="mt-3 block font-mono text-[10px] uppercase tracking-[0.12em] text-[#667583]">
                        Mission note
                        <textarea
                          value={noteDrafts[`mission:${selectedMission.id}`] ?? notes[`mission:${selectedMission.id}`] ?? ""}
                          onChange={(event) => {
                            setNoteDrafts((drafts) => ({
                              ...drafts,
                              [`mission:${selectedMission.id}`]: event.target.value,
                            }));
                            setSavedNoteKey(null);
                          }}
                          rows={2}
                          placeholder="Prep, route, or reminder…"
                          className="mt-1.5 w-full resize-y rounded-md border border-[#d6e0e7] bg-[#f8fafb] px-3 py-2 font-sans text-[12px] normal-case tracking-normal text-[#233544] outline-none focus:border-[#6a9a7c]"
                        />
                      </label>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveNote(`mission:${selectedMission.id}`)}
                          className="rounded-md border border-[#c9d8cf] bg-[#f1f8f3] px-3 py-2 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-[#287d53]"
                        >
                          {savedNoteKey === `mission:${selectedMission.id}` ? "Note saved" : "Save note"}
                        </button>
                        <button
                          type="button"
                          onClick={finishSelectedMission}
                          className="flex-1 rounded-md bg-[#247b4d] px-3 py-2 font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-[#1a633d]"
                        >
                          {completedMissions.includes(selectedMission.name)
                            ? "Reopen mission"
                            : "Complete · show next"}
                        </button>
                      </div>
                    </section>
                  )}

                  {activeChapterData.point_of_no_return && (
                    <p className="rounded-md border border-[#eed7e0] bg-[#fff6f8] px-3 py-2 text-[12px] leading-relaxed text-[#9a3c5d]">
                      {activeChapterData.point_of_no_return}
                    </p>
                  )}

                  <ul className="space-y-px">
                    {activeChapterData.missions.map((mission, i) => {
                      const done = completedMissions.includes(mission);
                      const missionId = `${activeChapterData.id}:${i}`;
                      return (
                        <li key={missionId} className="flex items-center gap-1 rounded px-1 hover:bg-[#eef2f5]">
                          <button
                            type="button"
                            aria-label={`${done ? "Mark incomplete" : "Mark complete"}: ${mission}`}
                            aria-pressed={done}
                            onClick={() => {
                              toggleMission(mission, totalMissions);
                              if (selectedMissionId === missionId) setSelectedMissionId(null);
                            }}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border font-mono text-[10px] ${
                                done
                                  ? "border-[#3d8b62] bg-[#3d8b62] text-[#f2f6f8]"
                                  : "border-[#aab8c4] text-transparent"
                              }`}
                            >
                              ✓
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const item = missionSequence.find((entry) => entry.id === missionId);
                              if (item) selectMission(item);
                            }}
                            aria-current={selectedMission?.id === missionId ? "step" : undefined}
                            className="flex min-w-0 flex-1 items-center gap-2.5 py-1.5 text-left"
                          >
                            <span
                              className={`font-mono text-[10px] text-[#71808e] ${
                                done ? "line-through opacity-50" : ""
                              }`}
                            >
                              {String(i + 1).padStart(2, "0")}
                            </span>
                            <span
                              className={`truncate text-[13px] ${
                                done ? "text-[#687785] line-through" : "text-[#334555]"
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

          {panel === "collect" && (
            <div className="space-y-6 px-5 py-4">
              <div>
                <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  Checklist
                </h3>
                <p className="mt-1 font-mono text-[11px] leading-relaxed text-[#8a97a6]">
                  Progress across the sets of things worth finding. Tick a
                  place off by marking it visited on the map.
                </p>
              </div>

              <Checklist
                groups={checklistGroups}
                pois={pois}
                visitedPoiIds={visitedPoiIds}
                onSelect={handleSelectPoi}
              />

              <div className="border-t border-[#dce4ea] pt-5">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  Property
                </h3>
                <p className="mt-1 mb-3 font-mono text-[11px] leading-relaxed text-[#8a97a6]">
                  Garages you have bought and safehouses you currently hold.
                </p>
                <PropertyTracker
                  garages={garages}
                  safehouses={safehouses}
                  ownedGarages={ownedGarages}
                  ownedSafehouses={ownedSafehouses}
                  onToggleGarage={toggleGarage}
                  onToggleSafehouse={toggleSafehouse}
                />
              </div>

              <div className="border-t border-[#dce4ea] pt-5">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  Distance
                </h3>
                <div className="mt-3">
                  <RoutePlanner
                    start={routeStartPoi}
                    end={routeEndPoi}
                    onPickStart={() => setRoutePicking("start")}
                    onPickEnd={() => setRoutePicking("end")}
                    onClear={() => {
                      setRoutePicking(null);
                      setRoute(null, null);
                    }}
                    onGoTo={(poi) => setFocusedPoi(poi)}
                  />
                </div>
              </div>
            </div>
          )}

          {panel === "wallet" && (
            <div className="space-y-5 px-5 py-4">
              <div>
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  Career progress
                </label>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-3xl tabular-nums text-[#172431]">
                    {careerPercent}
                  </span>
                  <span className="font-mono text-sm text-[#687785]">%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={careerPercent}
                  onChange={(e) => onCareerChange(Number(e.target.value))}
                  className="mt-3 w-full accent-[#d8547a]"
                  aria-label="Career completion percentage"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-[#71808e]">
                  <span>0%</span>
                  <span>
                    {completedMissions.length}/{totalMissions} missions logged
                  </span>
                  <span>100%</span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[#667685]">
                  Moving this slider checks missions in chapter order. Marking
                  missions complete in Story also updates this percentage.
                </p>
              </div>

              <div className="border-t border-[#dce4ea] pt-5">
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  Cash on hand
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg text-[#3d8b62]">$</span>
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
                    className="w-full rounded-md border border-[#d4dee6] bg-[#f7f9fb] px-3 py-2 font-mono text-lg tabular-nums text-[#172431] outline-none focus:border-[#8c9dad]"
                  />
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#71808e]">
                  Pocket cash. Lost when wasted or busted.
                </p>
              </div>

              <div className="border-t border-[#dce4ea] pt-5">
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  BuckMe Checking
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg text-[#536474]">$</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={displayedWallet.bankBalance || ""}
                    onChange={(e) => {
                      setWalletDraft((draft) => ({
                        ...(draft ?? wallet),
                        bankBalance: Math.max(0, Number(e.target.value) || 0),
                      }));
                      setWalletSaved(false);
                    }}
                    placeholder="0"
                    aria-label="In-game bank balance"
                    className="w-full rounded-md border border-[#d4dee6] bg-[#f7f9fb] px-3 py-2 font-mono text-lg tabular-nums text-[#172431] outline-none focus:border-[#8c9dad]"
                  />
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#71808e]">
                  Deposited in your in-game bank
                </p>
              </div>

              <div className="border-t border-[#dce4ea] pt-5">
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                  BuckMe
                </label>
                <BuckMeCard
                  tier={buckMeTier}
                  checking={displayedWallet.bankBalance}
                  savings={displayedWallet.familySavings ?? 0}
                  perk={buckMeTier.perk}
                  sharkCard={displayedWallet.realMoneySpent}
                  realSpent={displayedWallet.realMoneySpent}
                  currency={displayedWallet.currency}
                />

                <div className="mt-4">
                  <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
                    Family Savings balance
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-lg text-[#7c4dd6]">$</span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={displayedWallet.familySavings || ""}
                      onChange={(e) => {
                        setWalletDraft((draft) => ({
                          ...(draft ?? wallet),
                          familySavings: Math.max(0, Number(e.target.value) || 0),
                        }));
                        setWalletSaved(false);
                      }}
                      placeholder="0"
                      aria-label="BuckMe Family Savings balance"
                      className="w-full rounded-md border border-[#d4dee6] bg-[#f7f9fb] px-3 py-2 font-mono text-lg tabular-nums text-[#172431] outline-none focus:border-[#8c9dad]"
                    />
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] text-[#71808e]">
                    Moved from Checking with Buck Yourself
                  </p>
                </div>
              </div>

              <div className="border-t border-[#dce4ea] pt-5">
                <label className="mb-2 block font-mono text-[11px] uppercase tracking-[0.16em] text-[#687785]">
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
                    className="rounded-md border border-[#d4dee6] bg-[#f7f9fb] px-2 py-2 font-mono text-sm text-[#172431] outline-none"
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
                    className="w-full rounded-md border border-[#d4dee6] bg-[#f7f9fb] px-3 py-2 font-mono text-lg tabular-nums text-[#172431] outline-none focus:border-[#8c9dad]"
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
                      className="flex-1 rounded-md border border-[#dce4ea] py-1.5 font-mono text-[11px] text-[#536474] transition-colors hover:border-[#8c9dad] hover:text-[#172431]"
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
                    className="rounded-md border border-[#dce4ea] px-2 py-1.5 font-mono text-[11px] text-[#687785] transition-colors hover:border-[#8c9dad] hover:text-[#172431]"
                  >
                    Reset
                  </button>
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#71808e]">
                  Shark Cards, upgrades and microtransactions
                </p>
              </div>

              <div className="border-t border-[#dce4ea] pt-5">
                <button
                  type="button"
                  onClick={saveWallet}
                  className="w-full rounded-md border border-[#acd2b8] bg-[#edf7f1] px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#246b46] transition-colors hover:bg-[#e2f2e9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#358355]"
                >
                  Save wallet
                </button>
                <p aria-live="polite" className="mt-2 min-h-4 text-center font-mono text-[10px] text-[#358355]">
                  {walletSaved ? "Saved on this device" : "Changes are saved when you tap Save wallet"}
                </p>
              </div>

              <div className="border-t border-[#dce4ea] pt-5">
                <p className="font-mono text-[11px] leading-relaxed text-[#71808e]">
                  Career, missions, wallet, visited places, and map filters are
                  stored on this device. No account is required.
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* ---------------- Map ---------------- */}
      <section className="absolute inset-0 z-0 min-h-0 lg:relative lg:inset-auto lg:flex-1">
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

        <GtaHud
          cash={displayedWallet.balance}
          buckMe={displayedWallet.bankBalance}
          onShare={handleShare}
          shareLabel={
            shareStatus === "shared"
              ? "Shared"
              : shareStatus === "copied"
                ? "Copied"
                : shareStatus === "downloaded"
                  ? "Saved"
                  : shareStatus === "cancelled"
                    ? "Cancelled"
                    : "Share"
          }
        />

        {!hasLocationFilters && storyProgress.total > 0 && (
          <div
            className="safe-top pointer-events-none absolute left-3 z-[500] w-40 rounded-lg border border-[#dce4ea] bg-white/95 px-2.5 py-2 shadow-lg backdrop-blur-sm"
            aria-label={`Career progress ${storyProgress.careerPercent} percent, ${storyProgress.careerCompleted} of ${storyProgress.careerTotal} missions complete. Chapter ${storyProgress.chapter}: ${storyProgress.completed} of ${storyProgress.total} missions complete`}
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-[#576879]">
              <span>Career {storyProgress.careerPercent}%</span>
              <span>{storyProgress.careerCompleted}/{storyProgress.careerTotal}</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[#e4e9ed]">
              <div
                className="h-full rounded-full bg-[#2c8a58] transition-[width] duration-200"
                style={{ width: `${storyProgress.careerPercent}%` }}
              />
            </div>
            <p className="mt-1 font-mono text-[9px] text-[#687785]">
              Ch {storyProgress.chapter}: {storyProgress.completed}/{storyProgress.total} · story areas
            </p>
          </div>
        )}

        <div className="safe-bottom pointer-events-none absolute left-3 z-[500] rounded-md bg-white/90 px-2 py-1 font-mono text-[9px] text-[#627384] shadow-sm backdrop-blur-sm">
          Map tiles © GTAdb.org contributors · CC BY 4.0
        </div>

        {/* The Leaflet zoom control sits at z-1000 in the map's own
            stacking context, so the card has to sit above it or the
            control overlaps the card's bottom corner. */}
        {focusedPoi && (
          <div className="safe-bottom-card absolute left-3 right-3 z-[1100] max-h-[62dvh] overflow-y-auto overscroll-contain rounded-lg border border-[#d4dee6] bg-white p-4 shadow-xl lg:left-4 lg:right-auto lg:max-w-sm">
            <PoiDetail
              key={focusedPoi.id}
              poi={focusedPoi}
              visited={visitedPoiIds.has(focusedPoi.id)}
              note={notes[`poi:${focusedPoi.id}`] ?? ""}
              onToggleVisited={() => togglePoi(focusedPoi.id)}
              onSaveNote={(value) => {
                setNoteDrafts((drafts) => ({
                  ...drafts,
                  [`poi:${focusedPoi.id}`]: value,
                }));
                saveNote(`poi:${focusedPoi.id}`);
              }}
              onClose={() => setFocusedPoi(null)}
              onLocate={() => setFocusedPoi({ ...focusedPoi })}
            />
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
          ? "border-[#8094a6] bg-[#e9eff4] text-[#172431]"
          : "border-[#dce4ea] text-[#637483] hover:border-[#b9c6d0] hover:text-[#536474]"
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

