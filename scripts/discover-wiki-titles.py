#!/usr/bin/env python3
"""Discover the real wiki page titles for each POI category.

The GTA Wiki names its pages inconsistently, so guessing titles misses
often. This asks the wiki's own search for each category and scores the
candidates, then reports the best title for every category so the mapping
can be reviewed rather than guessed.

Usage:
    python3 scripts/discover-wiki-titles.py
"""

import json
import os
import re
import ssl
import time
import urllib.parse
import urllib.request

try:
    import certifi

    SSL_CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    SSL_CTX = ssl.create_default_context()

DATA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
API = "https://gta.wiki/api.php"
UA = "LeonidaAtlas/1.0 (offline GTA VI companion map)"

# Category -> the words most likely to appear in that page's title.
QUERIES = {
    "Robberies": ["robberies"],
    "Collectible Cards": ["collectible card"],
    "Stunt Jumps": ["stunt jump"],
    "Base Jumps": ["base jump"],
    "Knife Flight": ["knife flight"],
    "Under the Bridge": ["under the bridge"],
    "Nine1Nine": ["nine1nine"],
    "Jack of Hearts": ["jack of hearts"],
    "Delights": ["delights"],
    "Hurricane Secret Mission": ["hurricane secret mission"],
    "Hidden Weapons": ["hidden weapon"],
    "Kitty Litter Lab": ["kitty litter"],
    "Safehouses in GTA VI": ["safehouses in GTA VI"],
    "Collectibles": ["collectibles"],
    "Racing Introduction": ["racing introduction"],
    "Racing Challenge": ["racing challenge"],
    "Thrillbilly Mud Club": ["thrillbilly"],
    "Hamlet Boone Speedway": ["hamlet boone"],
    "Ambrosia Raceway": ["ambrosia raceway"],
    "Gellhorn Raceway": ["gellhorn raceway"],
    "Top Fun Drones": ["top fun drones"],
    "Kingfishers": ["kingfishers"],
    "Kolt and Associates": ["kolt and associates"],
    "M7": ["M7 robbery"],
    "La Polilla Negra": ["la polilla"],
    "Final Chapter": ["final chapter"],
    "San4San": ["san4san"],
    "The Guardia Brothers": ["guardia brothers"],
    "Criminals": ["criminals"],
    "Ammu-Nation": ["Ammu-Nation"],
    "Pay 'N' Spray": ["Pay 'n' Spray"],
    "Mod Shop": ["mod shop"],
    "Gas Station": ["gas station"],
    "Bank": ["banks GTA VI"],
    "Big Bank": ["big bank"],
    "ATM": ["ATM"],
    "Gym": ["gym"],
    "Club": ["strip club"],
    "Car Wash": ["car wash"],
    "Electric Charger": ["electric charger"],
    "Bus Stop": ["bus stop"],
    "Train Station": ["train station"],
    "Ferry Terminal": ["ferry terminal"],
    "Rental Vehicle": ["rent a car"],
    "Purchasable Garage": ["garages in GTA VI"],
    "Garage": ["garages in GTA VI"],
    "Standout Vehicle": ["standout vehicle"],
    "Pawn Shop": ["pawn shop"],
    "Low-End Jewelry Store": ["jewelry store"],
    "High-End Jewelry Store": ["jewelry store"],
    "Payday Loans": ["payday loan"],
    "Safe": ["safehouses in GTA VI"],
    "Fast Food": ["fast food"],
    "Liquor Store": ["liquor store"],
    "Convenience Store": ["convenience store"],
    "Bar": ["bar"],
    "Casual & Street Style": ["clothing stores"],
    "Sportswear": ["clothing stores"],
    "Formal Wear": ["clothing stores"],
    "Footwear Store": ["shoe stores"],
    "Hair and Beauty Salon": ["hair salon"],
    "Tattoo Shop": ["tattoo"],
    "Electronics Store": ["electronics store"],
    "Cafes and Takeout": ["cafe"],
    "Restaurant": ["restaurant"],
    "Barbers": ["barber"],
    "Book Swap": ["book swap"],
    "Magazine": ["magazine"],
    "1010 Mural": ["1010 mural"],
    "Sculpture": ["sculpture"],
    "Curiosity": ["curiosit"],
    "Fishing Hotspot": ["fishing"],
    "Shooting Range": ["shooting range"],
    "Basketball Hoop": ["basketball"],
    "Golf Course": ["golf"],
    "Mini-Golf Course": ["mini golf"],
    "Pool Table": ["pool"],
    "Arcade Machine": ["arcade"],
    "Thrift Shop": ["thrift"],
    "Souvenir and Swimwear": ["souvenir"],
    "Animal Crackers": ["animal crackers"],
    "Hit 'N' Run VC": ["hit n run"],
}


def api(params):
    query = urllib.parse.urlencode({**params, "format": "json"})
    req = urllib.request.Request(f"{API}?{query}", headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=30, context=SSL_CTX) as resp:
            return json.loads(resp.read().decode("utf-8", "replace"))
    except Exception:
        return None


def search(term, limit=8):
    data = api(
        {
            "action": "query",
            "list": "search",
            "srsearch": term,
            "srlimit": limit,
            "srnamespace": 0,
        }
    )
    if not data or "query" not in data:
        return []
    return [hit["title"] for hit in data["query"]["search"]]


def normalise(title):
    return re.sub(r"[^a-z0-9]+", " ", title.lower()).strip()


def score(category, term, title):
    """How well a title answers the category."""
    t = normalise(title)
    words = [w for w in normalise(category).split() if w not in ("in", "the")]
    hits = sum(1 for w in words if w in t)
    score = hits * 10

    # The wiki marks pages that apply to the sixth game.
    if "gta vi" in t or "gta 6" in t:
        score += 6

    # Prefer the singular or the bare mechanic over a long list.
    if len(t.split()) <= 4:
        score += 3
    if "category" in t:
        score -= 8
    if t in normalise(term):
        score += 8
    if t.startswith(normalise(term)):
        score += 4
    # Disambiguation pages are useless.
    if "disambiguation" in t:
        score -= 20
    return score


def main():
    out = {}
    for category, terms in QUERIES.items():
        candidates = []
        for term in terms:
            for title in search(term):
                if title not in candidates:
                    candidates.append(title)
            time.sleep(0.7)

        ranked = sorted(
            candidates, key=lambda t: score(category, terms[0], t), reverse=True
        )
        best = ranked[0] if ranked else None
        out[category] = {
            "best": best,
            "alternatives": ranked[:5],
            "score": score(category, terms[0], best) if best else 0,
        }
        flag = "ok " if out[category]["score"] >= 10 else "LOW"
        print(f"{flag} {category:26s} -> {best}")
        if out[category]["score"] < 10 and ranked:
            print(f"      alt: {ranked[:4]}")

    path = os.path.join(DATA, "wiki-title-map.json")
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    print(f"\nwrote {path}")


if __name__ == "__main__":
    main()
