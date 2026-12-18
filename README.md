# Gohan Gacha (ごはんガチャ)

A 3D gacha machine that decides where to eat. It is modelled on the capsule-toy
machines you see all over Tokyo: a boxy unit on a wheeled base. Turn the
handle, a capsule drops into the outlet, tap it and it twists open to show a
restaurant.

## Run it yourself

The full walkthrough, with your own places and your own Google key, is in
[SETUP.md](SETUP.md). The short version:

```bash
npm install
npm run dev
```

Out of the box it needs no accounts or keys: the card shows the place's name,
cuisine, suburb and a map from OpenStreetMap, with a **Get directions** button
that opens the place on Google Maps.

To get Google's rating, two photos and Google's map on the card, add your own
Google Maps Platform key (see "Ratings, photos and the map from Google"
below). The key goes in `.env.local`, which git ignores: never commit it, and
restrict it to your own site before hosting a build that has it in.

The places are in `food list/restaurants.json`. Swap in your own list to make
the machine yours.

## The look

Chunky pixels, dusty pastels and a fisheye lens, somewhere between an
early-2000s console and a Y2K sticker sheet: a soft blue machine seen from
close and above, on a patch of green that fades into a white void, with two
outline clouds behind. The set is kept nearly empty on purpose.

The machine itself is a detailed, realistically lit model. The look is put on
afterwards, in `scene.ts`:

- The picture is drawn small (about 540 rows of pixels) and scaled up
  unsmoothed. Each drawn pixel is a whole number of the screen's own pixels,
  so a sharp screen gets finer steps. Narrow windows get smaller blocks so the
  machine keeps its detail.
- The camera sits close with a very wide view, and a shader bends that
  picture the way a fisheye lens does: the middle swells and the edges
  squeeze in (`lens.ts`). Taps are aimed back through the same bend.
- The same shader mutes the colour, drifts the shadows toward violet, washes
  everything a little toward white, and cuts it down to a few colour steps
  with an ordered dither.
- The hint is drawn last in a 5×7 bitmap font, pixel for pixel, so the lens
  does not bend it.

The picture sits in a window styled like a 3D editor (`Editor.tsx`). The
marks laid over the picture (view name, axes, tool buttons) are set dressing.
The two panels beside it are real:

- **Food options** lists every place with its cuisine as a tag, lights up
  the one just picked and scrolls to it.
- **Configurations** decides what the machine can hand out. Tap a cuisine to
  leave it out; one always stays in. Distance keeps only the places within
  2, 5 or 10 km of home, measured in a straight line from wherever the
  visitor said they are (Sydney CBD until they say).
- **First visit**: a big white card in the picture, drawn through the same
  pixels and fisheye as the restaurant card (`src/gacha/setup.ts`), asks
  whose map to use, where you are, which cuisines and how far. The choices
  are remembered in the browser only, and "Change map or location" under
  Configurations brings the card back.
