import type { Restaurant } from './restaurants';

/**
 * What the visitor chose: whose map the machine is filled from, where they
 * are, which cuisines to leave out and how far they will travel. Chosen in
 * the first-visit steps, changed any time under Configurations, and
 * remembered in this browser only.
 */

export interface Home {
  lat: number;
  lng: number;
  /** What to call it: "Sydney CBD", "Newtown, Sydney", "Your location". */
  label: string;
}

/** Where distance is measured from until the visitor says otherwise: the middle of Sydney's CBD (Town Hall). */
export const HOME: Home = { lat: -33.8732, lng: 151.2069, label: 'Sydney CBD' };

/** The distances on offer, in kilometres from home. `null` is any distance. */
export const DISTANCES: { km: number | null; label: string }[] = [
  { km: 2, label: '2 km' },
  { km: 5, label: '5 km' },
  { km: 10, label: '10 km' },
  { km: null, label: 'Any distance' },
];

/** Whose places fill the machine: the list that comes with it, or the visitor's own. */
export type Source = 'simon' | 'own';

export interface Prefs {
  source: Source;
  home: Home;
  /** Cuisines switched off. */
  off: ReadonlySet<string>;
  /** How far from home a place may be, in kilometres. `null` is any distance. */
  within: number | null;
  /** The visitor's own places, as they were found on the map. */
  own: Restaurant[];
}

/** How far apart two spots are, in kilometres, in a straight line. */
export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Whether the machine may hand this place out. A place with no position counts as at home. */
export function allowed(r: Restaurant, prefs: Pick<Prefs, 'home' | 'off' | 'within'>): boolean {
  if (prefs.off.has(r.cuisine)) return false;
  if (prefs.within === null || r.lat === undefined || r.lng === undefined) return true;
  return kmBetween(prefs.home, { lat: r.lat, lng: r.lng }) <= prefs.within;
}

const SAVED = 'gohan-gacha-prefs';

const text = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const number = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

function place(v: unknown): Restaurant | null {
  if (typeof v !== 'object' || v === null) return null;
  const p = v as Record<string, unknown>;
  const name = text(p.name);
  const lat = number(p.lat);
  const lng = number(p.lng);
  if (!name || lat === undefined || lng === undefined) return null;
  return { name, cuisine: text(p.cuisine) ?? 'Restaurant', area: text(p.area), address: text(p.address), lat, lng, maps: text(p.maps) };
}

/** What was chosen last time, or `null` on a first visit. */
export function loadPrefs(): Prefs | null {
  try {
    const stored = localStorage.getItem(SAVED);
    if (!stored) return null;
    const saved: unknown = JSON.parse(stored);
    if (typeof saved !== 'object' || saved === null) return null;
    const { source, home, off, within, own } = saved as Record<string, unknown>;
    const h = (typeof home === 'object' && home !== null ? home : {}) as Record<string, unknown>;
    const lat = number(h.lat);
    const lng = number(h.lng);
    const places = Array.isArray(own) ? own.map(place).filter((p): p is Restaurant => p !== null) : [];
    return {
      source: source === 'own' && places.length > 0 ? 'own' : 'simon',
      home: lat !== undefined && lng !== undefined ? { lat, lng, label: text(h.label) ?? 'Your location' } : HOME,
      off: new Set(Array.isArray(off) ? off.filter((c): c is string => typeof c === 'string') : []),
      within: typeof within === 'number' && DISTANCES.some((d) => d.km === within) ? within : null,
      own: places,
    };
  } catch {
    return null;
  }
}

export function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(SAVED, JSON.stringify({ ...prefs, off: [...prefs.off] }));
  } catch {
    // Storage is off or full: the choices still hold for this visit.
  }
}
