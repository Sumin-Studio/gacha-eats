import * as THREE from 'three';

const COUNT = 160;
// No white: the set is white.
const COLORS = [0xff6fb5, 0x3db9ff, 0xffd93b, 0xb3a4ff, 0x9be04a, 0xff9ad0];

interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  r: THREE.Euler;
  spin: THREE.Vector3;
  life: number;
  size: number;
}

export class Confetti {
  readonly mesh: THREE.InstancedMesh;
  private bits: Bit[] = [];
  private dummy = new THREE.Object3D();
  private live = false;

  constructor() {
    // Unlit, so every piece keeps its clean colour whichever way it faces.
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.06), mat, COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.userData.noAO = true; // or each piece leaves a dark dimple on the card behind it
    this.mesh.visible = false;
    const c = new THREE.Color();
    for (let i = 0; i < COUNT; i++) {
      this.mesh.setColorAt(i, c.setHex(COLORS[i % COLORS.length]));
      this.bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), spin: new THREE.Vector3(), life: 0, size: 1 });
    }
  }

  burst(origin: THREE.Vector3, scale: number) {
    for (const b of this.bits) {
      b.p.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const up = Math.random() * 0.9 + 0.1;
      const speed = (1.2 + Math.random() * 2.4) * scale;
      b.v.set(Math.cos(a) * (1 - up * 0.5), up * 1.4, Math.sin(a) * (1 - up * 0.5) * 0.6).multiplyScalar(speed);
      b.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      b.spin.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
      b.life = 1.6 + Math.random() * 1.2;
      b.size = (0.5 + Math.random() * 0.7) * scale;
    }
    this.live = true;
    this.mesh.visible = true;
  }

  update(dt: number) {
    if (!this.live) return;
    let any = false;
    this.bits.forEach((b, i) => {
      b.life -= dt;
      if (b.life > 0) {
        any = true;
        b.v.y -= 3.2 * dt;
        b.v.multiplyScalar(1 - 1.6 * dt);
        b.p.addScaledVector(b.v, dt);
        b.r.x += b.spin.x * dt;
        b.r.y += b.spin.y * dt;
        b.r.z += b.spin.z * dt;
      }
      this.dummy.position.copy(b.p);
      this.dummy.rotation.copy(b.r);
      this.dummy.scale.setScalar(b.life > 0 ? b.size * Math.min(1, b.life * 3) : 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (!any) {
      this.live = false;
      this.mesh.visible = false;
    }
  }
}
