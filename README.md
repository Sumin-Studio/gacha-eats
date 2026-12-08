# Gohan Gacha (ごはんガチャ)

A 3D gacha machine that decides where to eat. It is modelled on the capsule-toy
machines you see all over Tokyo: a white boxy unit on a wheeled base, on a plain backdrop. Turn the handle, a capsule drops
into the outlet, tap it and it twists open to show a restaurant.

## Run it

```bash
npm install
npm run dev
```

## Change the restaurants

Edit `src/restaurants.ts`. Each entry has a `name` and an optional `note`
(cuisine, suburb, what to order). Every place comes up once before any repeats.

## How to play

- Drag the handle clockwise for one full turn, or just tap it (or press Space).
- Tap the capsule in the outlet to open it.
- Tap anywhere to go again.

## What is where

| File | What it does |
| --- | --- |
| `src/gacha/machine.ts` | The machine model: cabinet, capsule bin, display card, handle, coin slot, outlet and flap |
| `src/gacha/env.ts` | The lighting: the studio photo as fill, plus a softbox front left and a strip light behind |
| `src/gacha/textures.ts` | Loads scans of real surfaces and applies them as the finish of the plastic and the clear panes. Nothing is drawn in code |
| `src/gacha/capsules.ts` | Capsule model and the tumbling in the bins |
| `src/gacha/scene.ts` | Camera, input, and the twist, drop and open sequence |
| `src/gacha/card.ts` | The printed restaurant card |
| `src/gacha/confetti.ts`, `audio.ts`, `tween.ts` | Confetti, synthesised sounds, animation helper |

Built with Vite, React, TypeScript and three.js. The models, printed labels
and sounds are all generated in code. The asset files are photographs of real
things, all CC0:

- `public/hdri/studio_small_08_1k.hdr`, the lighting, from Poly Haven.
- `public/textures/plastic013a-roughness.jpg`, handled white plastic
  (ambientCG Plastic013A), for the body, the handle and the capsules.
- `public/textures/plastic010-roughness.jpg`, smudged plastic
  (ambientCG Plastic010), for the dark base and the coin housing.
- `public/textures/fingerprints006-roughness.jpg`, fingerprints
  (ambientCG Fingerprints006), for the clear panes and the outlet flap.

The scans only change how shiny a surface is from place to place, so they show
in the reflections and nowhere else. The metal parts have no scan: they are too
small for one to read as anything but noise.
