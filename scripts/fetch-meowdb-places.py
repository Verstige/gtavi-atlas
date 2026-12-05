#!/usr/bin/env python3
"""Fetch place descriptions and safe codes from NiaDB.

NiaDB (meowdb.com) publishes a GTA VI database. Its pages embed JSON-LD
with a written description for every named business, which is exactly the
kind of prose a reference card wants: a sentence that says what the place
is and why it matters, rather than a bare category label.

The site asks for no more than one request every ten seconds, so the
fetcher paces itself and only pulls the pages it needs.

Usage:
    python3 scripts/fetch-meowdb-places.py            # writes data/meowdb-places.json
    python3 scripts/fetch-meowdb-places.py --codes    # also fetch safe codes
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
BASE = "https://meowdb.com"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"

# The site asks for one request every ten seconds.
REQUEST_GAP = 11.0

JSON_LD = re.compile(
    r'<script type="application/ld\+json">(.*?)</script>', re.S
)


def fetch(url):
    """GET a page, pacing requests to respect the site's rules."""
    time.sleep(REQUEST_GAP)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=45, context=SSL_CTX) as resp:
        return resp.read().decode("utf-8", "replace")


def clean(text):
    text = re.sub(r"<[^>]+>", " ", text or "")
    text = (
        text.replace("&#x27;", "'")
        .replace("&quot;", '"')
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&nbsp;", " ")
    )
    return re.sub(r"\s+", " ", text).strip()


def strip_cell(cell):
    """Flatten a table cell, keeping the owner line as a suffix."""
    cell = re.sub(r"<small[^>]*>(.*?)</small>", r" \1 ", cell, flags=re.S)
    return clean(cell)


def fetch_places():
    """The places page carries a JSON-LD list of described businesses."""
    html = fetch(f"{BASE}/gta6/places")
    match = JSON_LD.search(html)
    if not match:
        raise SystemExit("no JSON-LD found on the places page")

    payload = json.loads(match.group(1))
    items = payload.get("itemListElement", [])
    out = {}
    for entry in items:
        item = entry.get("item", {})
        name = (item.get("name") or "").strip()
        description = clean(item.get("description"))
        url = item.get("url") or ""
        if not name or not description:
            continue
        out[name] = {
            "name": name,
            "description": description,
            "url": url,
        }
    return out


def fetch_safe_codes():
    """Safe codes live on their own page as a table of place, code, link."""
    html = fetch(f"{BASE}/gta6/safe-codes")

    codes = {}
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S):
        cells = re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row, re.S)
        if len(cells) < 2:
            continue

        raw_place = cells[0]
        found = re.findall(r"<code[^>]*>(\d{3,6})</code>", cells[1])
        if not found:
            continue

        # The owner is rendered in a smaller element under the place name.
        owner = ""
        owner_match = re.search(r"<small[^>]*>(.*?)</small>", raw_place, re.S)
        if owner_match:
            owner = clean(owner_match.group(1))
            raw_place = re.sub(r"<small[^>]*>.*?</small>", " ", raw_place, flags=re.S)

        place = clean(raw_place)
        if place.lower() in ("place", "location", "name", "business"):
            continue

        href = ""
        link = re.search(r'href="(/gta6/safe-codes/[^"]+)"', raw_place)
        if link:
            href = f"{BASE}{link.group(1)}"

        for code in found:
            codes[(place, code)] = {
                "name": place,
                "owner": owner,
                "code": code,
                "url": href,
            }

    return sorted(codes.values(), key=lambda c: (c["owner"], c["name"], c["code"]))


def main():
    want_codes = "--codes" in sys.argv
    out_path = os.path.join(DATA, "meowdb-places.json")

    result = {"places": {}, "safeCodes": []}
    if os.path.exists(out_path):
        with open(out_path, encoding="utf-8") as fh:
            result = json.load(fh)

    places = fetch_places()
    result["places"] = places
    print(f"places with descriptions: {len(places)}")

    if want_codes:
        codes = fetch_safe_codes()
        result["safeCodes"] = codes
        print(f"safe codes: {len(codes)}")
        for entry in codes[:12]:
            print(f"   {entry['name']}: {entry['code']}")

    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=1)
    print(f"\nwrote {out_path}")


if __name__ == "__main__":
    main()
