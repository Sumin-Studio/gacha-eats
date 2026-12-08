import * as THREE from 'three';
import type { Mascot } from './themes';

/**
 * The mascots that peek over a card, one paw on its edge and the other
 * holding a dish up. They are little low-poly models in the manner of an
 * early-2000s console game: a big round head with the face painted on as a
 * texture, simple shapes with few sides, and flat colours. The picture's low
 * resolution and dither (scene.ts) do the rest.
 *
 * Sizes in here are in heads: a head is 1 from its middle to its side. The
 * model's origin is on the card's top edge, with the card's face at z = 0 and
 * the camera out along +z.
 */

type V = [number, number, number];

const INK = '#2a2630';
const WHITE = '#ffffff';
/** How much of its own colour a surface gives off, so shaded sides stay soft and flat, like an old console's lighting. */
const GLOW = 0.2;
/** Painted pixels across a head's texture, which wraps right round it. */
const SKIN = 512;

/** How far behind the card the mascot stands, and how far it leans over the edge once it is up. */
const STAND_BACK = 1.2;
const LEAN = 0.3;
/** Where the paw that holds the dish is, and where the one on the card's edge rests. */
const SHOULDER: V = [-0.52, 0.05, 0.05];
const ELBOW: V = [-1.22, 0.85, 0.15];
const HAND: V = [-1.5, 1.78, 0.3];
const GRIP: V = [0.95, 0.2, 0.15];
const DISH_SIZE = 0.95;

/** Reaches of the whole model, in heads, for whoever lays it out: up from the card's edge, and to either side. */
export const MASCOT_REACH = { up: 3.15, left: 2.2, right: 2.3 };

// ---------- building blocks ----------

function put<T extends THREE.Object3D>(o: T, at: V, turn: V = [0, 0, 0]): T {
  o.position.set(at[0], at[1], at[2]);
  o.rotation.set(turn[0], turn[1], turn[2]);
  return o;
}

/** Degrees round the head (0 is the face, + is to the viewer's right) and up it (+ is up). */
interface Painter {
  oval(lon: number, lat: number, rx: number, ry: number, color: string, tilt?: number): void;
  /** A line through these points, given as lon, lat, lon, lat… */
  line(points: number[], width: number, color: string): void;
  /** A filled shape through these points. */
  shape(points: number[], color: string): void;
}

/** A texture that wraps right round a ball, with the middle of the canvas on the ball's front. */
function skin(base: string, draw: (p: Painter) => void, size = SKIN): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size / 2;
  const g = c.getContext('2d');
  if (g) {
    const k = size / 360;
    const x = (lon: number) => size / 2 + lon * k;
    const y = (lat: number) => size / 4 - lat * k;
    const trace = (points: number[]) => {
      g.beginPath();
      for (let i = 0; i < points.length; i += 2) {
        if (i === 0) g.moveTo(x(points[i]), y(points[i + 1]));
        else g.lineTo(x(points[i]), y(points[i + 1]));
      }
    };
    g.fillStyle = base;
    g.fillRect(0, 0, c.width, c.height);
    draw({
      oval(lon, lat, rx, ry, color, tilt = 0) {
        g.fillStyle = color;
        g.beginPath();
        g.ellipse(x(lon), y(lat), rx * k, ry * k, -tilt, 0, Math.PI * 2);
        g.fill();
      },
      line(points, width, color) {
        g.strokeStyle = color;
        g.lineWidth = width * k;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        trace(points);
        g.stroke();
      },
      shape(points, color) {
        g.fillStyle = color;
        trace(points);
        g.closePath();
        g.fill();
      },
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // A ball's front is a quarter of the way round its texture: slide the texture so the canvas's middle lands there.
  tex.wrapS = THREE.RepeatWrapping;
  tex.offset.x = 0.25;
  // Blocky up close, like a small texture on an old console.
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

/** Makes the parts, and remembers what to throw away afterwards. */
class Kit {
  private readonly flat = new Map<string, THREE.MeshStandardMaterial>();
  private readonly made: { dispose(): void }[] = [];

  private keep<T extends { dispose(): void }>(thing: T): T {
    this.made.push(thing);
    return thing;
  }

  mat(color: string, bothSides = false): THREE.MeshStandardMaterial {
    const key = `${color}${bothSides ? '2' : ''}`;
    let m = this.flat.get(key);
    if (!m) {
      m = this.keep(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.85,
          emissive: color,
          emissiveIntensity: GLOW,
          side: bothSides ? THREE.DoubleSide : THREE.FrontSide,
        }),
      );
      this.flat.set(key, m);
    }
    return m;
  }

  skin(base: string, draw: (p: Painter) => void, size = SKIN): THREE.CanvasTexture {
    return this.keep(skin(base, draw, size));
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    const m = new THREE.Mesh(this.keep(geometry), material);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  ball(r: number, color: string, squash: V = [1, 1, 1], across = 8, down = 6) {
    const m = this.mesh(new THREE.SphereGeometry(r, across, down), this.mat(color));
    m.scale.set(squash[0], squash[1], squash[2]);
    return m;
  }

  /** A ball wearing a painted texture. */
  painted(r: number, tex: THREE.CanvasTexture, squash: V = [1, 1, 1], across = 16, down = 12) {
    const material = this.keep(
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: GLOW }),
    );
    const m = this.mesh(new THREE.SphereGeometry(r, across, down), material) as THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
    m.scale.set(squash[0], squash[1], squash[2]);
    return m;
  }

  /** The top half of a ball: a bun, a mound of rice. */
  dome(r: number, color: string, squash: V = [1, 1, 1], across = 10) {
    const m = this.mesh(new THREE.SphereGeometry(r, across, 5, 0, Math.PI * 2, 0, Math.PI / 2), this.mat(color));
    m.scale.set(squash[0], squash[1], squash[2]);
    return m;
  }

  cyl(top: number, bottom: number, height: number, color: string, sides = 10) {
    return this.mesh(new THREE.CylinderGeometry(top, bottom, height, sides), this.mat(color));
  }

  cone(r: number, height: number, color: string, sides = 5) {
    return this.mesh(new THREE.ConeGeometry(r, height, sides), this.mat(color));
  }

  box(w: number, h: number, d: number, color: string) {
    return this.mesh(new THREE.BoxGeometry(w, h, d), this.mat(color));
  }

  ring(r: number, thick: number, color: string, arc = Math.PI * 2, sides = 10) {
    return this.mesh(new THREE.TorusGeometry(r, thick, 5, sides, arc), this.mat(color));
  }

  /** The bottom half of a flat disc, seen from both sides: one side of a folded tortilla. */
  halfDisc(r: number, color: string) {
    return this.mesh(new THREE.CircleGeometry(r, 10, Math.PI, Math.PI), this.mat(color, true));
  }

  /** A limb from one point to another, thicker or thinner at either end. */
  limb(from: V, to: V, rFrom: number, rTo: number, color: string, sides = 6) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const m = this.cyl(rTo, rFrom, a.distanceTo(b), color, sides);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    return m;
  }

  dispose() {
    for (const thing of this.made) thing.dispose();
  }
}

