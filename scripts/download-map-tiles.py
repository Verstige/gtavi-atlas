#!/usr/bin/env python3
"""Download the licensed map tile pyramid for static GitHub Pages hosting.

The upstream map server checks its Referer header and therefore cannot be
used directly by a Pages site. This script runs during the Pages build and
copies the tiles into the static export. Source tiles are attributed in the
app and remain covered by the upstream CC BY 4.0 notice.
"""

import concurrent.futures
import json
import pathlib
import sys
import time
import urllib.error
import urllib.request


ROOT = pathlib.Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public" / "map-tiles"
SOURCE = "https://maps.gtadb.org/tiles/6"
REFERER = "https://map.gtadb.org/"
LAYERS = {"day": 8, "satellite,1": 6, "gtadb,1": 6}
MAX_WORKERS = 32


def inverse_point(px, py, transform):
    inv = transform["inv"]
    return (
        inv[0][0] * px + inv[0][1] * py + transform["invTx"],
        inv[1][0] * px + inv[1][1] * py + transform["invTy"],
    )


def tile_bounds(map_bounds, transform, zoom):
    corners = [
        inverse_point(px, py, transform)
        for px in (map_bounds[0][0], map_bounds[1][0])
        for py in (map_bounds[0][1], map_bounds[1][1])
    ]
    xs, ys = zip(*corners)
    scale = 2**zoom
    x_min = int(((min(xs) + 16384) * scale) // 32768)
    x_max = int(((max(xs) + 16384) * scale) // 32768)
    y_min = int(((16384 - max(ys)) * scale) // 32768)
    y_max = int(((16384 - min(ys)) * scale) // 32768)
    grid_size = scale
    return (
        max(0, x_min),
        min(grid_size - 1, x_max),
        max(0, y_min),
        min(grid_size - 1, y_max),
    )


def download(job):
    layer, upstream_layer, zoom, x, y = job
    folder = PUBLIC / layer / str(zoom)
    target = folder / f"{zoom},{y},{x}.jpg"
    if target.exists() and target.stat().st_size > 0:
        return "cached"

    upstream_zoom = zoom - 2
    url = f"{SOURCE}/{upstream_layer}/{upstream_zoom}/{upstream_zoom},{y},{x}.jpg"
    request = urllib.request.Request(
        url,
        headers={
            "Referer": REFERER,
            "User-Agent": "LeonidaAtlasTilePack/1.0 (CC BY 4.0 attribution in app)",
        },
    )

    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                if response.status != 200:
                    return "missing"
                body = response.read()
            folder.mkdir(parents=True, exist_ok=True)
            target.write_bytes(body)
            return "downloaded"
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return "missing"
            if exc.code not in (408, 425, 429, 500, 502, 503, 504):
                raise RuntimeError(f"tile fetch failed ({exc.code}): {url}") from exc
            time.sleep(min(2**attempt, 8))
        except (TimeoutError, urllib.error.URLError):
            time.sleep(min(2**attempt, 8))
    raise RuntimeError(f"tile fetch retries exhausted: {url}")


def main():
    map_data = json.loads((ROOT / "data" / "map-bounds.json").read_text())
    transform = json.loads((ROOT / "data" / "fandom-transform.json").read_text())
    jobs = []
    for upstream_layer, max_zoom in LAYERS.items():
        layer = upstream_layer.split(",", 1)[0]
        for zoom in range(2, max_zoom + 1):
            x_min, x_max, y_min, y_max = tile_bounds(
                map_data["bounds"], transform, zoom
            )
            for y in range(y_min, y_max + 1):
                for x in range(x_min, x_max + 1):
                    jobs.append((layer, upstream_layer, zoom, x, y))

    counts = {"downloaded": 0, "cached": 0, "missing": 0}
    print(f"Fetching {len(jobs):,} map tiles", flush=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        for index, result in enumerate(pool.map(download, jobs), start=1):
            counts[result] += 1
            if index % 1000 == 0 or index == len(jobs):
                print(
                    f"{index:,}/{len(jobs):,} tiles "
                    f"({counts['downloaded']:,} saved, {counts['missing']:,} absent)",
                    flush=True,
                )

    print(json.dumps(counts, sort_keys=True))
    if counts["downloaded"] == 0 and counts["cached"] == 0:
        print("No map tiles were retrieved; refusing to publish a blank map.", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
