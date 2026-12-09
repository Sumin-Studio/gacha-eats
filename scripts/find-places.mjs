// Finds each place's Google place ID, once, and writes it into
// `food list/restaurants.json` as `placeId`. Only the ID is saved: the card
// asks Google for the rating, photos and map fresh each time it opens.
//
//   npm run places              every place that has no ID yet
//   npm run places -- --limit 5 just the first five of them
//
// The key is read from `.env.local` (VITE_GOOGLE_MAPS_KEY). It is never printed.

import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../food list/restaurants.json', import.meta.url);
const SEARCH = 'https://places.googleapis.com/v1/places:searchText';
/** How close Google's place must be to the saved position to count as the same place, in metres. */
const NEAR_ENOUGH = 150;
/** The pause between calls, in milliseconds. */
const PAUSE = 100;

function stop(message) {
  console.error(message);
  process.exit(1);
}

let key = '';
try {
  process.loadEnvFile(new URL('../.env.local', import.meta.url));
  key = (process.env.VITE_GOOGLE_MAPS_KEY ?? '').trim();
} catch {
  // No .env.local: handled just below, the same as an empty key.
}
if (!key) stop('No Google Maps key: put it in .env.local as VITE_GOOGLE_MAPS_KEY, then run this again.');

let limit = Infinity;
const at = process.argv.indexOf('--limit');
if (at >= 0) {
  limit = Number(process.argv[at + 1]);
  if (!Number.isInteger(limit) || limit < 1) stop('--limit needs a whole number, such as --limit 5.');
}

const data = JSON.parse(readFileSync(FILE, 'utf8'));
const save = () => writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');

/** Straight-line distance between two positions, in metres. */
function metres(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

// Every entry for each place (the same place can be in more than one list), in file order.
const entries = new Map();
for (const { places } of data) {
  for (const place of places) {
    const all = entries.get(place.maps) ?? [];
    all.push(place);
    entries.set(place.maps, all);
  }
}
// A place counts as found if any of its entries has an ID.
const todo = [...entries.values()].filter((all) => !all.some((p) => p.placeId)).slice(0, limit);

if (!todo.length) {
  console.log('Every place already has its Google ID.');
  process.exit(0);
}
console.log(`Looking up ${todo.length} place${todo.length === 1 ? '' : 's'}…`);

async function search(place) {
  const textQuery = place.address ? `${place.name.trim()}, ${place.address}` : `${place.name.trim()} Sydney`;
  let res;
  try {
    res = await fetch(SEARCH, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.location',
      },
      body: JSON.stringify({
        textQuery,
        pageSize: 5,
        locationBias: { circle: { center: { latitude: place.lat, longitude: place.lng }, radius: 500.0 } },
      }),
    });
  } catch (err) {
    // Only the cause's code: the error itself could carry the request.
    throw new Error(`Could not reach Google (${err?.cause?.code ?? 'network error'}).`);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google said ${res.status}: ${body?.error?.message ?? res.statusText}`);
  return body.places ?? [];
}

let matched = 0;
const unmatched = [];
try {
  for (const [i, all] of todo.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, PAUSE));
    const place = all[0];
    const found = await search(place);
    let nearest = null;
    for (const f of found) {
      if (!f.location) continue;
      const d = metres(place, { lat: f.location.latitude, lng: f.location.longitude });
      if (!nearest || d < nearest.d) nearest = { f, d };
    }
    if (nearest && nearest.d <= NEAR_ENOUGH) {
      for (const p of all) p.placeId = nearest.f.id;
      matched++;
    } else {
      unmatched.push({ name: place.name.trim(), nearest });
    }
  }
} catch (err) {
  save();
  console.error(`Stopped: ${err.message}`);
  console.error(`Saved the ${matched} found so far. Run it again to carry on.`);
  process.exit(1);
}

save();
console.log(`Matched ${matched} of ${todo.length}.`);
if (unmatched.length) {
  console.log(`Not matched (nothing within ${NEAR_ENOUGH} m):`);
  for (const { name, nearest } of unmatched) {
    console.log(
      nearest
        ? `  ${name}: nearest was "${nearest.f.displayName?.text ?? '?'}", ${Math.round(nearest.d)} m away`
        : `  ${name}: Google found nothing`,
    );
  }
}