// ---------- faces ----------

interface EyeLook {
  spread?: number;
  lat?: number;
  size?: number;
  color?: string;
  /** The colour of the line a shut eye makes, where the eye sits on dark fur. */
  shut?: string;
}

/** Two big dark eyes with a glint, or two happy curves when they are shut. */
function eyes(p: Painter, shut: boolean, look: EyeLook = {}) {
  const { spread = 21, lat = 4, size = 1, color = INK } = look;
  for (const side of [-1, 1]) {
    const lon = side * spread;
    if (shut) {
      const w = 7 * size;
      p.line([lon - w, lat + 1.2, lon - w / 2, lat - 1.8 * size, lon + w / 2, lat - 1.8 * size, lon + w, lat + 1.2], 2.2, look.shut ?? color);
      continue;
    }
    p.oval(lon, lat, 6.6 * size, 9.4 * size, color);
    p.oval(lon - 2 * size, lat + 3.8 * size, 2.5 * size, 3 * size, WHITE);
    p.oval(lon + 2.4 * size, lat - 4.4 * size, 1.4 * size, 1.4 * size, WHITE);
  }
}

function blush(p: Painter, spread = 34, lat = -13, color = '#f6a0b2') {
  for (const side of [-1, 1]) p.oval(side * spread, lat, 6.5, 3.8, color);
}

/** A small cat mouth: a w. */
function mouth(p: Painter, lat: number, w = 5.5, width = 1.6, color = INK) {
  p.line([-w, lat + 1.6, -w / 2, lat - 1.4, 0, lat + 1.8, w / 2, lat - 1.4, w, lat + 1.6], width, color);
}

// ---------- parts of heads ----------

function roundEars(k: Kit, head: THREE.Group, color: string, inner?: string) {
  for (const side of [-1, 1]) {
    head.add(put(k.ball(0.36, color, [1, 1, 0.55]), [side * 0.74, 0.7, -0.08]));
    if (inner) head.add(put(k.ball(0.2, inner, [1, 1, 0.4]), [side * 0.72, 0.68, 0.1]));
  }
}

function pointEars(k: Kit, head: THREE.Group, colors: [string, string], inner: string, tall = 0.74) {
  [-1, 1].forEach((side, i) => {
    const ear = put(k.cone(0.46, tall, colors[i], 4), [side * 0.6, 0.88, -0.05], [0, Math.PI / 4, -side * 0.36]);
    ear.scale.z = 0.6;
    const lining = put(k.cone(0.27, tall * 0.62, inner, 4), [side * 0.59, 0.82, 0.12], [0, Math.PI / 4, -side * 0.36]);
    lining.scale.z = 0.5;
    head.add(ear, lining);
  });
}

/** A snout: a pale bump with a mouth painted on it, and a nose on top. */
function snout(k: Kit, head: THREE.Group, color: string, nose: string, size = 0.42, long = 0.8) {
  const tex = k.skin(color, (p) => mouth(p, -30, 22, 6), 128);
  head.add(put(k.painted(size, tex, [1.2, 0.82, long], 10, 8), [0, -0.3, 0.8]));
  head.add(put(k.ball(0.12, nose, [1.35, 0.9, 0.9]), [0, -0.16, 0.82 + size * long]));
}

// ---------- who is who ----------

interface Species {
  /** The head's own colour, and the colours of the body, the arms and the paws. */
  fur: string;
  body: string;
  arm: string;
  paw: string;
  /** How wide the head is. 1.1 if left out. */
  wide?: number;
  face(p: Painter, shut: boolean): void;
  /** Ears, snout, horns: whatever stands off the head. */
  extras(k: Kit, head: THREE.Group): void;
  /** A bell at the neck in place of the neckerchief's knot. */
  bell?: boolean;
}

const COAL = '#343846';
const CREAM = '#fff6e6';

