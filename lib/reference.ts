/**
 * Reference cards for the map's categories.
 *
 * When a player taps a marker they want to know what the thing is and how
 * it works, not just its name. The information comes from three sources:
 *
 * - The **GTA Wiki** for the explanation of a mechanic (Robberies, Unique
 *   Stunt Jumps) and for list pages that keep their data in tables
 *   (Safehouses in GTA VI).
 * - **NiaDB** for a written line about a specific business.
 * - The **community map** for instructions on individual markers.
 *
 * A category can have several of these. The card shows the most specific
 * thing available: the marker's own description first, then the place
 * entry, then the category explanation.
 */

import wikiReferenceRaw from "@/data/wiki-reference.json";
import meowdbRaw from "@/data/meowdb-places.json";
import type { CategoryReference } from "./types";

type WikiCard = {
  category: string;
  wikiPage?: string;
  prose?: string;
  rows?: string[];
  wikiUrl?: string;
  viRelevant?: boolean;
  weak?: boolean;
};

const wikiCards = wikiReferenceRaw as unknown as Record<string, WikiCard>;

type MeowPlace = {
  name: string;
  description: string;
  url: string;
};

const meowdb = meowdbRaw as unknown as {
  places: Record<string, MeowPlace>;
  safeCodes: { name: string; owner: string; code: string; url: string }[];
};

/** Reference cards by category name. */
export const CATEGORY_REFERENCES: Record<string, CategoryReference> = (() => {
  const out: Record<string, CategoryReference> = {};

  for (const [category, card] of Object.entries(wikiCards)) {
    if (!card || card.weak) continue;

    // The prose is cleaned of leftover markup before it is used.
    const paragraphs = usableParagraphs(card.prose || "");
    const prose = paragraphs.join("\n\n");
    const rows = (card.rows || [])
      .map((row) => cleanParagraph(row))
      .filter((row) => row.length > 3);
    if (!prose && !rows.length) continue;

    out[category] = {
      category,
      prose: prose || undefined,
      rows: rows.length ? rows : undefined,
      wikiPage: card.wikiPage,
      wikiUrl: card.wikiUrl,
      viRelevant: card.viRelevant,
      summary: summarise(prose, rows),
    };
  }

  return out;
})();

/**
 * Clean a paragraph of leftover wiki markup.
 *
 * A few wiki pages carry image captions in a form the fetcher cannot
 * fully separate from the text, which leaves fragments such as
 * "account.]]". These are removed here rather than in the fetcher, so the
 * app never renders markup whatever the source looks like.
 */
function cleanParagraph(text: string): string {
  let out = text;

  // Any bracket pair that survived the fetcher.
  out = out.replace(/\[\[[^\]]*\]\]/g, " ");
  out = out.replace(/\]\]/g, " ");
  out = out.replace(/\[\[/g, " ");

  // Image size hints such as "thumb|300px".
  out = out.replace(/\b(?:thumb|frameless|\d+px)\b\|?/gi, " ");
  out = out.replace(/\|\s*(?:thumb|frameless)/gi, " ");

  // A pipe that is left over from a table cell or link.
  out = out.replace(/\s*\|\s*/g, " ");

  // An abbreviation the fetcher does not know becomes an empty string,
  // which leaves a stray comma behind. Clean those up.
  out = out.replace(/\s*,\s*,\s*/g, ", ");
  out = out.replace(/\(\s*,\s*\)/g, "");
  out = out.replace(/\s+([,.;:])/g, "$1");

  // Collapse the whitespace this leaves behind.
  out = out.replace(/[ \t]+/g, " ").replace(/\s{2,}/g, " ").trim();

  // Strip any dangling bracket or pipe.
  out = out.replace(/[\]\|]+$/, "").trim();

  // An image caption can leave a short fragment at the front of the
  // paragraph, such as "in GTA IV." before the real sentence starts.
  const sentences = out.match(/[^.!?]+[.!?]+(\s|$)/g);
  if (sentences && sentences.length > 1) {
    const first = sentences[0].trim();
    const startsLower = /^[a-z]/.test(first);
    if (startsLower && first.length < 60) {
      out = sentences.slice(1).join("").trim();
    }
  }

  return out;
}

/**
 * Remove the paragraphs that are caption fragments rather than prose.
 */
function usableParagraphs(prose: string): string[] {
  return prose
    .split("\n\n")
    .map((block) => cleanParagraph(block))
    .filter((block) => {
      if (block.length < 60) return false;
      // A fragment ends mid-sentence or is mostly capitalised words that
      // were a caption.
      if ([":", ",", "-"].some((mark) => block.endsWith(mark))) return false;
      return true;
    });
}

/**
 * Pull a one-line summary out of the prose.
 *
 * The wiki opens most pages with a summary sentence, which is the part
 * that reads well as a card subtitle.
 */
function summarise(prose: string, rows: string[]): string | undefined {
  if (!prose) {
    if (rows.length) {
      return `${rows.length} listed in the game's own reference.`;
    }
    return undefined;
  }

  const first = prose.split("\n\n")[0]?.trim();
  if (!first) return undefined;

  // Cut at the first sentence boundary that still leaves a full thought.
  const sentence = first.match(/^(.{40,240}?[.!?])(\s|$)/);
  let text = sentence ? sentence[1] : first;

  // The wiki writes about the whole franchise on many pages, so a summary
  // that never mentions the sixth game is worth flagging as generic.
  if (text.length > 260) {
    text = `${text.slice(0, 257).trimEnd()}...`;
  }
  return text;
}

/**
 * Find the reference card for a category, falling back to a near match so
 * that "Bank" still finds "Banks in GTA VI" and similar.
 */
export function referenceFor(category: string): CategoryReference | null {
  if (!category) return null;
  const direct = CATEGORY_REFERENCES[category];
  if (direct) return direct;

  const needle = category.toLowerCase();
  const key = Object.keys(CATEGORY_REFERENCES).find(
    (name) =>
      name.toLowerCase() === needle ||
      name.toLowerCase().startsWith(`${needle} `) ||
      name.toLowerCase().endsWith(` ${needle}`),
  );
  return key ? CATEGORY_REFERENCES[key] : null;
}

/** Place descriptions keyed by normalised name, for matching POIs. */
export const PLACE_DESCRIPTIONS: Map<string, MeowPlace> = (() => {
  const out = new Map<string, MeowPlace>();
  for (const [name, entry] of Object.entries(meowdb.places || {})) {
    out.set(normalise(name), entry);
  }
  return out;
})();

/** Safe codes keyed by normalised place name. */
export const SAFE_CODES: Map<string, { code: string; owner: string; url: string }[]> =
  (() => {
    const out = new Map<string, { code: string; owner: string; url: string }[]>();
    for (const entry of meowdb.safeCodes || []) {
      const key = normalise(entry.name);
      const list = out.get(key) || [];
      list.push({ code: entry.code, owner: entry.owner, url: entry.url });
      out.set(key, list);
    }
    return out;
  })();

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Count of categories that have a reference card. */
export const REFERENCE_COUNT = Object.keys(CATEGORY_REFERENCES).length;
