import * as THREE from 'three';
import { finish, misted } from './textures';

export const CAPSULE_R = 0.24;

export const CAPSULE_COLORS = [0xff9eb5, 0x8fe0c8, 0xffd76e, 0xc3a6ff, 0x9fd3ff, 0xffb38a];

const hemiTop = new THREE.SphereGeometry(CAPSULE_R, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
const hemiBottom = new THREE.SphereGeometry(CAPSULE_R, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
const bandGeo = new THREE.TorusGeometry(CAPSULE_R * 1.004, CAPSULE_R * 0.06, 12, 64).rotateX(Math.PI / 2);
const nubGeo = new THREE.SphereGeometry(CAPSULE_R * 0.1, 12, 8);

const shellMaterials = new Map<number, THREE.MeshPhysicalMaterial>();
function shell(color: number) {
  let m = shellMaterials.get(color);
  if (!m) {
    // Polished, moulded polystyrene: smooth and glossy.
    m = finish(
      new THREE.MeshPhysicalMaterial({ color, clearcoat: 0.6, clearcoatRoughness: 0.08, side: THREE.DoubleSide }),
      'plastic',
      0.24,
      // Sphere UVs: once round is about half a tile, pole to pole a quarter.
      [0.5, 0.25],
    );
    shellMaterials.set(color, m);
  }
  return m;
}

/**
 * Thin clear plastic. Reflections are added at full strength while the
 * surface itself barely tints what is behind it, which is how a thin
 * clear shell actually looks (a solid glass ball would bend the view).
 */
export function clearShell(opacity: number, envMapIntensity: number, tint = 0x161415) {
  return new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.035,
    metalness: 0,
    // Stronger than real plastic, so the highlights carry on a small screen.
    ior: 1.9,
    transparent: true,
    opacity,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity,
  });
}

/**
 * The clear half. It is not glass-clear: capsules knock about against each
 * other all day, so the plastic is misted over and its shine is dulled.
 * LID_MIST is how much it hides of what is inside (0 to 1), LID_TINT the
 * colour of the mist (lighter is milkier), LID_ROUGH how dull the shine is.
 */
const LID_MIST = 0.3;
const LID_TINT = 0x949698;
const LID_ROUGH = 0.32;
const lidMaterial = misted(clearShell(LID_MIST, 1.3, 0x000000), 'plastic', LID_TINT, LID_ROUGH, [1, 0.5]);
const paper = new THREE.MeshStandardMaterial({ color: 0xfff7ea, roughness: 0.9 });
const ribbon = new THREE.MeshPhysicalMaterial({ color: 0xff8fab, roughness: 0.45, sheen: 1, sheenRoughness: 0.4 });
const scrollGeo = new THREE.CylinderGeometry(CAPSULE_R * 0.27, CAPSULE_R * 0.27, CAPSULE_R * 1.15, 28);
const ribbonGeo = new THREE.TorusGeometry(CAPSULE_R * 0.28, CAPSULE_R * 0.05, 10, 32).rotateX(Math.PI / 2);

export interface Capsule {
  /** Moves and rolls. */
  group: THREE.Group;
  /** Holds the resting tilt, so the seam is not always level. */
  inner: THREE.Group;
  top: THREE.Group;
  bottom: THREE.Group;
  /** The rolled-up slip of paper you can see through the lid. */
  scroll: THREE.Group;
  color: number;
}

/** A two-part gacha capsule: clear lid, coloured base, seam band, paper slip inside. */
export function makeCapsule(color: number): Capsule {
  const group = new THREE.Group();
  const inner = new THREE.Group();
  const top = new THREE.Group();
  const bottom = new THREE.Group();

  const lid = new THREE.Mesh(hemiTop, lidMaterial);
  lid.userData.noAO = true;
  lid.renderOrder = 1;
  const base = new THREE.Mesh(hemiBottom, shell(color));
  const band = new THREE.Mesh(bandGeo, shell(color));
  band.position.y = -CAPSULE_R * 0.03;
  top.add(lid);
  bottom.add(base, band);
  for (const side of [-1, 1]) {
    const nub = new THREE.Mesh(nubGeo, shell(color));
    nub.position.set(side * CAPSULE_R * 1.0, -CAPSULE_R * 0.16, 0);
    nub.scale.set(0.6, 1.4, 1.6);
    bottom.add(nub);
  }

  const scroll = new THREE.Group();
  scroll.add(new THREE.Mesh(scrollGeo, paper), new THREE.Mesh(ribbonGeo, ribbon));
  scroll.rotation.set(0.25, Math.random() * 6.28, 1.25);
  scroll.position.y = -CAPSULE_R * 0.18;

  inner.add(bottom, scroll, top);
  group.add(inner);
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = o !== lid;
      o.receiveShadow = o !== lid;
    }
  });
  return { group, inner, top, bottom, scroll, color };
}

interface Ball {
  capsule: Capsule;
  p: THREE.Vector3;
  v: THREE.Vector3;
  w: THREE.Vector3;
}

const UP = new THREE.Vector3(0, 1, 0);
const AXES = ['x', 'y', 'z'] as const;
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const dq = new THREE.Quaternion();

