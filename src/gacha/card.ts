import * as THREE from 'three';
import { roundedRect } from './machine';
import type { Restaurant } from '../restaurants';

const FONT = `ui-rounded, 'SF Pro Rounded', 'Hiragino Maru Gothic ProN', 'Arial Rounded MT Bold', system-ui, sans-serif`;
export const CARD_W = 1.5;
export const CARD_H = 1.0;

function wrap(g: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** A four-pointed twinkle. */
function sparkle(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  g.moveTo(x, y - r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.quadraticCurveTo(x, y, x, y + r);
  g.quadraticCurveTo(x, y, x - r, y);
  g.quadraticCurveTo(x, y, x, y - r);
  g.fill();
}

// Darker than it will look: the card glows a little, which lifts it.
const INK = '#3b4678';
const PINK = '#dc87a8';

/**
 * The picture is drawn with about 300 rows of pixels, and this card fills
 * most of it, so everything on it is big and bold enough to survive that.
 */
function cardTexture(r: Restaurant): THREE.Texture {
  const W = 1200;
  const H = 800;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (g) {
    // Pale sky to pale pink. The dither turns the blend into bands of dots.
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#e6eef7');
    sky.addColorStop(1, '#f7e8ee');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    g.strokeStyle = '#9db4dc';
    g.lineWidth = 30;
    g.beginPath();
    g.roundRect(15, 15, W - 30, H - 30, 58);
    g.stroke();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 10;
    g.beginPath();
    g.roundRect(38, 38, W - 76, H - 76, 40);
    g.stroke();

    g.textAlign = 'center';
    g.textBaseline = 'middle';

    // Heading, on a pink tab.
    const heading = 'TODAY WE EAT AT';
    g.font = `800 64px ${FONT}`;
    const tab = g.measureText(heading).width + 110;
    g.fillStyle = PINK;
    g.beginPath();
    g.roundRect(W / 2 - tab / 2, 96, tab, 108, 54);
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillText(heading, W / 2, 152);

    // Name: as big as fits on up to three lines, with a hard pink shadow.
    let size = 176;
    let lines: string[] = [];
    for (; size >= 64; size -= 8) {
      g.font = `800 ${size}px ${FONT}`;
      lines = wrap(g, r.name, W - 200);
      if (lines.length * size * 1.08 <= 340 && lines.every((l) => g.measureText(l).width <= W - 200)) break;
    }
    const lh = size * 1.08;
    const mid = 420;
    const drop = Math.round(size * 0.05);
    lines.forEach((l, i) => {
      const y = mid + (i - (lines.length - 1) / 2) * lh;
      g.fillStyle = '#efc4d5';
      g.fillText(l, W / 2 + drop, y + drop);
      g.fillStyle = INK;
      g.fillText(l, W / 2, y);
    });

    // The line under the name: the note if the place has one, or else its cuisine.
    const tag = r.note ?? r.cuisine;
    g.font = `800 64px ${FONT}`;
    const tagW = Math.min(W - 240, g.measureText(tag).width + 110);
    g.fillStyle = '#eadf94';
    g.beginPath();
    g.roundRect(W / 2 - tagW / 2, 614, tagW, 108, 54);
    g.fill();
    g.fillStyle = INK;
    g.fillText(tag, W / 2, 670, W - 340);

    g.fillStyle = '#8ec5ee';
    sparkle(g, 132, 150, 58);
    g.fillStyle = '#e2d57c';
    sparkle(g, W - 132, 150, 58);
    g.fillStyle = PINK;
    sparkle(g, 126, H - 132, 40);
    g.fillStyle = '#8ec5ee';
    sparkle(g, W - 126, H - 132, 40);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** The slip of paper inside the capsule, printed with the restaurant. */
export function makeCard(r: Restaurant): THREE.Mesh {
  const geo = new THREE.ShapeGeometry(roundedRect(CARD_W, CARD_H, 0.09), 16);
  // ShapeGeometry UVs are in shape units; map them onto 0..1.
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / CARD_W + 0.5, uv.getY(i) / CARD_H + 0.5);
  const map = cardTexture(r);
  const mat = new THREE.MeshStandardMaterial({
    map,
    roughness: 0.85,
    side: THREE.DoubleSide,
    // A touch of its own light, so the paper stays bright and easy to read.
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.28,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

export function disposeCard(card: THREE.Mesh) {
  const mat = card.material as THREE.MeshStandardMaterial;
  mat.map?.dispose();
  mat.dispose();
  card.geometry.dispose();
}
