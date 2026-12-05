#!/usr/bin/env python3
"""Resolve every map district's county via the gtadb geocoding API.

The bulk landmark dump omits the county, but the geocoder returns it. We
geocode each district once and cache the result, so region assignment never
depends on a name heuristic.

Output: data/district-counties.json
"""

import collections
import json
import os
import ssl
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
API = "https://api.gtadb.org/geocode?gta=6&address="

try:
    import certifi

    SSL_CTX = ssl.create_default_context(cafile=certifi.where())
except Exception:  # pragma: no cover
    SSL_CTX = ssl.create_default_context()


def geocode(query):
    url = API + urllib.parse.quote(query)
    req = urllib.request.Request(
        url, headers={"User-Agent": "Mozilla/5.0", "Accept": "application/json"}
    )
    try:
        with urllib.request.urlopen(req, timeout=30, context=SSL_CTX) as resp:
            data = json.load(resp)
    except Exception as exc:
        return {"error": str(exc)}
    results = data.get("results") or []
    if not results:
        return {"error": "no results"}
    comps = {}
    for comp in results[0].get("address_components") or []:
        types = comp.get("types") or []
        if types:
            comps.setdefault(types[0], comp.get("short_name"))
    return {
        "county": comps.get("administrative_area_level_2"),
        "locality": comps.get("locality"),
        "neighborhood": comps.get("neighborhood"),
    }


def districts_from_landmarks(raw):
    """The district list, using the rule the builder applies."""
    seen = collections.OrderedDict()
    for value in raw.values():
        address = value[0]
        if not address:
            continue
        parts = [p.strip() for p in address.split(",") if p.strip()]
        if len(parts) < 2:
            continue
        name = parts[-1] if len(parts) == 2 else parts[-2]
        if name:
            seen.setdefault(name, None)
    return list(seen)


def main():
    raw = json.load(open(os.path.join(DATA, "raw-landmarks.json"), encoding="utf-8"))
    districts = districts_from_landmarks(raw)
    print(f"districts: {len(districts)}")

    out_path = os.path.join(DATA, "district-counties.json")
    resolved = {}
    if os.path.exists(out_path):
        resolved = json.load(open(out_path, encoding="utf-8"))
        print(f"cached: {len(resolved)}")

    todo = [d for d in districts if not resolved.get(d, {}).get("county")]
    print(f"to fetch: {len(todo)}")

    if todo:
        with ThreadPoolExecutor(max_workers=8) as pool:
            for name, rec in zip(todo, pool.map(geocode, todo)):
                resolved[name] = rec
                print(f"  {name[:36]:38s} {rec.get('county') or rec.get('error')}")

    out = {d: resolved.get(d, {}) for d in districts}
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, indent=1, sort_keys=True)

    good = sum(1 for r in out.values() if r.get("county"))
    print(f"\nresolved with county: {good}/{len(out)}")
    print(f"wrote {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