const SPECIES: Record<Mascot, Species> = {
  panda: {
    fur: '#fbfaf4',
    body: COAL,
    arm: COAL,
    paw: COAL,
    face(p, shut) {
      for (const side of [-1, 1]) p.oval(side * 21, 3, 11.5, 14.5, COAL, side * -0.35);
      eyes(p, shut, { color: '#101116', shut: WHITE });
      blush(p, 38, -17);
    },
    extras(k, head) {
      roundEars(k, head, COAL);
      snout(k, head, '#fbfaf4', '#2b2d38');
    },
  },
  cat: {
    fur: '#fff8ee',
    body: '#fff8ee',
    arm: '#fff8ee',
    paw: '#fff8ee',
    bell: true,
    face(p, shut) {
      p.oval(-48, 46, 34, 30, '#f0a35a');
      p.oval(52, 50, 30, 26, '#8a6250');
      eyes(p, shut, { color: '#33261f' });
      p.shape([-2.8, -5.4, 2.8, -5.4, 0, -8.8], '#f08a9a');
      mouth(p, -12, 5.5, 1.5, '#33261f');
      for (const side of [-1, 1]) {
        p.line([side * 30, -8, side * 47, -5], 1.1, '#c9b8a8');
        p.line([side * 30, -12, side * 47, -14], 1.1, '#c9b8a8');
      }
      blush(p);
    },
    extras(k, head) {
      pointEars(k, head, ['#f0a35a', '#8a6250'], '#f7b6c0');
    },
  },
  tiger: {
    fur: '#f2a240',
    body: '#f2a240',
    arm: '#f2a240',
    paw: CREAM,
    face(p, shut) {
      const stripe = '#3d2c24';
      p.oval(0, -42, 62, 36, CREAM);
      p.shape([-3.6, 60, 3.6, 60, 0, 33], stripe);
      for (const side of [-1, 1]) {
        p.oval(side * 21, 19, 6.5, 3.4, CREAM);
        p.shape([side * 12, 58, side * 19, 56, side * 14.5, 35], stripe);
        p.shape([side * 60, 11, side * 60, 4, side * 40, 6.5], stripe);
        p.shape([side * 62, -5, side * 62, -12, side * 43, -8], stripe);
      }
      eyes(p, shut);
      blush(p, 34, -15, '#f4a48f');
    },
    extras(k, head) {
      roundEars(k, head, '#f2a240', CREAM);
      snout(k, head, CREAM, '#d0705c');
    },
  },
  elephant: {
    fur: '#a9b9d6',
    body: '#a9b9d6',
    arm: '#a9b9d6',
    paw: '#93a4c4',
    face(p, shut) {
      eyes(p, shut, { spread: 23, lat: 7 });
      blush(p, 37, -9);
    },
    extras(k, head) {
      const fur = '#a9b9d6';
      for (const side of [-1, 1]) {
        head.add(put(k.ball(0.8, fur, [1, 1.05, 0.16], 10, 7), [side * 1.26, 0.05, -0.25], [0, side * -0.45, side * -0.12]));
        head.add(put(k.ball(0.55, '#f1bccb', [1, 1.05, 0.1], 10, 7), [side * 1.22, 0.03, -0.13], [0, side * -0.45, side * -0.12]));
        head.add(put(k.cone(0.09, 0.34, '#fffaf0', 5), [side * 0.36, -0.52, 0.86], [2.5, 0, side * 0.2]));
      }
      // The trunk curls out and up.
      const bend: V[] = [
        [0, -0.3, 0.85],
        [0, -0.8, 1.2],
        [0.12, -0.74, 1.62],
        [0.3, -0.4, 1.85],
      ];
      const thick = [0.33, 0.27, 0.22, 0.19];
      for (let i = 0; i < 3; i++) {
        head.add(k.limb(bend[i], bend[i + 1], thick[i], thick[i + 1], fur, 7));
        head.add(put(k.ball(thick[i + 1], fur), bend[i + 1]));
      }
      head.add(put(k.ball(0.36, fur), bend[0]));
    },
  },
  axolotl: {
    fur: '#f8abc2',
    body: '#f8abc2',
    arm: '#f8abc2',
    paw: '#f8abc2',
    wide: 1.22,
    face(p, shut) {
      eyes(p, shut, { spread: 30, lat: 7, size: 0.64 });
      p.line([-17, -8, -9, -13, 0, -14.5, 9, -13, 17, -8], 1.6, '#9c4b66');
      blush(p, 42, -7, '#f283a6');
    },
    extras(k, head) {
      // Three feathery gills fanned out on either side.
      for (const side of [-1, 1]) {
        [0.12, 0.72, 1.3].forEach((up, i) => {
          const reach = 0.7 - i * 0.04;
          const base: V = [side * 0.9, 0.18 + i * 0.1, -0.15];
          const at: V = [base[0] + side * Math.cos(up) * reach * 0.5, base[1] + Math.sin(up) * reach * 0.5, base[2]];
          head.add(put(k.cone(0.16, reach, '#ee7096', 5), at, [0, 0, side * -(Math.PI / 2 - up)]));
        });
      }
    },
  },
  wolf: {
    fur: '#8d96aa',
    body: '#8d96aa',
    arm: '#8d96aa',
    paw: '#f5f4ef',
    face(p, shut) {
      p.oval(0, -44, 58, 38, '#f5f4ef');
      for (const side of [-1, 1]) p.oval(side * 21, 19, 5.5, 3.2, '#f5f4ef');
      eyes(p, shut, { color: '#2a2c36' });
      blush(p, 34, -15);
    },
    extras(k, head) {
      pointEars(k, head, ['#8d96aa', '#8d96aa'], '#5a6274', 0.86);
      snout(k, head, '#f5f4ef', '#2b2d38', 0.4, 1.05);
    },
  },
  buffalo: {
    fur: '#727b94',
    body: '#727b94',
    arm: '#727b94',
    paw: '#4f566b',
    face(p, shut) {
      p.oval(0, 44, 12, 9, '#5a627a');
      eyes(p, shut, { spread: 23, lat: 8 });
      blush(p, 37, -7, '#e59aa8');
    },
    extras(k, head) {
      // A wide pale muzzle with its nostrils and mouth painted on.
      const tex = k.skin(
        '#cfc9cf',
        (p) => {
          for (const side of [-1, 1]) p.oval(side * 22, 12, 7, 5, '#5a5262');
          mouth(p, -28, 20, 5, '#5a5262');
        },
        128,
      );
      head.add(put(k.painted(0.5, tex, [1.35, 0.8, 0.75], 10, 8), [0, -0.32, 0.78]));
      for (const side of [-1, 1]) {
        const root: V = [side * 0.55, 0.72, -0.05];
        const knee: V = [side * 1.15, 0.95, -0.05];
        const tip: V = [side * 1.5, 1.45, 0];
        head.add(k.limb(root, knee, 0.2, 0.16, '#efe7d3', 7), k.limb(knee, tip, 0.16, 0.06, '#efe7d3', 7), put(k.ball(0.16, '#efe7d3'), knee));
        head.add(put(k.ball(0.26, '#727b94', [1.5, 0.7, 0.4]), [side * 1.02, 0.3, -0.15], [0, 0, side * 0.3]));
      }
    },
  },
  bear: {
    fur: '#b07a52',
    body: '#b07a52',
    arm: '#b07a52',
    paw: '#b07a52',
    face(p, shut) {
      eyes(p, shut);
      blush(p, 35, -15, '#f0a08a');
    },
    extras(k, head) {
      roundEars(k, head, '#b07a52', '#ecd3ab');
      snout(k, head, '#ecd3ab', '#3b2a22');
    },
  },
  eagle: {
    fur: '#fbfbf7',
    body: '#70503c',
    arm: '#70503c',
    paw: '#70503c',
    face(p, shut) {
      // Stern brows.
      for (const side of [-1, 1]) p.line([side * 31, 19, side * 12, 13], 3.2, '#4a3528');
      eyes(p, shut, { lat: 2, color: '#2a221c' });
      blush(p, 35, -14, '#f7c4c4');
    },
    extras(k, head) {
      head.add(put(k.cone(0.3, 0.62, '#f5b930', 5), [0, -0.24, 1.02], [1.93, 0, 0]));
      for (const x of [-0.26, 0, 0.26]) head.add(put(k.cone(0.15, 0.42, '#fbfbf7', 4), [x, 0.98 - Math.abs(x) * 0.3, -0.22], [-0.5, 0, -x]));
    },
  },
  bunny: {
    fur: '#fffaf3',
    body: '#fffaf3',
    arm: '#fffaf3',
    paw: '#fffaf3',
    face(p, shut) {
      eyes(p, shut, { spread: 20, lat: 3 });
      p.oval(0, -7.5, 2.7, 1.9, '#f48aa0');
      mouth(p, -12.5, 5, 1.5);
      blush(p);
    },
    extras(k, head) {
      // One ear up, one flopped over.
      [-1, 1].forEach((side) => {
        const lean = side < 0 ? 0.14 : -0.62;
        const at: V = side < 0 ? [-0.42, 1.36, -0.1] : [0.72, 1.16, -0.1];
        head.add(put(k.ball(0.3, '#fffaf3', [1, 2.6, 0.55]), at, [0, 0, lean]));
        head.add(put(k.ball(0.17, '#f7b6c8', [1, 2.7, 0.4]), [at[0], at[1], at[2] + 0.11], [0, 0, lean]));
      });
    },
  },
  owl: {
    fur: '#8f7260',
    body: '#8f7260',
    arm: '#7a5f50',
    paw: '#7a5f50',
    face(p, shut) {
      // A pale disc round each eye.
      for (const side of [-1, 1]) p.oval(side * 21, 4, 16, 18, '#f3e6cc');
      eyes(p, shut, { color: '#2a221c' });
      blush(p, 37, -17, '#f0a08a');
    },
    extras(k, head) {
      head.add(put(k.cone(0.17, 0.32, '#f0a23c', 4), [0, -0.16, 1.0], [1.75, 0, 0]));
      // Ear tufts.
      for (const side of [-1, 1]) head.add(put(k.cone(0.24, 0.56, '#7a5f50', 4), [side * 0.62, 0.92, -0.05], [0, Math.PI / 4, -side * 0.55]));
    },
  },
  mouse: {
    fur: '#cfc6bd',
    body: '#cfc6bd',
    arm: '#cfc6bd',
    paw: '#f6c9d0',
    face(p, shut) {
      eyes(p, shut, { spread: 20, lat: 3 });
      p.oval(0, -7.5, 3, 2.1, '#f48aa0');
      mouth(p, -12.5, 5, 1.5);
      // Whiskers.
      for (const side of [-1, 1]) {
        p.line([side * 11, -9, side * 27, -6.5], 0.9, '#948b85');
        p.line([side * 11, -12, side * 27, -15], 0.9, '#948b85');
      }
      blush(p, 37, -15);
    },
    extras(k, head) {
      // Big round ears, pink inside.
      for (const side of [-1, 1]) {
        head.add(put(k.ball(0.52, '#cfc6bd', [1, 1, 0.45]), [side * 0.82, 0.78, -0.1]));
        head.add(put(k.ball(0.34, '#f6b9c6', [1, 1, 0.35]), [side * 0.8, 0.76, 0.08]));
      }
    },
  },
  dog: {
    fur: '#e3a35f',
    body: '#e3a35f',
    arm: '#e3a35f',
    paw: CREAM,
    face(p, shut) {
      // A shiba's cream cheeks, and a cream spot over each eye.
      p.oval(0, -44, 58, 38, CREAM);
      for (const side of [-1, 1]) p.oval(side * 21, 19, 5.5, 3.2, CREAM);
      eyes(p, shut, { color: '#2e221c' });
      blush(p, 34, -15);
    },
    extras(k, head) {
      pointEars(k, head, ['#e3a35f', '#e3a35f'], CREAM, 0.6);
      snout(k, head, CREAM, '#3b2a22', 0.4, 0.85);
    },
  },
  chick: {
    fur: '#f9d95e',
    body: '#f9d95e',
    arm: '#f4c740',
    paw: '#f4c740',
    face(p, shut) {
      eyes(p, shut, { spread: 22, lat: 7, size: 0.82 });
      blush(p, 36, -7, '#f6a56a');
    },
    extras(k, head) {
      head.add(put(k.cone(0.2, 0.38, '#f08a3c', 4), [0, -0.12, 1.02], [1.75, 0, 0]));
      for (const x of [-0.13, 0, 0.13]) head.add(put(k.cone(0.1, 0.34, '#f9d95e', 4), [x, 1.02 - Math.abs(x) * 0.4, 0], [0, 0, -x * 3]));
    },
  },
};

