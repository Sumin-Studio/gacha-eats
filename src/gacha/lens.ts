import * as THREE from 'three';

/**
 * A fisheye lens, done as a bend of the finished picture. The camera draws an
 * ordinary wide view; the look shader then enlarges the middle and squeezes
 * the edges, so straight lines bow outward.
 *
 * Distances off the middle of the view are in "tangent units": how far to the
 * side something is, over how far away it is.
 */

/** Past this angle (radians) the bend stops getting stronger, so a very wide window does not smear at its ends. */
const KNEE = 0.95;
const TAN_KNEE = Math.tan(KNEE);
const SEC2_KNEE = 1 / Math.cos(KNEE) ** 2;

/** Picture radius to camera radius. */
function bend(r: number, bulge: number) {
  const x = bulge * r;
  return (x < KNEE ? Math.tan(x) : TAN_KNEE + (x - KNEE) * SEC2_KNEE) / bulge;
}

/** Camera radius to picture radius: the reverse of `bend`. */
function unbend(r: number, bulge: number) {
  const y = bulge * r;
  return (y < TAN_KNEE ? Math.atan(y) : KNEE + (y - TAN_KNEE) / SEC2_KNEE) / bulge;
}

/** The same bend for the look shader: `lens(uv)` is where in the camera's picture to read from. */
export const LENS_GLSL = /* glsl */ `
  uniform vec2 lensPicture;
  uniform vec2 lensCamera;
  uniform float lensBulge;
  vec2 lens(vec2 uv) {
    vec2 p = (uv * 2.0 - 1.0) * lensPicture;
    float r = length(p);
    float x = lensBulge * r;
    float bent = (x < ${KNEE.toFixed(4)} ? tan(x) : ${TAN_KNEE.toFixed(6)} + (x - ${KNEE.toFixed(4)}) * ${SEC2_KNEE.toFixed(6)}) / lensBulge;
    return p * (bent / max(r, 1e-5)) / lensCamera * 0.5 + 0.5;
  }`;

export class Lens {
  /** Half the picture's width and height, in tangent units as seen at its middle. */
  readonly picture = new THREE.Vector2(1, 1);
  /** Half the width and height of what the camera has to draw to fill that. */
  readonly camera = new THREE.Vector2(1, 1);

  /** `bulge` is how strong the fisheye is: near 0 is none, 1 is a real fisheye lens, more is exaggerated. */
  constructor(readonly bulge: number) {}

  /** Set the picture's shape (width over height) and how much it takes in, up and down. */
  fit(aspect: number, halfHeight: number) {
    this.picture.set(halfHeight * aspect, halfHeight);
    // The corners bend the most. Line those up and the rest of the picture falls inside what the camera drew.
    const corner = this.picture.length();
    this.camera.copy(this.picture).multiplyScalar(bend(corner, this.bulge) / corner);
  }

  /** The camera's field of view, in degrees. */
  get fov() {
    return THREE.MathUtils.radToDeg(2 * Math.atan(this.camera.y));
  }

  /** How many times bigger the middle of the picture is than the camera drew it. */
  get zoom() {
    return this.camera.y / this.picture.y;
  }

  /** How far from the middle of the picture something ends up, given how far off the camera's axis it is. */
  reach(tangent: number) {
    return unbend(tangent, this.bulge);
  }

  /** The reverse: how far off the camera's axis the picture is looking, this far from its middle. */
  spread(reach: number) {
    return bend(reach, this.bulge);
  }

  /** A spot in the picture (-1 to 1 each way) to the same spot in the camera's view. Changes `p`. */
  toCamera(p: THREE.Vector2) {
    p.multiply(this.picture);
    const r = p.length();
    if (r > 1e-6) p.multiplyScalar(bend(r, this.bulge) / r);
    return p.divide(this.camera);
  }

  /** A spot in the camera's view to where it shows in the picture. Changes `p`. */
  toPicture(p: THREE.Vector2) {
    p.multiply(this.camera);
    const r = p.length();
    if (r > 1e-6) p.multiplyScalar(unbend(r, this.bulge) / r);
    return p.divide(this.picture);
  }
}
