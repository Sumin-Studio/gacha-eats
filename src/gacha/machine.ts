import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clearShell } from './capsules';

/**
 * A capsule-toy machine of the kind that lines the walls in Tokyo: two white
 * boxy units stacked on a wheeled base. Each unit has a clear bin of capsules
 * with a printed display card in front, and below it a panel with the crank
 * handle, coin slot, lock, and a capsule outlet behind a flap.
 *
 * One unit is about 55 cm tall in real life; here it is about 3 units.
 */

const WHITE = 0xf2f0eb;
const GREY = 0xc9cccf;
const DARK = 0x3a3d42;
const BLUE = 0x2f7bd0;

const FONT = `'Hiragino Maru Gothic ProN', 'Hiragino Sans', 'Arial Rounded MT Bold', system-ui, sans-serif`;

// Unit dimensions
const W = 2.4;
const D = 2.1;
const PANEL_H = 1.5;
const BIN_H = 1.35;
const LID_H = 0.1;
const UNIT_H = PANEL_H + BIN_H + LID_H;
const BASE_H = 0.42;
const FRONT = D / 2;
const WALL = 0.06;
const OUTLET = { w: 1.0, h: 0.56, y: 0.43 };
const HANDLE_Y = 1.08;

type Theme = { top: string; bottom: string; accent: string };

function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Faint blotchy noise so the plastic is not computer-perfect. */
function grainTexture(): THREE.Texture {
  const small = document.createElement('canvas');
  small.width = small.height = 64;
  const sg = small.getContext('2d');
  if (sg) {
    const img = sg.createImageData(64, 64);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 215 + Math.random() * 40;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    sg.putImageData(img, 0, 0);
  }
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  if (g) {
    g.imageSmoothingQuality = 'high';
    g.drawImage(small, 0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}
let grain: THREE.Texture | null = null;

/** Injection-moulded ABS: satin, with a soft sheen. */
function plastic(color: number, roughness = 0.42) {
  grain ??= grainTexture();
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    roughnessMap: grain,
    bumpMap: grain,
    bumpScale: 0.25,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
  });
}

function roundedRectPath<T extends THREE.Path>(s: T, w: number, h: number, r: number, ox = 0, oy = 0): T {
  const x = ox - w / 2;
  const y = oy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function roundedRect(w: number, h: number, r: number): THREE.Shape {
  return roundedRectPath(new THREE.Shape(), w, h, r);
}

function slab(shape: THREE.Shape, depth: number, bevel: number) {
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 20,
  });
}

// ---------- printed parts ----------

function drawFood(g: CanvasRenderingContext2D, kind: number, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineWidth = 0.06;
  g.strokeStyle = '#3b2a2a';
  g.lineJoin = 'round';
  if (kind === 0) {
    // onigiri
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(0, -0.9);
    g.quadraticCurveTo(0.25, -0.9, 0.85, 0.35);
    g.quadraticCurveTo(1, 0.8, 0.5, 0.8);
    g.lineTo(-0.5, 0.8);
    g.quadraticCurveTo(-1, 0.8, -0.85, 0.35);
    g.quadraticCurveTo(-0.25, -0.9, 0, -0.9);
    g.fill();
    g.stroke();
    g.fillStyle = '#26302b';
    g.fillRect(-0.36, 0.2, 0.72, 0.6);
  } else if (kind === 1) {
    // ramen
    g.fillStyle = '#f6d98a';
    g.beginPath();
    g.ellipse(0, -0.1, 0.92, 0.3, 0, 0, 6.3);
    g.fill();
    g.stroke();
    g.fillStyle = '#d2362f';
    g.beginPath();
    g.moveTo(-0.95, -0.1);
    g.quadraticCurveTo(-0.8, 0.85, 0, 0.85);
    g.quadraticCurveTo(0.8, 0.85, 0.95, -0.1);
    g.quadraticCurveTo(0, 0.35, -0.95, -0.1);
    g.fill();
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(0.3, -0.12, 0.2, 0, 6.3);
    g.fill();
    g.stroke();
    g.fillStyle = '#f08fa6';
    g.beginPath();
    g.arc(0.3, -0.12, 0.08, 0, 6.3);
    g.fill();
    g.fillStyle = '#4c9a4a';
    g.fillRect(-0.55, -0.22, 0.3, 0.12);
  } else if (kind === 2) {
    // sushi
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.roundRect(-0.85, -0.05, 1.7, 0.7, 0.3);
    g.fill();
    g.stroke();
    g.fillStyle = '#f5895a';
    g.beginPath();
    g.roundRect(-0.95, -0.5, 1.9, 0.62, 0.3);
    g.fill();
    g.stroke();
    g.strokeStyle = '#ffd2bd';
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(i * 0.3 - 0.1, -0.42);
      g.lineTo(i * 0.3 + 0.1, 0.04);
      g.stroke();
    }
  } else {
    // dango
    g.strokeStyle = '#a57a4a';
    g.lineWidth = 0.09;
    g.beginPath();
    g.moveTo(0, -1);
    g.lineTo(0, 1);
    g.stroke();
    g.strokeStyle = '#3b2a2a';
    g.lineWidth = 0.06;
    ['#f6a6bd', '#ffffff', '#a9d48a'].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(0, -0.55 + i * 0.52, 0.3, 0, 6.3);
      g.fill();
      g.stroke();
    });
  }
  g.restore();
}

