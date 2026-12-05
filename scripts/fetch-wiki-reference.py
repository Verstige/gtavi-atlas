#!/usr/bin/env python3
"""Fetch gameplay reference prose from the GTA Wiki for the POI categories.

The reference cards the app shows when a marker is selected need to explain
what an activity actually is and how it works. That prose lives on the GTA
Wiki, which is reachable through its MediaWiki API at gta.wiki.

The wiki names its pages inconsistently and many candidates are redirects to
titles that do not exist, so every candidate is fetched and scored on its
actual content rather than trusted. A candidate is only accepted when the
page exists, carries real prose, and refers to the sixth game.

Two kinds of page are useful:

- A **mechanic page** describes the activity as a whole (Robberies, Unique
  Stunt Jumps, Collectible Card Sets).
- A **place page** describes one business (Pay 'n' Spray, Mod Garages).

Usage:
    python3 scripts/fetch-wiki-reference.py            # writes data/wiki-reference.json
    python3 scripts/fetch-wiki-reference.py --report   # print a report only
"""

import json
import os
import re
import ssl
import sys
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

# Category -> candidate wiki pages, best first. The first candidate that
# fetches and validates wins.
CANDIDATES = {
    "Robberies": ["Robberies", "Robbery", "Heists"],
    "Collectible Cards": ["Collectible Card Sets", "Collectible Cards", "Collectibles"],
    "Stunt Jumps": ["Unique Stunt Jumps", "Stunt Jumps"],
    "Base Jumps": ["Base Jumps"],
    "Knife Flight": ["Knife Flight"],
    "Under the Bridge": ["Under the Bridge"],
    "Nine1Nine": ["Nine1Nine"],
    "Jack of Hearts": ["Jack of Hearts"],
    "Delights": ["Delights"],
    "Hurricane Secret Mission": ["Hurricane Secret Mission", "Hurricane"],
    "Hidden Weapons": ["Hidden Weapons"],
    "Kitty Litter Lab": ["Kitty Litter Lab", "Kitty Litter"],
    "Safehouses in GTA VI": ["Safehouses in GTA VI"],
    "Collectibles": ["Collectibles"],
    "Activities": ["Activities", "Activities in GTA VI"],
    "Racing Introduction": ["Racing Introduction"],
    "Racing Challenge": ["Racing Challenge"],
    "Thrillbilly Mud Club": ["Thrillbilly Mud Club"],
    "Hamlet Boone Speedway": ["Boone Speedway", "Hamlet Boone Speedway"],
    "Ambrosia Raceway": ["Ambrosia Raceway Park", "Ambrosia Raceway"],
    "Gellhorn Raceway": ["Gellhorn International Raceway", "Gellhorn Raceway"],
    "Top Fun Drones": ["Top Fun Drone Races", "Top Fun Drones"],
    "Kingfishers": ["Kingfishers"],
    "Kolt and Associates": ["Kolt & Associates", "Kolt and Associates"],
    "M7": ["M7"],
    "La Polilla Negra": ["La Polilla Negra"],
    "Final Chapter": ["Final Chapter MC", "Final Chapter"],
    "San4San": ["San4San"],
    "The Guardia Brothers": ["Guardia Brothers", "The Guardia Brothers"],
    "Criminals": ["Street Criminals", "Criminals"],
    "Ammu-Nation": ["Ammu-Nation", "Ammu-Nation (3D Universe)"],
    "Pay 'N' Spray": ["Pay 'n' Spray"],
    "Mod Shop": ["Mod Garages", "Mod Shop"],
    "Gas Station": ["Filling Stations", "Gas Station", "Gas Stations in GTA VI"],
    "Bank": ["Banks", "Bank"],
    "Big Bank": ["Big Bank Job!", "Big Bank", "Big Bank Robbery"],
    "ATM": ["Automated Teller Machine", "ATMs", "ATM"],
    "Gym": ["Gyms", "Gym"],
    "Club": ["Strip Club", "Club"],
    "Car Wash": ["Car Wash"],
    "Electric Charger": ["Electric Chargers", "Electric Charger"],
    "Bus Stop": ["Bus Stops", "Bus"],
    "Train Station": ["Train Stations", "Train Station"],
    "Ferry Terminal": ["Ferry", "Ferry Terminal"],
    "Rental Vehicle": ["Rental Shuttle Bus", "Rent-a-Car"],
    "Purchasable Garage": ["Garages in GTA VI", "Safehouses in GTA VI"],
    "Garage": ["Garages in GTA VI", "Vehicle Modifications"],
    "Standout Vehicle": ["Personal Vehicles", "Standout Vehicles"],
    "Pawn Shop": ["Pawn Shop", "Pawn Shops"],
    "Low-End Jewelry Store": ["Jewelry Store Clerk", "Jewelry Stores"],
    "High-End Jewelry Store": ["Jewelry Store Clerk", "Jewelry Stores"],
    "Payday Loans": ["Payday Loans"],
    "Safe": ["Safehouses in GTA VI"],
    "Fast Food": ["Fast Food Restaurants", "Fast Food"],
    "Liquor Store": ["Local Liquor Store", "Liquor Stores"],
    "Convenience Store": ["Convenience Stores", "Convenience Store"],
    "Bar": ["Bar", "Bars"],
    "Casual & Street Style": ["Clothing in GTA VI", "Clothing Stores"],
    "Sportswear": ["Clothing in GTA VI", "Clothing Stores"],
    "Formal Wear": ["Clothing in GTA VI", "Clothing Stores"],
    "Footwear Store": ["Shoe Stores", "Clothing in GTA VI"],
    "Hair and Beauty Salon": ["Hair Salons", "Hair Salon"],
    "Tattoo Shop": ["Tattoo", "Tattoo Shops"],
    "Electronics Store": ["Electronics Stores", "Electronic"],
    "Cafes and Takeout": ["Cafés", "Cafes", "Restaurant"],
    "Restaurant": ["Restaurant", "Restaurants"],
    "Barbers": ["Barbers", "Barber"],
    "Book Swap": ["Book Swaps", "Book Swap"],
    "Magazine": ["Magazines", "Magazine"],
    "1010 Mural": ["1010 Murals", "1010"],
    "Sculpture": ["Sculptures", "Sculpture"],
    "Curiosity": ["Curiosities", "Curiosity"],
    "Fishing Hotspot": ["Fishing", "Fishing Spots"],
    "Shooting Range": ["Shooting Ranges", "Shooting Range"],
    "Basketball Hoop": ["Basketball", "Basketball Hoops"],
    "Golf Course": ["Golf", "Golf Courses"],
    "Mini-Golf Course": ["Mini Golf", "Mini-Golf Courses"],
    "Pool Table": ["Pool", "Pool Tables"],
    "Arcade Machine": ["Arcades", "Arcade Machines"],
    "Thrift Shop": ["Clothing in GTA VI", "Thrift Shops"],
    "Souvenir and Swimwear": ["Clothing in GTA VI", "Souvenir Shops"],
    "Animal Crackers": ["Animal Crackers"],
    "Hit 'N' Run VC": ["Hit 'n' Run VC"],
}

