/**
 * The cloth behind a card: the flag of the cuisine's country, or a gingham
 * check in the card's colour for a cuisine that is not a country. They are
 * painted plainly here, at full colour. The card (card.ts) washes them out,
 * lets them wave and fades their edges into the backdrop.
 */

export type Flag = 'china' | 'japan' | 'korea' | 'india' | 'mexico' | 'italy' | 'vietnam' | 'usa' | 'europe';

type G = CanvasRenderingContext2D;

/** Every flag is painted three wide by two tall, whatever its own shape, so they all hang the same. */
const W = 720;
const H = 480;

/** A five-pointed star. `turn` is which way its first point aims: 0 is straight up. */
function star(g: G, x: number, y: number, r: number, turn = 0) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / 5;
    const reach = i % 2 === 0 ? r : r * 0.382;
    g.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
  }
  g.closePath();
  g.fill();
}

/** Bands side by side, or stacked. */
function bands(g: G, colors: string[], stacked = false) {
  colors.forEach((color, i) => {
    g.fillStyle = color;
    if (stacked) g.fillRect(0, (H * i) / colors.length, W, H / colors.length + 1);
    else g.fillRect((W * i) / colors.length, 0, W / colors.length + 1, H);
  });
}

const PAINT: Record<Flag, (g: G) => void> = {
  china(g) {
    g.fillStyle = '#de2910';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffde00';
    const big = { x: W / 6, y: H / 4 };
    star(g, big.x, big.y, H * 0.15);
    // Four small stars, each with a point aimed at the big one.
    for (const [x, y] of [
      [W / 3, H / 10],
      [W * 0.4, H / 5],
      [W * 0.4, H * 0.35],
      [W / 3, H * 0.45],
    ]) {
      star(g, x, y, H * 0.05, Math.atan2(big.y - y, big.x - x) + Math.PI / 2);
    }
  },
  japan(g) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#bc002d';
    g.beginPath();
    g.arc(W / 2, H / 2, H * 0.3, 0, Math.PI * 2);
    g.fill();
  },
  korea(g) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    const R = H / 4;
    const slant = Math.atan2(2, 3);
    // The red and blue swirl in the middle, tipped along the flag's diagonal.
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate(slant);
    g.fillStyle = '#0047a0';
    g.beginPath();
    g.arc(0, 0, R, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#cd2e3a';
    g.beginPath();
    g.arc(0, 0, R, Math.PI, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(-R / 2, 0, R / 2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#0047a0';
    g.beginPath();
    g.arc(R / 2, 0, R / 2, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // Four sets of three bars, one toward each corner. true is a whole bar, false a broken one.
    const sets: [number, boolean[]][] = [
      [Math.PI + slant, [true, true, true]],
      [-slant, [false, true, false]],
      [Math.PI - slant, [true, false, true]],
      [slant, [false, false, false]],
    ];
    const thick = R / 6;
    const gap = R / 12;
    g.fillStyle = '#17171a';
    for (const [way, bars] of sets) {
      g.save();
      g.translate(W / 2, H / 2);
      g.rotate(way);
      bars.forEach((whole, i) => {
        const x = R * 1.5 + i * (thick + gap);
        if (whole) g.fillRect(x, -R / 2, thick, R);
        else {
          g.fillRect(x, -R / 2, thick, R / 2 - gap / 2);
          g.fillRect(x, gap / 2, thick, R / 2 - gap / 2);
        }
      });
      g.restore();
    }
  },
  india(g) {
    bands(g, ['#ff9933', '#ffffff', '#138808'], true);
    // The wheel: a rim, a hub and twenty-four spokes.
    const r = (H / 3) * 0.44;
    g.strokeStyle = '#000080';
    g.fillStyle = '#000080';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(W / 2, H / 2, r, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 3;
    g.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      g.moveTo(W / 2, H / 2);
      g.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
    }
    g.stroke();
    g.beginPath();
    g.arc(W / 2, H / 2, r * 0.18, 0, Math.PI * 2);
    g.fill();
  },
  mexico(g) {
    bands(g, ['#006847', '#ffffff', '#ce1126']);
    // The arms in the middle, much simplified: a brown eagle on a green cactus, over a wreath.
    const x = W / 2;
    const y = H / 2;
    g.lineCap = 'round';
    g.strokeStyle = '#4f8a3a';
    g.lineWidth = 12;
    g.beginPath();
    g.arc(x, y + 4, 64, Math.PI * 0.12, Math.PI * 0.88);
    g.stroke();
    g.fillStyle = '#6a9f3f';
    g.beginPath();
    g.ellipse(x, y + 44, 28, 15, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8a5a2b';
    g.beginPath();
    g.ellipse(x, y - 4, 34, 44, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(x - 16, y - 46, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#6b431f';
    g.beginPath();
    g.ellipse(x + 20, y - 8, 24, 38, -0.35, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e0b040';
    g.beginPath();
    g.moveTo(x - 30, y - 50);
    g.lineTo(x - 46, y - 42);
    g.lineTo(x - 28, y - 38);
    g.closePath();
    g.fill();
  },
  // The flag of Europe: a ring of twelve gold stars on blue, every star upright.
  europe(g) {
    g.fillStyle = '#003399';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffcc00';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      star(g, W / 2 + Math.sin(a) * (H / 3), H / 2 - Math.cos(a) * (H / 3), H / 18);
    }
  },
  italy(g) {
    bands(g, ['#009246', '#ffffff', '#ce2b37']);
  },
  vietnam(g) {
    g.fillStyle = '#da251d';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffff00';
    star(g, W / 2, H / 2, H * 0.3);
  },
  usa(g) {
    const stripe = H / 13;
    for (let i = 0; i < 13; i++) {
      g.fillStyle = i % 2 === 0 ? '#b22234' : '#ffffff';
      g.fillRect(0, i * stripe, W, stripe + 1);
    }
    const cw = W * 0.42;
    const ch = stripe * 7;
    g.fillStyle = '#3c3b6e';
    g.fillRect(0, 0, cw, ch);
    // Fifty stars: rows of six and five in turn.
    g.fillStyle = '#ffffff';
    for (let row = 0; row < 9; row++) {
      const count = row % 2 === 0 ? 6 : 5;
      for (let i = 0; i < count; i++) {
        const x = (cw / 12) * (row % 2 === 0 ? 1 + i * 2 : 2 + i * 2);
        star(g, x, (ch / 10) * (row + 1), 9);
      }
    }
  },
};

function canvas(): [HTMLCanvasElement, G | null] {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return [c, c.getContext('2d')];
}

export function paintFlag(flag: Flag): HTMLCanvasElement {
  const [c, g] = canvas();
  if (g) PAINT[flag](g);
  return c;
}

/** A gingham check: white, with stripes of one colour both ways that go darker where they cross. */
export function paintCheck(color: string): HTMLCanvasElement {
  const [c, g] = canvas();
  if (g) {
    const cell = 60;
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.fillStyle = color;
    g.globalAlpha = 0.5;
    for (let x = 0; x < W; x += cell * 2) g.fillRect(x, 0, cell, H);
    for (let y = 0; y < H; y += cell * 2) g.fillRect(0, y, W, cell);
  }
  return c;
}
