"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { gameToLatLng, DEFAULT_CENTER, DEFAULT_ZOOM, MAX_ZOOM } from "@/lib/geo";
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
  layer,
  onSelectPoi,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const poiLayerRef = useRef<L.LayerGroup | null>(null);
  const storyLayerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectPoi);
  onSelectRef.current = onSelectPoi;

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
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!poiLayerRef.current) {
      poiLayerRef.current = L.layerGroup().addTo(map);
    }
    const group = poiLayerRef.current;
    group.clearLayers();

    // At low zoom the map is a whole state; thousands of individual dots
    // turn to mush and cost frames. Show a representative subset and let
    // the district counts stand in for the rest.
    const zoom = map.getZoom();
    const spread = Math.max(1, Math.round(6 - zoom));

    const visible = pois.filter((p) => visiblePoiIds.has(p.id));
    const drawn: Poi[] = [];
    for (let i = 0; i < visible.length; i += spread) {
      drawn.push(visible[i]);
    }

    for (const poi of drawn) {
      const visited = visitedPoiIds.has(poi.id);
      const marker = L.circleMarker(gameToLatLng(poi.x, poi.y), {
        radius: visited ? 4.5 : 3.5,
        color: visited ? "#8ef0c0" : "#ffd166",
        weight: 1,
        fillColor: visited ? "#2f7d5d" : "#c77d2e",
        fillOpacity: visited ? 0.9 : 0.75,
      });
      marker.bindTooltip(poi.name, { direction: "top", offset: [0, -4] });
      marker.on("click", () => onSelectRef.current(poi));
      marker.addTo(group);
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
          html: `<span class="story-pin__dot story-pin__dot--ch${story.chapter}"></span>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
      });
      marker.bindTooltip(`${story.name} — Chapter ${story.chapter}`, {
        direction: "top",
        offset: [0, -7],
      });
      marker.addTo(group);
    }
  }, [storyMarkers]);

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
      className="absolute inset-0 bg-[#0b1016]"
      role="application"
      aria-label="Map of Leonida"
    />
  );
}
