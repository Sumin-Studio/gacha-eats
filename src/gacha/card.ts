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

function heart(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.beginPath();
  g.moveTo(x, y + s * 0.3);
  g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  g.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  g.fill();
}

function cardTexture(r: Restaurant): THREE.Texture {
  const W = 1200;
  const H = 800;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#fffaf3';
    g.fillRect(0, 0, W, H);

    g.strokeStyle = '#ffb3c7';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.setLineDash([2, 26]);
    g.beginPath();
    g.roundRect(48, 48, W - 96, H - 96, 70);
    g.stroke();
    g.setLineDash([]);

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#e58aa5';
    g.font = `700 44px ${FONT}`;
    g.fillText('きょうのごはん  ·  TODAY WE EAT AT', W / 2, 160);

    // Name: as big as fits on up to three lines.
    g.fillStyle = '#6b3a4b';
    let size = 150;
    let lines: string[] = [];
    for (; size >= 56; size -= 6) {
      g.font = `800 ${size}px ${FONT}`;
      lines = wrap(g, r.name, W - 220);
      if (lines.length * size * 1.1 <= 330 && lines.every((l) => g.measureText(l).width <= W - 220)) break;
    }
    const lh = size * 1.1;
    const mid = r.note ? 400 : 430;
    lines.forEach((l, i) => g.fillText(l, W / 2, mid + (i - (lines.length - 1) / 2) * lh));

    if (r.note) {
      g.font = `700 50px ${FONT}`;
      const w = Math.min(W - 260, g.measureText(r.note).width + 90);
      g.fillStyle = '#ffe6ee';
      g.beginPath();
      g.roundRect(W / 2 - w / 2, 605, w, 86, 43);
      g.fill();
      g.fillStyle = '#b0637b';
      g.fillText(r.note, W / 2, 650, W - 320);
    }

    g.fillStyle = '#ffb3c7';
    heart(g, 130, 105, 46);
    heart(g, W - 130, 105, 46);
    g.fillStyle = '#9be4cf';
    heart(g, 130, H - 150, 46);
    g.fillStyle = '#ffdf85';
    heart(g, W - 130, H - 150, 46);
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
