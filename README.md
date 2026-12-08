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
| `src/gacha/env.ts` | Loads the studio lighting photo |
| `src/gacha/textures.ts` | Soft gloss variation for the plastic and a trace of haze for the clear panes. No bumps or painted wear: the surfaces are smooth, like the real thing |
| `src/gacha/capsules.ts` | Capsule model and the tumbling in the bins |
| `src/gacha/scene.ts` | Camera, input, and the twist, drop and open sequence |
| `src/gacha/card.ts` | The printed restaurant card |
| `src/gacha/confetti.ts`, `audio.ts`, `tween.ts` | Confetti, synthesised sounds, animation helper |

Built with Vite, React, TypeScript and three.js. Models, textures and sounds
are all generated in code. The one asset file is the lighting photo,
`public/hdri/studio_small_08_1k.hdr`, from Poly Haven (CC0).
