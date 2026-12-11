# Set up Gohan Gacha for yourself

Everything you need to run the machine on your own computer, fill it with
your own places, and (optionally) show Google's ratings and photos on the
card.

## 1. Run it

You need [Node.js](https://nodejs.org) 20.19 or newer (or 22.12 or newer).

```bash
git clone https://github.com/Sumin-Studio/gacha-eats.git
cd gacha-eats
npm install
npm run dev
```

Open the address it prints (usually `http://localhost:5173`). On the first
visit a card asks which cuisines you want and how far you will travel. Then
turn the handle.

With no key, a card shows the place's name, cuisine, suburb and a map from
OpenStreetMap, with a **Get directions** button that opens the place on Google
Maps. Nothing else needs an account.

## 2. Use your own places

The places live in `food list/restaurants.json`. It is a list of lists:

```json
[
  {
    "list": "cafe",
    "emoji": "🥐",
    "link": "https://maps.app.goo.gl/…",
    "places": [
      {
        "name": "A café you like",
        "address": "1 Example St, Surry Hills NSW 2010, Australia",
        "lat": -33.8861,
        "lng": 151.2111,
        "note": "get the cardamom bun",
        "maps": "https://maps.google.com/?cid=1234567890"
      }
    ]
  }
]
```

- `list` decides the cuisine. The ones the machine knows are `bar`, `cafe`,
  `euro`, `italian`, `jap` and `sando`. To add another, give it a name in
  `CUISINE` in `src/restaurants.ts` and a word, colours and mascot in
  `src/gacha/themes.ts`.
- `name`, `lat`, `lng` and `maps` are needed. `address` and `note` are
  optional. `maps` is the place's own Google Maps link; it is what Get
  directions opens, and it tells two entries for the same place apart.
- Delete every `placeId` you copied over from this repo's list: they belong
  to these places, not yours. Step 3 finds new ones.

Distance is measured from where each visitor says they are in the first-visit
steps. Until they say, it is the middle of Sydney's CBD: change `HOME` in
`src/prefs.ts` to move that.

No need to edit the file just to try your own places: in the first-visit
steps choose "Make your own" and paste a list of names. That list stays in
your browser.

## 3. Optional: Google's rating, photos and map

This part needs a Google Cloud account with billing turned on (Google asks for
a card). Google's price list gives 1,000 free place lookups and 1,000 free
photos a month, which is about 500 card opens; past that it charges.

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and
   make a project.
2. Turn on [Places API (New)](https://console.cloud.google.com/apis/library/places.googleapis.com)
   and [Maps Static API](https://console.cloud.google.com/apis/library/static-maps-backend.googleapis.com).
3. Open [Credentials](https://console.cloud.google.com/apis/credentials),
   choose **Create credentials**, then **API key**. Under **API
   restrictions**, restrict it to those two services.
4. In the project folder, make a file called `.env.local` with one line:

   ```
   VITE_GOOGLE_MAPS_KEY=your-key-here
   ```

5. Find each place's Google ID (once, and again whenever you add places):

   ```bash
   npm run places
   ```

   `npm run places -- --limit 5` tries just five first. It writes a `placeId`
   into `food list/restaurants.json` for every place it can match within
   150 metres, and lists the ones it could not.
6. Start the site again with `npm run dev`. Cards now show the rating, the
   review count, two photos and Google's map, fetched while the handle turns.

### Keep your key safe

- `.env.local` is ignored by git. Never commit it, and never paste the key
  into a file that is.
- The key ends up inside the built site (`npm run build`), where anyone who
  opens the page can read it. Before you put a build with your key on the
  internet, add a **website restriction** to the key in Google Cloud so it
  only works from your own address. To host a build with no key in it, run
  `VITE_GOOGLE_MAPS_KEY= npm run build`.
- Only the place ID is saved in the list. Google's terms do not allow saving
  its ratings or photos, so the site asks for them fresh each time.

## 4. Put it online

```bash
npm run build
```

The finished site is the `dist` folder: plain files that any static host can
serve. If it will live in a sub-folder of a site, build with
`npx vite build --base=/your-folder/`.

## 5. Optional: short share links

"Copy link for a mate" works on any host: the link carries the machine
itself. For a long list of your own places that link gets long (about 900
letters for 20 places), and some chat apps cut long links. To get short ones
(`?g=` and ten letters), host the site on [Vercel](https://vercel.com):

1. Import the repository as a Vercel project. It finds Vite by itself, and
   turns `api/link.ts` into the function that keeps the links.
2. In the project, open **Storage**, create a **Blob** store with
   **private** access, and connect it to the project.
3. Deploy again. The button now copies a short link.

Nothing goes in the code or in `.env.local`: on Vercel the function reaches
the store by itself. If the store is missing or does not answer, the button
quietly copies the long link instead. Run with `npm run dev`, there is no
link function, so you get long links there too.

Only machines are kept, each as one small text file named after its own
contents, so the same machine is only ever stored once.

## Sound effects

The machine's sounds are made in code (`src/gacha/audio.ts`). Copies of each
one as a WAV file are in [`sound effects/`](sound%20effects/).
