import * as THREE from 'three';

/**
 * A photo-studio lighting rig, rendered once into an environment map.
 * Big softboxes give the glossy plastic and the glass dome the long,
 * clean highlights that make it read as a product shot.
 */
export function makeStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const studio = new THREE.Scene();

  const room = new THREE.Mesh(
    new THREE.BoxGeometry(24, 14, 24),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.17, 0.185), side: THREE.BackSide }),
  );
  room.position.y = 5;
  studio.add(room);

  const softbox = (w: number, h: number, color: THREE.ColorRepresentation, power: number, pos: [number, number, number]) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(0, 2, 0);
    studio.add(mesh);
  };

  softbox(12, 10, 0xffffff, 6, [0, 11.5, 1]); // overhead
  softbox(6, 8, 0xfff4ea, 13, [-9, 4, 6]); // key, front left
  softbox(1.6, 8, 0xffd9e6, 15, [10, 3, -3]); // rim strip, back right
  softbox(1.2, 6, 0xdff3ff, 10, [-10, 3, -5]); // cool kicker, back left
  softbox(7, 3, 0xffffff, 2.6, [0, 2.5, 11.5]); // front fill

  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(studio, 0.035).texture;
  pmrem.dispose();
  studio.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  return texture;
}

/** Soft pastel backdrop, like a paper sweep. */
export function makeBackdrop(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  if (g) {
    const lin = g.createLinearGradient(0, 0, 0, 512);
    lin.addColorStop(0, '#fff3f7');
    lin.addColorStop(0.62, '#ffe1ea');
    lin.addColorStop(1, '#ffcfde');
    g.fillStyle = lin;
    g.fillRect(0, 0, 512, 512);
    const glow = g.createRadialGradient(256, 230, 20, 256, 230, 330);
    glow.addColorStop(0, 'rgba(255,255,255,0.75)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
