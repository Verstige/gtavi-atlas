#!/usr/bin/env python3
"""Build the Leonida POI dataset.

Merges two sources into one payload, both expressed in gtadb in-game
coordinates (metres, origin at the state centre, +y north):

  1. gtadb landmark dump - named establishments with a full address
     (district, locality, county) and in-game coordinates.
  2. Fandom interactive map - the game's own map POIs, with Rockstar's icon
     categories (Robberies, Vehicles, Stunts, Collectible Cards, WAiNK
     Locations, ...) and a county polygon per marker.

The Fandom dataset lives in a pixel space of its own. Its transform into
gtadb coordinates is a pure 2x scale with no rotation, fitted by trimmed
least squares over name-matched pairs (median residual ~3 m).

Regions use Rockstar's six official names. Rockstar's regions and the
in-game counties are different partitions of the same land, so the mapping is
recorded explicitly below rather than inferred from names.

Usage:
    python3 scripts/build-pois.py
"""

import collections
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

REGIONS = [
    "Vice City",
    "Leonida Keys",
    "Grassrivers",
    "Port Gellhorn",
    "Ambrosia",
    "Mount Kalaga National Park",
]

# --- Region anchors -------------------------------------------------------
# Verified through the gtadb geocoding API: each is the geocoded centre of a
# place whose region is stated by Rockstar and Mobalytics.
ANCHORS = {
    "Vice City": (1929, 539),                     # Ocean Beach
    "Grassrivers": (-2670, -4756),                # Grassrivers Visitor Center
    "Port Gellhorn": (-6350, 2735),               # Port Gellhorn
    "Ambrosia": (-3016, 3346),                     # Sugar Mill, Allied Crystal
    "Mount Kalaga National Park": (-3430, 6370),  # Mount Kalaga
    "Leonida Keys": (-2351, -5530),               # Key Lento
}

# --- County -> Rockstar region -------------------------------------------
# The two partitions do not line up one-to-one: Kelly County holds both
# Port Gellhorn and Ambrosia, Mariana County holds both Grassrivers and the
# Leonida Keys, and Leonard County holds Belville, which the story data
# places in Vice City.
COUNTY_TO_REGIONS = {
    "Vice-Dale County": ["Vice City"],
    "Lummox County": ["Mount Kalaga National Park"],
    "Kelly County": ["Port Gellhorn", "Ambrosia"],
    "Mariana County": ["Grassrivers", "Leonida Keys"],
    "Leonard County": ["Vice City", "Ambrosia"],
}

# The geocoder's `locality` field is the strongest per-district signal.
LOCALITY_TO_REGION = {
    "Vice City": "Vice City",
    "Vice Beach": "Vice City",
    "Ocean Beach": "Vice City",
    "Washington Beach": "Vice City",
    "Port Gellhorn": "Port Gellhorn",
    "Ambrosia": "Ambrosia",
    "Key Lento": "Leonida Keys",
    "Watson Bay": "Grassrivers",
    "Hamlet": "Grassrivers",
    "Capri": "Port Gellhorn",
    "Belville": "Vice City",
    "Waning Sands": "Vice City",
    "Vinewood Beach": "Vice City",
}

# --- Fandom county polygons -> Rockstar region ---------------------------
# The Fandom map labels its polygons after the in-game counties, except that
# its "LEONIDA KEYS" polygon covers what gtadb calls Mariana County.
FANDOM_COUNTY_TO_REGIONS = {
    "VICE-DALE COUNTY": ["Vice City"],
    "LUMMOX COUNTY": ["Mount Kalaga National Park"],
    "KELLY COUNTY": ["Port Gellhorn", "Ambrosia"],
    "LEONIDA KEYS": ["Grassrivers", "Leonida Keys"],
    "LEONARD COUNTY": ["Vice City", "Ambrosia"],
}

# --- Category mapping -----------------------------------------------------
# The gtadb `types` field mixes three conventions: in-game map icon
# categories prefixed with '#', coarse semantic tags, and bookkeeping values
# (layer indices, status flags, editorial notes). Only the first two are
# categories.
MARKER_CATEGORIES = {
    "#airport": "Airport",
    "#airbase": "Airbase",
    "#bank": "Bank",
    "#bar": "Bar",
    "#blimp": "Blimp",
    "#bus": "Bus",
    "#carwash": "Car Wash",
    "#clothes": "Clothing",
    "#clothing": "Clothing",
    "#curiosity": "Curiosity",
    "#drinks": "Drinks",
    "#electronics": "Electronics",
    "#fastfood": "Fast Food",
    "#fence": "Fence",
    "#ferriswheel": "Ferris Wheel",
    "#food": "Food",
    "#gas": "Gas Station",
    "#golf": "Golf",
    "#gym": "Gym",
    "#hair": "Hair Salon",
    "#hospital": "Hospital",
    "#ice": "Ice Cream",
    "#jewels": "Jewellery",
    "#jail": "Jail",
    "#landmark": "Landmark",
    "#liquor": "Liquor Store",
    "#marina": "Marina",
    "#metro": "Metro",
    "#metromover": "Metromover",
    "#modshop": "Mod Shop",
    "#nightclub": "Nightclub",
    "#pay'n'spray": "Respray",
    "#police": "Police",
    "#racetrack": "Race Track",
    "#safehouse": "Safehouse",
    "#sculpture": "Sculpture",
    "#shoes": "Shoes",
    "#stripclub": "Strip Club",
    "#supermarket": "Supermarket",
    "#tattoos": "Tattoo Parlor",
    "#tennis": "Tennis",
    "#train": "Train Station",
    "#vendor": "Vendor",
    "#volleyball": "Volleyball",
}

