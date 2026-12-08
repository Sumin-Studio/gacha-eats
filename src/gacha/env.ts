import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

/** A plain generated lighting rig, used only until the studio photo has loaded. */
export function makeFallbackEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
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

/** Loads the photo of a real photo studio (Poly Haven, CC0) as the lighting environment. */
export async function loadStudioEnvironment(renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
  const hdr = await new HDRLoader().loadAsync(`${import.meta.env.BASE_URL}hdri/studio_small_08_1k.hdr`);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromEquirectangular(hdr).texture;
  pmrem.dispose();
  hdr.dispose();
  return texture;
}
