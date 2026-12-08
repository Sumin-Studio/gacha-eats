import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clearShell } from './capsules';
import { boxUV, finish, type Scan } from './textures';
import { wearMap } from './wear';

/**
 * A capsule-toy machine of the kind that lines the walls in Tokyo: a
 * boxy unit on a wheeled base. It has a clear bin of capsules with a printed
 * display card in front, and below it a panel with the crank handle, coin
 * slot, lock, and a capsule outlet behind a flap.
 *
 * One unit is about 55 cm tall in real life; here it is about 3 units.
 */

// Dusty pastels: soft and a little greyed, nothing neon. The body is a mid blue, so it stands clear of the white set.
const BODY = 0x8fb2df;
const TRIM = 0xb4a6d4;
const DEEP = 0x6f7f72;
const GRIP = 0xe59ab6;
const BUTTON = 0xe2d57c;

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

/**
 * Paint a printed part. `scale` multiplies the pixel size without changing
 * the layout, so small labels stay sharp when the camera is close.
 */
function paint(
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  scale = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  if (g) {
    g.scale(scale, scale);
    draw(g, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Injection-moulded ABS. The finish is a scan of real plastic, so the shine
 * is uneven the way a handled surface is. `coat` is the sharp top layer of
 * shine; matte parts have none.
 */
function plastic(color: number, roughness = 0.4, coat = 0.3, scan: Scan = 'plastic') {
  return finish(
    new THREE.MeshPhysicalMaterial({ color, clearcoat: coat, clearcoatRoughness: 0.28 }),
    scan,
    roughness,
  );
}

/**
 * Plated metal with a satin shine. It has no scanned finish: the metal parts
 * are a few millimetres across, and a scan stretched over them turns to noise.
 */
function metal(color = 0xd6d8da, roughness = 0.24) {
  return new THREE.MeshStandardMaterial({ color, metalness: 1, roughness });
}

/**
 * Clear plastic that has seen some use: fogged, scuffed and scratched, not
 * glass-clean. `w` and `h` are the pane's size, and `seed` picks its marks
 * (see wear.ts). `wear` is how much the marks hide of what is behind, 0 to 1;
 * `tint` is the colour they catch the light in.
 */
function clearPane(w: number, h: number, seed: number, wear: number, envMapIntensity: number, tint: number) {
  const mat = clearShell(wear, envMapIntensity, tint);
  const marks = wearMap(w, h, seed);
  mat.map = marks;
  mat.alphaMap = marks;
  mat.roughnessMap = marks;
  mat.roughness = 1;
  mat.userData.boxUV = true;
  return mat;
}

/** A flat rounded shape with UVs that run 0 to 1 across it, for stickers. */
function stickerShape(w: number, h: number, r: number) {
  const geo = new THREE.ShapeGeometry(roundedRect(w, h, r), 10);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  return geo;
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
  }, 1.5);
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
  }, 2);
}

function label(text: string[], bg: string, fg: string, w = 256, h = 128): THREE.Texture {
  return paint(
    w,
    h,
    (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const size = Math.min((h / text.length) * 0.72, 90);
      g.font = `900 ${size}px ${FONT}`;
      text.forEach((t, i) => g.fillText(t, w / 2, (h / (text.length + 1)) * (i + 1) + 2, w * 0.9));
    },
    4,
  );
}

/** The sticker under the coin slot: a 100-yen coin, and how many it takes. */
function coinLabel(): THREE.Texture {
  return paint(
    600,
    260,
    (g, w, h) => {
      g.fillStyle = '#fbfaf6';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d3262b';
      g.lineWidth = 8;
      g.beginPath();
      g.roundRect(12, 12, w - 24, h - 24, 22);
      g.stroke();

      // the coin
      const cx = 150;
      const cy = 108;
      const metal = g.createRadialGradient(cx - 22, cy - 26, 6, cx, cy, 76);
      metal.addColorStop(0, '#f6f7f8');
      metal.addColorStop(1, '#b4b8bd');
      g.fillStyle = metal;
      g.beginPath();
      g.arc(cx, cy, 70, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#4c5055';
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = '#8b9096';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, 58, 0, Math.PI * 2);
      g.stroke();

      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#3a3d42';
      g.font = `900 56px ${FONT}`;
      g.fillText('100', cx, cy + 3);

      g.fillStyle = '#1d1d1f';
      g.font = `900 78px ${FONT}`;
      g.fillText('×', 268, cy + 4);
      g.font = `900 148px ${FONT}`;
      g.fillText('3', 356, cy + 6);
      g.font = `900 70px ${FONT}`;
      g.fillText('枚', 472, cy + 26);

      g.fillStyle = '#d3262b';
      g.font = `800 30px ${FONT}`;
      g.fillText('100円玉専用', w / 2, 214);
    },
    2,
  );
}

