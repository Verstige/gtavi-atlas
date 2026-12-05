# Data provenance

Everything in this app is derived from public sources. This file records where
each piece came from, how the sources were reconciled, and where they
disagreed.

## Map tiles

**Source:** `maps.gtadb.org/tiles/6/{tileset}/{z}/{z},{y},{x}.jpg`
(the GTA Database tile server, maintained by gtadb.org contributors)

- Tilesets: `day` (the stylised in-game map), `satellite,1` (photoreal),
  `gtadb,1`.
- The server checks the `Referer` header and serves no CORS headers, so a
  browser cannot call it directly. `scripts/download-map-tiles.py` fetches
  the pyramid with the correct header during the Pages build and the result
  is served as static files.
- **Licence:** CC BY 4.0, attributed in the app footer
  ("Map tiles © GTAdb.org contributors · CC BY 4.0").

## Coordinate system

GTA VI ships a flat in-game world coordinate system in metres, origin at the
state centre, `+x` east and `+y` north.

The tile grid is derived from that world as:

```
worldPixelX = (x + 16384) * 2^zoom / 32768
tileX       = floor(worldPixelX / 256)
```

Leaflet's `CRS.Simple` projects `lng` to `+x` and `lat` to `-y`, scaled by
`2^zoom`, so `lib/geo.ts` maps game metres into CRS units at a factor of
1/128. Leaflet zoom `Z` then equals gtadb tile zoom `Z - 2` with identical
tile indices in both axes.

**Verified, not assumed.** Tiles were sampled across three separate biomes
(dense urban, sparse rural, coastal archipelago) and the rendered terrain was
compared against each landmark's known geography. A tile showing rural roads
where the world says "city" would have proved the math wrong; it did not.

### Per-location detail

The landmark records carry more than a name and a position, and the
builder now keeps all of it:

| Field | Source | Coverage |
|---|---|---|
| In-game address | the record's own address field | 2,139 |
| Real-world address | the record's parallel address field | 1,307 |
| Gameplay flags | the record's type list | 388 enterable, 313 unconfirmed, 103 demolished, 47 closed |

The gameplay flags are the useful ones. `enterable` marks a building the
player can walk into, `demolished` marks one that no longer exists in the
finished game, and `unconfirmed` marks one whose position is not settled.
The map can now filter on the first two, so a player does not drive across
the state to a gas station that was demolished.

### Points of interest

Two sources, merged in `scripts/build-pois.py`.

### 1. gtadb landmark dump — `data/raw-landmarks.json`

5,742 entries, each with an address and in-game coordinates. The `types`
field mixes three conventions, which is why a naive mapping silently drops
most of the dataset:

| Convention | Examples | Treatment |
|---|---|---|
| In-game map icons | `#airport`, `#gas`, `#safehouse` | Preferred category |
| Semantic classes | `retail`, `hotel`, `natural` | Fallback category |
| Bookkeeping | `l4`, `enterable`, `unconfirmed`, `//todo`, `@handle` | Not a category |

The file also contains 3,297 landmarks whose establishment name is unknown
(`?`) but which still have a street address and coordinates. These are kept
under their street name rather than discarded.

### 2. Fandom interactive map — `data/fandom-map.json`

2,037 markers carrying the game's own map POIs with Rockstar's icon
categories (Robberies, Vehicles, Stunts, Collectible Cards, WAiNK Locations,
Gym, Ammu-Nation...) and a county polygon per marker.

This dataset lives in a pixel space of its own. Its transform into gtadb
coordinates was solved by trimmed least squares over name-matched pairs:

```
fandom_x = 2.000092 * gtadb_x - 0.000221 * gtadb_y + 24576.63
fandom_y = -0.000699 * gtadb_x + 2.000022 * gtadb_y + 20477.04
```

A pure 2x scale with no rotation. Median residual **3.3 m**, p90 5.4 m.
Fitting on all 85 pairs instead of trimming the outliers gave a misleading
195 px median — the outliers are a handful of names that exist in both
datasets but refer to different places.

## Regions

Rockstar's six official regions and the in-game five counties are **different
partitions of the same land** and do not map one-to-one:

| County | Rockstar regions |
|---|---|
| Vice-Dale County | Vice City |
| Lummox County | Mount Kalaga National Park |
| Kelly County | Port Gellhorn, Ambrosia |
| Mariana County | Grassrivers, Leonida Keys |
| Leonard County | Vice City, Ambrosia |

