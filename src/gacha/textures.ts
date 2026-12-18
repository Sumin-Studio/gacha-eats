import * as THREE from 'three';

/**
 * Surface finish comes from photographs of real surfaces, not from anything
 * drawn here. Each file is the roughness map of a scanned material from
 * ambientCG (CC0): it records where a real surface is glossier or duller,
 * including the fingerprints, wipe marks and hairline scratches it picked up.
 * Those show up only in the reflections, which is how they look in life.
 */

const SCANS = {
  /** White moulded plastic that has been handled: Plastic013A. */
  plastic: { file: 'plastic013a-roughness.jpg', mean: 0.4 },
  /** Smudged, wiped-down plastic, for the dark parts: Plastic010. */
  plasticDark: { file: 'plastic010-roughness.jpg', mean: 0.364 },
  /** Fingerprints on an otherwise clean surface, for clear panes: Fingerprints006. */
  prints: { file: 'fingerprints006-roughness.jpg', mean: 1 },
} as const;

export type Scan = keyof typeof SCANS;

/** How many scene units one tile of a scan covers. The machine is 2.4 wide, about 30 cm. */
const TILE: Record<Scan, number> = { plastic: 3, plasticDark: 3, prints: 2.4 };

const loader = new THREE.TextureLoader();
/** Each scan's picture, fetched once. */
const files = new Map<Scan, Promise<THREE.Texture>>();
const loaded = new Map<string, Promise<THREE.Texture>>();

/** The scans asked for so far, as they arrive. The page waits for these before it shows the machine. */
export const scansLoading = (): Promise<unknown>[] => [...files.values()];

function file(scan: Scan): Promise<THREE.Texture> {
  let tex = files.get(scan);
  if (!tex) {
    tex = loader.loadAsync(`${import.meta.env.BASE_URL}textures/${SCANS[scan].file}`).then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    });
    files.set(scan, tex);
  }
  return tex;
}

function load(scan: Scan, repeatX: number, repeatY: number): Promise<THREE.Texture> {
  const key = `${scan}|${repeatX}|${repeatY}`;
  let tex = loaded.get(key);
  if (!tex) {
    // Each tiling is a copy that shares the one picture, so it goes to the graphics card once, not once per tiling.
    tex = file(scan).then((t) => {
      const copy = t.clone();
      copy.repeat.set(repeatX, repeatY);
      return copy;
    });
    loaded.set(key, tex);
  }
  return tex;
}

/**
 * Give a material the finish of a scanned surface. `roughness` is how rough
 * it should be on average; the scan then varies it from place to place.
 * Until the scan has loaded (or if it fails) the material is evenly that rough.
 *
 * `repeat` is for meshes whose UVs are not in scene units, such as spheres.
 */
export function finish<T extends THREE.MeshStandardMaterial>(
  mat: T,
  scan: Scan,
  roughness: number,
  repeat?: [number, number],
): T {
  mat.roughness = roughness;
  // Without `repeat` the mesh is expected to carry UVs in scene units (see boxUV).
  if (!repeat) mat.userData.boxUV = true;
  const [rx, ry] = repeat ?? [1 / TILE[scan], 1 / TILE[scan]];
  load(scan, rx, ry)
    .then((tex) => {
      // The map is multiplied by `roughness`, so scale it to land on the average asked for.
      mat.roughnessMap = tex;
      mat.roughness = roughness / SCANS[scan].mean;
      if (mat instanceof THREE.MeshPhysicalMaterial && mat.clearcoat > 0) {
        mat.clearcoatRoughnessMap = tex;
        mat.clearcoatRoughness = mat.clearcoatRoughness / SCANS[scan].mean;
      }
      mat.needsUpdate = true;
    })
    .catch(() => {
      // Keeps its even finish.
    });
  return mat;
}

/**
 * Fingerprints on a clear pane: they dull the reflection where they sit and
 * catch a little light. Everywhere else the pane stays clean.
 */
export function printed<T extends THREE.MeshStandardMaterial>(mat: T, tint: number): T {
  mat.userData.boxUV = true;
  load('prints', 1 / TILE.prints, 1 / TILE.prints)
    .then((tex) => {
      mat.roughnessMap = tex;
      mat.roughness = 1;
      mat.map = tex;
      mat.color.set(tint);
      mat.needsUpdate = true;
    })
    .catch(() => {
      // Stays perfectly clean.
    });
  return mat;
}

/**
 * Clear plastic that has gone cloudy with handling. Give it a clear material
 * and it mists it over in `tint`, and dulls its shine to `roughness` on
 * average; the scan makes both a little uneven, thicker where the real
 * surface was more worn. `repeat` is as for `finish`.
 */
export function misted<T extends THREE.MeshStandardMaterial>(
  mat: T,
  scan: Scan,
  tint: number,
  roughness: number,
  repeat: [number, number],
): T {
  // Until the scan loads, an even mist of the same strength.
  mat.color.set(tint).multiplyScalar(SCANS[scan].mean);
  mat.roughness = roughness;
  load(scan, repeat[0], repeat[1])
    .then((tex) => {
      mat.map = tex;
      mat.color.set(tint);
      mat.roughnessMap = tex;
      mat.roughness = roughness / SCANS[scan].mean;
      mat.needsUpdate = true;
    })
    .catch(() => {
      // Keeps its even mist.
    });
  return mat;
}

/**
 * Give a geometry UVs in scene units, projected along whichever axis each
 * face points down, so a scan keeps its real size on every part.
 */
export function boxUV(geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  if (!pos || !nor) return;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    let u: number;
    let v: number;
    if (nx >= ny && nx >= nz) {
      u = pos.getZ(i);
      v = pos.getY(i);
    } else if (ny >= nz) {
      u = pos.getX(i);
      v = pos.getZ(i);
    } else {
      u = pos.getX(i);
      v = pos.getY(i);
    }
    uv[i * 2] = u;
    uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
