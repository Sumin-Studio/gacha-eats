# Sound effects

The machine's sounds, as WAV files (48 kHz, 16-bit, mono, each brought up to
about -3 dB so they are ready to drop into a video).

They are not recordings. The site makes its sounds in code
(`src/gacha/audio.ts`); these files are that same code played into a file. The
clicks and noises have a little randomness in them, so a file will not match
what you hear on the site sample for sample.

| File | What it is | Length |
| --- | --- | --- |
| `handle-click.wav` | One tooth of the handle's ratchet | 0.15 s |
| `handle-full-turn.wav` | A whole turn of the handle: 24 clicks | 1.3 s |
| `capsule-clunk.wav` | The capsule leaving the machine | 0.4 s |
| `capsule-thud.wav` | One bounce of the capsule | 0.3 s |
| `capsule-drop.wav` | The clunk and two bounces together, as the capsule lands in the tray | 0.7 s |
| `capsule-whoosh.wav` | The capsule flying up to the camera | 0.55 s |
| `capsule-pop.wav` | The capsule popping open | 0.35 s |
| `card-chime.wav` | The four rising notes as the card comes out | 1.2 s |
