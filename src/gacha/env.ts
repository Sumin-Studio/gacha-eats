import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

// How bright each part of the lighting is.
const ROOM = 0.5;
const KEY = 9;
const RIM = 7;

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

/** A point on a sphere around the set: `azimuth` 0 is straight in front of the machine, positive to its right. */
function around(azimuth: number, elevation: number, distance: number): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(azimuth);
  const el = THREE.MathUtils.degToRad(elevation);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(distance);
}

/** The glow of a softbox: brightest in the middle, falling away to the frame. */
function softboxGlow(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const glow = g.createRadialGradient(64, 64, 8, 64, 64, 92);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(1, '#b4b4b4');
    g.fillStyle = glow;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * The lighting: the photo of a real photo studio (Poly Haven, CC0) turned
 * down to a fill, with two lamps a photographer would stand in it.
 *
 * - A tall softbox, front left. The front of the machine mirrors that part
 *   of the room, so this is the light you see lying across the plastic and
 *   the window, and where fingerprints and smudges show up.
 * - A strip light, behind and to the right, which rakes along the side.
 */
/**
 * The studio photo. A host that can't serve a .hdr file (the claude.ai copy) gets the same file as base64 text
 * beside it, `studio_small_08_512.hdr.txt`: build with VITE_HDR_AS_TEXT=1 to read that one instead.
 */
async function loadStudioPhoto(): Promise<THREE.DataTexture> {
  const url = `${import.meta.env.BASE_URL}hdri/studio_small_08_512.hdr`;
  if (!import.meta.env.VITE_HDR_AS_TEXT) return new HDRLoader().loadAsync(url);
  const text = await (await fetch(`${url}.txt`)).text();
  const bytes = Uint8Array.from(atob(text.trim()), (c) => c.charCodeAt(0));
  return new HDRLoader().createDataTexture(bytes.buffer);
}

export async function loadStudioEnvironment(renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
  const hdr = await loadStudioPhoto();
  const studio = new THREE.Scene();

  // The photo, on the inside of a sphere. Mirrored in x so it reads the right way round from within.
  const room = new THREE.Mesh(
    new THREE.SphereGeometry(60, 64, 32),
    new THREE.MeshBasicMaterial({ map: hdr, color: new THREE.Color().setScalar(ROOM), side: THREE.DoubleSide }),
  );
  room.scale.x = -1;
  room.rotation.y = 2.2;
  studio.add(room);

  const glow = softboxGlow();
  const lamp = (w: number, h: number, color: THREE.ColorRepresentation, power: number, at: THREE.Vector3, lean = 0) => {
    const mat = new THREE.MeshBasicMaterial({ map: glow, color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.copy(at);
    mesh.lookAt(0, 0, 0);
    mesh.rotateZ(lean);
    studio.add(mesh);
  };
  // Leaning a little, so its edge crosses the front of the machine at a slant.
  lamp(7.5, 16, 0xfffdfa, KEY, around(-35, 13, 10), 0.2);
  lamp(2.6, 12, 0xf4f7ff, RIM, around(169, 6, 10));

  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(studio, 0, 0.1, 100).texture;
  pmrem.dispose();
  studio.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
  glow.dispose();
  hdr.dispose();
  return texture;
}
