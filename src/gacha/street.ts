import * as THREE from 'three';

/**
 * The setting: a grubby Tokyo back street at night. Tiled wall, a closed
 * shutter with a tag on it, wet pavers with a tactile strip, a lantern,
 * a lit shop sign, beer crates and a traffic cone.
 *
 * Scale: one unit is about 28 cm, so the machine stands a bit over a metre.
 */

const KANJI = `'Hiragino Kaku Gothic ProN', 'Hiragino Sans', 'Yu Gothic', 'Noto Sans JP', sans-serif`;

export const GROUND = { width: 28, depth: 20, back: -1.6 };
const WALL = { width: 24, height: 8, z: GROUND.back };

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function canvasTexture(w: number, h: number, draw: Draw, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (g) draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function speckle(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`;
    g.fillRect(x + Math.random() * w, y + Math.random() * h, rand(1, 3), rand(1, 3));
  }
}

function blotch(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---------- wall ----------

const PX = 192; // wall pixels per unit
const TILE = 45;
const SHUTTER = { x0: (1.5 + 12) * PX, x1: (9 + 12) * PX, top: 330 };
const PLINTH = 110;

function drawWall(g: CanvasRenderingContext2D, w: number, h: number) {
  // Small ceramic tiles, each a slightly different shade.
  g.fillStyle = '#4b4842';
  g.fillRect(0, 0, w, h);
  for (let y = 0; y < h - PLINTH; y += TILE)
    for (let x = 0; x < w; x += TILE) {
      const l = 54 + Math.random() * 7;
      g.fillStyle = `hsl(${rand(48, 70)}, ${rand(9, 16)}%, ${l}%)`;
      g.fillRect(x + 2, y + 2, TILE - 3, TILE - 3);
      if (Math.random() < 0.02) {
        g.fillStyle = 'rgba(40,36,30,0.55)'; // a chipped one
        g.fillRect(x + 2, y + 2, TILE - 3, TILE - 3);
      }
    }

  // Concrete plinth.
  g.fillStyle = '#56544f';
  g.fillRect(0, h - PLINTH, w, PLINTH);
  speckle(g, 0, h - PLINTH, w, PLINTH, 9000, 0.25);

  // Roll-down shutter.
  const { x0, x1, top } = SHUTTER;
  g.fillStyle = '#25272a';
  g.fillRect(x0 - 34, top - 70, x1 - x0 + 68, h - top + 70);
  for (let y = top; y < h - 26; y += 40) {
    const grad = g.createLinearGradient(0, y, 0, y + 40);
    grad.addColorStop(0, '#9aa2a6');
    grad.addColorStop(0.7, '#6f777c');
    grad.addColorStop(1, '#3d4246');
    g.fillStyle = grad;
    g.fillRect(x0, y, x1 - x0, 40);
  }
  for (let i = 0; i < 26; i++) blotch(g, rand(x0, x1), h - rand(20, 170), rand(30, 110), 'rgba(96,52,22,0.5)');
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(30,30,30,${rand(0.05, 0.18)})`;
    g.fillRect(rand(x0, x1), rand(top, h), rand(4, 30), rand(2, 5)); // dents and scrapes
  }

  // A tag sprayed across it.
  g.save();
  g.translate(x0 + 150, top + 620);
  g.rotate(-0.09);
  g.lineCap = g.lineJoin = 'round';
  for (const [color, width, dx] of [
    ['rgba(15,15,20,0.9)', 22, 0],
    ['rgba(255,70,150,0.85)', 9, -6],
  ] as const) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(dx, 0);
    g.bezierCurveTo(60, -230, 150, -200, 130, -30);
    g.bezierCurveTo(120, 60, 250, -260, 300, -60);
    g.bezierCurveTo(330, 60, 420, -250, 470, -120);
    g.bezierCurveTo(500, -30, 400, 60, 610, -90);
    g.moveTo(40 + dx, 70);
    g.lineTo(640, 30);
    g.stroke();
  }
  g.restore();
  for (let i = 0; i < 9; i++) {
    // paint runs
    g.fillStyle = 'rgba(15,15,20,0.7)';
    g.fillRect(x0 + 170 + i * 62 + rand(-10, 10), top + 620, 5, rand(30, 150));
  }

  // "No bicycle parking" plate, and a help-wanted poster.
  const plate = (x: number, y: number) => {
    g.fillStyle = '#e9ecea';
    g.fillRect(x, y, 330, 130);
    g.strokeStyle = '#1d4fa3';
    g.lineWidth = 8;
    g.strokeRect(x + 8, y + 8, 314, 114);
    g.fillStyle = '#c3272b';
    g.font = `900 68px ${KANJI}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('駐輪禁止', x + 165, y + 68);
    blotch(g, x + 60, y + 120, 90, 'rgba(70,45,20,0.45)');
  };
  plate((-5.6 + 12) * PX, 640);
  plate((-2.6 + 12) * PX, 560);

  const poster = (x: number, y: number, title: string, color: string) => {
    g.save();
    g.translate(x, y);
    g.rotate(rand(-0.04, 0.04));
    g.fillStyle = '#ded8c6';
    g.fillRect(0, 0, 250, 350);
    g.fillStyle = color;
    g.fillRect(0, 0, 250, 96);
    g.fillStyle = '#f5f0e0';
    g.font = `900 70px ${KANJI}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(title, 125, 50);
    g.fillStyle = 'rgba(40,40,40,0.55)';
    for (let i = 0; i < 9; i++) g.fillRect(24, 126 + i * 23, rand(110, 200), 8);
    g.fillStyle = '#4b4842'; // torn corner
    g.beginPath();
    g.moveTo(250, 350);
    g.lineTo(250, 270);
    g.lineTo(170, 350);
    g.fill();
    g.restore();
  };
  poster((-7.4 + 12) * PX, 700, '求人', '#b3262a');
  poster((-4.3 + 12) * PX, 860, '営業中', '#1f6b4a');
  poster((-1.0 + 12) * PX, 760, '深夜', '#2a2f7a');

  // Stickers slapped on over the years.
  const colors = ['#e84a8a', '#f1c232', '#3fb6c9', '#ececec', '#151515', '#e2572b'];
  for (let i = 0; i < 46; i++) {
    const x = rand((-3.4 + 12) * PX, (1.3 + 12) * PX);
    const y = rand(620, h - PLINTH - 20);
    g.save();
    g.translate(x, y);
    g.rotate(rand(-0.5, 0.5));
    g.fillStyle = colors[i % colors.length];
    const sw = rand(26, 70);
    const sh = rand(18, 46);
    if (i % 3 === 0) {
      g.beginPath();
      g.arc(0, 0, sh * 0.7, 0, 6.3);
      g.fill();
    } else g.fillRect(-sw / 2, -sh / 2, sw, sh);
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.75)';
    g.font = `900 ${Math.floor(sh * 0.7)}px ${KANJI}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(['夜', '酒', '麺', '猫', '東京', '99', '♥', '×'][i % 8], 0, 1, sw);
    g.restore();
  }

  // Years of grime: streaks running down, splash-back and mould at the bottom.
  for (let i = 0; i < 90; i++) blotch(g, Math.random() * w, Math.random() * h, rand(80, 320), 'rgba(40,34,24,0.3)');
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * w;
    const y = rand(0, h * 0.8);
    const len = rand(160, 700);
    const wide = rand(8, 60);
    g.save();
    g.translate(x, y);
    g.scale(wide / len, 1);
    blotch(g, 0, len / 2, len / 2, `rgba(28,24,18,${rand(0.25, 0.6).toFixed(2)})`);
    g.restore();
  }
  const low = g.createLinearGradient(0, h - 520, 0, h);
  low.addColorStop(0, 'rgba(22,20,16,0)');
  low.addColorStop(1, 'rgba(22,20,16,0.72)');
  g.fillStyle = low;
  g.fillRect(0, h - 520, w, 520);
  for (let i = 0; i < 70; i++) blotch(g, Math.random() * w, h - rand(60, 260), rand(40, 150), 'rgba(52,64,40,0.22)');
}

function drawWallBump(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#9a9a9a';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#3a3a3a';
  for (let y = 0; y < h - PLINTH; y += TILE) g.fillRect(0, y - 1, w, 4);
  for (let x = 0; x < w; x += TILE) g.fillRect(x - 1, 0, 4, h - PLINTH);
  g.fillStyle = '#777';
  g.fillRect(0, h - PLINTH, w, PLINTH);
  const { x0, x1, top } = SHUTTER;
  g.fillStyle = '#c0c0c0';
  g.fillRect(x0 - 34, top - 70, x1 - x0 + 68, h - top + 70);
  for (let y = top; y < h - 26; y += 40) {
    const grad = g.createLinearGradient(0, y, 0, y + 40);
    grad.addColorStop(0, '#f0f0f0');
    grad.addColorStop(0.75, '#8a8a8a');
    grad.addColorStop(1, '#1a1a1a');
    g.fillStyle = grad;
    g.fillRect(x0, y, x1 - x0, 40);
  }
}

// ---------- ground ----------

function drawPavers(g: CanvasRenderingContext2D, w: number) {
  const n = 4;
  const s = w / n;
  g.fillStyle = '#1f1f20';
  g.fillRect(0, 0, w, w);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      g.fillStyle = `hsl(${rand(200, 230)}, 3%, ${rand(31, 39)}%)`;
      g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
    }
  speckle(g, 0, 0, w, w, 26000, 0.2);
  for (let i = 0; i < 40; i++) blotch(g, Math.random() * w, Math.random() * w, rand(30, 140), 'rgba(12,12,14,0.3)');
  for (let i = 0; i < 26; i++) {
    // trodden-in gum
    g.fillStyle = `rgba(${rand(15, 40)},${rand(15, 40)},${rand(15, 40)},0.85)`;
    g.beginPath();
    g.ellipse(Math.random() * w, Math.random() * w, rand(5, 11), rand(4, 9), Math.random() * 3, 0, 6.3);
    g.fill();
  }
  g.strokeStyle = 'rgba(8,8,8,0.8)';
  g.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    let x = Math.random() * w;
    let y = Math.random() * w;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) {
      x += rand(-30, 46);
      y += rand(-30, 46);
      g.lineTo(x, y);
    }
    g.stroke();
  }
}

function drawTactile(g: CanvasRenderingContext2D, w: number, h: number, bump: boolean) {
  g.fillStyle = bump ? '#666' : '#b58f14';
  g.fillRect(0, 0, w, h);
  if (!bump) {
    speckle(g, 0, 0, w, h, 5000, 0.22);
    for (let i = 0; i < 14; i++) blotch(g, Math.random() * w, Math.random() * h, rand(20, 80), 'rgba(40,34,22,0.42)');
  }
  for (let i = 0; i < 4; i++) {
    const y = h * (0.14 + i * 0.24);
    g.fillStyle = bump ? '#fff' : '#d6ad22';
    g.beginPath();
    g.roundRect(w * 0.06, y - h * 0.045, w * 0.88, h * 0.09, h * 0.045);
    g.fill();
    if (!bump) {
      g.fillStyle = 'rgba(30,24,10,0.35)';
      g.fillRect(w * 0.08, y + h * 0.035, w * 0.84, 4);
    }
  }
  g.fillStyle = bump ? '#111' : '#2a2518';
  g.fillRect(0, 0, 3, h);
}

/** Where the rain has pooled. World x/z, radius. */
const PUDDLES: [number, number, number][] = [
  [-1.7, 2.3, 1.5],
  [-0.4, 3.0, 1.1],
  [0.9, 2.2, 0.9],
  [2.1, 1.5, 1.0],
  [3.4, 4.4, 1.9],
  [-4.0, 5.0, 2.1],
  [0.7, 6.6, 1.7],
  [-3.2, 0.9, 1.0],
  [5.5, 1.4, 1.3],
];

function drawPuddles(g: CanvasRenderingContext2D, w: number, h: number, base: string, pool: string) {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (const [x, z, r] of PUDDLES) {
    const px = ((x + GROUND.width / 2) / GROUND.width) * w;
    const py = ((z - GROUND.back) / GROUND.depth) * h;
    const rx = (r / GROUND.width) * w;
    const ry = (r / GROUND.depth) * h;
    g.save();
    g.translate(px, py);
    g.scale(1, ry / rx);
    for (let k = 0; k < 5; k++) {
      // a few overlapping blobs make an uneven edge
      const ox = k ? rand(-0.5, 0.5) * rx : 0;
      const oy = k ? rand(-0.5, 0.5) * rx : 0;
      const rr = k ? rx * rand(0.4, 0.8) : rx;
      const grad = g.createRadialGradient(ox, oy, rr * 0.3, ox, oy, rr);
      grad.addColorStop(0, pool);
      grad.addColorStop(1, pool.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = grad;
      g.fillRect(ox - rr, oy - rr, rr * 2, rr * 2);
    }
    g.restore();
  }
}

// ---------- props ----------

function verticalText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  g.font = `900 ${size}px ${KANJI}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  [...text].forEach((ch, i) => g.fillText(ch === 'ー' ? '｜' : ch, x, y + i * size * 1.08));
}