Two counties span two regions each, so the split is resolved by distance to
a verified region anchor rather than by name. Anchors are the geocoded
centres of places whose region Rockstar and Mobalytics both state:

| Region | Anchor place | Game coords |
|---|---|---|
| Vice City | Ocean Beach | 1929, 539 |
| Grassrivers | Grassrivers Visitor Center | -2670, -4756 |
| Port Gellhorn | Port Gellhorn | -6350, 2735 |
| Ambrosia | Sugar Mill, Allied Crystal | -3016, 3346 |
| Mount Kalaga National Park | Mount Kalaga | -3430, 6370 |
| Leonida Keys | Key Lento | -2351, -5530 |

### County assignment

`data/district-counties.json` holds the county for each of the 129 map
districts, resolved through the gtadb geocoding API
(`https://api.gtadb.org/geocode?gta=6&address=...`) by
`scripts/fetch-district-counties.py`. 126 of 129 resolved; the remaining three
have no geocoding match and are dropped rather than guessed.

### Known disagreements between sources

- The Fandom map's "LEONIDA KEYS" polygon covers ground the gtadb API calls
  **Mariana County**. The two datasets partition the state differently; the
  gtadb county names are used as the canonical taxonomy here.
- **Capri** is in Kelly County per the geocoding API but inside the Fandom
  "LEONIDA KEYS" polygon. The API wins.
- **Ambrosia County** was cut before launch and does not exist in the shipped
  game. Only the five counties above exist.

## Story data — `data/chapters.json`

Compiled from the game's shipped Story Recap and cross-checked against
PC Gamer, G2A, Red Bull, GameTrek, IGN and the GTA Wiki.

- **Release:** 19 November 2026, PS5 and Xbox Series X|S. No confirmed PC
  date.
- **Structure:** Prologue plus five chapters, 91 mandatory story missions.
  Chapter titles are taken from the in-game chapter cards.
- **Safehouses:** exactly five, one per chapter, none purchasable. Each has
  an unlock mission *and* a mission after which the property is lost, which
  is the strongest chapter-gating signal in the game.
- **Properties:** no purchasable businesses exist at launch. Only garages
  (8 buyable, 4 story-earned, plus quest/collectible/edition rewards).
- **No region locks.** The whole map is drivable from Chapter 1; only fog of
  war gates it.

### Documented source disagreements

These are recorded rather than resolved, because the sources genuinely
disagree:

- **Mission count:** 91 (PC Gamer, G2A, Red Bull, GameTrek, PushSquare) vs
  93 (RadioTimes, adds two optional Billy missions) vs up to 109 (GTABase,
  which folds optionals into "main missions"). The GTA Wiki states 91–94.
  This app uses **91** as the must-complete baseline.
- **Chapter 1 count:** 21 chapter missions (+Prologue = 22) per PC Gamer and
  G2A; 20 per the GTA Wiki navbox; 22 in the wiki article body.
- **Chapter 3 count:** 26 mandatory vs 27 (GamesRadar adds optional Kitty
  Litter Labs content).
- **Chapter 4 mission set:** two published 25-item lists. PC Gamer and G2A
  include "Power Play" and "Team Building"; the current wiki and GameTrek
  list "Pool Day" and "Blood Sweat and Gear" instead.
- **Mission title vs map label:** a mission's title is not always its map
  label. Chapter 3's "Clonin' Keys, Makin' Gs" appears on the map as
  "Steal the Zorrusso for Randy".

The GTA Wiki Fandom mirror is a stale snapshot with Chapters 4 and 5 as
stubs; `gta.wiki` is the live mirror.

## Reference cards

Tapping a marker opens a card that explains what the place is. The
explanation comes from three sources, used in order of how specific they
are:

1. The **community map's own marker description**, where it has one. Only
   28 of its 2,037 markers carry text, but that text is the most useful
   kind: "In the corner of Surfside Dr and Nautilus Ln behind the
   Crastenburg Key Lento Resort". These are stored on the POI itself.
2. The **NiaDB place index**, which carries a written line about 149 named
   businesses, such as "A strip club in Downtown Vice City. Its card set
   pictures \"dancers from NINE1NINE in Downtown.\"". 84 of the app's
   locations match one.
3. The **GTA Wiki**, for the mechanic behind a category. Its pages are
   read through the MediaWiki API at `gta.wiki`, which is the live mirror
   and is reachable, unlike the Cloudflare-gated Fandom one.

