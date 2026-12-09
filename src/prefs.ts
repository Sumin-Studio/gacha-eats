import type { Restaurant } from './restaurants';

/**
 * What the visitor chose: which cuisines to leave out and how far they will
 * travel. Chosen in the first-visit steps, changed any time under
 * Configurations, and remembered in this browser.
 */

/** Home, for measuring distance: the middle of Sydney's CBD (Town Hall). */
export const HOME = { lat: -33.8732, lng: 151.2069 };

/** The distances on offer, in kilometres from home. `null` is any distance. */
export const DISTANCES: { km: number | null; label: string }[] = [
  { km: 2, label: '2 km' },
  { km: 5, label: '5 km' },
  { km: 10, label: '10 km' },
  { km: null, label: 'Any distance' },
];

export interface Prefs {
  /** Cuisines switched off. */
  off: ReadonlySet<string>;
  /** How far from home a place may be, in kilometres. `null` is any distance. */
  within: number | null;
}

/** How far a place is from home, in kilometres, in a straight line. A place with no position counts as at home. */
export function kmFromHome(r: Restaurant): number {
  if (r.lat === undefined || r.lng === undefined) return 0;
  const rad = Math.PI / 180;
  const dLat = (r.lat - HOME.lat) * rad;
  const dLng = (r.lng - HOME.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(HOME.lat * rad) * Math.cos(r.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Whether the machine may hand this place out. */
export function allowed(r: Restaurant, prefs: Prefs): boolean {
  return !prefs.off.has(r.cuisine) && (prefs.within === null || kmFromHome(r) <= prefs.within);
}

const SAVED = 'gohan-gacha-prefs';

/** What was chosen last time, or `null` on a first visit. */
export function loadPrefs(): Prefs | null {
  try {
    const text = localStorage.getItem(SAVED);
    if (!text) return null;
    const saved: unknown = JSON.parse(text);
    if (typeof saved !== 'object' || saved === null) return null;
    const { off, within } = saved as { off?: unknown; within?: unknown };
    return {
      off: new Set(Array.isArray(off) ? off.filter((c): c is string => typeof c === 'string') : []),
      within: typeof within === 'number' && DISTANCES.some((d) => d.km === within) ? within : null,
    };
  } catch {
    return null;
  }
}

export function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(SAVED, JSON.stringify({ off: [...prefs.off], within: prefs.within }));
  } catch {
    // Storage is off or full: the choices still hold for this visit.
  }
}
