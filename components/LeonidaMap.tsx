"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { gameToLatLng, DEFAULT_CENTER, DEFAULT_ZOOM, MAX_ZOOM } from "@/lib/geo";
import { categoryColor } from "@/lib/category-colors";
import type { Poi } from "@/lib/types";

const APP_BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export type MapLayer = "day" | "satellite" | "gtadb";

type Props = {
  pois: Poi[];
  /** Ids of POIs that are currently visible under the active filters. */
  visiblePoiIds: Set<string>;
  /** POIs the player has already visited - drawn differently. */
  visitedPoiIds: Set<string>;
  /** POI to highlight and centre on, if any. */
  focusedPoi: Poi | null;
  /** Story locations to draw as a distinct marker set. */
  storyMarkers: { id: string; name: string; x: number; y: number; chapter: number }[];
  /** Active chapter mission count; pins are regional reference points. */
  storyProgress: { chapter: number; completed: number; total: number };
  layer: MapLayer;
  onSelectPoi: (poi: Poi) => void;
};

/**
 * Leaflet map configured for the Leonida world.
 *
 * CRS.Simple gives us a flat, unbounded projection; we shift and scale the
 * game coordinates into its unit space so the tile grid, the markers and
 * the game's own coordinate readout all agree.
 */
export default function LeonidaMap({
  pois,
  visiblePoiIds,
  visitedPoiIds,
  focusedPoi,
  storyMarkers,
  storyProgress,
  layer,
  onSelectPoi,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const poiLayerRef = useRef<L.LayerGroup | null>(null);
  const storyLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectPoi);

  useEffect(() => {
    onSelectRef.current = onSelectPoi;
  }, [onSelectPoi]);

  // --- Map bootstrap -----------------------------------------------------
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      crs: L.CRS.Simple,
      center: gameToLatLng(DEFAULT_CENTER.x, DEFAULT_CENTER.y),
      zoom: DEFAULT_ZOOM,
      minZoom: 2,
      maxZoom: MAX_ZOOM,
      zoomControl: false,
      attributionControl: false,
      // The game world is a bounded square; keep panning inside it.
      maxBounds: L.latLngBounds(
        gameToLatLng(-16000, -16000),
        gameToLatLng(16000, 16000),
      ),
      maxBoundsViscosity: 0.85,
      preferCanvas: true,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapRef.current = map;

    // Mobile layouts size the map from a min-height section. The browser's
    // address bar can also change the visual viewport after first paint, so
    // keep Leaflet's pixel bounds in sync with the actual container size.
    const container = containerRef.current;
    let frame = 0;
    const resizeMap = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    };
    const resizeObserver = new ResizeObserver(resizeMap);
    resizeObserver.observe(container);
    resizeMap();

    // Prevent the browser's own pinch/scroll gestures from fighting Leaflet.
    containerRef.current.addEventListener(
      "gesturestart",
      (e: Event) => e.preventDefault(),
    );

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // --- Tile layer --------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileRef.current) {
      tileRef.current.remove();
      tileRef.current = null;
    }

    const tiles = L.tileLayer(
      `${APP_BASE_PATH}/map-tiles/${layer}/{z}/{z},{y},{x}.jpg`,
      {
        tileSize: 256,
        maxZoom: MAX_ZOOM + 1,
        maxNativeZoom: layer === "day" ? MAX_ZOOM : 6,
        minZoom: 0,
        // The upstream server and this static tile pack use XYZ row order.
        tms: false,
        noWrap: true,
        errorTileUrl:
          "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
        keepBuffer: 2,
      },
    );
    tiles.addTo(map);
    tileRef.current = tiles;

    return () => {
      tiles.remove();
      tileRef.current = null;
    };
  }, [layer]);

  // --- POI markers -------------------------------------------------------
  // Markers are kept in a map so that toggling "visited" can restyle the
  // one that changed. Clearing and rebuilding the whole layer would cost
  // thousands of canvas paths for a single tick.
  const poiMarkersRef = useRef<Map<string, L.CircleMarker>>(new Map());

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!poiLayerRef.current) {
      poiLayerRef.current = L.layerGroup().addTo(map);
    }
    const group = poiLayerRef.current;

    // At low zoom the map is a whole state; thousands of individual dots
    // turn to mush and cost frames. Show a representative subset and let
    // the district counts stand in for the rest.
    const zoom = map.getZoom();
    const visible = pois.filter((p) => visiblePoiIds.has(p.id));
    // Keep focused searches and category/region filters complete at every
    // zoom. Only thin the full-state overview when it contains many points.
    const spread = visible.length < 180 ? 1 : Math.max(1, Math.round(6 - zoom));
    const drawn: Poi[] = [];
    for (let i = 0; i < visible.length; i += spread) {
      drawn.push(visible[i]);
    }

    const wanted = new Set(drawn.map((poi) => poi.id));

    // Drop markers that are no longer shown.
    for (const [id, marker] of poiMarkersRef.current) {
      if (!wanted.has(id)) {
        group.removeLayer(marker);
        poiMarkersRef.current.delete(id);
      }
    }

    for (const poi of drawn) {
      const existing = poiMarkersRef.current.get(poi.id);
      if (existing) {
        // Only the visited state can have changed. Restyling one path is
        // far cheaper than rebuilding the layer.
        const visited = visitedPoiIds.has(poi.id);
        const wasVisited = existing.options.fillColor === "#6df0b2";
        if (visited !== wasVisited) {
          existing.setRadius(visited ? 5.5 : 4.75);
          existing.setStyle({
            color: visited ? "#6df0b2" : "#17212b",
            weight: visited ? 2.5 : 1.5,
          });
          existing.setTooltipContent(
            `${poi.name} · ${poi.category}${visited ? " · Visited" : ""}`,
          );
        }
        continue;
      }

      const visited = visitedPoiIds.has(poi.id);
      const color = categoryColor(poi.category);
      const marker = L.circleMarker(gameToLatLng(poi.x, poi.y), {
        radius: visited ? 5.5 : 4.75,
        color: visited ? "#6df0b2" : "#17212b",
        weight: visited ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: 0.96,
      });
      marker.bindTooltip(`${poi.name} · ${poi.category}${visited ? " · Visited" : ""}`, {
        direction: "top",
        offset: [0, -4],
      });
      marker.on("click", () => onSelectRef.current(poi));
      marker.addTo(group);
      poiMarkersRef.current.set(poi.id, marker);
    }
  }, [pois, visiblePoiIds, visitedPoiIds]);

  // --- Story markers -----------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!storyLayerRef.current) {
      storyLayerRef.current = L.layerGroup().addTo(map);
    }
    const group = storyLayerRef.current;
    group.clearLayers();

    for (const story of storyMarkers) {
      const marker = L.marker(gameToLatLng(story.x, story.y), {
        icon: L.divIcon({
          className: "story-pin",
          html: `<span style="display:flex;width:22px;height:22px;align-items:center;justify-content:center;border:2px solid #f2f6f8;border-radius:9999px;background:#d85c83;color:#172431;font:700 10px/1 ui-monospace,monospace;box-shadow:0 1px 6px #0003">${story.chapter}</span>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
      });
      marker.bindTooltip(
        `${story.name} — Chapter ${story.chapter} area · ${storyProgress.completed}/${storyProgress.total} missions complete`,
        {
        direction: "top",
        offset: [0, -7],
        },
      );
      marker.addTo(group);
    }
  }, [
    storyMarkers,
    storyProgress.chapter,
    storyProgress.completed,
    storyProgress.total,
  ]);

  // --- Focus a POI -------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusedPoi) return;
    map.flyTo(gameToLatLng(focusedPoi.x, focusedPoi.y), Math.max(map.getZoom(), 7), {
      duration: 0.8,
    });
  }, [focusedPoi]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 bg-[#f2f6f8]"
      role="application"
      aria-label="Map of Leonida"
    />
  );
}
