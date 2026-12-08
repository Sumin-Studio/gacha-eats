import * as THREE from 'three';

/**
 * The set: a white void, a soft patch of green under the machine that fades
 * out into it, and a couple of outline doodles floating behind. It is kept
 * nearly empty on purpose.
 */

const SKY = '#8ec5ee';
const BUTTER = '#e9e2a0';

/** Soft green, barely chequered, that dissolves into the backdrop with distance from the machine. */
function ground(backdrop: THREE.ColorRepresentation): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      a: { value: new THREE.Color('#98cb6e') },
      b: { value: new THREE.Color('#acd785') },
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
        gl_FragColor = vec4(mix(check, fade, smoothstep(1.0, 5.2, away)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

type Kind = 'cloud' | 'sparkle';

function doodle(kind: Kind, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = kind === 'cloud' ? 200 : 320;
  const g = c.getContext('2d');
  if (g) {
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 18;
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
    } else {
      const R = 150;
      g.beginPath();
      g.moveTo(160, 160 - R);
      g.quadraticCurveTo(160, 160, 160 + R, 160);
      g.quadraticCurveTo(160, 160, 160, 160 + R);
      g.quadraticCurveTo(160, 160, 160 - R, 160);
      g.quadraticCurveTo(160, 160, 160, 160 - R);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Where each doodle sits: across (-1 left, 1 right) and up (0 middle, 1 top) of the picture, and how big.
const DOODLES: { kind: Kind; color: string; x: number; y: number; size: number }[] = [
  { kind: 'cloud', color: SKY, x: -0.62, y: 0.62, size: 0.34 },
  { kind: 'cloud', color: BUTTER, x: 0.68, y: 0.4, size: 0.24 },
];

/** How far behind the machine the doodles float. */
const DEPTH = 7;
/** How solid the doodles are: 1 is full colour, less is fainter. */
const DOODLE_STRENGTH = 0.6;

export interface StageSet {
  group: THREE.Group;
  /**
   * Re-fit the doodles to the picture. Call when the camera's home or shape
   * changes. `toCamera` turns a spot in the picture into the same spot in the
   * camera's view (see lens.ts).
   */
  layout: (
    camera: THREE.PerspectiveCamera,
    home: THREE.Vector3,
    lookAt: THREE.Vector3,
    toCamera: (p: THREE.Vector2) => THREE.Vector2,
  ) => void;
  update: (t: number) => void;
  dispose: () => void;
}

export function buildSet(backdrop: THREE.ColorRepresentation): StageSet {
  const group = new THREE.Group();
  const floor = ground(backdrop);
  group.add(floor);

  const wall = new THREE.Group();
  group.add(wall);
  const plane = new THREE.PlaneGeometry(1, 1);
  const items = DOODLES.map((d, i) => {
    const map = doodle(d.kind, d.color);
    const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: DOODLE_STRENGTH }));
    mesh.userData.noAO = true;
    wall.add(mesh);
    return { ...d, mesh, map, phase: i * 1.7, base: new THREE.Vector3(), scale: 1 };
  });

  const eye = new THREE.Matrix4();
  const forward = new THREE.Vector3();
  const spot = new THREE.Vector2();

  return {
    group,
    layout(camera, home, lookAt, toCamera) {
      forward.copy(lookAt).sub(home).normalize();
      wall.position.copy(lookAt).addScaledVector(forward, DEPTH);
      wall.quaternion.setFromRotationMatrix(eye.lookAt(home, lookAt, THREE.Object3D.DEFAULT_UP));
      const halfH = (home.distanceTo(lookAt) + DEPTH) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const halfW = halfH * camera.aspect;
      const unit = Math.min(halfW, halfH) * 2;
      for (const d of items) {
        const inPicture = Math.hypot(d.x * camera.aspect, d.y);
        toCamera(spot.set(d.x, d.y));
        const inCamera = Math.hypot(spot.x * camera.aspect, spot.y);
        d.base.set(spot.x * halfW, spot.y * halfH, 0);
        // The lens squeezes the edges, so a doodle out there is drawn larger to come out the size asked for.
        d.scale = d.size * unit * (inPicture > 1e-4 ? inCamera / inPicture : 1);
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
          d.mesh.scale.set(d.scale, d.scale * (200 / 320), 1);
          d.mesh.rotation.z = sway * 0.04;
        }
      }
    },
    dispose() {
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      plane.dispose();
      for (const d of items) {
        d.map.dispose();
        (d.mesh.material as THREE.Material).dispose();
      }
    },
  };
}
