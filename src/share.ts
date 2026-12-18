import { mapsSearch, MOST } from './places';
import { allowed, DISTANCES, HOME, type Home } from './prefs';
import { restaurants, type Restaurant } from './restaurants';

/**
 * A machine as a link, to send to a mate. The link opens the machine with the
 * same places in it and nothing to set up or change: they just turn the handle.
 *
 * The machine is written as a code, and the link carries it in `?m=<code>`:
 * - the map that comes with the site: only the choices (cuisines left out,
 *   distance, where it is measured from). The places are already in the site.
 * - a visitor's own map: the places themselves, the ones the machine may hand
 *   out, each as name, cuisine, position, suburb and address.
 * The code is that as JSON, squeezed (deflate) where the browser can, in
 * base64url. Its first letter says which: `z` squeezed, `j` plain.
 *
 * A code for a long list makes a long link, and some chat apps cut those. So
 * where the site has its link service (api/link.ts), the code is parked
 * there and the link is the short `?g=<id>`. Without the service, or when it
 * does not answer, the long link is used: it still works anywhere.
 */

/** What goes in a link. */
export type Machine =
  | { source: 'simon'; home: Home; off: ReadonlySet<string>; within: number | null }
  | { source: 'own'; places: Restaurant[] };

const PARAM = 'm';
const SHORT = 'g';
const ID = /^[A-Za-z0-9]{10}$/;
/** The link service, beside the machine's own files wherever the site lives. */
const service = () => new URL('api/link', location.href);

/**
 * The page in the address bar. The machine can sit in a frame on a bigger
 * page of the same site (a studio site that wraps it in its own header):
 * then that page's address is the one people see, send and open, so links
 * are made for it and read from it. In another site's frame, or in no frame,
 * it is the machine's own address.
 */
function page(): Location {
  try {
    if (window.top && window.top !== window && window.top.location.origin === location.origin) return window.top.location;
  } catch {
    // Another site's frame: its address is not ours to read.
  }
  return location;
}
/** The longest code read back. A full list of MOST places is well under this. */
const LONGEST = 40000;
const NAME_MAX = 120;

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

/** One place as a short row: name, cuisine, lat, lng, suburb, address. Empty ends are dropped. */
function row(r: Restaurant): unknown[] {
  const out: unknown[] = [r.name, r.cuisine, round(r.lat ?? 0, 5), round(r.lng ?? 0, 5), r.area ?? '', r.address ?? ''];
  while (out[out.length - 1] === '') out.pop();
  return out;
}

function pack(m: Machine): Record<string, unknown> {
  if (m.source === 'own') return { v: 1, p: m.places.filter((r) => r.lat !== undefined && r.lng !== undefined).slice(0, MOST).map(row) };
  const out: Record<string, unknown> = { v: 1 };
  if (m.off.size) out.o = [...m.off];
  if (m.within !== null) {
    out.w = m.within;
    // Where distance is measured from only matters when there is a distance.
    out.h = [round(m.home.lat, 4), round(m.home.lng, 4)];
  }
  return out;
}

const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, NAME_MAX) : undefined);
const spot = (lat: unknown, lng: unknown): { lat: number; lng: number } | null =>
  typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;

/** The places a packed machine hands out. Anything broken or unsafe is left out; `null` when nothing is left. */
function unpack(raw: unknown): Restaurant[] | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const m = raw as Record<string, unknown>;
  if (Array.isArray(m.p)) {
    const places: Restaurant[] = [];
    for (const r of m.p.slice(0, MOST)) {
      if (!Array.isArray(r)) continue;
      const name = text(r[0]);
      const at = spot(r[2], r[3]);
      if (!name || !at) continue;
      const area = text(r[4]);
      const address = text(r[5]);
      places.push({ name, cuisine: text(r[1]) ?? 'Restaurant', area, address, ...at, maps: mapsSearch(name, address, area) });
    }
    return places.length ? places : null;
  }
  const off = new Set(Array.isArray(m.o) ? m.o.filter((c): c is string => typeof c === 'string') : []);
  const within = typeof m.w === 'number' && DISTANCES.some((d) => d.km === m.w) ? m.w : null;
  const h = Array.isArray(m.h) ? spot(m.h[0], m.h[1]) : null;
  const places = restaurants.filter((r) => allowed(r, { home: h ? { ...h, label: '' } : HOME, off, within }));
  // The site's list may have changed since the link was made: if nothing fits any more, hand out all of it.
  return places.length ? places : restaurants;
}

// --- bytes to and from base64url
function toB64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64Url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function through(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

/** The machine as a code for the link. */
export async function encodeMachine(m: Machine): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(pack(m)));
  if (typeof CompressionStream === 'function') {
    try {
      return `z${toB64Url(await through(bytes, new CompressionStream('deflate-raw')))}`;
    } catch {
      // An older browser without this kind of squeezing: send it plain.
    }
  }
  return `j${toB64Url(bytes)}`;
}

/** The places a code hands out, or `null` when the code is broken. Never throws. */
export async function decodeMachine(code: string): Promise<Restaurant[] | null> {
  try {
    if (code.length > LONGEST || !/^[zj][A-Za-z0-9_-]+$/.test(code)) return null;
    let bytes = fromB64Url(code.slice(1));
    if (code[0] === 'z') bytes = await through(bytes, new DecompressionStream('deflate-raw'));
    return unpack(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}

/** The link that opens this machine, play only. */
export async function shareLink(m: Machine): Promise<string> {
  const at = page();
  return `${at.origin}${at.pathname}?${PARAM}=${await encodeMachine(m)}`;
}

/** Short links already made on this visit, by code. */
const shortened = new Map<string, string>();

/**
 * The short link for a long one, or the long one back when a short one
 * cannot be made (no link service here, or it did not answer). Never throws.
 */
export async function shorten(link: string): Promise<string> {
  const url = new URL(link);
  const code = url.searchParams.get(PARAM);
  if (!code) return link;
  const known = shortened.get(code);
  if (known) return known;
  try {
    const answer = await fetch(service(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    const id = answer.ok ? ((await answer.json()) as { id?: unknown }).id : null;
    if (typeof id !== 'string' || !ID.test(id)) return link;
    const short = `${url.origin}${url.pathname}?${SHORT}=${id}`;
    shortened.set(code, short);
    return short;
  } catch {
    return link;
  }
}

/** The code parked under a short link's id, or `null` when there is none or the service could not be asked. */
async function parked(id: string): Promise<string | null> {
  if (!ID.test(id)) return null;
  const ask = service();
  ask.searchParams.set('id', id);
  for (let tries = 0; tries < 2; tries++) {
    try {
      const answer = await fetch(ask);
      if (answer.status === 404) return null;
      if (answer.ok) return ((await answer.json()) as { code: string }).code;
    } catch {
      // Try once more.
    }
  }
  return null;
}

/** The places of the machine this page was opened with, or `null` on an ordinary visit (or a broken link). */
export async function readShared(): Promise<Restaurant[] | null> {
  // The machine's own address first, then the page it is framed in.
  const own = new URLSearchParams(location.search);
  const asked = own.has(PARAM) || own.has(SHORT) ? own : new URLSearchParams(page().search);
  const id = asked.get(SHORT);
  const code = asked.get(PARAM) ?? (id ? await parked(id) : null);
  return typeof code === 'string' && code ? decodeMachine(code) : null;
}

/** This site without a shared machine: where a mate goes to make their own. Open it in the whole window (`target="_top"`), not only the frame. */
export const ownPath = () => page().pathname;