function makeSign(): THREE.Group {
  const face = canvasTexture(256, 640, (g, w, h) => {
    g.fillStyle = '#fff1cf';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c3202a';
    g.lineWidth = 14;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#c3202a';
    verticalText(g, 'ラーメン', w / 2, 112, 112);
    g.fillStyle = '#1a1a1a';
    g.fillRect(40, h - 104, w - 80, 64);
    g.fillStyle = '#fff1cf';
    g.font = `900 44px ${KANJI}`;
    g.fillText('営業中', w / 2, h - 70);
    for (let i = 0; i < 12; i++) blotch(g, Math.random() * w, Math.random() * h, rand(20, 70), 'rgba(90,60,20,0.2)');
  });
  const lit = new THREE.MeshStandardMaterial({ map: face, emissive: 0xffffff, emissiveMap: face, emissiveIntensity: 0.95, roughness: 0.4 });
  const shell = new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.55, metalness: 0.4 });
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.25, 3.4, 0.4), [shell, shell, shell, shell, lit, shell]);
  box.position.y = 2.1;
  group.add(box);
  for (const sx of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.4, 0.8), shell);
    foot.position.set(sx * 0.48, 0.2, 0);
    group.add(foot);
  }
  return group;
}

function makeLantern(): THREE.Group {
  const skin = canvasTexture(1024, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#8f1410');
    grad.addColorStop(0.5, '#e23a22');
    grad.addColorStop(1, '#8f1410');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(60,5,5,0.35)';
    for (let y = 30; y < h; y += 26) g.fillRect(0, y, w, 3); // bamboo ribs
    g.fillStyle = '#140707';
    for (let i = 0; i < 4; i++) verticalText(g, '居酒屋', w * (0.125 + i * 0.25), 150, 100);
    for (let i = 0; i < 16; i++) blotch(g, Math.random() * w, Math.random() * h, rand(30, 90), 'rgba(40,10,5,0.3)');
  });
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.52, 40, 28),
    new THREE.MeshStandardMaterial({ map: skin, emissive: 0xff6a3d, emissiveMap: skin, emissiveIntensity: 0.85, roughness: 0.8 }),
  );
  body.scale.y = 1.2;
  const black = new THREE.MeshStandardMaterial({ color: 0x141212, roughness: 0.5 });
  const capGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.11, 32);
  const top = new THREE.Mesh(capGeo, black);
  top.position.y = 0.6;
  const bottom = new THREE.Mesh(capGeo, black);
  bottom.position.y = -0.6;
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 5, 6), black);
  cord.position.y = 3.15;
  group.add(body, top, bottom, cord);
  return group;
}