/** The printed card in the window that shows what is inside. */
function displayCard(theme: Theme): THREE.Texture {
  return paint(1400, 560, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, theme.top);
    bg.addColorStop(1, theme.bottom);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // sunburst
    g.save();
    g.translate(w * 0.36, h * 0.52);
    g.fillStyle = 'rgba(255,255,255,0.13)';
    for (let i = 0; i < 18; i++) {
      g.rotate((Math.PI * 2) / 18);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(1500, -90);
      g.lineTo(1500, 90);
      g.fill();
    }
    g.restore();

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';

    // title
    g.font = `900 150px ${FONT}`;
    g.strokeStyle = '#2b2333';
    g.lineWidth = 30;
    g.strokeText('ごはんガチャ', w * 0.38, 150);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 14;
    g.strokeText('ごはんガチャ', w * 0.38, 150);
    g.fillStyle = theme.accent;
    g.fillText('ごはんガチャ', w * 0.38, 150);

    g.font = `800 52px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#2b2333';
    g.lineWidth = 10;
    g.strokeText('きょう、どこで食べる？', w * 0.38, 268);
    g.fillText('きょう、どこで食べる？', w * 0.38, 268);

    // line-up
    for (let i = 0; i < 4; i++) {
      const x = w * 0.11 + i * 205;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x, 418, 92, 0, 6.3);
      g.fill();
      g.strokeStyle = '#2b2333';
      g.lineWidth = 6;
      g.stroke();
      drawFood(g, i, x, 418, 56);
    }

    // price burst
    g.save();
    g.translate(w * 0.84, 200);
    g.rotate(0.1);
    g.fillStyle = '#ffe23a';
    g.strokeStyle = '#2b2333';
    g.lineWidth = 8;
    g.beginPath();
    for (let i = 0; i < 32; i++) {
      const r = i % 2 ? 150 : 172;
      const a = (i / 32) * Math.PI * 2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#d3262b';
    g.font = `900 54px ${FONT}`;
    g.fillText('1回', 0, -76);
    g.font = `900 122px ${FONT}`;
    g.fillText('300', -18, 14);
    g.font = `900 56px ${FONT}`;
    g.fillText('円', 112, 36);
    g.restore();

    g.fillStyle = '#2b2333';
    g.beginPath();
    g.roundRect(w * 0.72, 396, 330, 96, 48);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = `900 56px ${FONT}`;
    g.fillText('全12種', w * 0.72 + 165, 446);

    g.strokeStyle = '#ffffff';
    g.lineWidth = 12;
    g.strokeRect(6, 6, w - 12, h - 12);
  });
}

/** "Turn" arrows printed around the handle. */
function handleDecal(): THREE.Texture {
  return paint(512, 512, (g, w) => {
    const c = w / 2;
    g.strokeStyle = '#d3262b';
    g.fillStyle = '#d3262b';
    g.lineWidth = 20;
    g.lineCap = 'round';
    for (const start of [-2.5, 0.64]) {
      const end = start + 1.25;
      g.beginPath();
      g.arc(c, c, 214, start, end);
      g.stroke();
      const ax = c + Math.cos(end) * 214;
      const ay = c + Math.sin(end) * 214;
      g.save();
      g.translate(ax, ay);
      g.rotate(end + Math.PI / 2);
      g.beginPath();
      g.moveTo(34, 0);
      g.lineTo(-18, -34);
      g.lineTo(-18, 34);
      g.fill();
      g.restore();
    }
  });
}

function label(text: string[], bg: string, fg: string, w = 256, h = 128): THREE.Texture {
  return paint(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const size = Math.min((h / text.length) * 0.72, 90);
    g.font = `900 ${size}px ${FONT}`;
    text.forEach((t, i) => g.fillText(t, w / 2, (h / (text.length + 1)) * (i + 1) + 2, w * 0.9));
  });
}

// ---------- one unit ----------

interface Unit {
  group: THREE.Group;
  dial: THREE.Group;
  flap: THREE.Group;
}

function buildUnit(theme: Theme): Unit {
  const group = new THREE.Group();
  const add = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => {
    o.position.set(x, y, z);
    group.add(o);
    return o;
  };
  const white = plastic(WHITE);
  const grey = plastic(GREY, 0.5);
  const dark = plastic(DARK, 0.5);
  const steel = new THREE.MeshStandardMaterial({ color: 0xdadcdd, metalness: 1, roughness: 0.3 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.9 });
  const sticker = (map: THREE.Texture) =>
    new THREE.MeshPhysicalMaterial({ map, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const clear: THREE.Object3D[] = [];

  // --- lower cabinet: a hollow box, so the outlet is a real opening ---
  for (const side of [-1, 1])
    add(new THREE.Mesh(new RoundedBoxGeometry(WALL, PANEL_H, D, 3, 0.02), white), side * (W / 2 - WALL / 2), PANEL_H / 2, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, PANEL_H, WALL), white), 0, PANEL_H / 2, -(D / 2 - WALL / 2));
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, WALL, D - 0.02), white), 0, WALL / 2, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, WALL, D - 0.02), white), 0, PANEL_H - WALL / 2, 0);

  const face = roundedRect(W, PANEL_H, 0.05);
  face.holes.push(roundedRectPath(new THREE.Path(), OUTLET.w, OUTLET.h, 0.1, 0, OUTLET.y - PANEL_H / 2));
  const PLATE = 0.05;
  add(new THREE.Mesh(slab(face, PLATE, 0.014), white), 0, PANEL_H / 2, FRONT - PLATE - 0.014);

  // outlet cavity
  const outletBottom = OUTLET.y - OUTLET.h / 2;
  const cavityDepth = 0.8;
  const cz = FRONT - PLATE - cavityDepth / 2;
  add(new THREE.Mesh(new THREE.BoxGeometry(OUTLET.w + 0.1, 0.04, cavityDepth), grey), 0, outletBottom - 0.02, cz);
  for (const side of [-1, 1])
    add(new THREE.Mesh(new THREE.BoxGeometry(0.04, OUTLET.h + 0.5, cavityDepth), grey), side * (OUTLET.w / 2 + 0.03), OUTLET.y + 0.25, cz);
  add(new THREE.Mesh(new THREE.BoxGeometry(OUTLET.w + 0.1, OUTLET.h + 0.5, 0.04), grey), 0, OUTLET.y + 0.25, cz - cavityDepth / 2);
  // rim around the outlet
  const rim = roundedRect(OUTLET.w + 0.14, OUTLET.h + 0.14, 0.15);
  rim.holes.push(roundedRectPath(new THREE.Path(), OUTLET.w, OUTLET.h, 0.1));
  add(new THREE.Mesh(slab(rim, 0.02, 0.012), grey), 0, OUTLET.y, FRONT);

  // flap, hinged along the top of the outlet
  const flap = add(new THREE.Group(), 0, OUTLET.y + OUTLET.h / 2 - 0.01, FRONT - 0.02);
  const flapPanel = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRect(OUTLET.w - 0.03, OUTLET.h - 0.03, 0.09), 16),
    clearShell(0.2, 1.6, 0x2a2d31),
  );
  flapPanel.position.y = -(OUTLET.h - 0.03) / 2;
  flapPanel.renderOrder = 3;
  clear.push(flapPanel);
  const pull = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.05, 0.035, 3, 0.015), white);
  pull.position.set(0, -(OUTLET.h - 0.09), 0.02);
  flap.add(flapPanel, pull);

  // --- handle ---
  const decal = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 1.06),
      new THREE.MeshStandardMaterial({ map: handleDecal(), transparent: true, roughness: 0.5, depthWrite: false }),
    ),
    0,
    HANDLE_Y,
    FRONT + 0.003,
  );
  const bezel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.37, 0.05, 96), grey), 0, HANDLE_Y, FRONT + 0.025);
  bezel.rotation.x = Math.PI / 2;
  const dial = add(new THREE.Group(), 0, HANDLE_Y, FRONT);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.13, 96), white);
  knob.rotation.x = Math.PI / 2;
  knob.position.z = 0.115;
  const grip = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.15, 0.13, 6, 0.06), plastic(BLUE, 0.35));
  grip.position.z = 0.235;
  dial.add(knob, grip);
  const ridge = new THREE.BoxGeometry(0.022, 0.03, 0.11);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r = new THREE.Mesh(ridge, white);
    r.position.set(Math.cos(a) * 0.288, Math.sin(a) * 0.288, 0.115);
    r.rotation.z = a + Math.PI / 2;
    dial.add(r);
  }

  // --- coin slot, coin label, return button ---
  const CX = -0.8;
  add(new THREE.Mesh(slab(roundedRect(0.34, 0.5, 0.05), 0.02, 0.01), dark), CX, HANDLE_Y + 0.08, FRONT);
  add(new THREE.Mesh(slab(roundedRect(0.1, 0.28, 0.04), 0.012, 0.008), steel), CX, HANDLE_Y + 0.13, FRONT + 0.03);
  add(new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(0.028, 0.2, 0.012), 8), black), CX, HANDLE_Y + 0.13, FRONT + 0.052);
  add(
    new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.1), sticker(label(['100円 ×3'], '#f4f1e8', '#1d1d1f', 256, 92))),
    CX,
    HANDLE_Y - 0.1,
    FRONT + 0.032,
  );
  const button = add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.04, 32), plastic(0xd3262b, 0.35)),
    CX,
    HANDLE_Y - 0.31,
    FRONT + 0.02,
  );
  button.rotation.x = Math.PI / 2;
  add(
    new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.07), sticker(label(['へんきゃく'], '#f4f1e8', '#1d1d1f', 256, 70))),
    CX,
    HANDLE_Y - 0.42,
    FRONT + 0.003,
  );

  // --- lock and price sticker ---
  const RX = 0.82;
  const lock = add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.03, 32), steel), RX, HANDLE_Y + 0.2, FRONT + 0.015);
  lock.rotation.x = Math.PI / 2;
  add(new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.05), black), RX, HANDLE_Y + 0.2, FRONT + 0.031);
  const price = add(
    new THREE.Mesh(
      new THREE.CircleGeometry(0.19, 48),
      sticker(
        paint(256, 256, (g) => {
          g.fillStyle = '#d3262b';
          g.fillRect(0, 0, 256, 256);
          g.fillStyle = '#ffffff';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.font = `900 44px ${FONT}`;
          g.fillText('1回', 128, 62);
          g.font = `900 100px ${FONT}`;
          g.fillText('300', 128, 140);
          g.font = `900 44px ${FONT}`;
          g.fillText('円', 128, 214);
        }),
      ),
    ),
    RX,
    HANDLE_Y - 0.2,
    FRONT + 0.003,
  );
  price.rotation.z = -0.06;

  // --- capsule bin: clear walls in a white frame ---
  const binY = PANEL_H + BIN_H / 2;
  const POST = 0.09;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      add(
        new THREE.Mesh(new RoundedBoxGeometry(POST, BIN_H, POST, 3, 0.02), white),
        sx * (W / 2 - POST / 2),
        binY,
        sz * (D / 2 - POST / 2),
      );
  add(new THREE.Mesh(new THREE.BoxGeometry(W - POST, BIN_H, WALL), white), 0, binY, -(D / 2 - WALL / 2));
  const glass = clearShell(0.07, 0.8, 0x151617);
  const front = add(new THREE.Mesh(new THREE.PlaneGeometry(W - POST, BIN_H), glass), 0, binY, FRONT - 0.02);
  const sides = [-1, 1].map((sx) => {
    const pane = add(new THREE.Mesh(new THREE.PlaneGeometry(D - POST, BIN_H), glass), sx * (W / 2 - 0.02), binY, 0);
    pane.rotation.y = (sx * Math.PI) / 2;
    return pane;
  });
  for (const pane of [front, ...sides]) {
    pane.renderOrder = 5;
    clear.push(pane);
  }
  add(new THREE.Mesh(new RoundedBoxGeometry(W + 0.02, LID_H, D + 0.02, 3, 0.03), white), 0, PANEL_H + BIN_H + LID_H / 2, 0);

  // display card, standing just inside the front pane
  const cardMat = new THREE.MeshStandardMaterial({
    map: displayCard(theme),
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  add(new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.84), cardMat), 0, PANEL_H + BIN_H - 0.46, FRONT - 0.05);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const isClear = clear.includes(o);
      o.castShadow = !isClear && o !== decal;
      o.receiveShadow = !isClear;
      if (isClear) o.userData.noAO = true;
    }
  });
  return { group, dial, flap };
}

// ---------- the stack ----------

export interface Bin {
  min: THREE.Vector3;
  max: THREE.Vector3;
}

export interface Machine {
  group: THREE.Group;
  /** The working handle (top unit). Rotate around z to turn it. */
  dial: THREE.Group;
  /** The flap over the working outlet. Rotate around x to swing it open. */
  flap: THREE.Group;
  /** Inside of each unit's capsule bin, top unit first. */
  bins: Bin[];
  /** Where a capsule starts its drop, out of sight above the outlet. */
  chuteStart: THREE.Vector3;
  /** Where it lands, behind the flap. */
  trayRest: THREE.Vector3;
  height: number;
}

export function buildMachine(capsuleRadius: number): Machine {
  const group = new THREE.Group();

  // wheeled base
  const base = new THREE.Mesh(new RoundedBoxGeometry(W + 0.04, BASE_H - 0.16, D + 0.04, 3, 0.03), plastic(DARK, 0.55));
  base.position.y = 0.16 + (BASE_H - 0.16) / 2;
  base.castShadow = base.receiveShadow = true;
  group.add(base);
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.8 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 24), rubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * (W / 2 - 0.25), 0.1, sz * (D / 2 - 0.25));
      wheel.castShadow = wheel.receiveShadow = true;
      group.add(wheel);
    }

  const lower = buildUnit({ top: '#3aa7e8', bottom: '#1d5fc4', accent: '#ffe23a' });
  lower.group.position.y = BASE_H;
  const upper = buildUnit({ top: '#ff7aa8', bottom: '#e8356f', accent: '#ffe23a' });
  upper.group.position.y = BASE_H + UNIT_H;
  group.add(lower.group, upper.group);

  const bin = (y: number): Bin => ({
    min: new THREE.Vector3(-(W / 2 - 0.07), y + PANEL_H, -(D / 2 - 0.09)),
    max: new THREE.Vector3(W / 2 - 0.07, y + PANEL_H + BIN_H, FRONT - 0.1),
  });
  const topY = BASE_H + UNIT_H;
  const restZ = FRONT - 0.05 - capsuleRadius - 0.1;
  const restY = topY + OUTLET.y - OUTLET.h / 2 + capsuleRadius;

  return {
    group,
    dial: upper.dial,
    flap: upper.flap,
    bins: [bin(topY), bin(BASE_H)],
    chuteStart: new THREE.Vector3(0, restY + 0.8, restZ),
    trayRest: new THREE.Vector3(0, restY, restZ),
    height: BASE_H + UNIT_H * 2,
  };
}
