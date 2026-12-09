import type PlacesData from './psgc-places.json';

/**
 * Every city and municipality in the Philippines, with its province and
 * region — the PSA's PSGC list, bundled so the picker works offline.
 * Rebuilt by `scripts/make-places.mjs` when a new quarter is published.
 */
export type Place = {
  /** The 10-digit PSGC code. What the teacher row stores. */
  code: string;
  /** As people write it: "Valenzuela City", "Manila", "San Jose". */
  city: string;
  /** Null in Metro Manila, which has no provinces. */
  province: string | null;
  /** The PSGC's name: "National Capital Region (NCR)", "Region VII (Central Visayas)". */
  region: string;
};

type Row = [code: string, name: string, official: string, province: number, region: number];

/**
 * The list and its lookups, made the first time a place is asked for rather
 * than when the app starts: ~1,600 places, folded twice for search, which no
 * first screen needs.
 */
type Loaded = {
  data: typeof PlacesData;
  rows: Row[];
  provinces: Array<[string, number]>;
  regions: string[];
  byCode: Map<string, Row>;
};
let loaded: Loaded | null = null;

function places(): Loaded {
  if (!loaded) {
    const data: typeof PlacesData = require('./psgc-places.json');
    const rows = data.places as Row[];
    loaded = {
      data,
      rows,
      provinces: data.provinces as Array<[string, number]>,
      regions: data.regions,
      byCode: new Map(rows.map((row) => [row[0], row])),
    };
  }
  return loaded;
}

/** Where this list came from, for the screen that credits it. */
export function placesSource(): string {
  return places().data.source;
}

function toPlace(row: Row): Place {
  const { provinces, regions } = places();
  return {
    code: row[0],
    city: row[1],
    province: row[3] < 0 ? null : provinces[row[3]][0],
    region: regions[row[4]],
  };
}

export function findPlace(code: string | null | undefined): Place | null {
  const row = code ? places().byCode.get(code) : undefined;
  return row ? toPlace(row) : null;
}

/**
 * Where the place is, as a teacher would say it after the city: its province,
 * or "Metro Manila" there, since Metro Manila has none.
 */
export function placeArea(place: Place): string {
  return place.province ?? 'Metro Manila';
}

/** "Valenzuela City, Metro Manila" — the line printed under the school. */
export function placeLine(place: Place | null): string {
  return place ? `${place.city}, ${placeArea(place)}` : '';
}

/** Lower case with the accents gone, so "paranaque" finds Parañaque. */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/**
 * What each row is searched by: both spellings of its name ("Valenzuela City",
 * "City of Valenzuela") and where it is, so "san jose batangas" narrows the
 * nine San Joses to one. Kept in A–Z order by city name, then by province, so
 * the sheet reads like a directory and the nine San Joses sit together.
 */
let haystacks: Array<{ row: Row; name: string; area: string; text: string }> | null = null;

function searchable() {
  if (!haystacks) {
    const { rows, provinces } = places();
    haystacks = rows
      .map((row) => {
        const area = row[3] < 0 ? 'metro manila ncr' : fold(provinces[row[3]][0]);
        return { row, name: fold(row[1]), area, text: fold(`${row[1]} ${row[2]} ${area}`) };
      })
      .sort((a, b) => compareText(a.name, b.name) || compareText(a.area, b.area));
  }
  return haystacks;
}

/** Plain code-point order: the folded names are unaccented lower case already. */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The places matching what was typed, best first: a name that starts with it,
 * then a word in the name that does, then anything else that holds every word
 * — and within each, A–Z by city name. Nothing until two letters are in, unless
 * `all` asks for the whole list, A–Z — the city sheet, whose FlashList draws
 * only the rows on screen.
 */
export function searchPlaces(query: string, limit = 30, { all = false }: { all?: boolean } = {}): Place[] {
  const q = fold(query.trim());
  if (q.length === 0 && all) return searchable().slice(0, limit).map(({ row }) => toPlace(row));
  if (q.length < (all ? 1 : 2)) return [];
  const words = q.split(/\s+/);

  const ranked: Array<{ rank: number; order: number; row: Row }> = [];
  searchable().forEach(({ row, name, text }, order) => {
    if (!words.every((word) => text.includes(word))) return;
    const rank = name.startsWith(q) ? 0 : name.split(/[\s-]+/).some((part) => part.startsWith(words[0])) ? 1 : 2;
    ranked.push({ rank, order, row });
  });

  return ranked
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .slice(0, limit)
    .map(({ row }) => toPlace(row));
}