/** "How to play", the three-step sticker every machine has. */
function howToLabel(): THREE.Texture {
  return paint(
    460,
    440,
    (g, w, h) => {
      g.fillStyle = '#fbfaf6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2f7bd0';
      g.fillRect(0, 0, w, 96);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#ffffff';
      g.font = `900 50px ${FONT}`;
      g.fillText('あそびかた', w / 2, 51);

      const steps = ['コインを入れる', 'ハンドルを右に回す', 'カプセルを取り出す'];
      steps.forEach((t, i) => {
        const y = 158 + i * 100;
        g.fillStyle = '#d3262b';
        g.beginPath();
        g.arc(58, y, 30, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.font = `900 38px ${FONT}`;
        g.fillText(String(i + 1), 58, y + 2);
        g.fillStyle = '#1d1d1f';
        g.textAlign = 'left';
        g.font = `800 34px ${FONT}`;
        g.fillText(t, 104, y + 2, w - 124);
        if (i < steps.length - 1) {
          g.strokeStyle = '#d9d6cc';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(24, y + 50);
          g.lineTo(w - 24, y + 50);
          g.stroke();
        }
      });
      // a printed keyline, so the sticker's edge reads against the panel
      g.strokeStyle = '#2f7bd0';
      g.lineWidth = 5;
      g.beginPath();
      g.roundRect(2.5, 2.5, w - 5, h - 5, 15);
      g.stroke();
    },
    2.5,
  );
}

/** The yellow caution sticker. */
function cautionLabel(): THREE.Texture {
  return paint(
    460,
    290,
    (g, w, h) => {
      g.fillStyle = '#ffd92e';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d1d1f';
      g.fillRect(0, 0, w, 84);

      // warning triangle
      g.fillStyle = '#ffd92e';
      g.beginPath();
      g.moveTo(66, 16);
      g.lineTo(100, 70);
      g.lineTo(32, 70);
      g.closePath();
      g.fill();
      g.fillStyle = '#1d1d1f';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `900 40px ${FONT}`;
      g.fillText('!', 66, 50);

      g.fillStyle = '#ffd92e';
      g.font = `900 46px ${FONT}`;
      g.fillText('ちゅうい', w / 2 + 34, 45);

      g.fillStyle = '#1d1d1f';
      g.textAlign = 'left';
      g.font = `800 27px ${FONT}`;
      ['・100円玉のみ使えます', '・ハンドルはゆっくり回してね', '・カプセルは口に入れないでね'].forEach((t, i) =>
        g.fillText(t, 26, 132 + i * 54, w - 52),
      );
    },
    2.5,
  );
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
  const body = plastic(BODY);
  const trim = plastic(TRIM, 0.46, 0.2);
  const deep = plastic(DEEP, 0.52, 0.08, 'plasticDark');
  const steel = metal();
  const zinc = metal(0xc2c5c8, 0.34);
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.9 });
  const recess = new THREE.MeshStandardMaterial({ color: 0x2c2e31, metalness: 0.6, roughness: 0.6 });
  // Laminated print with a soft sheen. Kept from mirroring the softbox outright, or the glare greys out the ink.
  const sticker = (map: THREE.Texture) =>
    new THREE.MeshPhysicalMaterial({ map, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.32, envMapIntensity: 0.4 });
  const clear: THREE.Object3D[] = [];

  // --- lower cabinet: a hollow box, so the outlet is a real opening ---
  for (const side of [-1, 1])
    add(new THREE.Mesh(new RoundedBoxGeometry(WALL, PANEL_H, D, 3, 0.02), body), side * (W / 2 - WALL / 2), PANEL_H / 2, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, PANEL_H, WALL), body), 0, PANEL_H / 2, -(D / 2 - WALL / 2));
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, WALL, D - 0.02), body), 0, WALL / 2, 0);
  add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, WALL, D - 0.02), body), 0, PANEL_H - WALL / 2, 0);

  const face = roundedRect(W, PANEL_H, 0.05);
  face.holes.push(roundedRectPath(new THREE.Path(), OUTLET.w, OUTLET.h, 0.1, 0, OUTLET.y - PANEL_H / 2));
  const PLATE = 0.05;
  add(new THREE.Mesh(slab(face, PLATE, 0.014), body), 0, PANEL_H / 2, FRONT - PLATE - 0.014);

  // outlet cavity
  const outletBottom = OUTLET.y - OUTLET.h / 2;
  const cavityDepth = 0.8;
  const cz = FRONT - PLATE - cavityDepth / 2;
  add(new THREE.Mesh(new THREE.BoxGeometry(OUTLET.w + 0.1, 0.04, cavityDepth), trim), 0, outletBottom - 0.02, cz);
  for (const side of [-1, 1])
    add(new THREE.Mesh(new THREE.BoxGeometry(0.04, OUTLET.h + 0.5, cavityDepth), trim), side * (OUTLET.w / 2 + 0.03), OUTLET.y + 0.25, cz);
  add(new THREE.Mesh(new THREE.BoxGeometry(OUTLET.w + 0.1, OUTLET.h + 0.5, 0.04), trim), 0, OUTLET.y + 0.25, cz - cavityDepth / 2);
  // rim around the outlet
  const rim = roundedRect(OUTLET.w + 0.14, OUTLET.h + 0.14, 0.15);
  rim.holes.push(roundedRectPath(new THREE.Path(), OUTLET.w, OUTLET.h, 0.1));
  add(new THREE.Mesh(slab(rim, 0.02, 0.012), trim), 0, OUTLET.y, FRONT);

  // flap, hinged along the top of the outlet
  const flap = add(new THREE.Group(), 0, OUTLET.y + OUTLET.h / 2 - 0.01, FRONT - 0.02);
  const flapPanel = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRect(OUTLET.w - 0.03, OUTLET.h - 0.03, 0.09), 16),
    clearPane(OUTLET.w - 0.03, OUTLET.h - 0.03, 7, 1, 0.8, 0xaab2c0),
  );
  flapPanel.position.y = -(OUTLET.h - 0.03) / 2;
  flapPanel.renderOrder = 3;
  clear.push(flapPanel);
  const pull = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.05, 0.035, 3, 0.015), body);
  pull.position.set(0, -(OUTLET.h - 0.09), 0.02);
  flap.add(flapPanel, pull);

  // --- handle ---
  const decal = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(1.06, 1.06),
      new THREE.MeshStandardMaterial({ map: handleDecal(), transparent: true, roughness: 0.6, envMapIntensity: 0.55, depthWrite: false }),
    ),
    0,
    HANDLE_Y,
    FRONT + 0.003,
  );
  const bezel = add(new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.37, 0.05, 96), trim), 0, HANDLE_Y, FRONT + 0.025);
  bezel.rotation.x = Math.PI / 2;
  const dial = add(new THREE.Group(), 0, HANDLE_Y, FRONT);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.13, 96), body);
  knob.rotation.x = Math.PI / 2;
  knob.position.z = 0.115;
  const grip = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.15, 0.13, 6, 0.06), plastic(GRIP, 0.3, 0.6));
  grip.position.z = 0.235;
  dial.add(knob, grip);
  const ridge = new THREE.BoxGeometry(0.022, 0.03, 0.11);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r = new THREE.Mesh(ridge, body);
    r.position.set(Math.cos(a) * 0.288, Math.sin(a) * 0.288, 0.115);
    r.rotation.z = a + Math.PI / 2;
    dial.add(r);
  }

  // --- coin slot, coin label, return button ---
  // The slot is cut through a moulded block, with a plated guide around it.
  const CX = -0.8;
  const HOUSING_Y = HANDLE_Y + 0.08;
  const SLOT_Y = HOUSING_Y + 0.07;
  const HOUSING_D = 0.03;
  const housing = roundedRect(0.36, 0.56, 0.06);
  housing.holes.push(roundedRectPath(new THREE.Path(), 0.046, 0.25, 0.02, 0, SLOT_Y - HOUSING_Y));
  add(new THREE.Mesh(slab(housing, HOUSING_D, 0.012), deep), CX, HOUSING_Y, FRONT);
  const housingFace = FRONT + HOUSING_D + 0.012;
  add(new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(0.06, 0.27, 0.02), 8), black), CX, SLOT_Y, FRONT + 0.002);
  const guide = roundedRect(0.1, 0.32, 0.034);
  guide.holes.push(roundedRectPath(new THREE.Path(), 0.04, 0.244, 0.018));
  add(new THREE.Mesh(slab(guide, 0.005, 0.004), steel), CX, SLOT_Y, housingFace);
  add(new THREE.Mesh(stickerShape(0.3, 0.13, 0.014), sticker(coinLabel())), CX, HOUSING_Y - 0.185, housingFace + 0.002);

  const collar = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.076, 0.016, 48), trim), CX, HANDLE_Y - 0.31, FRONT + 0.008);
  collar.rotation.x = Math.PI / 2;
  const button = add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.053, 0.046, 48), plastic(BUTTON, 0.36, 0.3)),
    CX,
    HANDLE_Y - 0.31,
    FRONT + 0.023,
  );
  button.rotation.x = Math.PI / 2;
  add(
    new THREE.Mesh(stickerShape(0.26, 0.07, 0.01), sticker(label(['へんきゃく'], '#f4f1e8', '#1d1d1f', 256, 70))),
    CX,
    HANDLE_Y - 0.42,
    FRONT + 0.003,
  );

  // --- lock and price sticker ---
  const RX = 0.82;
  const lockRing = add(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.02, 48), steel), RX, HANDLE_Y + 0.2, FRONT + 0.01);
  lockRing.rotation.x = Math.PI / 2;
  const lock = add(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.034, 48), zinc), RX, HANDLE_Y + 0.2, FRONT + 0.017);
  lock.rotation.x = Math.PI / 2;
  add(new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.046), black), RX, HANDLE_Y + 0.2, FRONT + 0.0345);
  const price = add(
    new THREE.Mesh(
      new THREE.CircleGeometry(0.19, 64),
      sticker(
        paint(
          256,
          256,
          (g) => {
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
          },
          3,
        ),
      ),
    ),
    RX,
    HANDLE_Y - 0.2,
    FRONT + 0.003,
  );
  price.rotation.z = -0.06;

  // --- the printed stickers either side of the outlet ---
  add(new THREE.Mesh(stickerShape(0.44, 0.42, 0.016), sticker(howToLabel())), 0.86, 0.38, FRONT + 0.003);
  add(new THREE.Mesh(stickerShape(0.44, 0.278, 0.016), sticker(cautionLabel())), -0.86, 0.36, FRONT + 0.003);

  // --- capsule bin: clear walls in a frame ---
  const binY = PANEL_H + BIN_H / 2;
  const POST = 0.09;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      add(
        new THREE.Mesh(new RoundedBoxGeometry(POST, BIN_H, POST, 3, 0.02), body),
        sx * (W / 2 - POST / 2),
        binY,
        sz * (D / 2 - POST / 2),
      );
  add(new THREE.Mesh(new THREE.BoxGeometry(W - POST, BIN_H, WALL), body), 0, binY, -(D / 2 - WALL / 2));
  const glass = clearPane(W - POST, BIN_H, 3, 0.9, 0.5, 0xa4acb8);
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
  add(new THREE.Mesh(new RoundedBoxGeometry(W + 0.02, LID_H, D + 0.02, 3, 0.03), body), 0, PANEL_H + BIN_H + LID_H / 2, 0);

  // display card: a small one tucked into the top right corner of the window, so the capsules show
  const cardMat = new THREE.MeshStandardMaterial({
    map: displayCard(theme),
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const CARD = { w: 0.8, h: 0.32 };
  add(
    new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), cardMat),
    W / 2 - POST - 0.05 - CARD.w / 2,
    PANEL_H + BIN_H - 0.14 - CARD.h / 2,
    FRONT - 0.05,
  );

  // --- moulded and fitted detail ---
  // screws holding the front plate
  for (const sx of [-1, 1])
    for (const y of [0.1, PANEL_H - 0.1]) {
      const screw = add(new THREE.Group(), sx * (W / 2 - 0.1), y, FRONT);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.016, 32), zinc);
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.008;
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.0055, 0.004), recess);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.0055, 0.036, 0.004), recess);
      s1.position.z = s2.position.z = 0.0165;
      screw.add(head, s1, s2);
      screw.rotation.z = Math.random() * 1.5;
    }
  // stiffening ribs down each side
  for (const sx of [-1, 1])
    for (let i = 0; i < 5; i++)
      add(new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.06, D * 0.72, 2, 0.012), body), sx * (W / 2 + 0.004), 0.3 + i * 0.22, 0);
  // parting line between the cabinet and the bin, and rails framing the window
  add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.006, 0.014, D + 0.006), deep), 0, PANEL_H, 0);
  for (const y of [PANEL_H + 0.05, PANEL_H + BIN_H - 0.04])
    add(new THREE.Mesh(new RoundedBoxGeometry(W - 0.02, y < PANEL_H + 0.5 ? 0.1 : 0.08, 0.1, 3, 0.02), body), 0, y, FRONT - 0.05);
  // raised lip around the lid
  add(new THREE.Mesh(new RoundedBoxGeometry(W + 0.05, 0.04, D + 0.05, 3, 0.015), trim), 0, PANEL_H + BIN_H + 0.01, 0);

  const mapped = new Set<THREE.BufferGeometry>();
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const mat = o.material as THREE.Material;
      if (!Array.isArray(mat) && mat.userData.boxUV && !mapped.has(o.geometry)) {
        boxUV(o.geometry);
        mapped.add(o.geometry);
      }
      const isClear = clear.includes(o);
      o.castShadow = !isClear && o !== decal;
      o.receiveShadow = !isClear;
      if (isClear) o.userData.noAO = true;
    }
  });
  return { group, dial, flap };
}

