/* Static PWA cache for the GitHub Pages project site. */
const TILE_CACHE = "leonida-tiles-v4";
const SHELL_CACHE = "leonida-shell-v4";
const APP_ROOT = self.registration.scope;
const MANIFEST_URL = new URL("manifest.webmanifest", APP_ROOT).href;

/**
 * How many tiles to keep.
 *
 * The tile pyramid is large, and a player who pans the whole state would
 * otherwise fill the device's storage. The cap keeps the most recently
 * used tiles, which are the ones the player is actually looking at.
 */
const MAX_TILES = 3000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll([APP_ROOT, MANIFEST_URL]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== TILE_CACHE && key !== SHELL_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

/** Trim the tile cache down to the cap, dropping the oldest entries. */
async function trimTileCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_TILES) return;
  // Cache keys are returned in insertion order, so the front is oldest.
  const excess = keys.slice(0, keys.length - MAX_TILES);
  await Promise.all(excess.map((key) => cache.delete(key)));
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes("/map-tiles/")) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response.ok) {
            await cache.put(request, response.clone());
            trimTileCache(cache);
          }
          return response;
        } catch {
          return new Response("", { status: 504 });
        }
      }),
    );
    return;
  }

  // The page itself must never be served stale.
  //
  // The host sets a ten minute cache lifetime on the HTML, so a plain
  // fetch can return the previous build out of the browser's own cache
  // and leave the player on an old version of the app until it expires.
  // A navigation is always revalidated instead, which costs one request
  // and means a deploy is picked up straight away.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request, { cache: "no-cache" })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const shell = await caches.match(APP_ROOT);
          if (shell) return shell;
          return new Response("Offline", { status: 503 });
        }),
    );
    return;
  }

  // Build assets are named after their contents, so a cached one is always
  // the right one.
  event.respondWith(
    caches.match(request).then(async (cached) => {
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      } catch {
        return new Response("", { status: 504 });
      }
    }),
  );
});
