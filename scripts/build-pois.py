#!/usr/bin/env python3
"""Build the compact POI dataset used by the static Leonida Atlas.

Usage: python3 scripts/build-pois.py <landmarks.json> <district-regions.json> <out.json>
"""

import collections
import json
import re
import sys


TYPE_MAP = {
    "hotel": "Hotel",
    "retail": "Store",
    "restaurant": "Restaurant",
    "leisure": "Activity",
    "transportation": "Transport",
    "government": "Civic",
    "public": "Civic",
    "medical": "Medical",
    "industrial": "Industrial",
    "office": "Office",
    "residential": "Residence",
    "natural": "Nature",
    "landmark": "Landmark",
    "utilities": "Industrial",
    "agriculture": "Nature",
    "construction": "Construction",
    "closed": "Closed",
    "demolished": "Demolished",
    "enterable": "Place",
    "events": "Activity",
    "church": "Civic",
    "service": "Service",
    "recreation": "Activity",
    "fastfood": "Restaurant",
    "supermarket": "Store",
    "clothes": "Store",
    "clothing": "Store",
}

TAG_MAP = {
    "airport": "Airport",
    "airbase": "Airbase",
    "atm": "ATM",
    "bank": "Bank",
    "bar": "Bar",
    "bus": "Transport",
    "carwash": "Car wash",
    "clothes": "Store",
    "clothing": "Store",
    "diamonds": "Jewelry",
    "electronics": "Store",
    "fastfood": "Restaurant",
    "fence": "Fence",
    "food": "Restaurant",
    "gas": "Gas station",
    "garage": "Garage",
    "golf": "Golf",
    "guns": "Ammu-Nation",
    "gym": "Gym",
    "hair": "Barber",
    "hospital": "Medical",
    "ice": "Dessert",
    "jail": "Prison",
    "jewels": "Jewelry",
    "landmark": "Landmark",
    "liquor": "Liquor store",
    "marina": "Marina",
    "metro": "Transit",
    "metromover": "Transit",
    "modshop": "Vehicle shop",
    "pharmacy": "Pharmacy",
    "police": "Civic",
    "racetrack": "Racetrack",
    "safehouse": "Safehouse",
    "sculpture": "Landmark",
    "shoes": "Store",
    "stripclub": "Nightlife",
    "nightclub": "Nightlife",
    "supermarket": "Store",
    "tattoos": "Tattoo shop",
    "tennis": "Activity",
    "train": "Transit",
    "vendor": "Store",
    "volleyball": "Activity",
    "fastfood": "Restaurant",
    "pay'n'spray": "Vehicle shop",
}

# Supplemental neighborhood aliases cover map labels that are sub-districts
# of a region but are absent from the geocoded district table.
REGION_ALIASES = {
    "Salton": "Vice City",
    "Downtown": "Vice City",
    "Southside": "Vice City",
    "Decor District": "Vice City",
    "Vice Decor District": "Vice City",
    "Washington Beach": "Vice City",
    "Stockyard": "Vice City",
    "Allied Crystal": "Vice City",
    "Shoreline": "Vice City",
    "Peacock Estates": "Vice City",
    "Vespucci Island": "Vice City",
    "Catalan Island": "Vice City",
    "Route 1": "Leonida Keys",
    "I-404": "Port Gellhorn",
    "Gellhorn Ave": "Port Gellhorn",
    "Prison": "Grassrivers",
    "Washington Island": "Vice City",
}

IGNORED_TAGS = {
    "unconfirmed",
    "reused",
    "mirrored",
    "badboys",
    "fictional",
    "gtav",
    "point-of-interest",
    "cancelled",
}


def split_address(address):
    """Return (name, district, locality) from the source's varied address forms."""
    parts = [part.strip() for part in address.split(",") if part.strip()]
    if not parts:
        return None, None, None
    name = parts[0]
    if name == "?":
        name = None
    if len(parts) == 1:
        return name, None, None
    if len(parts) == 2:
        return name, parts[1], None
    return name, parts[-2], parts[-1]


def category_for(types):
    tags = [str(tag).strip().lower() for tag in types if tag]
    # The hash tags are the source's specific location categories. Prefer
    # them over broad database classes such as l4 or enterable.
    for tag in tags:
        if tag.startswith("#"):
            value = tag[1:]
            if value in TAG_MAP:
                return TAG_MAP[value]
            return re.sub(r"\s+", " ", value.replace("_", " ").title())
    for tag in tags:
        if tag in TYPE_MAP:
            return TYPE_MAP[tag]
    if any(re.fullmatch(r"l\d+", tag) for tag in tags):
        return "Place"
    for tag in tags:
        if tag not in IGNORED_TAGS and not tag.startswith(("//", "@")):
            return tag.replace("_", " ").title()
    return None


def main():
    if len(sys.argv) != 4:
        print(__doc__)
        return 2

    with open(sys.argv[1], encoding="utf-8") as source:
        landmarks = json.load(source)
    with open(sys.argv[2], encoding="utf-8") as source:
        region_data = json.load(source)

    district_to_region = {**REGION_ALIASES, **region_data["districts"]}
    pois = []
    skipped = collections.Counter()

    for key, value in landmarks.items():
        address = value[0]
        coords = value[1]
        if not address or not coords:
            skipped["no-address-or-coordinates"] += 1
            continue

        name, district, locality = split_address(address)
        if not name:
            skipped["unnamed"] += 1
            continue

        region = None
        if locality and locality != "Leonida":
            region = district_to_region.get(locality)
        if region is None:
            region = district_to_region.get(district)
        if region is None:
            skipped[f"unresolved-region:{district or 'unknown'}"] += 1
            continue

        types = value[6] if len(value) > 6 and value[6] else []
        category = category_for(types)
        if category is None or category == "Demolished":
            skipped["no-current-category"] += 1
            continue

        pois.append(
            {
                "id": key,
                "name": name,
                "district": district or locality or region,
                "region": region,
                "category": category,
                "x": round(float(coords[0]), 1),
                "y": round(float(coords[1]), 1),
            }
        )

    pois.sort(key=lambda poi: (poi["region"], poi["district"], poi["name"]))
    with open(sys.argv[3], "w", encoding="utf-8") as output:
        json.dump(
            {
                "count": len(pois),
                "regions": sorted({poi["region"] for poi in pois}),
                "categories": sorted({poi["category"] for poi in pois}),
                "attribution": "Locations and map data: GTAdb.org contributors, CC BY 4.0.",
                "pois": pois,
            },
            output,
            separators=(",", ":"),
        )

    print(f"wrote {len(pois)} POIs to {sys.argv[3]}")
    print(f"regions: {sorted({poi['region'] for poi in pois})}")
    print(f"categories: {sorted({poi['category'] for poi in pois})}")
    if skipped:
        print(f"skipped: {dict(skipped.most_common(12))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
