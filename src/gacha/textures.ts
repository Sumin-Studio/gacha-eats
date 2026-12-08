import * as THREE from 'three';

/**
 * Moulded plastic and plated metal are smooth, so nothing here draws bumps,
 * grain, scratches or stains. The only thing these maps vary is how glossy
 * a surface is, in broad soft patches: the unevenness a wiped-down, handled
 * surface has, which shows only as a slight wobble in its reflections.
 */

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

function make(size: number, draw: (g: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  if (g) draw(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Soft light and dark patches, wrapped around the edges so the tile repeats without a seam. */
function patches(
  g: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  count: number,
  minR: number,
  maxR: number,
  alpha: number,
  lightOnly = false,
) {
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = minR + rand() * (maxR - minR);
    const v = lightOnly || rand() < 0.5 ? 255 : 0;
    const a = alpha * (0.4 + rand() * 0.6);
    for (const ox of [-size, 0, size])
      for (const oy of [-size, 0, size]) {
        const cx = x + ox;
        const cy = y + oy;
        if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
        const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, `rgba(${v},${v},${v},${a})`);
        grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
        g.fillStyle = grad;
        g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
  }
}

export interface SurfaceMaps {
  /** Roughness for opaque plastic: broad, soft gloss variation. Tiles. */
  gloss: THREE.Texture;
  /** Colour for clear panes: clean, with a little dust settled along the bottom. */
  haze: THREE.Texture;
  /** Roughness for clear panes: mostly glassy, softer where it has been touched. */
  hazeRough: THREE.Texture;
}

let cached: SurfaceMaps | undefined;

export function surfaceMaps(): SurfaceMaps {
  if (cached) return cached;

  const gloss = make(512, (g, s) => {
    g.fillStyle = '#d4d4d4';
    g.fillRect(0, 0, s, s);
    patches(g, s, seeded(11), 46, 50, 190, 0.1);
  });
  // One tile covers about three units, so a patch is a hand-span or more across.
  gloss.repeat.set(0.33, 0.33);

  const haze = make(1024, (g, s) => {
    g.fillStyle = '#707070';
    g.fillRect(0, 0, s, s);
    patches(g, s, seeded(23), 14, 120, 330, 0.07, true);
    const dust = g.createLinearGradient(0, s * 0.8, 0, s);
    dust.addColorStop(0, 'rgba(255,255,255,0)');
    dust.addColorStop(1, 'rgba(255,255,255,0.3)');
    g.fillStyle = dust;
    g.fillRect(0, s * 0.8, s, s * 0.2);
  });
  haze.colorSpace = THREE.SRGBColorSpace;

  const hazeRough = make(512, (g, s) => {
    g.fillStyle = '#5c5c5c';
    g.fillRect(0, 0, s, s);
    patches(g, s, seeded(37), 20, 60, 200, 0.16, true);
  });

  cached = { gloss, haze, hazeRough };
  return cached;
}

/**
 * Give a geometry UVs in world units, projected along whichever axis each
 * face points down, so a tiling map keeps one scale on every part.
 */
export function boxUV(geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  if (!pos || !nor) return;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    let u: number;
    let v: number;
    if (nx >= ny && nx >= nz) {
      u = pos.getZ(i);
      v = pos.getY(i);
    } else if (ny >= nz) {
      u = pos.getX(i);
      v = pos.getZ(i);
    } else {
      u = pos.getX(i);
      v = pos.getY(i);
    }
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
