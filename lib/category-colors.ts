/** Shared category palette for filter chips and their matching map markers. */
const SEMANTIC_COLORS: Record<string, string> = {
  Activity: "#a78bfa",
  Civic: "#d5dce5",
  Closed: "#9aa7b4",
  Construction: "#f2a65a",
  Demolished: "#e37d75",
  Hotel: "#f06f9b",
  Industrial: "#c79a6b",
  Landmark: "#f2d34f",
  Medical: "#f18aa8",
  Nature: "#6dc68b",
  Office: "#83b6f4",
  Place: "#c2a6f7",
  Residence: "#a9b2bf",
  Restaurant: "#ffa44f",
  Store: "#56d3dc",
  Transport: "#68cf9a",
  Transit: "#66b9f2",
};

const EXTRA_COLOR_BY_CATEGORY: Record<string, string> = {
  Airbase: "#e7b45d",
  Airport: "#68b8f2",
  "Ammu-Nation": "#e16f61",
  Bank: "#55bd9c",
  Bar: "#de7db9",
  Barber: "#5aa9d8",
  Bikeshop: "#cf8d63",
  Blimp: "#aad268",
  "Car wash": "#55c8d0",
  Curiosity: "#ac8de3",
  Dessert: "#ff9f68",
  Drinks: "#8fbc6e",
  Fence: "#d17b5b",
  Ferriswheel: "#d78be8",
  Garage: "#6c99d3",
  "Gas station": "#e3c64d",
  Golf: "#64c09b",
  Gym: "#ef7292",
  Jewelry: "#f5d46a",
  "Liquor store": "#b783d7",
  Marina: "#55cbd8",
  Nightlife: "#ed68ae",
  Pharmacy: "#70bfd2",
  Place: "#c2a6f7",
  Prison: "#a5aeb9",
  Racetrack: "#ef875b",
  Safehouse: "#79d69a",
  "Tattoo shop": "#e07577",
  "Vehicle shop": "#799fe8",
};

/** Returns a stable, high-contrast color even for newly added categories. */
export function categoryColor(category: string): string {
  const semantic = SEMANTIC_COLORS[category];
  if (semantic) return semantic;

  const specific = EXTRA_COLOR_BY_CATEGORY[category];
  if (specific) return specific;

  let hash = 0;
  for (const character of category) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return `hsl(${hash % 360} 78% 65%)`;
}