/**
 * The capsules inside one bin, with just enough physics to tumble:
 * gravity, the bin's walls and floor, and capsule-to-capsule bumps.
 */
export class CapsulePit {
  private balls: Ball[] = [];
  private centre = new THREE.Vector3();

  constructor(
    private parent: THREE.Object3D,
    private min: THREE.Vector3,
    private max: THREE.Vector3,
  ) {
    this.centre.addVectors(min, max).multiplyScalar(0.5);
  }

  private get floorY() {
    return this.min.y;
  }

  get count() {
    return this.balls.length;
  }

  fill(n: number) {
    const lo = this.min.clone().addScalar(CAPSULE_R);
    const hi = this.max.clone().subScalar(CAPSULE_R);
    for (let i = 0; i < n; i++) {
      const capsule = makeCapsule(CAPSULE_COLORS[i % CAPSULE_COLORS.length]);
      const p = new THREE.Vector3(
        THREE.MathUtils.lerp(lo.x, hi.x, Math.random()),
        THREE.MathUtils.lerp(lo.y, hi.y, Math.random()),
        THREE.MathUtils.lerp(lo.z, hi.z, Math.random()),
      );
      capsule.group.position.copy(p);
      capsule.group.quaternion.setFromEuler(
        new THREE.Euler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28),
      );
      this.parent.add(capsule.group);
      this.balls.push({ capsule, p, v: new THREE.Vector3(), w: new THREE.Vector3() });
    }
  }

  /** Churn the pile, as the paddle under the floor does when the dial turns. */
  stir(amount: number) {
    for (const b of this.balls) {
      const height = (b.p.y - this.floorY) / (CAPSULE_R * 4);
      const low = Math.max(0, 1 - height);
      tmp.set(-(b.p.z - this.centre.z), 0, b.p.x - this.centre.x);
      b.v.addScaledVector(tmp, amount * 2.4);
      b.v.y += amount * low * (1.5 + Math.random() * 3.5);
      b.v.x += (Math.random() - 0.5) * amount * 1.5;
      b.v.z += (Math.random() - 0.5) * amount * 1.5;
    }
  }

  /** Remove and return the capsule sitting nearest the hole in the floor. */
  take(): Capsule | undefined {
    let best = -1;
    let bestScore = Infinity;
    this.balls.forEach((b, i) => {
      const score = (b.p.y - this.floorY) * 2 + Math.hypot(b.p.x - this.centre.x, b.p.z - this.centre.z);
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best < 0) return undefined;
    const [ball] = this.balls.splice(best, 1);
    return ball.capsule;
  }

  step(dt: number) {
    const steps = 3;
    const h = Math.min(dt, 1 / 30) / steps;
    for (let s = 0; s < steps; s++) {
      for (const b of this.balls) {
        b.v.y -= 9.8 * h;
        b.v.multiplyScalar(1 - 0.5 * h);
        b.p.addScaledVector(b.v, h);
      }

      for (let i = 0; i < this.balls.length; i++) {
        const a = this.balls[i];
        for (let j = i + 1; j < this.balls.length; j++) {
          const b = this.balls[j];
          tmp.subVectors(b.p, a.p);
          const d = tmp.length();
          if (d >= CAPSULE_R * 2 || d < 1e-6) continue;
          tmp.divideScalar(d);
          const overlap = (CAPSULE_R * 2 - d) * 0.5;
          a.p.addScaledVector(tmp, -overlap);
          b.p.addScaledVector(tmp, overlap);
          const rel = tmp2.subVectors(b.v, a.v).dot(tmp);
          if (rel < 0) {
            const bounce = rel < -1 ? 0.3 : 0;
            const impulse = (-(1 + bounce) * rel) / 2;
            a.v.addScaledVector(tmp, -impulse);
            b.v.addScaledVector(tmp, impulse);
          }
        }
      }

      for (const b of this.balls) {
        let touching = false;
        for (const axis of AXES) {
          const lo = this.min[axis] + CAPSULE_R;
          const hi = this.max[axis] - CAPSULE_R;
          if (b.p[axis] < lo) {
            b.p[axis] = lo;
            if (b.v[axis] < 0) b.v[axis] = b.v[axis] < -1 ? -b.v[axis] * 0.3 : 0;
            touching = true;
          } else if (b.p[axis] > hi) {
            b.p[axis] = hi;
            if (b.v[axis] > 0) b.v[axis] = b.v[axis] > 1 ? -b.v[axis] * 0.3 : 0;
            touching = true;
          }
        }
        if (touching) {
          b.v.multiplyScalar(1 - 2.5 * h);
          // Roll rather than slide.
          tmp.crossVectors(UP, b.v).divideScalar(CAPSULE_R);
          b.w.lerp(tmp, 0.25);
        }
        b.w.multiplyScalar(1 - 1.5 * h);
        const speed = b.w.length();
        if (speed > 1e-4) {
          dq.setFromAxisAngle(tmp.copy(b.w).divideScalar(speed), speed * h);
          b.capsule.group.quaternion.premultiply(dq);
        }
      }
    }
    for (const b of this.balls) b.capsule.group.position.copy(b.p);
  }
}
