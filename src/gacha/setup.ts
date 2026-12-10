import * as THREE from 'three';

/**
 * The first-visit steps, as a big white card in the scene like the
 * restaurant card, so it goes through the same pixels and fisheye. It is
 * painted on a canvas; a tap is matched to whatever was painted there.
 */

export interface SetupChip {
  label: string;
  /** A quiet count after the label. */
  extra?: string;
  on: boolean;
  /** Greyed out and not tappable. */
  dead?: boolean;
  /** Crossed out: left out of the machine. */
  struck?: boolean;
  action: SetupAction;
}

/** One step, ready to paint. The app decides what each step says; the card only draws it. */
export interface SetupView {
  /** Which step this is, counting from 1, and how many there are. */
  at: number;
  of: number;
  title: string;
  sub: string;
  /** A box to type in. The typing itself happens in a hidden text box beside the picture; this shows what is in it. */
  field?: { text: string; hint: string; tall: boolean };
  chips: SetupChip[];
  /** The quiet line beside the buttons. */
  foot: string;
  /** What the main button says. */
  next: string;
  back: boolean;
}

export type SetupAction =
  | { type: 'source'; source: 'simon' | 'own' }
  | { type: 'home'; home: 'cbd' | 'here' }
  | { type: 'cuisine'; cuisine: string }
  | { type: 'within'; km: number | null }
  | { type: 'field' }
  | { type: 'next' }
  | { type: 'back' };

/** The card's size in the scene, and how many canvas pixels to a scene unit. The same as the restaurant card's plate. */
export const SETUP_W = 1.3;
export const SETUP_H = 0.9;
const DETAIL = 1000;
const W = SETUP_W * DETAIL;
const H = SETUP_H * DETAIL;
const PAD = 70;

const TEXT = `system-ui, -apple-system, 'Helvetica Neue', 'Hiragino Sans', sans-serif`;
const INK = '#1d2026';
const FAINT = '#757c88';
const EDGE = '#d9dde4';
const ON = '#dfe7f8';
const ON_EDGE = '#9db4dc';
const GO = '#8296c6';

interface Spot {
  x: number;
  y: number;
  w: number;
  h: number;
  action: SetupAction;
}