function makeCrate(): THREE.Mesh {
  const side = canvasTexture(512, 360, (g, w, h) => {
    g.fillStyle = '#c99712';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17130a';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.roundRect(26 + i * 78, 30, 58, 84, 12);
      g.fill();
    }
    g.fillStyle = '#a3261f';
    g.font = `900 110px ${KANJI}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('ビール', w / 2, 236);
    g.strokeStyle = 'rgba(60,40,5,0.6)';
    g.lineWidth = 6;
    g.strokeRect(8, 8, w - 16, h - 16);
    speckle(g, 0, 0, w, h, 4000, 0.2);
    for (let i = 0; i < 16; i++) blotch(g, Math.random() * w, rand(h * 0.5, h), rand(30, 90), 'rgba(40,28,8,0.35)');
  });
  const mat = new THREE.MeshStandardMaterial({ map: side, roughness: 0.55 });
  const lid = new THREE.MeshStandardMaterial({ color: 0x2a2208, roughness: 0.8 });
  return new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.2), [mat, mat, lid, lid, mat, mat]);
}

function makeCone(): THREE.Group {
  const skin = canvasTexture(64, 256, (g, w, h) => {
    g.fillStyle = '#d9480f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9e6dc';
    g.fillRect(0, h * 0.2, w, h * 0.16);
    g.fillRect(0, h * 0.5, w, h * 0.16);
    const dirt = g.createLinearGradient(0, h * 0.55, 0, h);
    dirt.addColorStop(0, 'rgba(30,22,14,0)');
    dirt.addColorStop(1, 'rgba(30,22,14,0.65)');
    g.fillStyle = dirt;
    g.fillRect(0, 0, w, h);
    speckle(g, 0, 0, w, h, 500, 0.3);
  });
  const group = new THREE.Group();
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.36, 2.4, 40),
    new THREE.MeshStandardMaterial({ map: skin, roughness: 0.5 }),
  );
  cone.position.y = 1.28;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.95), new THREE.MeshStandardMaterial({ color: 0x8e2f0b, roughness: 0.7 }));
  base.position.y = 0.04;
  group.add(cone, base);
  return group;
}

export interface Street {
  group: THREE.Group;
  /** White where the ground is wet, for the reflection. */
  puddleMask: THREE.Texture;
}

export function buildStreet(): Street {
  const group = new THREE.Group();

  // Wall
  const wallMap = canvasTexture(WALL.width * PX, WALL.height * PX, drawWall);
  const wallBump = canvasTexture(WALL.width * PX, WALL.height * PX, drawWallBump, false);
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(WALL.width, WALL.height),
    new THREE.MeshStandardMaterial({ map: wallMap, bumpMap: wallBump, bumpScale: 1.6, roughness: 0.42 }),
  );
  wall.position.set(0, WALL.height / 2, WALL.z);
  group.add(wall);

  // Pavement
  const pavers = canvasTexture(1024, 1024, (g, w) => drawPavers(g, w));
  pavers.wrapS = pavers.wrapT = THREE.RepeatWrapping;
  pavers.repeat.set(GROUND.width / 4.4, GROUND.depth / 4.4);
  const wet = canvasTexture(512, 512, (g, w, h) => drawPuddles(g, w, h, '#d8d8d8', 'rgba(10,10,10,1)'), false);
  const puddleMask = canvasTexture(512, 512, (g, w, h) => drawPuddles(g, w, h, '#000000', 'rgba(255,255,255,1)'), false);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND.width, GROUND.depth),
    new THREE.MeshStandardMaterial({ map: pavers, bumpMap: pavers, bumpScale: 0.8, roughnessMap: wet, roughness: 0.95, color: 0xb9b9b9 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = GROUND.back + GROUND.depth / 2;
  group.add(ground);

  // Yellow tactile paving
  const tactile = canvasTexture(256, 256, (g, w, h) => drawTactile(g, w, h, false));
  const tactileBump = canvasTexture(256, 256, (g, w, h) => drawTactile(g, w, h, true), false);
  for (const t of [tactile, tactileBump]) {
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = GROUND.width / 1.1;
  }
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(GROUND.width, 0.04, 1.1),
    new THREE.MeshStandardMaterial({ map: tactile, bumpMap: tactileBump, bumpScale: 3, roughness: 0.6 }),
  );
  strip.position.set(0, 0.008, 3.3);
  group.add(strip);

  // Drain pipe
  const pvc = new THREE.MeshStandardMaterial({ color: 0x777b78, roughness: 0.5 });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, WALL.height, 20), pvc);
  pipe.position.set(1.38, WALL.height / 2, WALL.z + 0.2);
  group.add(pipe);
  for (const y of [1.2, 3.6, 6]) {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.3), new THREE.MeshStandardMaterial({ color: 0x3a3c3c, roughness: 0.5, metalness: 0.7 }));
    clamp.position.set(1.38, y, WALL.z + 0.15);
    group.add(clamp);
  }

  // Shop sign, lantern, crates, cone
  const sign = makeSign();
  sign.position.set(-5.0, 0, 0.1);
  sign.rotation.y = 0.32;
  group.add(sign);

  const lantern = makeLantern();
  lantern.position.set(2.05, 4.35, 0.3);
  lantern.rotation.y = 0.5;
  group.add(lantern);

  const crateA = makeCrate();
  crateA.position.set(-2.35, 0.55, -0.7);
  crateA.rotation.y = 0.1;
  const crateB = makeCrate();
  crateB.position.set(-2.3, 1.65, -0.72);
  crateB.rotation.y = -0.16;
  group.add(crateA, crateB);

  const cone = makeCone();
  cone.position.set(2.75, 0, 0.5);
  cone.rotation.set(0, 0.6, 0.03);
  group.add(cone);

  // Litter
  const can = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.44, 20),
    new THREE.MeshStandardMaterial({ color: 0xb9c2c6, metalness: 0.9, roughness: 0.35 }),
  );
  can.scale.z = 0.45;
  can.rotation.set(Math.PI / 2, 0, 0.9);
  can.position.set(1.75, 0.06, 2.35);
  group.add(can);
  const filter = new THREE.MeshStandardMaterial({ color: 0xc9a06a, roughness: 0.9 });
  for (let i = 0; i < 7; i++) {
    const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8), filter);
    butt.rotation.set(Math.PI / 2, 0, rand(0, 3));
    butt.position.set(rand(-2.2, 2.6), 0.016, rand(1.3, 2.7));
    group.add(butt);
  }
  const flyer = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.53),
    new THREE.MeshStandardMaterial({
      map: canvasTexture(256, 180, (g, w, h) => {
        g.fillStyle = '#cfc9b8';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#b3262a';
        g.font = `900 64px ${KANJI}`;
        g.textAlign = 'center';
        g.fillText('大特価', w / 2, 76);
        g.fillStyle = 'rgba(40,40,40,0.5)';
        for (let i = 0; i < 4; i++) g.fillRect(30, 104 + i * 16, rand(120, 190), 6);
        for (let i = 0; i < 8; i++) blotch(g, Math.random() * w, Math.random() * h, rand(20, 60), 'rgba(40,30,20,0.4)');
      }),
      roughness: 0.9,
    }),
  );
  flyer.rotation.set(-Math.PI / 2, 0, 0.5);
  flyer.position.set(-1.95, 0.008, 1.95);
  group.add(flyer);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = o !== ground && o !== wall && o !== flyer;
      o.receiveShadow = true;
    }
  });

  // Coloured light spilling in from the signs and from things off-screen.
  const light = (color: number, power: number, x: number, y: number, z: number, reach = 22) => {
    const l = new THREE.PointLight(color, power, reach, 2);
    l.position.set(x, y, z);
    group.add(l);
  };
  light(0xffc48a, 16, -4.5, 2.4, 1.4); // the ramen sign
  light(0xff5a2e, 9, 2.05, 4.3, 1.1); // the lantern
  light(0xff3d9a, 120, -8, 4.5, 5); // pink neon, off to the left
  light(0x6fd6ff, 150, 8.5, 3, 5.5); // a vending machine, off to the right

  return { group, puddleMask };
}