# Markup that never renders as prose.
DROP_TEMPLATES = re.compile(r"\{\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}\}", re.S)
DROP_COMMENTS = re.compile(r"<!--.*?-->", re.S)
DROP_TAGS = re.compile(r"<[^>]+>")
DROP_REF = re.compile(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", re.S)
TEMPLATE_LINK = re.compile(r"\[\[[^\]|]*\|([^\]]+)\]\]")
PLAIN_LINK = re.compile(r"\[\[([^\]]+)\]\]")
BOLD_ITALIC = re.compile(r"'{2,5}")
HEADING = re.compile(r"^=+\s*(.*?)\s*=+$", re.M)
LIST_MARK = re.compile(r"^[*#:;]+\s*", re.M)

# The wiki abbreviates game names with templates. Stripping them outright
# leaves broken sentences like "appearing in and", so they are expanded to
# their full names before the rest of the markup is removed.
ABBREVIATIONS = {
    "VI": "GTA VI",
    "V": "GTA V",
    "IV": "GTA IV",
    "III": "GTA III",
    "II": "GTA II",
    "SA": "GTA San Andreas",
    "VC": "GTA Vice City",
    "CT": "GTA Vice City Stories",
    "3D": "3D Universe",
    "HD": "HD Universe",
    "2D": "2D Universe",
    "CW": "GTA Vice City",
    "VO": "GTA Vice City Stories",
    "CT": "GTA Vice City Stories",
    "O": "GTA Online",
    "S": "series",
    "W": "GTA World",
}

# Words that mark a page as being about the sixth game.
VI_MARKERS = (
    "gta vi",
    "grand theft auto vi",
    "leonida",
    "vice city",
    "lucia",
    "jason",
    "game=vi",
)


def fetch(title):
    """Return raw wikitext for a page, or None when it does not exist."""
    query = urllib.parse.urlencode(
        {
            "action": "parse",
            "page": title,
            "prop": "wikitext",
            "format": "json",
            "redirects": "1",
        }
    )
    req = urllib.request.Request(f"{API}?{query}", headers={"User-Agent": UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=40, context=SSL_CTX) as resp:
                payload = json.loads(resp.read().decode("utf-8", "replace"))
        except Exception:
            time.sleep(1.5 * (attempt + 1))
            continue
        if "parse" in payload:
            return payload["parse"]["wikitext"]["*"]
        # missingtitle is a real answer, not a transient failure.
        return None
    return None


def expand_abbreviations(text):
    """Replace the wiki's game-name templates with readable names.

    Only the bare, argument-free forms are expanded. Anything with named
    parameters is left for the general template stripper.
    """
    for short, full in ABBREVIATIONS.items():
        text = re.sub(r"\{\{" + re.escape(short) + r"\}\}", full, text)
    # The non-breaking dash marks the description after a list entry.
    text = re.sub(r"\{\{nd\}\}", " \u2014 ", text)
    return text


def extract_tables(wikitext):
    """Pull list data out of wiki tables.

    Pages like Safehouses in GTA VI are little more than a table. The
    prose extractor throws those away, so the rows are read separately and
    turned into lines of the form "Name — location, unlocked by mission".

    A cell can carry attributes before its value, written as
    `|rowspan="3"|Value`, so the attribute is separated from the content
    rather than being shown to the reader.
    """
    lines = []
    for table in re.findall(r"\{\|.*?\n\|\}", wikitext, re.S):
        # Split into rows on the row separator.
        for row in table.split("\n|-")[1:]:
            cells = []
            for line in row.split("\n"):
                if not line.startswith("|"):
                    continue
                # The first field after the pipe may be attributes rather
                # than content, so each field is checked on its own.
                values = []
                for part in line.split("|")[1:]:
                    part = part.strip()
                    if not part:
                        continue
                    if re.fullmatch(r'[a-z-]+="[^"]*"', part):
                        continue
                    values.append(part)
                cells.append(" ".join(values))

            if len(cells) < 2:
                continue
            # Drop image cells and any cell that is only markup.
            cleaned = []
            for cell in cells:
                if cell.startswith("[[File:") or cell.startswith("[[Image:"):
                    continue
                value = re.sub(r"\{\{[^{}]*\}\}", " ", cell)
                value = TEMPLATE_LINK.sub(r"\1", value)
                value = PLAIN_LINK.sub(r"\1", value)
                value = DROP_TAGS.sub(" ", value)
                value = BOLD_ITALIC.sub("", value)
                value = re.sub(r"\s+", " ", value).strip(" |")
                if value and value not in cleaned:
                    cleaned.append(value)
            if len(cleaned) >= 2:
                lines.append(" — ".join(cleaned[:4]))
    return lines


def to_prose(wikitext):
    """Reduce wikitext to readable paragraphs.

    Infoboxes and templates are stripped first because they render to
    metadata rather than explanation. Links are flattened to their display
    text and the result is cut down to whole sentences.
    """
    text = expand_abbreviations(wikitext)

    for _ in range(8):
        new = DROP_TEMPLATES.sub(" ", text)
        if new == text:
            break
        text = new

    text = DROP_COMMENTS.sub(" ", text)
    text = DROP_REF.sub(" ", text)

    # Image links carry a caption after the size hints, which reads as a
    # stray fragment once the markup is gone. Drop the whole link.
    text = re.sub(r"\[\[(?:File|Image):[^\]]*\]\]", " ", text)

    text = HEADING.sub("\n\n", text)
    text = TEMPLATE_LINK.sub(r"\1", text)
    text = PLAIN_LINK.sub(r"\1", text)
    text = DROP_TAGS.sub(" ", text)
    text = BOLD_ITALIC.sub("", text)
    text = LIST_MARK.sub("", text)
    text = text.replace("&amp;", "&").replace("&nbsp;", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)

    paragraphs = []
    for block in text.split("\n\n"):
        block = block.strip()
        if len(block) < 90:
            continue
        # A leftover image caption is short and ends without a full stop.
        if "|" in block[:40] and not block.endswith((".", "!", "?")):
            continue
        if block.startswith(("|", "{", "}", "*", "#", ":")):
            continue
        # A paragraph that is mostly table markup is not prose.
        if block.count("|") > block.count(" ") / 12:
            continue
        paragraphs.append(block)

    return "\n\n".join(paragraphs).strip()


def is_vi_relevant(wikitext, prose):
    """Whether the page actually talks about the sixth game."""
    haystack = (wikitext or "")[:6000].lower() + " " + prose[:2000].lower()
    return any(marker in haystack for marker in VI_MARKERS)


def score_page(title, wikitext, prose, rows):
    """How good a candidate is for the category card."""
    if not prose and not rows:
        return -1
    score = min(40, len(prose) // 120)
    # A list page is useful even when its prose is thin.
    score += min(30, len(rows) * 2)
    vi = is_vi_relevant(wikitext, prose)
    if vi:
        score += 45
    else:
        # A mechanic page that only describes older games is still useful
        # but should not outrank one that is specific to GTA VI.
        score -= 12
    title_words = re.sub(r"[^a-z0-9]+", " ", title.lower()).split()
    if len(title_words) <= 5:
        score += 6
    if "disambig" in title.lower():
        score -= 60
    return score


def rows_are_usable(rows, wikitext):
    """Whether a page's table rows belong in a GTA VI reference card.

    The wiki's franchise-wide pages, such as Collectibles, list entries
    from every game. Showing GTA 2 tokens next to a GTA VI marker would be
    worse than showing nothing, so those rows are dropped.
    """
    if not rows:
        return False
    if not is_vi_relevant(wikitext, ""):
        return False

    # Rows that name another game are not about this one.
    for row in rows:
        if re.search(
            r"GTA (2|3|4|II|III|IV)\b|San Andreas|Vice City Stories|GTA Online|"
            r"HD Universe|3D Universe",
            row,
        ):
            return False
    return True


def main():
    report_only = "--report" in sys.argv
    out_path = os.path.join(DATA, "wiki-reference.json")
    result = {}
    if os.path.exists(out_path):
        with open(out_path, encoding="utf-8") as fh:
            result = json.load(fh)

    failures = []
    for category, candidates in CANDIDATES.items():
        existing = result.get(category)
        if existing and existing.get("prose") and not existing.get("weak"):
            print(f"  cached  {category}")
            continue

        best = None
        for title in candidates:
            wikitext = fetch(title)
            if wikitext is None:
                continue
            prose = to_prose(wikitext)
            rows = extract_tables(wikitext)
            value = score_page(title, wikitext, prose, rows)
            if value > 0 and (best is None or value > best[0]):
                best = (value, title, prose, rows, wikitext)
            if best and value >= 80:
                break
            time.sleep(0.9)

        if best is None:
            print(f"  MISSING {category}")
            failures.append(category)
            result[category] = {
                "category": category,
                "wikiPage": "",
                "prose": "",
                "weak": True,
                "error": "no candidate page with usable prose",
            }
            continue

        _, title, prose, rows, wikitext = best
        # A page's table is only useful when the page is about this game.
        if not rows_are_usable(rows, wikitext):
            rows = []
        result[category] = {
            "category": category,
            "wikiPage": title,
            "prose": prose,
            "rows": rows[:40],
            "wikiUrl": "https://gta.wiki/wiki/"
            + urllib.parse.quote(title.replace(" ", "_")),
            "viRelevant": is_vi_relevant(wikitext, prose),
            "chars": len(prose),
        }
        flag = "ok " if result[category]["viRelevant"] else "GEN"
        note = f" +{len(rows)} rows" if rows else ""
        print(f"  {flag} {category:26s} {len(prose):6d} chars{note} <- {title}")
        time.sleep(0.9)

    if not report_only:
        with open(out_path, "w", encoding="utf-8") as fh:
            json.dump(result, fh, ensure_ascii=False, indent=1)

    usable = sum(1 for v in result.values() if v.get("prose") and not v.get("weak"))
    vi = sum(1 for v in result.values() if v.get("viRelevant"))
    print(f"\nusable cards: {usable}/{len(result)}   (GTA VI specific: {vi})")
    if failures:
        print(f"no prose for: {', '.join(failures)}")


if __name__ == "__main__":
    main()