/** The text, cut short with an ellipsis if it is wider than the room for it. */
function fit(g: CanvasRenderingContext2D, text: string, room: number): string {
  if (g.measureText(text).width <= room) return text;
  let cut = text;
  while (cut.length > 1 && g.measureText(`${cut}…`).width > room) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

function pill(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

export class Setup {
  readonly group = new THREE.Group();
  private readonly canvas = document.createElement('canvas');
  private readonly map: THREE.CanvasTexture;
  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private spots: Spot[] = [];

  constructor() {
    this.canvas.width = W;
    this.canvas.height = H;
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SETUP_W, SETUP_H),
      // Drawn last and over everything: it is the only thing to look at while it is up.
      new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
    );
    this.mesh.renderOrder = 8;
    this.mesh.userData.noAO = true;
    this.group.add(this.mesh);
  }

  paint(v: SetupView) {
    const g = this.canvas.getContext('2d');
    if (!g) return;
    this.spots = [];
    g.clearRect(0, 0, W, H);
    pill(g, 4, 4, W - 8, H - 8, 70);
    g.fillStyle = '#ffffff';
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = EDGE;
    g.stroke();

    g.textBaseline = 'alphabetic';
    g.textAlign = 'left';
    g.font = `500 46px ${TEXT}`;
    g.fillStyle = FAINT;
    g.fillText('Set up the machine', PAD, 118);
    g.textAlign = 'right';
    g.fillText(`Step ${v.at} of ${v.of}`, W - PAD, 118);
    g.textAlign = 'left';

    g.font = `800 98px ${TEXT}`;
    g.fillStyle = INK;
    g.fillText(fit(g, v.title, W - PAD * 2), PAD, 240);
    g.font = `500 46px ${TEXT}`;
    g.fillStyle = FAINT;
    g.fillText(fit(g, v.sub, W - PAD * 2), PAD, 310);

    let y = 362;
    if (v.field) {
      // The typing box: what has been typed so far (the last lines of it, in the tall one), with a caret after it.
      const fh = v.field.tall ? 300 : 112;
      const LH = 60;
      pill(g, PAD, y, W - PAD * 2, fh, 30);
      g.fillStyle = '#f6f8fc';
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = ON_EDGE;
      g.stroke();
      g.font = `500 50px ${TEXT}`;
      const room = W - PAD * 2 - 80;
      const rows = v.field.tall ? Math.floor((fh - 50) / LH) : 1;
      const lines = v.field.text.split('\n').slice(-rows);
      const empty = v.field.text === '';
      const first = y + (v.field.tall ? 72 : fh / 2 + 18);
      let ty = first;
      let end = PAD + 40;
      for (const line of empty ? v.field.hint.split('\n') : lines) {
        // A long line keeps its end in view: that is where the typing is.
        let shown = line;
        while (shown.length > 1 && g.measureText(shown).width > room) shown = shown.slice(1);
        g.fillStyle = empty ? '#aab0bb' : INK;
        g.fillText(shown, PAD + 40, ty);
        end = PAD + 40 + g.measureText(shown).width;
        ty += LH;
      }
      // The caret: after the last thing typed, or at the start of an empty box.
      g.fillStyle = GO;
      if (empty) g.fillRect(PAD + 28, first - 44, 5, 56);
      else g.fillRect(end + 6, ty - LH - 44, 5, 56);
      this.spots.push({ x: PAD, y, w: W - PAD * 2, h: fh, action: { type: 'field' } });
      y += fh + 26;
    }

    // The choices: big pills that wrap onto a second row.
    const chips = v.chips;
    const CH = 112;
    let x = PAD;
    for (const c of chips) {
      g.font = `600 54px ${TEXT}`;
      const lw = g.measureText(c.label).width;
      g.font = `500 44px ${TEXT}`;
      const ew = c.extra ? g.measureText(c.extra).width + 18 : 0;
      const w = 86 + lw + ew + 44;
      if (x + w > W - PAD) {
        x = PAD;
        y += CH + 24;
      }
      g.globalAlpha = c.dead ? 0.4 : 1;
      pill(g, x, y, w, CH, CH / 2);
      g.fillStyle = c.on ? ON : '#ffffff';
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = c.on ? ON_EDGE : EDGE;
      g.stroke();
      // The tick box: filled when it is in.
      pill(g, x + 36, y + CH / 2 - 17, 34, 34, 9);
      if (c.on) {
        g.fillStyle = GO;
        g.fill();
      } else {
        g.lineWidth = 4;
        g.strokeStyle = FAINT;
        g.stroke();
      }
      g.font = `600 54px ${TEXT}`;
      g.fillStyle = c.on ? INK : FAINT;
      g.fillText(c.label, x + 86, y + CH / 2 + 19);
      if (c.struck) {
        g.fillRect(x + 86, y + CH / 2, lw, 5);
      }
      if (c.extra) {
        g.font = `500 44px ${TEXT}`;
        g.fillStyle = FAINT;
        g.fillText(c.extra, x + 86 + lw + 18, y + CH / 2 + 17);
      }
      g.globalAlpha = 1;
      if (!c.dead) this.spots.push({ x, y, w, h: CH, action: c.action });
      x += w + 24;
    }

    // The foot: how many places that leaves, then Back and Next.
    const BH = 116;
    const by = H - PAD - BH;
    g.font = `500 46px ${TEXT}`;
    g.fillStyle = FAINT;
    const nw = Math.max(300, 120 + v.next.length * 30);
    g.fillText(fit(g, v.foot, W - PAD * 2 - nw - (v.back ? 264 : 0) - 30), PAD, by + BH / 2 + 16);
    const button = (label: string, bx: number, bw: number, strong: boolean, action: SetupAction) => {
      pill(g, bx, by, bw, BH, 30);
      g.fillStyle = strong ? GO : '#ffffff';
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = strong ? GO : EDGE;
      g.stroke();
      g.font = `700 56px ${TEXT}`;
      g.fillStyle = strong ? '#ffffff' : INK;
      g.textAlign = 'center';
      g.fillText(label, bx + bw / 2, by + BH / 2 + 20);
      g.textAlign = 'left';
      this.spots.push({ x: bx, y: by, w: bw, h: BH, action });
    };
    button(v.next, W - PAD - nw, nw, true, { type: 'next' });
    if (v.back) button('Back', W - PAD - nw - 24 - 240, 240, false, { type: 'back' });

    this.map.needsUpdate = true;
  }

  /** What is under the ray, if it lands on something that can be tapped. `onCard` says whether it lands on the card at all. */
  hit(raycaster: THREE.Raycaster): { onCard: boolean; action: SetupAction | null } {
    const uv = raycaster.intersectObject(this.mesh, false)[0]?.uv;
    if (!uv) return { onCard: false, action: null };
    const px = uv.x * W;
    const py = (1 - uv.y) * H;
    const spot = this.spots.find((s) => px >= s.x && px <= s.x + s.w && py >= s.y && py <= s.y + s.h);
    return { onCard: true, action: spot?.action ?? null };
  }

  dispose() {
    this.map.dispose();
    this.mesh.material.dispose();
    this.mesh.geometry.dispose();
  }
}
