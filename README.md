# Gohan Gacha (ごはんガチャ)

A 3D gacha machine that decides where to eat. It is modelled on the capsule-toy
machines you see all over Tokyo: a boxy unit on a wheeled base. Turn the
handle, a capsule drops into the outlet, tap it and it twists open to show a
restaurant.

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

- **Food options** lists every place with its cuisine as a tag, and lights up
  the one just picked.
- **Configurations** decides what the machine can hand out. Tap a cuisine to
  leave it out; one always stays in. Distance is shown but does nothing yet:
  it needs each place's location.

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
picture shakes, and a wheel of rays snaps out behind (`rays.ts`). The timings
are at the top of `scene.ts` (`CHARGE`, `HIT_STOP`, `QUAKE`, `FLASH_FADE`).
People who ask their device for less motion get a soft flash and no shake.

To change the look, start with the numbers at the top of `scene.ts`: `ROWS`
for the pixel size, `CAMERA_DISTANCE`, `VIEW` and `BULGE` for the fisheye, and
the `RetroShader` settings for the colour. The palette is at the top of
`machine.ts`.

## Run it

```bash
npm install
npm run dev
```

## Change the restaurants

Edit `src/restaurants.ts`. Each entry has a `name`, a `cuisine` (the tag in
the list, and what the configurations switch on and off) and an optional
`note` for the line under the name on the card (what to order, the suburb).
Every place comes up once before any repeats.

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
| `src/gacha/card.ts` | The printed restaurant card |
| `src/gacha/rays.ts` | The wheel of rays behind an opening capsule |
| `src/gacha/confetti.ts`, `audio.ts`, `tween.ts` | Confetti, synthesised sounds, animation helper |

Built with Vite, React, TypeScript and three.js. The models, printed labels
and sounds are all generated in code. The asset files are photographs of real
things, all CC0:

- `public/hdri/studio_small_08_1k.hdr`, the lighting, from Poly Haven.
- `public/textures/plastic013a-roughness.jpg`, handled plastic
  (ambientCG Plastic013A), for the body, the handle and the capsules,
  including the mist on their clear halves.
- `public/textures/plastic010-roughness.jpg`, smudged plastic
  (ambientCG Plastic010), for the base and the coin housing.
- `public/textures/fingerprints006-roughness.jpg`, fingerprints
  (ambientCG Fingerprints006), for the clear panes and the outlet flap.

The scans only change how shiny a surface is from place to place, so they show
in the reflections and nowhere else. The metal parts have no scan: they are too
small for one to read as anything but noise. At this pixel size the scans are
barely visible; they matter again if `ROWS` is raised.
