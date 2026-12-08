/**
 * A word in block print, the way the effect words are drawn in Micro Manager:
 * big, heavy, sharp letters in solid white that lean, set close together and
 * a little jumbled, with the colour behind them. The colour is two solid
 * bulges that follow the word's shape, each reaching further out than the
 * last and stepped down and to the right. No line round the letters, no
 * fade, no shine.
 */

/** Letter size the word is painted at, in pixels. Everything else is a share of this. */
const SIZE = 240;
/** How far the letters lean: sideways shift for each unit of height. */
const LEAN = 0.16;
/** Letters sit this close: 1 is their natural spacing. */
const TIGHT = 0.93;
/** How far each bulge reaches past the letters, and how far it is stepped down and right. Inner, then outer. */
const REACH = [0.085, 0.17];
const STEP = [0.02, 0.055];
/** The second row is this much smaller, and starts this far to the right. */
const ROW_2_SIZE = 0.86;
const ROW_2_STEP = 0.42;
/** How much each letter is turned (radians), lifted and resized, for good. */
const JUMBLE = { turn: 0.06, lift: 0.045, size: 0.07 };

const HEAVY_CJK = `'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Apple SD Gothic Neo', 'Kohinoor Devanagari', 'Noto Sans CJK JP', 'Yu Gothic', sans-serif`;
const HEAVY_LATIN = `system-ui, -apple-system, 'Helvetica Neue', 'Arial Black', ${HEAVY_CJK}`;
/** Words in the Latin alphabet, accents included, get the Latin face; everything else the heavy Japanese one. */
const LATIN = /^[ -ɏḀ-ỿ]+$/;

/** The same word always gets the same jumble. */
function noise(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

function letters(text: string): string[] {
  // Split by whole written letters, so a vowel sign stays on its consonant and an accent on its letter.
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);
  }
  return Array.from(text);
}

export interface BlockWord {
  canvas: HTMLCanvasElement;
  /** The picture's size, in letter sizes: a width of 3 is three letters wide. */
  width: number;
  height: number;
}

interface Glyph {
  text: string;
  x: number;
  y: number;
  size: number;
  turn: number;
}

/** `colors` are the bulges: the one next to the letters, then the one further out. */
export function blockWord(text: string, colors: [string, string]): BlockWord {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  if (!g) return { canvas, width: 1, height: 1 };
  const family = LATIN.test(text) ? HEAVY_LATIN : HEAVY_CJK;
  const font = (size: number) => `900 ${size}px ${family}`;

  // Lay the letters out, row by row, around (0, 0).
  const glyphs: Glyph[] = [];
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  let y = 0;
  text.split(' ').forEach((row, r) => {
    const size = SIZE * (r === 0 ? 1 : ROW_2_SIZE);
    g.font = font(size);
    const ink = g.measureText(row);
    const up = ink.actualBoundingBoxAscent;
    const down = ink.actualBoundingBoxDescent;
    if (r > 0) y += up + SIZE * 0.1;
    let x = r * SIZE * ROW_2_STEP;
    letters(row).forEach((letter, i) => {
      const seed = letter.codePointAt(0)! + i * 17 + r * 101;
      const wide = g.measureText(letter).width * TIGHT;
      glyphs.push({
        text: letter,
        x: x + wide / 2,
        y: y + noise(seed + 1) * JUMBLE.lift * size,
        size: size * (1 + noise(seed + 2) * JUMBLE.size),
        turn: noise(seed) * JUMBLE.turn,
      });
      x += wide;
    });
    left = Math.min(left, r * SIZE * ROW_2_STEP);
    right = Math.max(right, x);
    top = Math.min(top, y - up);
    bottom = Math.max(bottom, y + down);
    y += down;
  });

  // Room round the letters for the bulges, the lean and the jumble.
  const margin = SIZE * (REACH[1] + STEP[1] + 0.1);
  const lean = (bottom - top) * LEAN;
  canvas.width = Math.ceil(right - left + margin * 2 + lean);
  canvas.height = Math.ceil(bottom - top + margin * 2);
  const middle = (top + bottom) / 2;

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const draw = (color: string, reach: number, step: number) => {
    g.fillStyle = color;
    g.strokeStyle = color;
    for (const glyph of glyphs) {
      g.save();
      g.translate(margin + lean / 2 - left + step * SIZE, margin - top + step * SIZE);
      // Lean about the middle of the word, so it stays where it was.
      g.transform(1, 0, -LEAN, 1, LEAN * middle, 0);
      g.translate(glyph.x, glyph.y);
      g.rotate(glyph.turn);
      g.font = font(glyph.size);
      if (reach > 0) {
        g.lineWidth = reach * SIZE * 2;
        g.strokeText(glyph.text, 0, 0);
      }
      g.fillText(glyph.text, 0, 0);
      g.restore();
    }
  };
  draw(colors[1], REACH[1], STEP[1]);
  draw(colors[0], REACH[0], STEP[0]);
  draw('#ffffff', 0, 0);

  return { canvas, width: canvas.width / SIZE, height: canvas.height / SIZE };
}
