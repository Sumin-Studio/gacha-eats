# Gohan Gacha (ごはんガチャ)

A 3D gacha machine that decides where to eat, standing on a grubby Tokyo back street at night. Twist the dial, a capsule drops
into the tray, tap it and it twists open to show a restaurant.

## Run it

```bash
npm install
npm run dev
```

## Change the restaurants

Edit `src/restaurants.ts`. Each entry has a `name` and an optional `note`
(cuisine, suburb, what to order). Every place comes up once before any repeats.

## How to play

- Drag the dial clockwise for one full turn, or just tap it (or press Space).
- Tap the capsule in the tray to open it.
- Tap anywhere to go again.

## What is where

| File | What it does |
| --- | --- |
| `src/gacha/machine.ts` | The machine model: body, dome, dial, chute, face |
| `src/gacha/street.ts` | The street: tiled wall, shutter, wet pavement, lantern, sign, crates, cone, neon light |
| `src/gacha/env.ts` | Loads the night-street lighting photo |
| `src/gacha/capsules.ts` | Capsule model and the tumbling in the dome |
| `src/gacha/scene.ts` | Camera, input, and the twist, drop and open sequence |
| `src/gacha/card.ts` | The printed restaurant card |
| `src/gacha/confetti.ts`, `audio.ts`, `tween.ts` | Confetti, synthesised sounds, animation helper |

Built with Vite, React, TypeScript and three.js. Models, textures and sounds
are all generated in code. The one asset file is the lighting photo,
`public/hdri/cobblestone_street_night_1k.hdr`, from Poly Haven (CC0).