// ---------- what they hold up ----------
// Each dish is about 0.85 across its radius and stands on y = 0.

type Dish = (k: Kit) => THREE.Group;

function group(...parts: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.add(...parts);
  return g;
}

/** Things set out in a ring. */
function around(count: number, radius: number, y: number, make: (i: number) => THREE.Object3D, start = 0): THREE.Object3D[] {
  return Array.from({ length: count }, (_, i) => {
    const a = start + (i / count) * Math.PI * 2;
    const o = make(i);
    o.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
    return o;
  });
}

function chopsticks(k: Kit, y: number, color = '#b5533c'): THREE.Object3D[] {
  return [-0.07, 0.07].map((z) => put(k.box(1.7, 0.05, 0.05, color), [0.25, y, 0.3 + z], [0, 0.5 + z, 0]));
}

const DISHES: Record<Mascot, Dish> = {
  // A bamboo steamer of dumplings.
  panda: (k) =>
    group(
      put(k.cyl(0.8, 0.8, 0.5, '#dcb679'), [0, 0.25, 0]),
      put(k.cyl(0.84, 0.84, 0.08, '#b88a4e'), [0, 0.09, 0]),
      put(k.cyl(0.84, 0.84, 0.08, '#b88a4e'), [0, 0.43, 0]),
      put(k.cyl(0.7, 0.7, 0.02, '#c9a465'), [0, 0.505, 0]),
      ...around(4, 0.36, 0.64, () => k.ball(0.27, '#fbf6ea', [1, 0.8, 1]), 0.6),
      ...around(4, 0.36, 0.86, () => k.ball(0.09, '#eadfc8'), 0.6),
    ),
  // Sushi on a board.
  cat: (k) =>
    group(
      put(k.box(1.9, 0.12, 0.85, '#c99c64'), [0, 0.16, 0]),
      put(k.box(0.12, 0.1, 0.85, '#a97c48'), [-0.7, 0.05, 0]),
      put(k.box(0.12, 0.1, 0.85, '#a97c48'), [0.7, 0.05, 0]),
      put(k.ball(0.2, '#fbf8f0', [1.5, 0.75, 0.9]), [-0.58, 0.35, 0.05]),
      put(k.box(0.62, 0.11, 0.36, '#f39a6b'), [-0.58, 0.5, 0.05]),
      put(k.box(0.08, 0.115, 0.37, '#fbd2bd'), [-0.58, 0.5, 0.05], [0, 0.5, 0]),
      put(k.ball(0.2, '#fbf8f0', [1.5, 0.75, 0.9]), [0.06, 0.35, 0.05]),
      put(k.box(0.62, 0.11, 0.36, '#f5cf5a'), [0.06, 0.5, 0.05]),
      put(k.box(0.14, 0.3, 0.4, '#2f3d38'), [0.06, 0.42, 0.05]),
      ...[-0.2, 0.2].flatMap((z) => [
        put(k.cyl(0.2, 0.2, 0.3, '#2f3d38', 8), [0.66, 0.37, z]),
        put(k.cyl(0.16, 0.16, 0.02, '#fbf8f0', 8), [0.66, 0.525, z]),
        put(k.cyl(0.07, 0.07, 0.02, z < 0 ? '#f08a5d' : '#7cc35f', 6), [0.66, 0.535, z]),
      ]),
    ),
  // A hot stone bowl of rice with an egg on top.
  tiger: (k) => {
    const tops = ['#5fa35b', '#ef9a45', '#8a5a3c', '#ead9a0', '#d9534a'];
    return group(
      put(k.cyl(0.85, 0.55, 0.5, '#3a3d45'), [0, 0.25, 0]),
      put(k.cyl(0.76, 0.76, 0.03, '#f6f1e2'), [0, 0.505, 0]),
      ...around(5, 0.46, 0.54, (i) => k.ball(0.23, tops[i], [1, 0.4, 1])),
      put(k.ball(0.27, '#fffdf5', [1, 0.32, 1]), [0, 0.58, 0]),
      put(k.ball(0.12, '#f5b82e', [1, 0.75, 1]), [0, 0.64, 0]),
    );
  },
  // A pot of curry, with flatbread.
  elephant: (k) => {
    const naan = group(
      k.ball(0.44, '#ecd3a0', [1.25, 0.14, 0.9]),
      ...[
        [-0.2, 0.1],
        [0.15, -0.12],
        [0.28, 0.16],
      ].map(([x, z]) => put(k.ball(0.07, '#b98952', [1, 0.3, 1]), [x, 0.05, z])),
    );
    return group(
      put(k.cyl(0.8, 0.5, 0.44, '#c9834a'), [0, 0.22, 0]),
      put(k.ring(0.14, 0.04, '#a9683a'), [-0.86, 0.34, 0]),
      put(k.ring(0.14, 0.04, '#a9683a'), [0.86, 0.34, 0]),
      put(k.cyl(0.72, 0.72, 0.03, '#e58a2d'), [0, 0.445, 0]),
      ...around(3, 0.34, 0.48, () => k.ball(0.14, '#f3b25a', [1, 0.7, 1]), 0.4),
      ...around(3, 0.3, 0.5, () => k.ball(0.07, '#5ea85a'), 1.5),
      put(k.ball(0.14, '#fff3d8', [1, 0.2, 1]), [0, 0.47, 0]),
      put(naan, [0.62, 0.62, -0.25], [0.5, 0, -0.9]),
    );
  },
  // A taco.
  axolotl: (k) => {
    const soft = ['#7cc35f', '#8a5236', '#7cc35f', '#8a5236'];
    const hard = ['#e2574c', '#f7d354', '#e2574c'];
    return group(
      put(k.halfDisc(0.85, '#f0c860'), [0, 0.85, 0.16], [0.24, 0, 0]),
      put(k.halfDisc(0.85, '#e5b94e'), [0, 0.85, -0.16], [-0.24, 0, 0]),
      ...Array.from({ length: 7 }, (_, i) => {
        const x = -0.6 + i * 0.2;
        const tall = 0.86 + Math.cos(x * 1.6) * 0.06 + (i % 2) * 0.05;
        return i % 2 === 0
          ? put(k.ball(0.18, soft[i / 2], [1, 0.7, 1]), [x, tall, 0])
          : put(k.box(0.16, 0.14, 0.16, hard[(i - 1) / 2]), [x, tall, 0], [0.4, 0.6, 0.3]);
      }),
    );
  },
  // A pizza.
  wolf: (k) =>
    group(
      put(k.cyl(0.9, 0.86, 0.1, '#e0b06c', 12), [0, 0.05, 0]),
      put(k.cyl(0.8, 0.8, 0.02, '#d9573f', 12), [0, 0.105, 0]),
      put(k.cyl(0.74, 0.74, 0.02, '#f6cf5c', 12), [0, 0.115, 0]),
      ...around(5, 0.46, 0.135, () => k.cyl(0.13, 0.13, 0.02, '#c2412f', 7), 0.3),
      put(k.cyl(0.13, 0.13, 0.02, '#c2412f', 7), [0, 0.135, 0]),
      ...around(4, 0.26, 0.14, () => k.ball(0.07, '#4f9a55', [1, 0.4, 1]), 1),
    ),
  // A bowl of noodle soup.
  buffalo: (k) =>
    group(
      put(k.cyl(0.85, 0.45, 0.55, '#fbfbf7'), [0, 0.275, 0]),
      put(k.cyl(0.87, 0.82, 0.08, '#5b86c9'), [0, 0.5, 0]),
      put(k.cyl(0.76, 0.76, 0.02, '#d9a25c'), [0, 0.56, 0]),
      ...[
        [-0.2, 0.1],
        [0.18, -0.12],
        [0.05, 0.25],
      ].map(([x, z]) => put(k.ring(0.24, 0.035, '#f7efd6'), [x, 0.58, z], [Math.PI / 2, 0, 0])),
      put(k.box(0.34, 0.03, 0.2, '#a8644a'), [-0.3, 0.6, -0.25], [0, 0.4, 0]),
      put(k.box(0.34, 0.03, 0.2, '#a8644a'), [-0.05, 0.61, -0.4], [0, -0.3, 0]),
      ...around(3, 0.42, 0.62, () => k.ball(0.09, '#57a65a', [1, 0.5, 1]), 2.2),
      put(k.ball(0.16, '#b9dc6a', [1, 0.5, 0.6]), [0.5, 0.62, -0.3]),
      ...chopsticks(k, 0.66),
    ),
  // A cup of coffee.
  bear: (k) =>
    group(
      put(k.cyl(0.85, 0.6, 0.08, '#ffffff', 12), [0, 0.04, 0]),
      put(k.cyl(0.55, 0.4, 0.6, '#ffffff'), [0, 0.38, 0]),
      put(k.ring(0.2, 0.06, '#ffffff', Math.PI), [0.56, 0.38, 0], [0, 0, -Math.PI / 2]),
      put(k.cyl(0.47, 0.47, 0.02, '#8a5a3a'), [0, 0.685, 0]),
      put(k.ball(0.17, '#f3e2c5', [1, 0.1, 1]), [-0.08, 0.7, 0]),
      put(k.ball(0.17, '#f3e2c5', [1, 0.1, 1]), [0.08, 0.7, 0]),
      put(k.ball(0.14, '#f3e2c5', [1, 0.1, 1.2]), [0, 0.7, 0.12]),
    ),
  // A burger.
  eagle: (k) =>
    group(
      put(k.cyl(0.72, 0.66, 0.18, '#e0a85c'), [0, 0.09, 0]),
      put(k.cyl(0.78, 0.78, 0.16, '#6e4630'), [0, 0.26, 0]),
      put(k.box(1.12, 0.04, 1.12, '#f7c948'), [0, 0.36, 0], [0, Math.PI / 4, 0]),
      put(k.cyl(0.7, 0.7, 0.07, '#e2574c'), [0, 0.42, 0]),
      put(k.cyl(0.84, 0.8, 0.06, '#7cc35f', 8), [0, 0.49, 0]),
      put(k.dome(0.76, '#e9b566', [1, 0.72, 1]), [0, 0.52, 0]),
      ...around(5, 0.36, 0.96, () => k.ball(0.05, '#fff3d0', [1, 0.5, 1]), 0.5),
      put(k.ball(0.05, '#fff3d0', [1, 0.5, 1]), [0, 1.06, 0]),
    ),
  // A cupcake.
  bunny: (k) => {
    const dots = ['#f7d354', '#8fc9e6', '#ffffff', '#b79be0', '#7cc35f'];
    return group(
      put(k.cyl(0.62, 0.42, 0.55, '#8fc9e6'), [0, 0.275, 0]),
      put(k.ball(0.68, '#f6a6c6', [1, 0.5, 1]), [0, 0.62, 0]),
      put(k.ball(0.52, '#f6a6c6', [1, 0.5, 1]), [0, 0.86, 0]),
      put(k.ball(0.34, '#f6a6c6', [1, 0.55, 1]), [0, 1.06, 0]),
      put(k.ball(0.15, '#e23d4f'), [0, 1.28, 0]),
      ...around(5, 0.58, 0.72, (i) => k.box(0.12, 0.05, 0.05, dots[i]), 0.9),
      ...around(4, 0.4, 0.97, (i) => k.box(0.1, 0.05, 0.05, dots[i + 1]), 0.3),
    );
  },
  // A spritz: a stemmed glass of something orange, with ice, a slice of orange and a straw.
  owl: (k) => {
    const glass = group(
      put(k.cyl(0.36, 0.4, 0.05, '#eef4f8', 10), [0, 0.025, 0]),
      put(k.cyl(0.05, 0.05, 0.44, '#eef4f8', 6), [0, 0.26, 0]),
      put(k.cyl(0.58, 0.25, 0.7, '#f29a45'), [0, 0.82, 0]),
      put(k.ring(0.58, 0.035, '#f4f8fb', Math.PI * 2, 12), [0, 1.17, 0], [Math.PI / 2, 0, 0]),
      put(k.box(0.26, 0.22, 0.26, '#fff8ee'), [-0.14, 1.2, 0.08], [0.3, 0.5, 0.2]),
      put(k.box(0.24, 0.2, 0.24, '#fff8ee'), [0.16, 1.18, -0.1], [0.1, 0.2, 0.4]),
      put(k.cyl(0.26, 0.26, 0.06, '#f6b23c', 10), [0.52, 1.24, 0.1], [Math.PI / 2, 0, 0.3]),
      put(k.cyl(0.19, 0.19, 0.07, '#fbd27a', 10), [0.52, 1.24, 0.1], [Math.PI / 2, 0, 0.3]),
      k.limb([-0.1, 0.9, 0], [-0.42, 1.72, -0.05], 0.04, 0.04, '#d9534a', 5),
    );
    glass.scale.setScalar(0.85);
    return group(glass);
  },
  // A board of cheese, with a baguette and a few grapes.
  mouse: (k) => {
    const loaf = group(
      k.ball(0.2, '#d9a25c', [3.3, 0.85, 0.95]),
      ...[-0.36, -0.12, 0.12, 0.36].map((x) => put(k.box(0.05, 0.04, 0.3, '#f3dfb4'), [x, 0.15, 0], [0, 0.5, 0])),
    );
    const grapes: V[] = [
      [0.45, 0.2, 0.34],
      [0.64, 0.2, 0.38],
      [0.55, 0.2, 0.2],
      [0.55, 0.34, 0.31],
    ];
    return group(
      put(k.box(1.9, 0.1, 1.05, '#c99c64'), [0, 0.05, 0]),
      // The wedge is a three-sided block, with a couple of holes in its top.
      put(k.cyl(0.52, 0.52, 0.42, '#f6cf5c', 3), [-0.5, 0.31, 0.05], [0, 0.5, 0]),
      put(k.ball(0.09, '#e0ae3a', [1, 0.4, 1]), [-0.56, 0.525, 0.1]),
      put(k.ball(0.06, '#e0ae3a', [1, 0.4, 1]), [-0.38, 0.525, -0.08]),
      put(loaf, [0.4, 0.27, -0.22], [0, 0.35, 0]),
      ...grapes.map((at) => put(k.ball(0.11, '#8f6bb0'), at)),
    );
  },
  // A sando, cut in two to show what is inside.
  dog: (k) => {
    const half = (filling: string) =>
      group(
        put(k.box(0.78, 0.2, 0.62, '#fdf6e6'), [0, 0.1, 0]),
        put(k.box(0.82, 0.05, 0.66, '#7cc35f'), [0, 0.225, 0]),
        put(k.box(0.78, 0.34, 0.62, filling), [0, 0.42, 0]),
        put(k.box(0.78, 0.2, 0.62, '#fdf6e6'), [0, 0.69, 0]),
      );
    return group(
      put(k.cyl(0.98, 0.84, 0.06, '#ffffff', 12), [0, 0.03, 0]),
      put(half('#f5cf5a'), [-0.44, 0.06, 0.05], [0, 0.18, 0]),
      put(half('#d9995a'), [0.44, 0.06, -0.02], [0, -0.22, 0.12]),
    );
  },
  // A bowl of rice with a pickled plum.
  chick: (k) =>
    group(
      put(k.cyl(0.36, 0.4, 0.08, '#f7f7f2'), [0, 0.04, 0]),
      put(k.cyl(0.8, 0.42, 0.46, '#f7f7f2'), [0, 0.3, 0]),
      put(k.cyl(0.82, 0.78, 0.07, '#6f8fd1'), [0, 0.47, 0]),
      put(k.dome(0.72, '#ffffff', [1, 0.6, 1]), [0, 0.5, 0]),
      put(k.ball(0.14, '#d9434f'), [0, 0.95, 0]),
      ...chopsticks(k, 0.6),
    ),
};

