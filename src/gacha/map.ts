/**
 * The map on the card. For now it is a stand-in: a made-up patch of streets
 * with a pin in the middle, different for each place but showing nowhere
 * real. A real map needs each place's coordinates and somewhere to fetch the
 * map from; when those exist, this is the one function to replace.
 */

type G = CanvasRenderingContext2D;

const LAND = '#ebe7dd';
const BLOCK = '#ded9cc';
const PARK = '#bcdcab';
const WATER = '#a6cdea';
const STREET = '#ffffff';
const STREET_EDGE = '#dcd8cf';
const AVENUE = '#f5db8c';
const AVENUE_EDGE = '#e2c877';
const PIN = '#e2574c';
const PIN_EDGE = '#b5423a';

/** A small random number generator with a seed, so a place always gets the same streets. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn a place's name into a seed. */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Paint the map into a rounded box of the picture. */
export function drawMap(g: G, x: number, y: number, w: number, h: number, radius: number, seed: number) {
  const rand = seeded(seed);
  const between = (lo: number, hi: number) => lo + (hi - lo) * rand();
  const cx = x + w / 2;
  const cy = y + h / 2;
  // Far enough to cover the box whichever way the streets are turned.
  const far = Math.hypot(w, h) / 2 + 60;

  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.clip();
  g.fillStyle = LAND;
  g.fillRect(x, y, w, h);

  // The streets are a grid, turned a little.
  g.translate(cx, cy);
  g.rotate(between(-0.5, 0.5));
  const gap = between(104, 132);
  const shift = { x: between(0, gap), y: between(0, gap) };
  const lines: number[] = [];
  for (let v = -far - gap; v < far + gap; v += gap) lines.push(v);

  // A few city blocks a shade darker, a park, and water along one side.
  for (let i = 0; i < 9; i++) {
    const bx = lines[Math.floor(between(1, lines.length - 2))] + shift.x;
    const by = lines[Math.floor(between(1, lines.length - 2))] + shift.y;
    g.fillStyle = BLOCK;
    g.fillRect(bx, by, gap, gap);
  }
  const px = lines[Math.floor(between(2, lines.length - 3))] + shift.x;
  const py = lines[Math.floor(between(2, lines.length - 3))] + shift.y;
  g.fillStyle = PARK;
  g.beginPath();
  g.roundRect(px + 12, py + 12, gap * (rand() < 0.5 ? 2 : 1) - 24, gap - 24, 22);
  g.fill();

  g.lineCap = 'round';
  g.lineJoin = 'round';
  const side = rand() < 0.5 ? -1 : 1;
  const shore = side * between(far * 0.42, far * 0.6);
  g.strokeStyle = WATER;
  g.lineWidth = between(90, 150);
  g.beginPath();
  g.moveTo(-far, shore + between(-40, 40));
  g.bezierCurveTo(-far / 3, shore + side * 70, far / 3, shore - side * 50, far, shore + between(-40, 40));
  g.stroke();

  // Streets: every edge first, then every surface, so crossings join up.
  const avenue = { x: lines[Math.floor(lines.length / 2) + 1] + shift.x, y: lines[Math.floor(lines.length / 2) - 1] + shift.y };
  const stroke = (width: number, color: string, big: boolean) => {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.beginPath();
    if (big) {
      g.moveTo(avenue.x, -far);
      g.lineTo(avenue.x, far);
      g.moveTo(-far, avenue.y);
      g.lineTo(far, avenue.y);
    } else {
      for (const v of lines) {
        g.moveTo(v + shift.x, -far);
        g.lineTo(v + shift.x, far);
        g.moveTo(-far, v + shift.y);
        g.lineTo(far, v + shift.y);
      }
    }
    g.stroke();
  };
  stroke(22, STREET_EDGE, false);
  stroke(36, AVENUE_EDGE, true);
  stroke(15, STREET, false);
  stroke(28, AVENUE, true);
  g.restore();

  // The pin, standing in the middle with its point on the spot.
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.clip();
  const tip = cy + 34;
  g.fillStyle = 'rgba(40, 44, 60, 0.22)';
  g.beginPath();
  g.ellipse(cx, tip, 26, 9, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(cx, tip);
  g.bezierCurveTo(cx - 14, tip - 34, cx - 42, tip - 46, cx - 42, tip - 78);
  g.arc(cx, tip - 78, 42, Math.PI, 0);
  g.bezierCurveTo(cx + 42, tip - 46, cx + 14, tip - 34, cx, tip);
  g.fillStyle = PIN;
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = PIN_EDGE;
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(cx, tip - 78, 15, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // A thin line round the whole map.
  g.lineWidth = 4;
  g.strokeStyle = '#d6dae2';
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.stroke();
}
