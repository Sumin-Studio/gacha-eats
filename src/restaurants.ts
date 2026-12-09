// The list of places the machine can hand out.
// They come from `food list/restaurants.json`: the saved Google Maps lists,
// one list for each kind of food. To change the places, change that file.
import lists from '../food list/restaurants.json';

export interface Restaurant {
  name: string;
  /**
   * What kind of food it is. Shown as a tag in the list, can be left out in
   * the configurations, and picks the card's word and mascot (gacha/themes.ts).
   */
  cuisine: string;
  /** The suburb it is in, shown after the cuisine on the card. */
  area?: string;
  /** A note about the place, as it was saved with it: what to order, when happy hour is. It gets its own line on the card. */
  note?: string;
  /** Its review score out of 5, and how many reviews that is from. Left out, the card has no reviews line. */
  rating?: number;
  reviews?: number;
  /** Its street address, shown on the map. */
  address?: string;
  /** Where it is in the world. */
  lat?: number;
  lng?: number;
  /** Its page on Google Maps. */
  maps?: string;
  /**
   * Its Google place ID, found once by `npm run places`. With it (and a key),
   * the card asks Google for the rating, photos and map each time it opens.
   */
  placeId?: string;
  /**
   * Photos of the place: where each picture is, either a file in `public/`
   * (`/photos/ramen-1.jpg`) or a web address that lets other sites use it.
   * The card shows the first two beside the map. Left out, the card shows
   * empty boxes where they will go. An empty list means there are none, and
   * the map takes the whole row.
   */
  photos?: string[];
}

/** A saved list, as the file has it. */
interface SavedList {
  list: string;
  places: SavedPlace[];
}

interface SavedPlace {
  name: string;
  address?: string;
  lat: number;
  lng: number;
  note?: string;
  maps: string;
  /** Written in by `npm run places`. The only thing from Google that is kept. */
  placeId?: string;
  /** Not in the saved lists themselves: written into the file by hand, for the card to show. */
  rating?: number;
  reviews?: number;
  photos?: string[];
}

/** What each list is called on the card and in the configurations. A list that is not here keeps its own name. */
const CUISINE: Record<string, string> = {
  bar: 'Bar',
  cafe: 'Café',
  euro: 'European',
  italian: 'Italian',
  jap: 'Japanese',
  sando: 'Sando',
};

/**
 * A place can be saved in more than one list (a Japanese café, an Italian
 * bar). It goes in the machine once, under the list that says most about the
 * food: the first of these it is in.
 */
const SAYS_MOST = ['sando', 'jap', 'italian', 'euro', 'cafe', 'bar'];

function rank(list: string): number {
  const at = SAYS_MOST.indexOf(list);
  return at < 0 ? SAYS_MOST.length : at;
}

/** "24 York St, Sydney NSW 2000, Australia" is 24 York St, in Sydney. */
function whereabouts(address: string | undefined): { address?: string; area?: string } {
  if (!address) return {};
  const local = address.replace(/,\s*Australia$/, '');
  const parts = local.match(/^(.*),\s*([^,]+?)\s+[A-Z]{2,3}(?:\s+\d{4})?$/);
  return parts ? { address: parts[1], area: parts[2] } : { address: local };
}

function fromLists(saved: SavedList[]): Restaurant[] {
  // Which list each place belongs under. Its page on Google Maps tells one place from another.
  const under = new Map<string, string>();
  for (const { list, places } of saved) {
    for (const place of places) {
      const now = under.get(place.maps);
      if (now === undefined || rank(list) < rank(now)) under.set(place.maps, list);
    }
  }

  const out: Restaurant[] = [];
  const done = new Set<string>();
  for (const { list, places } of saved) {
    for (const place of places) {
      if (under.get(place.maps) !== list || done.has(place.maps)) continue;
      done.add(place.maps);
      out.push({
        name: place.name.trim(),
        cuisine: CUISINE[list] ?? list,
        ...whereabouts(place.address),
        note: place.note?.trim() || undefined,
        lat: place.lat,
        lng: place.lng,
        maps: place.maps,
        placeId: place.placeId,
        rating: place.rating,
        reviews: place.reviews,
        photos: place.photos,
      });
    }
  }
  return out;
}

export const restaurants: Restaurant[] = fromLists(lists as SavedList[]);
