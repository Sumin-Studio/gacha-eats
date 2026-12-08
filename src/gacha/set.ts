import * as THREE from 'three';

/**
 * The set: a white void, a patch of green checker under the machine that
 * fades out into it, a few blocky flowers, and outline doodles floating
 * behind.
 */

const CYAN = '#3db9ff';
const PINK = '#ff8cc6';
const YELLOW = '#ffd93b';
const LILAC = '#b3a4ff';
const LIME = '#9be04a';

/** Green checker that dissolves into the backdrop with distance from the machine. */
function ground(backdrop: THREE.ColorRepresentation): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      a: { value: new THREE.Color('#b9ec62') },
      b: { value: new THREE.Color('#ecf7a2') },
      fade: { value: new THREE.Color(backdrop) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 a;
      uniform vec3 b;
      uniform vec3 fade;
      varying vec3 vWorld;
      void main() {
        vec2 cell = floor(vWorld.xz / 0.8);
        vec3 check = mix(a, b, mod(cell.x + cell.y, 2.0));
        float away = length(vWorld.xz - vec2(0.0, 0.4));
        gl_FragColor = vec4(mix(check, fade, smoothstep(1.6, 6.0, away)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/** Little flowers and tufts built from cubes, scattered around the machine. */
function blocks(): THREE.InstancedMesh {
  const S = 0.075;
  const cubes: { x: number; y: number; z: number; color: string }[] = [];
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const petals = ['#ff8cc6', '#ffffff', '#b3a4ff', '#ffd93b'];
  for (let i = 0; i < 44; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 2.0 + rand() * 3.0;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r * 0.8 + 0.4;
    // Not under the machine.
    if (Math.abs(x) < 1.6 && Math.abs(z) < 1.5) continue;
    const at = (dx: number, dy: number, color: string) => cubes.push({ x: x + dx * S, y: (dy + 0.5) * S, z, color });
    if (i % 2 === 0) {
      const petal = petals[i % petals.length];
      at(0, 0, '#62c94a');
      at(0, 1, '#62c94a');
      at(1, 1, '#8ee05a');
      at(0, 3, '#ffd93b');
      at(-1, 3, petal);
      at(1, 3, petal);
      at(0, 4, petal);
      at(0, 2, petal);
    } else {
      at(0, 0, '#62c94a');
      at(1, 0, '#8ee05a');
      at(0, 1, '#8ee05a');
    }
  }
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(S, S, S),
    new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    cubes.length,
  );
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  cubes.forEach((cube, i) => {
    mesh.setMatrixAt(i, m.makeTranslation(cube.x, cube.y, cube.z));
    mesh.setColorAt(i, c.set(cube.color));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

type Kind = 'cloud' | 'heart' | 'sparkle' | 'flower';

function doodle(kind: Kind, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = kind === 'cloud' ? 200 : 320;
  const g = c.getContext('2d');
  if (g) {
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 16;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    if (kind === 'cloud') {
      g.beginPath();
      g.moveTo(72, 172);
      g.bezierCurveTo(14, 172, 14, 104, 72, 104);
      g.bezierCurveTo(68, 40, 150, 22, 170, 78);
      g.bezierCurveTo(196, 30, 280, 52, 254, 108);
      g.bezierCurveTo(308, 108, 308, 172, 254, 172);
      g.closePath();
      g.stroke();
    } else if (kind === 'heart') {
      const x = 160;
      const y = 50;
      const s = 230;
      g.beginPath();
      g.moveTo(x, y + s * 0.3);
      g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
      g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
      g.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
      g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
      g.stroke();
    } else if (kind === 'sparkle') {
      const R = 150;
      g.beginPath();
      g.moveTo(160, 160 - R);
      g.quadraticCurveTo(160, 160, 160 + R, 160);
      g.quadraticCurveTo(160, 160, 160, 160 + R);
      g.quadraticCurveTo(160, 160, 160 - R, 160);
      g.quadraticCurveTo(160, 160, 160, 160 - R);
      g.fill();
    } else {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        g.beginPath();
        g.arc(160 + Math.cos(a) * 84, 160 + Math.sin(a) * 84, 50, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.arc(160, 160, 34, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Where each doodle sits: across (-1 left, 1 right) and up (0 middle, 1 top) of the view, and how big.
const DOODLES: { kind: Kind; color: string; x: number; y: number; size: number }[] = [
  { kind: 'cloud', color: CYAN, x: -0.62, y: 0.66, size: 0.3 },
  { kind: 'cloud', color: CYAN, x: 0.7, y: 0.34, size: 0.23 },
  { kind: 'heart', color: PINK, x: 0.6, y: 0.8, size: 0.2 },
  { kind: 'heart', color: CYAN, x: -0.84, y: 0.08, size: 0.15 },
  { kind: 'flower', color: LIME, x: -0.84, y: 0.84, size: 0.14 },
  { kind: 'sparkle', color: YELLOW, x: -0.28, y: 0.88, size: 0.1 },
  { kind: 'sparkle', color: PINK, x: 0.3, y: 0.72, size: 0.07 },
  { kind: 'sparkle', color: CYAN, x: 0.92, y: 0.62, size: 0.08 },
  { kind: 'sparkle', color: YELLOW, x: -0.92, y: 0.38, size: 0.07 },
  { kind: 'sparkle', color: LILAC, x: -0.5, y: 0.3, size: 0.05 },
  { kind: 'sparkle', color: LILAC, x: 0.88, y: -0.05, size: 0.06 },
];

/** How far behind the machine the doodles float. */
const DEPTH = 7;

export interface StageSet {
  group: THREE.Group;
  /** Re-fit the doodles to the view. Call when the camera's home or shape changes. */
  layout: (camera: THREE.PerspectiveCamera, home: THREE.Vector3, lookAt: THREE.Vector3) => void;
  update: (t: number) => void;
  dispose: () => void;
}

export function buildSet(backdrop: THREE.ColorRepresentation): StageSet {
  const group = new THREE.Group();
  const floor = ground(backdrop);
  const flowers = blocks();
  group.add(floor, flowers);

  const wall = new THREE.Group();
  group.add(wall);
  const plane = new THREE.PlaneGeometry(1, 1);
  const items = DOODLES.map((d, i) => {
    const map = doodle(d.kind, d.color);
    const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    mesh.userData.noAO = true;
    wall.add(mesh);
    return { ...d, mesh, map, phase: i * 1.7, base: new THREE.Vector3(), scale: 1 };
  });

  const eye = new THREE.Matrix4();
  const forward = new THREE.Vector3();

  return {
    group,
    layout(camera, home, lookAt) {
      forward.copy(lookAt).sub(home).normalize();
      wall.position.copy(lookAt).addScaledVector(forward, DEPTH);
      wall.quaternion.setFromRotationMatrix(eye.lookAt(home, lookAt, THREE.Object3D.DEFAULT_UP));
      const halfH = (home.distanceTo(lookAt) + DEPTH) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const halfW = halfH * camera.aspect;
      const unit = Math.min(halfW, halfH) * 2;
      for (const d of items) {
        d.base.set(d.x * halfW, d.y * halfH, 0);
        d.scale = d.size * unit;
      }
    },
    update(t) {
      for (const d of items) {
        const sway = Math.sin(t * 0.6 + d.phase);
        d.mesh.position.copy(d.base);
        d.mesh.position.y += sway * d.scale * 0.06;
        if (d.kind === 'sparkle') {
          const twinkle = 0.75 + 0.25 * Math.sin(t * 2.2 + d.phase * 2);
          d.mesh.scale.setScalar(d.scale * twinkle);
          d.mesh.rotation.z = Math.sin(t * 0.5 + d.phase) * 0.3;
        } else {
          const tall = d.kind === 'cloud' ? 200 / 320 : 1;
          d.mesh.scale.set(d.scale, d.scale * tall, 1);
          d.mesh.rotation.z = sway * 0.04;
        }
      }
    },
    dispose() {
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      flowers.geometry.dispose();
      (flowers.material as THREE.Material).dispose();
      plane.dispose();
      for (const d of items) {
        d.map.dispose();
        (d.mesh.material as THREE.Material).dispose();
      }
    },
  };
}
