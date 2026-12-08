import * as THREE from 'three';

/**
 * The wear on a clear plastic pane, painted in greys: black is still clear,
 * white is scuffed until nothing shows through. Clear plastic on a machine
 * that gets handled all day is never clean. It fogs a little all over, goes
 * cloudy along the edges and the bottom where capsules knock against it, and
 * picks up rub marks and the odd long scratch.
 *
 * The same picture is used three ways (see clearPane in machine.ts): how much
 * of what is behind it hides, how much light it catches, and how dull its
 * reflection is.
 */

/** Painted pixels for each scene unit of pane. */
const DETAIL = 320;

/** How fogged the pane is where nothing else has marked it, 0 to 1. */
const FOG = 0.19;

/** A small random number generator with a seed, so the wear is the same on every visit. */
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

/** `w` and `h` are the pane's size in scene units. A different `seed` gives different marks. */
export function wearMap(w: number, h: number, seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = Math.round(w * DETAIL);
  c.height = Math.round(h * DETAIL);
  const g = c.getContext('2d');
  if (g) {
    const rand = seeded(seed);
    const between = (lo: number, hi: number) => lo + (hi - lo) * rand();
    const white = (alpha: number) => `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
    const area = w * h;
    // Work in scene units from here on.
    g.scale(DETAIL, DETAIL);
    g.fillStyle = `rgb(${Math.round(FOG * 255)}, ${Math.round(FOG * 255)}, ${Math.round(FOG * 255)})`;
    g.fillRect(0, 0, w, h);
    // Each mark adds to what is under it.
    g.globalCompositeOperation = 'lighter';

    // Cloudy along the edges, most of all along the bottom.
    const edge = (x0: number, y0: number, x1: number, y1: number, strength: number) => {
      const fade = g.createLinearGradient(x0, y0, x1, y1);
      fade.addColorStop(0, white(strength));
      fade.addColorStop(1, white(0));
      g.fillStyle = fade;
      g.fillRect(0, 0, w, h);
    };
    const rim = Math.min(0.2, h * 0.3);
    edge(0, 0, rim, 0, 0.2);
    edge(w, 0, w - rim, 0, 0.2);
    edge(0, 0, 0, rim, 0.14);
    edge(0, h, 0, h - rim * 2, 0.32);

    // Cloudy patches.
    for (let i = Math.round(area * 5) + 2; i > 0; i--) {
      const x = between(0, w);
      const y = between(0, h);
      const r = between(0.12, 0.38) * Math.min(1, h * 1.4);
      const patch = g.createRadialGradient(x, y, 0, x, y, r);
      patch.addColorStop(0, white(between(0.07, 0.17)));
      patch.addColorStop(1, white(0));
      g.fillStyle = patch;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // A slightly bent line from a point, off at an angle.
    g.lineCap = 'round';
    const mark = (x: number, y: number, angle: number, length: number, bend: number) => {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + dx * length * 0.5 - dy * bend, y + dy * length * 0.5 + dx * bend, x + dx * length, y + dy * length);
      g.stroke();
    };

    // Rub marks: little bunches of short strokes side by side.
    for (let i = Math.round(area * 20) + 3; i > 0; i--) {
      const x = between(0, w);
      const y = between(0, h);
      const angle = between(0, Math.PI);
      const gap = between(0.014, 0.03);
      const bend = between(-0.02, 0.02);
      for (let n = Math.round(between(3, 7)), k = 0; k < n; k++) {
        g.strokeStyle = white(between(0.16, 0.45));
        g.lineWidth = between(0.008, 0.016);
        const across = (k - n / 2) * gap;
        const along = between(-0.03, 0.03);
        mark(
          x - Math.sin(angle) * across + Math.cos(angle) * along,
          y + Math.cos(angle) * across + Math.sin(angle) * along,
          angle,
          between(0.05, 0.2),
          bend,
        );
      }
    }

    // The odd long scratch.
    for (let i = Math.round(area * 2) + 1; i > 0; i--) {
      g.strokeStyle = white(between(0.4, 0.65));
      g.lineWidth = between(0.007, 0.012);
      mark(between(0, w), between(0, h), between(0, Math.PI * 2), between(0.3, 0.9) * Math.min(1, h * 1.6), between(-0.08, 0.08));
    }
  }

  const tex = new THREE.CanvasTexture(c);
  // The pane's UVs are in scene units from its middle (see boxUV): stretch the picture over it once.
  tex.repeat.set(1 / w, 1 / h);
  tex.offset.set(0.5, 0.5);
  tex.anisotropy = 8;
  return tex;
}