/** How far each dish is tipped toward the camera. Flat ones are tipped further, so their top shows. */
const TIP: Partial<Record<Mascot, number>> = { wolf: 1.0, cat: 0.7, axolotl: 0.15, bear: 0.6, owl: 0.2, mouse: 0.8 };

// ---------- the whole mascot ----------

export interface MascotModel {
  /** Put its origin on the card's top edge. One unit is one head. */
  readonly group: THREE.Group;
  /**
   * Keep it alive. `up` is how far it has come up over the card, 0 to 1: it
   * only leans over the edge and puts its paw on it once it is nearly there,
   * so nothing pokes through the card on the way.
   */
  update(t: number, up: number): void;
  dispose(): void;
}

export function buildMascot(kind: Mascot, accent: string): MascotModel {
  const k = new Kit();
  const who = SPECIES[kind];
  const root = new THREE.Group();

  // Everything but the gripping paw hangs off the rig, which leans.
  const rig = put(new THREE.Group(), [0, 0, -STAND_BACK]);
  root.add(rig);

  rig.add(put(k.cyl(0.5, 0.7, 1.7, who.body, 8), [0, -0.6, 0]));
  // A neckerchief in the card's colour.
  rig.add(put(k.ring(0.5, 0.13, accent, Math.PI * 2, 9), [0, 0.22, 0], [Math.PI / 2, 0, 0]));
  rig.add(
    who.bell
      ? put(k.ball(0.14, '#f5c63c'), [0, 0.08, 0.55])
      : put(k.cone(0.22, 0.4, accent, 3), [0, -0.02, 0.56], [Math.PI, 0, 0]),
  );

  // The head, with its face painted on twice: eyes open and eyes shut.
  const open = k.skin(who.fur, (p) => who.face(p, false));
  const shut = k.skin(who.fur, (p) => who.face(p, true));
  const head = put(new THREE.Group(), [0, 1.05, 0.1]);
  const skull = k.painted(1, open);
  head.add(skull);
  head.scale.set(who.wide ?? 1.1, 0.96, 1);
  who.extras(k, head);
  rig.add(head);

  // The arm that holds the dish up.
  rig.add(k.limb(SHOULDER, ELBOW, 0.3, 0.26, who.arm), k.limb(ELBOW, HAND, 0.26, 0.25, who.arm), put(k.ball(0.26, who.arm), ELBOW));
  rig.add(put(k.ball(0.36, who.paw, [1.1, 0.8, 1.1]), HAND));
  const dish = DISHES[kind](k);
  dish.scale.setScalar(DISH_SIZE);
  const tray = put(new THREE.Group(), [HAND[0], HAND[1] + 0.2, HAND[2]]);
  tray.add(dish);
  rig.add(tray);
  const tip = TIP[kind] ?? 0.55;

  // The other paw comes over the top of the card and rests on its edge.
  const grip = put(new THREE.Group(), GRIP);
  grip.add(k.ball(0.36, who.paw, [1.1, 0.78, 1.1]), k.limb([-0.38, 0.02, -1.2], [0, 0, 0], 0.28, 0.26, who.arm));
  root.add(grip);

  return {
    group: root,
    update(t, up) {
      const over = THREE.MathUtils.smoothstep(up, 0.8, 1);
      rig.rotation.x = LEAN * over;
      // Until then it is pressed nearly flat, front to back, so its nose and dish stay behind the card as it rises.
      rig.scale.z = 0.2 + 0.8 * over;
      rig.rotation.z = Math.sin(t * 1.1) * 0.025;
      head.rotation.z = 0.1 + Math.sin(t * 1.3) * 0.05;
      head.rotation.x = Math.sin(t * 0.9) * 0.04;
      tray.position.y = HAND[1] + 0.2 + Math.sin(t * 2.4) * 0.04;
      tray.rotation.set(tip, Math.sin(t * 0.7) * 0.25, 0.1 + Math.sin(t * 2.4 + 1) * 0.05);
      grip.scale.setScalar(Math.max(0.001, THREE.MathUtils.smoothstep(up, 0.9, 1)));
      // A blink every few seconds.
      skull.material.map = t % 3.4 > 3.25 ? shut : open;
      skull.material.emissiveMap = skull.material.map;
    },
    dispose() {
      k.dispose();
    },
  };
}
