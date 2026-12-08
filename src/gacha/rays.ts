import * as THREE from 'three';

/** How many rays, and the colours they take in turn. */
const RAYS = 12;
const COLORS = ['#f0dc7a', '#efaac4', '#9ccbf0'];

/**
 * The burst behind an opening capsule: a wheel of soft rays that snaps out,
 * turns slowly, and is faded away again by the scene a moment later. It is
 * drawn in the scene, so the lens bends it and the look shader dithers its
 * edges like everything else.
 */
export class Rays {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** How far out the rays reach, in scene units. */
  radius = 1;
  /** 0 is closed up, 1 is fully out. It may overshoot. */
  open = 0;
  /** 0 is invisible, 1 is full colour. */
  strength = 1;
  private turn = 0;

  constructor() {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        colors: { value: COLORS.map((c) => new THREE.Color(c)) },
        turn: { value: 0 },
        strength: { value: 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 colors[${COLORS.length}];
        uniform float turn;
        uniform float strength;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float slot = (atan(p.y, p.x) + turn) / 6.2831853 * ${RAYS.toFixed(1)};
          float n = mod(floor(slot), ${RAYS.toFixed(1)});
          // Each ray is a wedge that takes up half its slot; the other half is a gap.
          float ray = step(abs(fract(slot) - 0.5), 0.25);
          vec3 color = colors[0];
          float pick = mod(n, ${COLORS.length.toFixed(1)});
          if (pick > 0.5) color = colors[1];
          if (pick > 1.5) color = colors[2];
          // Clear in the very middle, strongest just outside it, gone by the rim.
          float fade = smoothstep(0.04, 0.16, r) * (1.0 - smoothstep(0.5, 1.0, r));
          gl_FragColor = vec4(color, ray * fade * strength);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.userData.noAO = true;
    // After the machine's clear panes (machine.ts draws those at 3 and 5), which would otherwise be painted over it.
    this.mesh.renderOrder = 6;
  }

  /** Keep the wheel facing the camera, `distance` in front of it, and turn it a little. */
  update(dt: number, camera: THREE.Camera, forward: THREE.Vector3, distance: number) {
    if (!this.mesh.visible) return;
    this.turn += dt * 0.5;
    this.mesh.position.copy(camera.position).addScaledVector(forward, distance);
    this.mesh.quaternion.copy(camera.quaternion);
    this.mesh.scale.setScalar(Math.max(0.001, this.radius * this.open));
    this.mesh.material.uniforms.turn.value = this.turn;
    this.mesh.material.uniforms.strength.value = this.strength;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