// ---------- the machine ----------

export interface Bin {
  min: THREE.Vector3;
  max: THREE.Vector3;
}

export interface Machine {
  group: THREE.Group;
  /** The crank handle. Rotate around z to turn it. */
  dial: THREE.Group;
  /** The flap over the outlet. Rotate around x to swing it open. */
  flap: THREE.Group;
  /** The inside of the capsule bin. */
  bin: Bin;
  /** Where a capsule starts its drop, out of sight above the outlet. */
  chuteStart: THREE.Vector3;
  /** Where it lands, behind the flap. */
  trayRest: THREE.Vector3;
  /** The mouth of the outlet: pointing here counts as pointing at the capsule waiting in it. */
  outlet: THREE.Box3;
  height: number;
}

export function buildMachine(capsuleRadius: number): Machine {
  const group = new THREE.Group();

  // wheeled base
  const base = new THREE.Mesh(new RoundedBoxGeometry(W + 0.04, BASE_H - 0.16, D + 0.04, 3, 0.03), plastic(DEEP, 0.6, 0, 'plasticDark'));
  boxUV(base.geometry);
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

  const unit = buildUnit({ top: '#eaa9c0', bottom: '#cf829f', accent: '#eee08e' });
  unit.group.position.y = BASE_H;
  group.add(unit.group);

  const bin = (y: number): Bin => ({
    min: new THREE.Vector3(-(W / 2 - 0.07), y + PANEL_H, -(D / 2 - 0.09)),
    max: new THREE.Vector3(W / 2 - 0.07, y + PANEL_H + BIN_H, FRONT - 0.1),
  });
  const restZ = FRONT - 0.05 - capsuleRadius - 0.1;
  const restY = BASE_H + OUTLET.y - OUTLET.h / 2 + capsuleRadius;

  return {
    group,
    dial: unit.dial,
    flap: unit.flap,
    bin: bin(BASE_H),
    chuteStart: new THREE.Vector3(0, restY + 0.8, restZ),
    trayRest: new THREE.Vector3(0, restY, restZ),
    outlet: new THREE.Box3(
      new THREE.Vector3(-OUTLET.w / 2 - 0.05, BASE_H + OUTLET.y - OUTLET.h / 2 - 0.04, FRONT - 0.3),
      new THREE.Vector3(OUTLET.w / 2 + 0.05, BASE_H + OUTLET.y + OUTLET.h / 2 + 0.04, FRONT + 0.06),
    ),
    height: BASE_H + UNIT_H,
  };
}
