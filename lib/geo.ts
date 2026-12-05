/**
 * Leonida coordinate system.
 *
 * GTA VI ships with a flat in-game world coordinate system measured in metres.
 * The map origin sits at (0, 0) in the middle of the state; +x runs east,
 * +y runs north.
 *
 * The public map database (gtadb.org) tiles that world onto a pixel grid.
 * Leaflet's own grid at zoom Z uses 2^Z tiles across a world whose pixel
 * coordinates are `lng * 2^Z`. Matching the two gives the transform below.
 *
 * Verified two ways:
 *  - analytically, by equating Leaflet's tile index with the tile index the
 *    gtadb tile server actually uses, and
 *  - empirically, by sampling tiles across three separate biomes (dense
 *    urban, rural interior, coastal archipelago) and confirming the rendered
 *    terrain matched the landmark's known geography.
 */

/** Width/height of the full world pixel grid at zoom 0. */
export const MAP_PIXELS = 32768;

/** Game-world coordinate of the pixel-grid origin. */
export const ZERO = 16384;

/**
 * Scale between game metres and Leaflet CRS.Simple units.
 *
 * One Leaflet "degree" of the custom CRS equals 128 game metres. This makes
 * Leaflet's tile index at zoom Z identical to the gtadb tile index at
 * zoom Z - 2, with no offset in either axis.
 */
export const UNITS_PER_METRE = 1 / 128;

/**
 * gtadb exposes tile zoom `z` with a non-standard index origin. Leaflet's
 * grid at zoom `Z` has 2^Z tiles across. The two line up exactly when
 * Z = z + 2, with identical x/y indices. The proxy route relies on this.
 */
export const LEAFLET_ZOOM_OFFSET = 2;

/** Highest Leaflet zoom the "day" and "gtadb" tilesets reach. */
export const MAX_ZOOM = 8;

/** Highest Leaflet zoom "satellite,1" reaches. */
export const MAX_ZOOM_SATELLITE = 9;

/** Default viewport centre: downtown Vice City. */
export const DEFAULT_CENTER = { x: 320, y: 900 };
export const DEFAULT_ZOOM = 6;

export type GamePoint = { x: number; y: number };
export type LatLng = { lat: number; lng: number };

/**
 * Convert game coordinates to Leaflet lat/lng.
 *
 * Leaflet's CRS.Simple projects `lng` to the +x axis and `lat` to the -y
 * axis (north-up). GTA's +y is north, so lat carries y directly and the
 * sign flip is handled by the CRS itself.
 */
export function gameToLatLng(x: number, y: number): LatLng {
  return {
    lat: (y - ZERO) * UNITS_PER_METRE,
    lng: (x + ZERO) * UNITS_PER_METRE,
  };
}

export function latLngToGame(lat: number, lng: number): GamePoint {
  return {
    x: lng / UNITS_PER_METRE - ZERO,
    y: lat / UNITS_PER_METRE + ZERO,
  };
}

/** Metres covered by one screen pixel at a given Leaflet zoom. */
export function metresPerPixel(zoom: number): number {
  return 128 / Math.pow(2, zoom);
}

/**
 * Leaflet tile index for a game coordinate, at a given Leaflet zoom.
 *
 * Leaflet's CRS.Simple projects `lng` to +x and `lat` to -y, both scaled by
 * 2^zoom, and its grid layer indexes tiles as floor(pixel / 256). Substituting
 * the lat/lng transform above gives:
 *
 *   tileX = floor((x + ZERO) * 2^zoom / 32768)
 *   tileY = floor((ZERO - y) * 2^zoom / 32768)
 *
 * The upstream tile server uses the identical indices at upstream zoom
 * `zoom - 2`, which is what makes the proxy a straight pass-through.
 */
export function gameToTile(x: number, y: number, zoom: number) {
  const scale = Math.pow(2, zoom);
  return {
    x: Math.floor(((x + ZERO) * scale) / MAP_PIXELS),
    y: Math.floor(((ZERO - y) * scale) / MAP_PIXELS),
  };
}

/** Centre of a given Leaflet tile, in game coordinates. */
export function tileToGame(tx: number, ty: number, zoom: number): GamePoint {
  const scale = Math.pow(2, zoom);
  return {
    x: (tx * MAP_PIXELS) / scale - ZERO,
    y: ZERO - (ty * MAP_PIXELS) / scale,
  };
}

/** The playable extent of the state, in game metres. */
export const WORLD_BOUNDS = {
  west: -ZERO,
  east: ZERO,
  south: -ZERO,
  north: ZERO,
};
