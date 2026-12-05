# Leonida Atlas

An unofficial, phone-friendly GTA VI companion map. Browse the community map, filter mapped places by region and category, choose a story chapter, track missions and locations, and keep a manual career percentage and a BuckMe wallet.

The money readout in the top right of the map sits where the game puts it: green pocket cash beside a wallet, purple BuckMe beside a b. The **Share** button renders that readout to an image and hands it to the phone's share sheet, so you can post where you are in the game.

The bottom sheet can be dragged down to collapse it and reveal the whole map, and swiped up to bring the filters back.

Tapping any marker opens a card explaining what it is. The explanation comes from the GTA Wiki, so a Stunt Jump tells you how stunt jumps work and a Bank tells you how robberies work. Locations also carry their in-game street address, the Florida address they are modelled on, and whether they can be entered, were demolished, or are unconfirmed.

The **Collect** tab holds the checklist of things worth finding, the garages you have bought and the safehouses you hold, and a distance tool that measures the straight-line distance and bearing between any two places on the map.

Progress is stored only in this browser on this device. The app does not connect to Rockstar, PlayStation Network, or a game save, and it does not read a character or online account.

## Install on a phone

Open the Pages link in Safari on iPhone, tap **Share → Add to Home Screen**. On Android, open the link in Chrome and choose **Install app** or **Add to Home screen**. The app shell and map tiles you have opened are cached for offline use.

## Safe codes

32 safe codes are attached to the locations they belong to, so tapping a
safe shows its code without leaving the map. Twelve of them name the gang
whose operation the safe belongs to: Kolt & Associates, San4San, M7, La
Polilla Negra, The Guardia Brothers, The Final Chapter and Kingfishers.

## The wallet

Three balances, because the game keeps three and they behave differently:

- **Cash on hand** — pocket cash, capped at $20,000 per character, and lost when you get wasted or busted.
- **BuckMe Checking** — the bank balance you deposit at an ATM. The story raises the limit for you: Standard $15,000 in Chapter 1, Silver $100,000 in Chapter 2, Gold $500,000 in Chapter 3, Black $2,000,000 in Chapter 4. The card in the app shows the tier you have reached and the perk that comes with it.
- **Family Savings** — BuckMe's second account. Money moves in with Buck Yourself and never comes back out. It works toward a fixed ladder of five goals and pays interest when you hit one.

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
