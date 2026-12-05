# Leonida Atlas

An unofficial, phone-friendly GTA VI companion map. Browse the community map, filter mapped places by region and category, choose a story chapter, track missions and locations, and keep a manual career percentage and in-game cash balance.

Progress is stored only in this browser on this device. The app does not connect to Rockstar, PlayStation Network, or a game save, and it does not read a character or online account.

## Install on a phone

Open the Pages link in Safari on iPhone, tap **Share → Add to Home Screen**. On Android, open the link in Chrome and choose **Install app** or **Add to Home screen**. The app shell and map tiles you have opened are cached for offline use.

## Run locally

```sh
npm ci
python3 scripts/fetch-district-counties.py   # refresh district -> county
python3 scripts/build-pois.py                 # rebuild data/pois.json
python3 scripts/download-map-tiles.py         # refresh the tile pyramid
npm run dev
```

The tile download is ~180 MB across three layers. It only needs to run once
per machine; the app then serves the pack statically.

The production GitHub Pages build uses `npm run build:pages`. Its workflow downloads the static map tile pack before exporting the site.

## Data

`data/PROVENANCE.md` records every source, how the two POI datasets were
reconciled, and where they disagree. The map carries 4,152 locations: named
establishments from the GTAdb landmark database plus the game's own map POIs
(robberies, stunt jumps, collectibles, WAiNK locations) from the Fandom
community map.

## Credits and scope

Map tiles and landmark data are from GTAdb.org and its contributors, licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Map extents and story references use community-maintained GTA VI guides, including the Fandom community map. Locations and chapter visibility are guide data, not an official Rockstar product.

Grand Theft Auto and Rockstar Games are trademarks of their respective owners. Leonida Atlas is an independent fan project and is not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.