### Wiki page selection

Page titles were not guessed. Every candidate is fetched and scored on its
actual content, because the wiki names pages inconsistently and many
candidates are redirects to titles that do not exist. A page is only
accepted when it carries usable prose.

| | Count |
|---|---|
| Categories attempted | 83 |
| Cards with usable prose or rows | 56 |
| Cards specific to GTA VI | 46 |

### Problems found and how they were handled

- The wiki abbreviates game names as templates, so `{{VI}}` and `{{S}}`.
  Stripping templates outright left broken sentences like "appearing in
  and". The abbreviations are expanded to their full names first.
- Image links carry a caption after the size hints, which reads as a
  stray fragment once the markup is removed. Image links are dropped.
- A table cell can carry attributes before its value, written as
  `|rowspan="3"|Value`. Reading the cell naively produced rows beginning
  with `rowspan="3"`, which are filtered out.
- Several wiki pages are franchise-wide rather than GTA VI specific.
  "Collectibles" lists GTA 2 tokens, and "Car Wash" lists locations from
  every game. Showing those next to a GTA VI marker would be worse than
  showing nothing, so a page's table is only used when the page is about
  the sixth game and no row names another title.

### Safe codes

32 safe codes, from the NiaDB safe code index. Twelve belong to a gang's
operation and name the owner: Kolt & Associates, San4San, M7, La Polilla
Negra, The Guardia Brothers and The Final Chapter. The rest are general
safes scattered across the state.

## Player data

None. Career progress, mission completion, visited locations, notes and
wallet figures are entered by the player and stored only in the device's
`localStorage` under `leonida-atlas-progress`. There is no account, no
server and no sync.

This is a deliberate constraint rather than a missing feature. GTA VI Online
has no public API, PlayStation's API exposes no game save data, and console
save files are not readable without modified hardware. A "connected account"
that claimed to read your character or your inventory would be reading
something the game does not expose. The wallet therefore shows what the
player tells it, and nothing pretends to be live data.

## The wallet

The wallet mirrors the three balances the game actually keeps, because they
behave differently and merging them hides the distinction:

| Balance | In the game | Rule |
|---|---|---|
| Cash on hand | Pocket cash | $20,000 per character. Lost when wasted or busted. |
| BuckMe Checking | The bank balance | Deposited at an ATM. Hard cap, raised only by the story. |
| Family Savings | BuckMe's second account | Moved in with Buck Yourself. Never comes back out. |

### Checking tiers

| Tier | Approved | Limit | Perk |
|---|---|---|---|
| Standard | Chapter 1 | $15,000 | None |
| Silver | Chapter 2 | $100,000 | 20% off all RydeMe journeys |
| Gold | Chapter 3 | $500,000 | 20% off garage purchases |
| Black (Premium) | Chapter 4 | $2,000,000 | 10% off liveries |

The tier is derived from the furthest chapter the player has reached, since
the story approves each tier automatically. A new account opens with a $100
welcome deposit.

### Family Savings

A fixed ladder of five goals. The account refuses a transfer that would
push it past the current goal, and money in it never comes back out.

| Goal | Name | Interest |
|---|---|---|
| $5,000 | Buckin' Broke | $2,000 |
| $100,000 | Bucked Dry | Not documented |
| $500,000 | Not documented | Not documented |
| $1,000,000 | Buckin' Set | Not documented |
| $2,000,000 | Rich as Buck | Not documented |

Meeting all five gives the title "Buckin' Max".

Sources: GamesRadar+, KeenGamer's BuckMe guide, and NiaDB's BuckMe page.
Only the first goal's interest payout is documented, so the others are
shown as unknown rather than guessed.

### Sharing

The share button renders the wallet readout to a canvas and hands the PNG
to the native share sheet, falling back to plain text and then to a
download. The card carries the cash, the Checking balance, Family Savings,
the career percentage, the current chapter and the tier, so a shared image
is a snapshot of progress rather than a bare number.

The typeface is a system stack rather than Rockstar's Pricedown, which is
proprietary. The condensed proportions are approximated with a horizontal
scale.

## Regenerating

```bash
python3 scripts/fetch-district-counties.py   # refresh district -> county
python3 scripts/build-pois.py                 # rebuild data/pois.json
python3 scripts/download-map-tiles.py         # refresh the tile pyramid
```
