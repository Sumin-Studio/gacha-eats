import type { Home } from './prefs';
import type { Restaurant } from './restaurants';

/**
 * Finding places by name on OpenStreetMap, through Photon (photon.komoot.io):
 * a free search that needs no key and no account. It turns "Newtown" into a
 * spot on the map, and each line of a visitor's own list into a place with a
 * name, an address and a position.
 */

const SEARCH = 'https://photon.komoot.io/api/';
/** The longest list looked up in one go. The search is free and shared: be fair to it. */
export const MOST = 150;

interface Found {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    osm_key?: string;
    osm_value?: string;
    housenumber?: string;
    street?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

async function search(q: string, near: { lat: number; lng: number } | null, limit: number, onlyNear = false): Promise<Found[]> {
  const ask = new URLSearchParams({ q, limit: String(limit), lang: 'en' });
  if (near && onlyNear) {
    // A box about 150 km across, around home.
    const up = 0.7;
    const across = up / Math.max(0.2, Math.cos((near.lat * Math.PI) / 180));
    ask.set('bbox', [near.lng - across, near.lat - up, near.lng + across, near.lat + up].join(','));
  }
  if (near) {
    ask.set('lat', String(near.lat));
    ask.set('lon', String(near.lng));
  }
  // The search is free and shared, and turns away anyone asking too fast: ask one at a time, a beat apart, and try again if refused.
  const turn = queue.then(async () => {
    for (let tries = 0; ; tries++) {
      try {
        const answer = await fetch(`${SEARCH}?${ask}`);
        if (!answer.ok) throw new Error(`The place search answered ${answer.status}`);
        const body = (await answer.json()) as { features?: Found[] };
        await wait(250);
        return body.features ?? [];
      } catch (failed) {
        if (tries === 2) throw failed;
        await wait(2500);
      }
    }
  });
  queue = turn.catch(() => {});
  return turn;
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
let queue: Promise<unknown> = Promise.resolve();

/** A suburb, town or address, as somewhere to measure from. `null` when nothing is found. */
export async function findHome(q: string, near: { lat: number; lng: number } | null): Promise<Home | null> {
  const [first] = await search(q, near, 1);
  if (!first) return null;
  const p = first.properties;
  const parts = [p.name, p.city, p.state ?? p.country].filter((s, i, all): s is string => !!s && all.indexOf(s) === i);
  const [lng, lat] = first.geometry.coordinates;
  return { lat, lng, label: parts.slice(0, 2).join(', ') || q };
}

/** What OpenStreetMap calls each kind of place to eat or drink, and the cuisine the machine files it under. */
const KIND: Record<string, string> = {
  restaurant: 'Restaurant',
  cafe: 'Café',
  coffee: 'Café',
  tea: 'Café',
  bar: 'Bar',
  pub: 'Bar',
  biergarten: 'Bar',
  nightclub: 'Bar',
  fast_food: 'Quick bite',
  food_court: 'Quick bite',
  deli: 'Quick bite',
  ice_cream: 'Dessert',
  bakery: 'Dessert',
  pastry: 'Dessert',
  confectionery: 'Dessert',
  chocolate: 'Dessert',
};

/** The words of a name, without capitals, accents or punctuation, and without "the". */
function words(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9\u3040-\uffff]+/)
    .filter((w) => w && w !== 'the');
}

/**
 * The search is forgiving, and will answer a name it does not know with
 * something that merely shares a word. A match counts when the line's first
 * word is in the place's name, and at least half its words are in the name
 * or the address ("Chat Thai Haymarket"). With `sayWhere`, one of them has
 * to be in the address.
 */
function sameName(line: string, f: Found, sayWhere = false): boolean {
  const p = f.properties;
  const asked = words(line);
  const name = new Set(words(p.name ?? ''));
  const where = new Set(words([p.street, p.district, p.city, p.state, p.country].filter(Boolean).join(' ')));
  if (asked.length === 0 || !name.has(asked[0])) return false;
  if (sayWhere && !asked.some((w) => where.has(w))) return false;
  return asked.filter((w) => name.has(w) || where.has(w)).length * 2 >= asked.length;
}

/** Where "Get directions" goes: a search for the place by name and address, so no key and nothing of Google's is kept. */
export const mapsSearch = (name: string, address?: string, area?: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, address, area].filter(Boolean).join(', '))}`;

/** One line of a visitor's list ("Mamak", "Chat Thai Haymarket"), as a place. `null` when the map has nothing to eat by that name. */
export async function findPlace(line: string, home: Home): Promise<Restaurant | null> {
  const eats = (f: Found) => !!f.properties.name && !!KIND[f.properties.osm_value ?? ''];
  const at = (f: Found) => ({ lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] });
  // Near home first. Further away there are namesakes, so a far match only counts when the line says where ("Gelato Messina Bondi").
  const best =
    (await search(line, home, 6, true)).find((f) => eats(f) && sameName(line, f)) ??
    (await search(line, home, 6)).find((f) => eats(f) && sameName(line, f, true));
  if (!best) return null;
  const p = best.properties;
  const name = p.name ?? line;
  const address = [p.housenumber, p.street].filter(Boolean).join(' ') || undefined;
  const area = p.district ?? p.city;
  return {
    name,
    cuisine: KIND[p.osm_value ?? ''] ?? 'Restaurant',
    area,
    address,
    ...at(best),
    maps: mapsSearch(name, address, area),
  };
}

/** The lines of a pasted list: one place each, without bullets, numbers or blank lines, and each only once. */
export function linesOf(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
  return [...new Set(lines)].slice(0, MOST);
}

/**
 * Look up a whole list, one line after another. `onStep` hears how far along it
 * is. A line that fails or finds nothing lands in `missed`; the same place
 * found twice is kept once.
 */
export async function findPlaces(lines: string[], home: Home, onStep: (done: number) => void): Promise<{ places: Restaurant[]; missed: string[] }> {
  const got: (Restaurant | null)[] = new Array<Restaurant | null>(lines.length).fill(null);
  let next = 0;
  let done = 0;
  const work = async () => {
    while (next < lines.length) {
      const i = next++;
      got[i] = await findPlace(lines[i], home).catch(() => null);
      onStep(++done);
    }
  };
  await work();
  const places: Restaurant[] = [];
  const seen = new Set<string>();
  const missed: string[] = [];
  got.forEach((p, i) => {
    if (!p) return void missed.push(lines[i]);
    const key = `${p.name}@${p.lat},${p.lng}`;
    if (!seen.has(key)) places.push(p);
    seen.add(key);
  });
  return { places, missed };
}
