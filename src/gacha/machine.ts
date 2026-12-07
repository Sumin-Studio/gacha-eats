import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clearShell } from './capsules';

const PINK = 0xffb3c7;
const CREAM = 0xfff6ea;
const MINT = 0x9be4cf;
const BUTTER = 0xffdf85;
const INK = 0x2b1b22;

const FONT = `ui-rounded, 'SF Pro Rounded', 'Hiragino Maru Gothic ProN', 'Arial Rounded MT Bold', system-ui, sans-serif`;

/** Soft blotchy noise: stops the plastic looking computer-perfect. */
function grainTexture(): THREE.Texture {
  const small = document.createElement('canvas');
  small.width = small.height = 64;
  const sg = small.getContext('2d');
  if (sg) {
    const img = sg.createImageData(64, 64);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 205 + Math.random() * 50;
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

/** Glossy injection-moulded plastic. */
function plastic(color: number, roughness = 0.3) {
  grain ??= grainTexture();
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: roughness * 1.15,
    roughnessMap: grain,
    bumpMap: grain,
    bumpScale: 0.35,
    clearcoat: 0.55,
    clearcoatRoughness: 0.14,
  });
}

export function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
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

function slab(shape: THREE.Shape, depth: number, bevel: number) {
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 24,
  });
}

function badgeTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#ffdf85';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 8;
    g.setLineDash([4, 14]);
    g.lineCap = 'round';
    g.beginPath();
    g.arc(128, 128, 104, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#8a4a5e';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 54px ${FONT}`;
    g.fillText('ごはん', 128, 100);
    g.fillText('ガチャ', 128, 162);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function blobShadowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(128, 128, 30, 128, 128, 128);
    // An alpha map reads brightness, so fade white to black.
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, '#b0b0b0');
    grad.addColorStop(0.7, '#2e2e2e');
    grad.addColorStop(1, '#000000');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(c);
}

export interface Machine {
  group: THREE.Group;
  /** Rotate around z to turn the dial. */
  dial: THREE.Group;
  domeCentre: THREE.Vector3;
  domeRadius: number;
  floorY: number;
  /** Where a capsule starts, hidden inside the chute. */
  chuteStart: THREE.Vector3;
  /** Where a capsule comes to rest in the tray. */
  trayRest: THREE.Vector3;
}

