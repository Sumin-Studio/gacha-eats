import * as THREE from 'three';

/**
 * The hint at the bottom of the picture, drawn in the picture's own chunky
 * pixels: a 5×7 bitmap font on a small plate, one texture pixel for each
 * drawn pixel. It goes on after the retro look, so its colours stay exact.
 */

const GLYPHS: Record<string, string> = {
  A: '.###. #...# #...# ##### #...# #...# #...#',
  B: '####. #...# #...# ####. #...# #...# ####.',
  C: '.###. #...# #.... #.... #.... #...# .###.',
  D: '####. #...# #...# #...# #...# #...# ####.',
  E: '##### #.... #.... ####. #.... #.... #####',
  F: '##### #.... #.... ####. #.... #.... #....',
  G: '.###. #...# #.... #.### #...# #...# .###.',
  H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.',
  J: '..### ...#. ...#. ...#. ...#. #..#. .##..',
  K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
  L: '#.... #.... #.... #.... #.... #.... #####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
  N: '#...# ##..# #.#.# #..## #...# #...# #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.',
  P: '####. #...# #...# ####. #.... #.... #....',
  Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
  R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.',
  T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.',
  V: '#...# #...# #...# #...# #...# .#.#. ..#..',
  W: '#...# #...# #...# #.#.# #.#.# ##.## #...#',
  X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
  Z: '##### ....# ...#. ..#.. .#... #.... #####',
};

const GLYPH_W = 5;
const GLYPH_H = 7;
/** Sideways step from one letter to the next, and across a space. */
const STEP = GLYPH_W + 1;
const SPACE = 4;
const PAD_X = 7;
const PAD_Y = 5;

/** The texture is one fixed size; the plate is drawn in the middle of it. */
const TEX_W = 168;
const TEX_H = 20;

const INK = '#3d43c4';
const PLATE = '#ffffff';
const EDGE = '#8b96ff';
const SHADOW = '#6d7cf2';

/** A rectangle with its corners stepped off, the way a pixel artist rounds one. */
function plate(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  g.fillStyle = color;
  g.fillRect(x + 2, y, w - 4, h);
  g.fillRect(x + 1, y + 1, w - 2, h - 2);
  g.fillRect(x, y + 2, w, h - 4);
}

export class Hud {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  private canvas = document.createElement('canvas');
  private texture: THREE.CanvasTexture;
  private mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private width = 1;
  private margin = 8;

  constructor() {
    this.canvas.width = TEX_W;
    this.canvas.height = TEX_H;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(TEX_W, TEX_H),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, toneMapped: false }),
    );
    this.mesh.visible = false;
    this.scene.add(this.mesh);
  }

  /** Show a hint, or nothing for an empty string. */
  setText(text: string) {
    const letters = text.toUpperCase();
    this.mesh.visible = letters.length > 0;
    const g = this.canvas.getContext('2d');
    if (!g || !letters) return;

    let textW = -1;
    for (const ch of letters) textW += ch === ' ' ? SPACE : STEP;
    const w = textW + PAD_X * 2;
    const h = GLYPH_H + PAD_Y * 2;
    const x = Math.floor((TEX_W - w) / 2);

    g.clearRect(0, 0, TEX_W, TEX_H);
    plate(g, x, 2, w, h, SHADOW);
    plate(g, x, 0, w, h, EDGE);
    plate(g, x + 1, 1, w - 2, h - 2, PLATE);

    g.fillStyle = INK;
    let cx = x + PAD_X;
    for (const ch of letters) {
      const rows = GLYPHS[ch]?.split(' ');
      if (rows) {
        rows.forEach((row, ry) => {
          for (let rx = 0; rx < GLYPH_W; rx++) if (row[rx] === '#') g.fillRect(cx + rx, PAD_Y + ry, 1, 1);
        });
      }
      cx += ch === ' ' ? SPACE : STEP;
    }
    this.texture.needsUpdate = true;
  }

  /** The size of the picture, in drawn pixels. */
  resize(w: number, h: number) {
    this.width = w;
    this.margin = Math.max(6, Math.round(h * 0.05));
    this.camera.right = w;
    this.camera.top = h;
    this.camera.updateProjectionMatrix();
  }

  /** It hops a pixel, twice a second, to catch the eye. */
  update(t: number) {
    const hop = Math.floor(t * 2) % 2;
    this.mesh.position.set(Math.round(this.width / 2), this.margin + TEX_H / 2 + hop, 0);
  }

  /** Draw over the finished picture. */
  render(renderer: THREE.WebGLRenderer) {
    if (!this.mesh.visible) return;
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
    renderer.autoClear = autoClear;
  }

  dispose() {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