SEMANTIC_CATEGORIES = {
    "agriculture": "Nature",
    "church": "Church",
    "events": "Activity",
    "government": "Civic",
    "hotel": "Hotel",
    "industrial": "Industrial",
    "landmark": "Landmark",
    "leisure": "Activity",
    "natural": "Nature",
    "office": "Office",
    "public": "Civic",
    "recreation": "Activity",
    "residential": "Residence",
    "restaurant": "Restaurant",
    "retail": "Store",
    "transportation": "Transport",
    "utilities": "Industrial",
}

# Values that record status, not category. These are kept as flags on the
# POI rather than thrown away, because they tell the player something real
# about the location: whether it can be entered, whether it is confirmed to
# exist in the finished game, and whether it has been demolished.
STATUS_FLAGS = {
    "enterable": "enterable",
    "unconfirmed": "unconfirmed",
    "demolished": "demolished",
    "closed": "closed",
    "construction": "construction",
    "reused": "reused",
    "mirrored": "mirrored",
    "events": "events",
    "gtav": "gtav",
    "fictional": "fictional",
    "service": "service",
    "cancelled": "cancelled",
}

IGNORED_TYPES = {
    "unconfirmed",
    "reused",
    "mirrored",
    "gtav",
    "enterable",
    "badboys",
    "fictional",
    "scarface",
    "dexter",
    "service",
    "point-of-interest",
    "cancelled",
    "closed",
    "demolished",
    "construction",
}


def load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as fh:
        return json.load(fh)


def category_for(types):
    """Best category for a landmark, or None when it has no live category."""
    tags = [str(t).strip().lower() for t in (types or []) if t]
    for tag in tags:
        if tag in MARKER_CATEGORIES:
            return MARKER_CATEGORIES[tag]
    for tag in tags:
        if tag in SEMANTIC_CATEGORIES:
            return SEMANTIC_CATEGORIES[tag]
    for tag in tags:
        if re.fullmatch(r"l\d+", tag):
            return "Place"
    return None


def pick_region(candidates, x, y):
    """Nearest verified region anchor among the candidates."""
    return min(
        candidates,
        key=lambda r: (x - ANCHORS[r][0]) ** 2 + (y - ANCHORS[r][1]) ** 2,
    )


