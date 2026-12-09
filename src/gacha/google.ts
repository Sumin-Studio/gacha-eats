/**
 * What the card asks Google for: a place's rating, how many reviews, two
 * photos and the map. Only the place's ID is kept in the list
 * (`npm run places` finds it). Everything else is fetched fresh while the
 * page is open and held in memory only, never saved anywhere, so reopening a
 * place during one visit costs nothing.
 */

import type { Restaurant } from '../restaurants';

const KEY = (import.meta.env.VITE_GOOGLE_MAPS_KEY ?? '').trim();

/** Whether there is a key, so the card can ask Google at all. */
export const hasGoogle = KEY !== '';

/**
 * Whether a place's card shows Google's rating, photos and map: there is a
 * key, and the place has its Google ID and a position. Every other card keeps
 * to OpenStreetMap's map and shows nothing from Google.
 */
export function googleBacked(r: Restaurant): r is Restaurant & { placeId: string; lat: number; lng: number } {
  return hasGoogle && !!r.placeId && r.lat !== undefined && r.lng !== undefined;
}

const PLACES = 'https://places.googleapis.com/v1';
const STATIC_MAP = 'https://maps.googleapis.com/maps/api/staticmap';
/** The most photos a card shows, and how big they are asked for. */
const PHOTOS = 2;
const PHOTO_SIZE = 640;
/** The biggest static map Google sends, before `scale=2` doubles it. */
const MAP_MOST = 640;

export interface GooglePhoto {
  /** Where the picture is (short-lived: only good for this visit). */
  url: string;
  /** The picture itself, already loaded, ready to paint. */
  image: HTMLImageElement;
  /** Who took it, and their page. */
  author?: string;
  authorLink?: string;
  /** The photo's own page on Google Maps. */
  link?: string;
}

export interface GoogleFacts {
  rating?: number;
  reviews?: number;
  /** At most two, each already loaded. One that would not load is left out. */
  photos: GooglePhoto[];
}

interface DetailsResponse {
  rating?: number;
  userRatingCount?: number;
  photos?: {
    name: string;
    widthPx?: number;
    heightPx?: number;
    authorAttributions?: { displayName?: string; uri?: string; photoUri?: string }[];
    googleMapsUri?: string;
  }[];
}

interface GoogleError {
  error?: { message?: string };
}

/** What has been asked for this visit, by place ID: one request shared by everyone who wants it. */
const asked = new Map<string, Promise<GoogleFacts>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    // Asked for in the way that lets a picture from another site be used in the scene.
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('A photo did not load'));
    image.src = url;
  });
}

async function photo(p: NonNullable<DetailsResponse['photos']>[number]): Promise<GooglePhoto | null> {
  try {
    const res = await fetch(`${PLACES}/${p.name}/media?maxWidthPx=${PHOTO_SIZE}&maxHeightPx=${PHOTO_SIZE}&skipHttpRedirect=true`, {
      headers: { 'X-Goog-Api-Key': KEY },
    });
    if (!res.ok) return null;
    const { photoUri } = (await res.json()) as { photoUri?: string };
    if (!photoUri) return null;
    const image = await loadImage(photoUri);
    const by = p.authorAttributions?.[0];
    return { url: photoUri, image, author: by?.displayName || undefined, authorLink: by?.uri || undefined, link: p.googleMapsUri || undefined };
  } catch {
    // A photo that fails is just left out.
    return null;
  }
}

async function ask(placeId: string): Promise<GoogleFacts> {
  const res = await fetch(`${PLACES}/places/${encodeURIComponent(placeId)}`, {
    headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': 'rating,userRatingCount,photos' },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as GoogleError;
    throw new Error(`Google place details failed (${res.status}): ${body.error?.message ?? res.statusText}`);
  }
  const details = (await res.json()) as DetailsResponse;
  const photos = await Promise.all((details.photos ?? []).slice(0, PHOTOS).map(photo));
  return {
    rating: typeof details.rating === 'number' ? details.rating : undefined,
    reviews: typeof details.userRatingCount === 'number' ? details.userRatingCount : undefined,
    photos: photos.filter((p): p is GooglePhoto => p !== null),
  };
}

/**
 * A place's rating, review count and up to two photos (loaded), from Google.
 * Asked for once per visit: later callers get the same answer. It fails, with
 * one warning, if there is no key or Google says no; a failed ask is
 * forgotten, so the next time the place opens it is tried again.
 */
export function googleFacts(placeId: string): Promise<GoogleFacts> {
  const known = asked.get(placeId);
  if (known) return known;
  const facts = hasGoogle ? ask(placeId) : Promise.reject(new Error('No Google Maps key'));
  asked.set(placeId, facts);
  facts.catch((err: unknown) => {
    asked.delete(placeId);
    if (hasGoogle) console.warn(err instanceof Error ? err.message : 'Google place details failed');
  });
  return facts;
}

/**
 * The address of Google's map picture centred on a spot, for a box this many
 * pixels across and down. `scale=2` doubles the picture, so half the box is
 * asked for and the picture comes back about the size of the box.
 */
export function staticMapUrl(lat: number, lng: number, w: number, h: number, zoom = 16): string {
  const across = Math.min(MAP_MOST, Math.ceil(w / 2));
  const down = Math.min(MAP_MOST, Math.ceil(h / 2));
  return `${STATIC_MAP}?center=${lat.toFixed(7)},${lng.toFixed(7)}&zoom=${zoom}&size=${across}x${down}&scale=2&key=${encodeURIComponent(KEY)}`;
}