export function buildMachine(capsuleRadius: number): Machine {
  const group = new THREE.Group();
  const add = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => {
    o.position.set(x, y, z);
    group.add(o);
    return o;
  };
  const pink = plastic(PINK);
  const cream = plastic(CREAM, 0.36);
  const roseGold = new THREE.MeshStandardMaterial({ color: 0xffe0d2, metalness: 1, roughness: 0.3, envMapIntensity: 2.6 });

  // Body
  const BODY_BOTTOM = 0.12;
  const BODY_H = 2.2;
  const BODY_TOP = BODY_BOTTOM + BODY_H;
  const FRONT = 1.0;
  add(new THREE.Mesh(new RoundedBoxGeometry(2.3, BODY_H, 2.0, 10, 0.22), pink), 0, BODY_BOTTOM + BODY_H / 2, 0);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.16, 32), cream), sx * 0.82, 0.08, sz * 0.68);

  // Collar and dome
  const COLLAR_H = 0.22;
  const floorY = BODY_TOP + COLLAR_H;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.985, 1.09, COLLAR_H, 96), cream), 0, BODY_TOP + COLLAR_H / 2, 0);
  const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.99, 0.035, 20, 128), roseGold), 0, floorY, 0);
  ring.rotation.x = Math.PI / 2;

  const domeRadius = 1.08;
  const rimRadius = 0.97;
  const domeCentre = new THREE.Vector3(0, floorY + Math.sqrt(domeRadius ** 2 - rimRadius ** 2), 0);
  const glass = clearShell(0.1, 2.8, 0x241f21);
  const cut = Math.acos((floorY - domeCentre.y) / domeRadius);
  const dome = add(
    new THREE.Mesh(new THREE.SphereGeometry(domeRadius, 96, 64, 0, Math.PI * 2, 0, cut), glass),
    0,
    domeCentre.y,
    0,
  );
  dome.renderOrder = 5;
  dome.userData.noAO = true;

  // Cap with bear ears
  add(new THREE.Mesh(new THREE.SphereGeometry(domeRadius + 0.02, 64, 24, 0, Math.PI * 2, 0, 0.62), pink), 0, domeCentre.y, 0);
  const capRim = add(new THREE.Mesh(new THREE.TorusGeometry((domeRadius + 0.02) * Math.sin(0.62), 0.03, 16, 96), roseGold), 0, domeCentre.y + (domeRadius + 0.02) * Math.cos(0.62), 0);
  capRim.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    const a = 0.52;
    const ex = side * Math.sin(a) * (domeRadius + 0.1);
    const ey = domeCentre.y + Math.cos(a) * (domeRadius + 0.1);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 40, 28), pink), ex, ey, 0).scale.set(1, 1, 0.7);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 20), cream), ex, ey, 0.13).scale.set(1, 1, 0.35);
  }

  // Face plate
  const PLATE_Y = 1.58;
  const plate = add(new THREE.Mesh(slab(roundedRect(1.7, 0.96, 0.24), 0.04, 0.015), cream), 0, PLATE_Y, FRONT - 0.005);
  const plateFront = plate.position.z + 0.04 + 0.015;
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: INK, roughness: 0.08, clearcoat: 1 });
  const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blush = new THREE.MeshBasicMaterial({ color: 0xff7fa3, transparent: true, opacity: 0.5, depthWrite: false });
  for (const side of [-1, 1]) {
    add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 24), eyeMat), side * 0.58, 1.76, plateFront).scale.set(1, 1.18, 0.5);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), glint), side * 0.58 - 0.025, 1.795, plateFront + 0.034);
    add(new THREE.Mesh(new THREE.CircleGeometry(0.1, 40), blush), side * 0.63, 1.57, plateFront + 0.002).scale.set(1, 0.62, 1);
  }

  // Screws
  const steel = new THREE.MeshStandardMaterial({ color: 0xe9e4e2, metalness: 1, roughness: 0.28 });
  const slot = new THREE.MeshStandardMaterial({ color: 0x4a3a40, roughness: 0.8 });
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const screw = add(new THREE.Group(), sx * 0.73, PLATE_Y + sy * 0.36, plateFront);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.014, 24), steel);
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.007;
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.007, 0.004), slot);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.038, 0.004), slot);
      a.position.z = b.position.z = 0.0145;
      screw.add(head, a, b);
      screw.rotation.z = Math.random() * 1.5;
    }

  // Mould seam around the body
  const seam = add(
    new THREE.Mesh(slab(roundedRect(2.3, 2.0, 0.22), 0.008, 0.004), new THREE.MeshStandardMaterial({ color: 0xd98aa2, roughness: 0.6 })),
    0,
    1.07,
    0,
  );
  seam.rotation.x = -Math.PI / 2;

  // Dial
  const dialMount = add(new THREE.Group(), 0, 1.5, plateFront);
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.36, 0.05, 96), roseGold);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.z = 0.025;
  dialMount.add(bezel);
  const dial = new THREE.Group();
  dialMount.add(dial);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.1, 96), plastic(0xffffff, 0.25));
  knob.rotation.x = Math.PI / 2;
  knob.position.z = 0.1;
  const handle = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.14, 0.11, 8, 0.055), plastic(MINT, 0.26));
  handle.position.z = 0.195;
  dial.add(knob, handle);
  const ridge = new THREE.BoxGeometry(0.022, 0.03, 0.085);
  const white = knob.material;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r = new THREE.Mesh(ridge, white);
    r.position.set(Math.cos(a) * 0.288, Math.sin(a) * 0.288, 0.1);
    r.rotation.z = a + Math.PI / 2;
    dial.add(r);
  }
  for (const side of [-1, 1]) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.034, 20, 14), plastic(BUTTER));
    dot.position.set(0, side * 0.18, 0.15);
    dot.scale.z = 0.5;
    dial.add(dot);
  }

  // Chute and tray
  const CHUTE_Y = 0.66;
  const frameShape = roundedRect(1.18, 0.72, 0.2);
  frameShape.holes.push(roundedRect(1.0, 0.54, 0.14));
  add(new THREE.Mesh(slab(frameShape, 0.06, 0.02), cream), 0, CHUTE_Y, FRONT - 0.01);
  const dark = new THREE.MeshStandardMaterial({ color: 0x3b2530, roughness: 0.95 });
  add(new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(1.02, 0.56, 0.14), 24), dark), 0, CHUTE_Y, FRONT + 0.004);
  const trayTop = CHUTE_Y - 0.27;
  add(new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.07, 0.56, 6, 0.03), cream), 0, trayTop - 0.035, FRONT + 0.26);
  add(new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.17, 0.07, 6, 0.033), cream), 0, trayTop + 0.02, FRONT + 0.54);
  for (const side of [-1, 1])
    add(new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.17, 0.56, 6, 0.033), cream), side * 0.5, trayTop + 0.02, FRONT + 0.27);

  // Coin slot
  add(new THREE.Mesh(slab(roundedRect(0.2, 0.34, 0.07), 0.02, 0.012), roseGold), 0.79, CHUTE_Y, FRONT);
  add(new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(0.035, 0.18, 0.017), 12), dark), 0.79, CHUTE_Y, FRONT + 0.034);

  // Badge
  const badge = add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.02, 64),
      [plastic(BUTTER), new THREE.MeshPhysicalMaterial({ map: badgeTexture(), roughness: 0.3, clearcoat: 1 }), plastic(BUTTER)],
    ),
    -0.79,
    CHUTE_Y,
    FRONT + 0.008,
  );
  badge.rotation.set(Math.PI / 2, Math.PI / 2, 0);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = o !== dome;
      o.receiveShadow = o !== dome;
    }
  });

  // Soft contact shadow so it sits on the floor instead of floating.
  const blob = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 3.9),
      new THREE.MeshBasicMaterial({ color: 0x8f4f66, alphaMap: blobShadowTexture(), transparent: true, opacity: 0.4, depthWrite: false }),
    ),
    0,
    0.004,
    0.1,
  );
  blob.rotation.x = -Math.PI / 2;

  return {
    group,
    dial,
    domeCentre,
    domeRadius: domeRadius - 0.02,
    floorY,
    chuteStart: new THREE.Vector3(0, CHUTE_Y, FRONT - 0.3),
    trayRest: new THREE.Vector3(0, trayTop + capsuleRadius, FRONT + 0.25),
  };
}