def main():
    raw = load("raw-landmarks.json")
    district_counties = load("district-counties.json")
    transform = load("fandom-transform.json")
    fandom = load("fandom-map.json")

    pois = []
    skipped = collections.Counter()
    district_regions = {}

    # ---- gtadb landmarks --------------------------------------------------
    for key, value in raw.items():
        address = value[0]
        coords = value[1]
        if not address or not coords:
            skipped["no-address-or-coordinates"] += 1
            continue

        parts = [p.strip() for p in address.split(",") if p.strip()]
        if len(parts) < 2:
            skipped["unstructured-address"] += 1
            continue

        name = parts[0]
        # District is the last segment for two-part addresses and the
        # second-to-last for longer ones; this reproduces the district list.
        district = parts[-1] if len(parts) == 2 else parts[-2]
        locality = parts[-1] if len(parts) >= 3 else None

        record = district_counties.get(district) or {}
        region = LOCALITY_TO_REGION.get(record.get("locality") or "")
        if not region:
            candidates = COUNTY_TO_REGIONS.get(record.get("county"))
            if candidates:
                region = (
                    candidates[0]
                    if len(candidates) == 1
                    else pick_region(candidates, coords[0], coords[1])
                )
        if not region:
            skipped[f"unresolved-region:{district}"] += 1
            continue

        district_regions[district] = region

        category = category_for(value[6] if len(value) > 6 else [])
        if not category:
            skipped["no-live-category"] += 1
            continue

        if not name or name == "?":
            # The source has no establishment name. The location still
            # exists, so keep it under its street address.
            street = next(
                (p for p in parts[1:] if p and not p.isdigit() and p != district),
                district,
            )
            name = street
            skipped["unnamed-used-street"] += 1

        types = [str(t).strip().lower() for t in (value[6] or [])]
        flags = sorted({STATUS_FLAGS[t] for t in types if t in STATUS_FLAGS})

        # The in-game address is the record's own first field, already split
        # into parts. The real-world address is a separate field that maps
        # the in-game business onto the Florida address it is modelled on.
        in_game_address = address
        real_address = ""
        if len(value) > 3 and isinstance(value[3], str):
            real_address = value[3].strip()

        pois.append(
            {
                "id": key,
                "name": name,
                "district": district,
                "region": region,
                "category": category,
                "x": round(float(coords[0]), 1),
                "y": round(float(coords[1]), 1),
                "source": "landmark",
                "address": in_game_address,
                "realAddress": real_address,
                "flags": flags,
            }
        )

    landmark_count = len(pois)

    # ---- Fandom in-game map POIs ----------------------------------------
    cx, cy = transform["cx"], transform["cy"]
    inv, itx, ity = transform["inv"], transform["invTx"], transform["invTy"]
    fandom_counties = {r["id"]: r["title"] for r in fandom["regions"]}
    fandom_categories = {c["id"]: c for c in fandom["categories"]}

    def to_game(fx, fy):
        dx = fx - cx[2]
        dy = fy - cy[2]
        return (
            inv[0][0] * dx + inv[0][1] * dy + itx,
            inv[1][0] * dx + inv[1][1] * dy + ity,
        )

    fandom_count = 0
    for marker in fandom["markers"]:
        title = ((marker.get("popup") or {}).get("title") or "").strip()
        if not title:
            skipped["fandom-no-title"] += 1
            continue

        cat = fandom_categories.get(marker.get("categoryId"))
        if not cat:
            skipped["fandom-no-category"] += 1
            continue

        county = fandom_counties.get(marker.get("regionId"))
        candidates = FANDOM_COUNTY_TO_REGIONS.get(county)
        if not candidates:
            skipped["fandom-no-county"] += 1
            continue

        fx, fy = marker["position"]
        gx, gy = to_game(fx, fy)
        region = (
            candidates[0]
            if len(candidates) == 1
            else pick_region(candidates, gx, gy)
        )

        popup = marker.get("popup") or {}
        description = (popup.get("description") or "").strip()

        pois.append(
            {
                "id": f"F{marker.get('id')}",
                "name": title,
                "district": county or "",
                "region": region,
                "category": cat["name"],
                "group": cat.get("group") or "",
                "x": round(gx, 1),
                "y": round(gy, 1),
                "source": "fandom",
                # A minority of the community map's markers carry written
                # instructions, such as exactly which corner of a car park a
                # basketball hoop is in. Those are worth keeping.
                "description": description,
                "flags": [],
            }
        )
        fandom_count += 1

    pois.sort(
        key=lambda p: (p["region"], p.get("group") or "", p["category"], p["name"])
    )

    # Match POIs against the NiaDB place descriptions and the safe codes.
    meowdb = {}
    codes = {}
    meowdb_path = os.path.join(DATA, "meowdb-places.json")
    if os.path.exists(meowdb_path):
        with open(meowdb_path, encoding="utf-8") as fh:
            meow = json.load(fh)
        meowdb = meow.get("places", {})
        for entry in meow.get("safeCodes", []):
            codes.setdefault(entry["name"], []).append(entry)

    def normalise(text):
        return re.sub(r"[^a-z0-9]+", " ", (text or "").lower()).strip()

    # Index the descriptions by name so a POI can find its entry.
    meow_by_name = {normalise(name): entry for name, entry in meowdb.items()}
    code_by_name = {normalise(name): entries for name, entries in codes.items()}

    described = 0
    coded = 0
    for poi in pois:
        key = normalise(poi["name"])
        if not key:
            continue
        entry = meow_by_name.get(key)
        if entry and entry.get("description"):
            poi["detail"] = entry["description"]
            described += 1
        # Safe codes are keyed by the place, which the POI name usually is.
        for candidate in (key, normalise(poi.get("address") or "")):
            entries = code_by_name.get(candidate)
            if entries:
                poi["safeCodes"] = [
                    {"code": e["code"], "owner": e.get("owner", ""), "url": e.get("url", "")}
                    for e in entries
                ]
                coded += 1
                break

    payload = {
        "count": len(pois),
        "regions": REGIONS,
        "categories": sorted({p["category"] for p in pois}),
        "groups": sorted({p["group"] for p in pois if p.get("group")}),
        "attribution": "Locations and map data: GTAdb.org contributors, CC BY 4.0.",
        "pois": pois,
    }
    out_path = os.path.join(DATA, "pois.json")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, separators=(",", ":"))

    print(f"wrote {len(pois)} POIs to {out_path}")
    print(f"  gtadb landmarks: {landmark_count}")
    print(f"  Fandom map POIs: {fandom_count}")
    print(f"  with an in-game address: {sum(1 for p in pois if p.get('address'))}")
    print(f"  with a real-world address: {sum(1 for p in pois if p.get('realAddress'))}")
    print(f"  with a NiaDB description: {described}")
    print(f"  with a safe code: {coded}")
    print("  by region:")
    for region, n in collections.Counter(p["region"] for p in pois).most_common():
        print(f"    {region:30s} {n}")
    print("  top categories:")
    for cat, n in collections.Counter(p["category"] for p in pois).most_common(15):
        print(f"    {cat:22s} {n}")
    print(f"  skipped: {dict(skipped.most_common(10))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