- **Your own map**: choose "Make your own", then paste or type your places,
  one on each line. Each line is looked up on OpenStreetMap through
  [Photon](https://photon.komoot.io), a free search that needs no key
  (`src/places.ts`), near the location you gave; add the suburb to a line
  that is not found. Your list never leaves your browser, apart from those
  lookups.
- **Send it to a mate**: "Copy link for a mate" under Configurations copies
  a link to the machine as it is set now. Whoever opens it gets the same
  places and nothing to set up or change: they just turn the handle, and
  "Make your own" takes them to the full site. The link carries the machine
  itself (`src/share.ts`): for the map that comes with the site, just the
  cuisines and distance chosen; for your own map, the places. A shared
  machine never touches the choices saved in the browser that opens it.
- **Short links**: a long list makes a long link, and some chat apps cut
  those. Hosted on Vercel with a Blob store, the site parks the machine
  with a small function (`api/link.ts`) and the link becomes
  `?g=` and ten letters. Anywhere else it shares the long link, which works
  with no server at all. Setting it up is in [SETUP.md](SETUP.md).
- **No waiting on the card**: the place is chosen as the handle turns, and
  its rating, photos and map are fetched then, so they are already in when
  the card comes out.

On a phone the picture goes on top with only the configurations under it.
The tab on the edge of the picture folds the panels away and brings them back.

The clear half of each capsule is not glass-clear: it is misted over and its
shine is dulled, a little unevenly, the way plastic goes when capsules knock
about together. `LID_MIST`, `LID_TINT` and `LID_ROUGH` in `capsules.ts` set
how much. The machine's own window and flap are kept clean.

Once a capsule has dropped, pointing at the outlet swings the flap right up
and rolls the capsule out to meet the pointer (`SLIDE_OUT`, `REVEAL_PULL` and
`REVEAL_DRAG` in `scene.ts`). A touch screen has no pointer to hover with, so
there it is still a plain tap.

When a capsule opens it trembles as it winds up and is drawn out long, top
from bottom, as if pulled by both ends until the seam starts to give (`PULL`,
`STRAIN`). Everything freezes for a beat on a white frame, and then it lets
go: the halves stretch long as they shoot apart, the card springs out tall and wobbles to rest, the
picture shakes, and a wheel of rays snaps out behind (`rays.ts`). The rays
belong to the burst, not the card: they hold for a moment and fade away to
nothing (`RAYS_HOLD`, `RAYS_FADE`). The timings are at the top of `scene.ts`
(`CHARGE`, `HIT_STOP`, `QUAKE`, `FLASH_FADE`). People who ask their device
for less motion get a soft flash and no shake.

## The card

The card is plain and white, with ordinary dark text, in two parts. On top:
the name, the cuisine and the suburb, the note that was saved with the place
if it has one, and its reviews (score, stars, how many) if it has them.
Underneath, in one row: a map with a pin, and up to two
photos of the place beside it. A photo fills its box and is cropped to fit.
A place with one photo gets one wide box, and a place with none gets a map
right across. `MAP_SHARE` in `card.ts` is how much of the row the map takes.

Its character comes from the cuisine (`themes.ts`). Each cuisine has a word,
the country's name in its own writing (中国, 日本, 한국, भारत, México), which
lands over the top left corner in block print (`blockprint.ts`: heavy leaning
white letters with two solid bulges of colour behind). And each has a mascot
that comes up from behind the card, puts a paw on its top edge and holds up
something to eat (`mascots.ts`): a panda with a steamer of dumplings, a cat
with sushi, a tiger, an elephant, an axolotl with a taco. The kinds of place
that are not a country have one too: an owl with a spritz for bars, a bear
with a coffee for cafés, a mouse with a cheese board for European places, a
shiba with a sando. A cuisine that is not in the list gets its own name as the
word, and a chick with a bowl of rice. To add one, add a line to `THEMES`.

The mascots are real 3D models, not pictures, in the style of an early-2000s
console game: a big ball of a head, a small body, chunky paws, all built from
a few plain shapes in flat colours. The face is painted on (big dark eyes, a
blush, a small mouth) and wrapped round the head, and they blink. Each one is
described in a few lines in `SPECIES`, and what it holds in `DISHES`. `HEAD`
in `card.ts` is how big they are.

Nothing hangs behind the card: the backdrop is kept clear.

While a card is up, a button under it opens the place's own page on Google
Maps in a new tab.

The card hangs a little above the middle of the picture. `LIFT` in `card.ts`
is how far: more is higher up the page.

While a card is up the machine sinks back toward the white, so the word and
the mascot are not read against the capsules in the window. `HAZE` in
`scene.ts` is how far: 0 leaves the machine as it is.

The map is real: the streets round the place, from OpenStreetMap, with a pin
on the spot (`map.ts`). The map pictures are fetched from OpenStreetMap's
servers each time a card opens, so the map needs the internet; without it, or
for a place with no position, the box shows just the pin. `ZOOM` and `SCALE`
in `map.ts` set how close it is. OpenStreetMap asks for a credit, which is in
the map's corner and under the configurations.

A card with Google's rating and photos uses Google's map instead (see below),
never OpenStreetMap's. Until a card's photos arrive, or if Google has none,
the photo boxes are empty ("Photo to come").

To change the look, start with the numbers at the top of `scene.ts`: `ROWS`
for the pixel size, `CAMERA_DISTANCE`, `VIEW` and `BULGE` for the fisheye,
`CAMERA_DRIFT` for how far the scene moves as the pointer crosses it (0 holds
it still), and the `RetroShader` settings for the colour. The palette is at the top of
`machine.ts`.

## Run it

```bash
npm install
npm run dev
```

## Change the restaurants

The places are real: 351 spots around Sydney, from six saved Google Maps
lists (bar, cafe, euro, italian, jap, sando). They live in
`food list/restaurants.json`, and `food list/README.md` lists them all. To
change the places, change that file: each list has its places, and each place
a `name`, an `address`, a position (`lat`, `lng`) and its Google Maps link.
A place can also have a `note`, which gets its own line on the card. The
list here has none: notes saved in Google Maps are private, so they are left
out when the lists are brought in.

`src/restaurants.ts` turns that file into what the machine hands out:

- Each list becomes a cuisine (`CUISINE`): the tag in the list, what the
  configurations switch on and off, and what picks the card's word and
  mascot. A new list keeps its own name until it is given one there, and a
  theme in `themes.ts`.
- A place saved in more than one list goes in once, under the list that says
  most about the food (`SAYS_MOST`): a Japanese café counts as Japanese.
- The address is split into the street, for the label on the map, and the
  suburb, which follows the cuisine on the card.

Every place comes up once before any repeats.

## Ratings, photos and the map from Google

The rating, two photos and the map come from Google. Put a Google Maps
Platform key in `.env.local` as `VITE_GOOGLE_MAPS_KEY`, then run
`npm run places` once: it finds each place's Google ID and writes it into
`food list/restaurants.json` as `placeId` (`npm run places -- --limit 5` does
just five, to try it; running it again skips places that already have one).
From then on, each time a card opens it asks Google for the rating, two photos
and the map. Nothing but the ID is saved: the rest is fetched fresh and only
kept in memory until the page is closed. The photographers are credited under
the Google Maps link.

Without a key, or for a place with no ID, the card falls back to the
OpenStreetMap map, with no rating or photos.

## How to play

- Drag the handle clockwise for one full turn, or just tap it (or press Space).
- Point at the outlet and the capsule rolls out. Tap it, or the outlet, to open it.
- Tap anywhere to go again.

Space or Enter does each step too.

## What is where

| File | What it does |
| --- | --- |
| `src/Editor.tsx`, `Editor.module.scss` | The editor-style window: the food options list, the configurations, and the tab that folds them away |
| `src/gacha/machine.ts` | The machine model: cabinet, capsule bin, display card, handle, coin slot, outlet and flap |
| `src/gacha/env.ts` | The lighting: the studio photo as fill, plus a softbox front left and a strip light behind |
| `src/gacha/textures.ts` | Loads scans of real surfaces and applies them as the finish of the plastic and the clear panes. Nothing is drawn in code |
| `src/gacha/capsules.ts` | Capsule model and the tumbling in the bins |
| `src/gacha/scene.ts` | Camera, input, the twist, drop, hover and open sequence, and the pixel look |
| `src/gacha/lens.ts` | The fisheye: the bend itself, for the shader and for aiming taps |
| `src/gacha/set.ts` | The set: the green ground and two outline clouds |
| `src/gacha/hud.ts` | The hint at the bottom, in a bitmap font |
| `src/gacha/card.ts` | The restaurant card: the white card with its map and photos, and how its word and mascot come in |
| `src/gacha/themes.ts` | Each cuisine's word, colours and mascot |
| `src/restaurants.ts` | Turns the saved lists into the places the machine hands out |
| `food list/` | The real places, as saved in Google Maps |
| `src/gacha/blockprint.ts` | Draws a word in block print |
| `src/gacha/mascots.ts` | Builds the low-poly mascots and what they hold up |
| `src/gacha/map.ts` | Fetches the map round a place (OpenStreetMap, or Google's for a card from Google) and paints it, with the pin |
| `src/gacha/google.ts` | Asks Google for a place's rating, photos and map, held in memory only |
| `scripts/find-places.mjs` | `npm run places`: finds each place's Google ID, once |
| `src/gacha/rays.ts` | The wheel of rays that bursts out behind an opening capsule and fades away |
| `src/gacha/confetti.ts`, `audio.ts`, `tween.ts` | Confetti, synthesised sounds, animation helper |

Built with Vite, React, TypeScript and three.js. The models, printed labels
and sounds are all generated in code. The asset files are photographs of real
things, all CC0:

- `public/hdri/studio_small_08_512.hdr`, the lighting, from Poly Haven
  (the 1k file, halved: it is only ever seen blurred, as reflections).
- `public/textures/plastic013a-roughness.jpg`, handled plastic
  (ambientCG Plastic013A), for the body, the handle and the capsules,
  including the mist on their clear halves.
- `public/textures/plastic010-roughness.jpg`, smudged plastic
  (ambientCG Plastic010), for the base and the coin housing.
- `public/textures/fingerprints006-roughness.jpg`, fingerprints
  (ambientCG Fingerprints006), for the clear panes and the outlet flap.

The scans only change how shiny a surface is from place to place, so they show
in the reflections and nowhere else. They are kept at 512 pixels across, which
is finer than the picture is ever drawn, so the page stays quick to load. The metal parts have no scan: they are too
small for one to read as anything but noise. At this pixel size the scans are
barely visible; they matter again if `ROWS` is raised.

## Loading and speed

The page opens on a loading screen, written into `index.html` so it shows
before any code arrives. It stays until the lighting and the surface scans
are in and the machine has been drawn a few times (`onReady` in `scene.ts`),
so the moments where the browser builds the shaders and sends the pictures
to the graphics card are hidden behind it, not felt as stutters
(`src/loading.ts`).

On a slow graphics card the machine lowers its own quality: if frames come
slowly for two seconds it switches off the contact shading, then draws less
finely under the lens, one step at a time (`watchSpeed` in `scene.ts`).
