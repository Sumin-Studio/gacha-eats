import * as THREE from 'three';
import { roundedRect } from './machine';
import type { Restaurant } from '../restaurants';
import { blockWord } from './blockprint';
import { googleBacked, googleFacts, hasGoogle } from './google';
import { drawEmptyMap, loadGoogleMap, loadMap } from './map';
import { buildMascot, MASCOT_REACH, type MascotModel } from './mascots';
import { themeFor } from './themes';

/**
 * The card that comes out of a capsule. A plain white card in two parts: the
 * place's name, cuisine, suburb, note and reviews on top, and underneath a
 * map with photos of the place beside it. Its character comes from its
 * cuisine (themes.ts): a big word in block print sits over the top left
 * corner, and a low-poly mascot peeks over the top edge holding something to
 * eat. Nothing hangs behind it: the backdrop is kept clear.
 */

// Sizes are in scene units.
/** The white card itself. */
const PLATE_W = 1.3;
const PLATE_H = 0.9;
const CORNER = 0.065;
/** One head of mascot (mascots.ts measures in heads), and where it stands, measured in from the card's right edge. */
const HEAD = 0.175;
const MASCOT_IN = 0.32;
/** How far the mascot and the word stand up above the card. */
const OVER = MASCOT_REACH.up * HEAD;
/** The whole thing, for fitting it into the picture. */
export const CARD_W = PLATE_W + 0.1;
export const CARD_H = PLATE_H + OVER;
/** How far above the middle of the picture the whole thing hangs. More is higher up the page. */
const LIFT = 0.25;
/** The biggest the word's letters get, and the most room the word may take up. */
const LETTER = 0.2;
const WORD_ROOM = { w: 0.62, h: 0.34 };
const WORD_TILT = 0.07;

/** Painted pixels for each scene unit of card. */
const DETAIL = 1000;
/** The bottom row, in painted pixels: how round the map and the photos are, and the gap between them. */
const TILE_CORNER = 34;
const TILE_GAP = 18;
/** How much of that row the map takes when there are photos beside it, and the most photos a card shows. */
const MAP_SHARE = 0.4;
const PHOTOS = 2;
const TEXT = `system-ui, -apple-system, 'Helvetica Neue', 'Hiragino Sans', sans-serif`;
const INK = '#1d2026';
const SOFT = '#4d5560';
const FAINT = '#757c88';
const STAR = '#f0b232';
const STAR_EMPTY = '#d9dde4';
const EDGE = '#d3d8e2';
const TILE_EDGE = '#d6dae2';
const EMPTY = '#eef0f4';
const EMPTY_MARK = '#c3c9d4';

/** A box on the card's painted face, in its pixels. */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function wrap(g: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Cut text short, ending in an ellipsis, so it fits. */
function fit(g: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (g.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && g.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/** The thin line round a photo, the same as the one round the map. */
function outline(g: CanvasRenderingContext2D, b: Box) {
  g.lineWidth = 4;
  g.strokeStyle = TILE_EDGE;
  g.beginPath();
  g.roundRect(b.x, b.y, b.w, b.h, TILE_CORNER);
  g.stroke();
}

/** Where a photo will go, before there is one: a pale box with a small picture mark. */
function emptyFrame(g: CanvasRenderingContext2D, b: Box) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2 - 24;
  g.save();
  g.fillStyle = EMPTY;
  g.beginPath();
  g.roundRect(b.x, b.y, b.w, b.h, TILE_CORNER);
  g.fill();
  g.strokeStyle = EMPTY_MARK;
  g.fillStyle = EMPTY_MARK;
  g.lineWidth = 8;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  g.roundRect(cx - 62, cy - 46, 124, 92, 14);
  g.moveTo(cx - 42, cy + 26);
  g.lineTo(cx - 12, cy - 8);
  g.lineTo(cx + 10, cy + 14);
  g.lineTo(cx + 24, cy + 2);
  g.lineTo(cx + 44, cy + 26);
  g.stroke();
  g.beginPath();
  g.arc(cx + 28, cy - 20, 9, 0, Math.PI * 2);
  g.fill();
  g.font = `400 34px ${TEXT}`;
  g.textAlign = 'center';
  g.fillStyle = FAINT;
  g.fillText('Photo to come', cx, cy + 100, b.w - 30);
  g.restore();
  outline(g, b);
}

/** Paint a photo into its box, filling it and cropping what does not fit. */
function drawPhoto(g: CanvasRenderingContext2D, photo: HTMLImageElement, b: Box) {
  const scale = Math.max(b.w / photo.naturalWidth, b.h / photo.naturalHeight);
  const w = photo.naturalWidth * scale;
  const h = photo.naturalHeight * scale;
  g.save();
  g.beginPath();
  g.roundRect(b.x, b.y, b.w, b.h, TILE_CORNER);
  g.clip();
  g.drawImage(photo, b.x + (b.w - w) / 2, b.y + (b.h - h) / 2, w, h);
  g.restore();
  outline(g, b);
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const reach = i % 2 === 0 ? r : r * 0.46;
    g.lineTo(x + Math.cos(a) * reach, y + Math.sin(a) * reach);
  }
  g.closePath();
  g.fill();
}

/**
 * The reviews line: the score, five stars filled that far, how many reviews,
 * and after them `credit` if there is one. `y` is the line's baseline.
 */
function paintReviews(g: CanvasRenderingContext2D, x: number, y: number, rating: number, reviews?: number, credit?: string) {
  g.save();
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.font = `700 54px ${TEXT}`;
  g.fillStyle = INK;
  const score = rating.toFixed(1);
  g.fillText(score, x, y);
  x += g.measureText(score).width + 22;
  const each = 58;
  const row = (color: string) => {
    g.fillStyle = color;
    for (let i = 0; i < 5; i++) star(g, x + each * (i + 0.5), y - 19, 27);
  };
  row(STAR_EMPTY);
  g.save();
  g.beginPath();
  g.rect(x, y - 52, each * THREE.MathUtils.clamp(rating, 0, 5), 70);
  g.clip();
  row(STAR);
  g.restore();
  x += each * 5 + 20;
  const after = [reviews !== undefined ? `(${reviews.toLocaleString('en')})` : '', credit ? `· ${credit}` : ''].filter(Boolean).join(' ');
  if (after) {
    g.font = `500 50px ${TEXT}`;
    g.fillStyle = FAINT;
    g.fillText(after, x, y);
  }
  g.restore();
}

/** The credit Google asks for, beside what came from it. */
const GOOGLE_CREDIT = 'Google Maps';

/**
 * Where it is, on a label in the bottom corner of the map, cut short if the
 * map is too narrow for it. On Google's map the label goes in the top corner
 * instead, so it does not cover Google's logo along the bottom.
 */
function paintAddress(g: CanvasRenderingContext2D, r: Restaurant, map: Box, atTop = false) {
  const bottom = atTop ? map.y + 114 : map.y + map.h;
  g.save();
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.font = `${r.address ? 500 : 400} 40px ${TEXT}`;
  const where = fit(g, r.address ?? 'Address to come', map.w - 88);
  const label = g.measureText(where).width + 44;
  g.fillStyle = '#ffffff';
  g.strokeStyle = EDGE;
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(map.x + 22, bottom - 90, label, 66, 16);
  g.fill();
  g.stroke();
  g.fillStyle = r.address ? SOFT : FAINT;
  g.fillText(where, map.x + 44, bottom - 43);
  g.restore();
}

/**
 * The white card: name, cuisine and suburb, note, reviews, then the map with
 * a box for each photo beside it. The map's box starts out empty: the map
 * itself is painted in when it has been fetched. `google` is a card whose
 * rating and photos come from Google: its reviews line is kept empty, at
 * `reviews`, until they do.
 */
function paintPlate(
  r: Restaurant,
  google: boolean,
): { canvas: HTMLCanvasElement; frames: Box[]; map: Box; reviews: { x: number; y: number } | null } {
  const W = PLATE_W * DETAIL;
  const H = PLATE_H * DETAIL;
  const PAD = 62;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return { canvas: c, frames: [], map: { x: 0, y: 0, w: 0, h: 0 }, reviews: null };

  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  g.lineWidth = 9;
  g.strokeStyle = EDGE;
  g.beginPath();
  g.roundRect(4.5, 4.5, W - 9, H - 9, CORNER * DETAIL - 4);
  g.stroke();

  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';

  // It starts a little way down: the word sits over the top edge.
  let y = 124;
  g.font = `500 42px ${TEXT}`;
  g.fillStyle = FAINT;
  g.fillText('Today we eat at', PAD, y);

  // The name: on one line if it fits, or two smaller ones.
  let size = 112;
  let lines: string[] = [];
  for (; size >= 52; size -= 4) {
    g.font = `700 ${size}px ${TEXT}`;
    lines = wrap(g, r.name, W - PAD * 2);
    if (lines.length === 1 || (lines.length === 2 && size <= 80)) break;
  }
  g.fillStyle = INK;
  y += 16 + size * 0.88;
  lines.slice(0, 2).forEach((line, i) => {
    if (i > 0) y += size * 1.08;
    g.fillText(line, PAD, y, W - PAD * 2);
  });

  // The cuisine, and the suburb.
  y += 74;
  g.font = `500 54px ${TEXT}`;
  g.fillStyle = SOFT;
  g.fillText(r.area ? `${r.cuisine}  ·  ${r.area}` : r.cuisine, PAD, y, W - PAD * 2);

  // The note saved with the place, in its own words.
  if (r.note) {
    y += 68;
    g.font = `italic 500 46px ${TEXT}`;
    g.fillText(fit(g, `“${r.note}”`, W - PAD * 2), PAD, y);
  }

  // Reviews: the score, five stars filled that far, and how many reviews.
  // A card from Google keeps the line's room from the start, and Google's rating is painted into it when it comes.
  let reviews: { x: number; y: number } | null = null;
  if (google) {
    y += 76;
    reviews = { x: PAD, y };
  } else if (r.rating !== undefined) {
    y += 76;
    paintReviews(g, PAD, y, r.rating, r.reviews);
  }

  // What is left is one row: the map, then the place's photos beside it.
  const top = y + 42;
  const bottom = H - 50;
  const left = 50;
  const across = W - 100;
  // A place with no list of photos yet gets empty boxes. One with an empty list has none, and the map takes the row.
  // A card from Google always has both boxes, filled with Google's photos as they come.
  // With no Google key there is nothing to fill empty boxes with, so a place with no photos of its own has none.
  const count = google ? PHOTOS : Math.min(PHOTOS, r.photos ? r.photos.length : hasGoogle ? PHOTOS : 0);
  const mapW = count ? Math.round(across * MAP_SHARE) : across;
  const map: Box = { x: left, y: top, w: mapW, h: bottom - top };
  drawEmptyMap(g, map.x, map.y, map.w, map.h, TILE_CORNER);

  const frames: Box[] = [];
  const photoW = count ? (across - mapW) / count - TILE_GAP : 0;
  for (let i = 0; i < count; i++) {
    const frame = { x: left + mapW + TILE_GAP + i * (photoW + TILE_GAP), y: top, w: photoW, h: bottom - top };
    emptyFrame(g, frame);
    frames.push(frame);
  }

  paintAddress(g, r, map, google);
  return { canvas: c, frames, map, reviews };
}

/**
 * Fetch a place's rating, photos and map from Google ahead of its card, and
 * say when they are in (or have failed). The card then finds them already
 * there and comes out complete. Does nothing for a card that is not from Google.
 */
export function preload(r: Restaurant): Promise<void> {
  if (!googleBacked(r)) return Promise.resolve();
  const face = paintPlate(r, true);
  return Promise.allSettled([googleFacts(r.placeId), loadGoogleMap(r.lat, r.lng, face.map.w, face.map.h)]).then(() => {});
}

function texture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * The card's see-through parts are drawn after the machine's clear panes
 * (machine.ts draws those at 3 and 5). They leave no depth behind them, so a
 * pane drawn later would paint the inside of the machine over them.
 */
const DRAWN_AFTER_PANES = 6;

/** A flat picture standing in the scene, clear where its canvas is. */
function sticker(canvas: HTMLCanvasElement, w: number, h: number, order: number) {
  const material = new THREE.MeshBasicMaterial({ map: texture(canvas), transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.userData.noAO = true;
  mesh.renderOrder = order;
  return mesh;
}

export class Card {
  /** Place, turn and scale this. Its middle is the middle of the whole card, mascot and word included. */
  readonly group = new THREE.Group();
  /** How far the mascot has come up from behind the card: 0 is hidden, 1 is up. It may overshoot. */
  peek = 0;
  /** How far the word has landed on the card: 0 is not there yet, 1 is down. */
  stamp = 0;

  private readonly plate: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshStandardMaterial>;
  private readonly shadow: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>;
  private readonly mascot: MascotModel;
  private readonly word: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly top: number;
  private gone = false;

  constructor(r: Restaurant) {
    const theme = themeFor(r.cuisine);
    const middle = LIFT - OVER / 2;
    this.top = middle + PLATE_H / 2;

    const shape = new THREE.ShapeGeometry(roundedRect(PLATE_W, PLATE_H, CORNER), 16);
    // ShapeGeometry UVs are in shape units; map them onto 0..1.
    const uv = shape.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / PLATE_W + 0.5, uv.getY(i) / PLATE_H + 0.5);
    // A card from Google shows Google's rating, photos and map, and nothing from OpenStreetMap.
    const google = googleBacked(r);
    const face = paintPlate(r, google);
    const map = texture(face.canvas);
    // The real map is painted in when it has been fetched. If it can't be had, the box keeps just its pin.
    if (r.lat !== undefined && r.lng !== undefined) {
      (google ? loadGoogleMap : loadMap)(r.lat, r.lng, face.map.w, face.map.h).then(
        (paint) => {
          const g = face.canvas.getContext('2d');
          if (this.gone || !g) return;
          paint(g, face.map.x, face.map.y, TILE_CORNER);
          paintAddress(g, r, face.map, google);
          map.needsUpdate = true;
        },
        () => {},
      );
    }
    if (google) {
      // Google's rating goes into the line kept for it, and its photos into their boxes. A box with no photo stays empty.
      googleFacts(r.placeId).then(
        (facts) => {
          const g = face.canvas.getContext('2d');
          if (this.gone || !g) return;
          if (face.reviews) {
            if (facts.rating !== undefined) paintReviews(g, face.reviews.x, face.reviews.y, facts.rating, facts.reviews, GOOGLE_CREDIT);
            else if (facts.photos.length) {
              // No rating, but there are Google's photos: the credit still goes on the line.
              g.save();
              g.textAlign = 'left';
              g.textBaseline = 'alphabetic';
              g.font = `500 50px ${TEXT}`;
              g.fillStyle = FAINT;
              g.fillText(GOOGLE_CREDIT, face.reviews.x, face.reviews.y);
              g.restore();
            }
          }
          facts.photos.slice(0, face.frames.length).forEach((photo, i) => drawPhoto(g, photo.image, face.frames[i]));
          map.needsUpdate = true;
        },
        () => {},
      );
    }
    // Each photo is painted into its box when it has loaded. One that never loads leaves its box empty.
    (google ? [] : (r.photos ?? [])).slice(0, face.frames.length).forEach((address, i) => {
      const photo = new Image();
      // Asked for in the way that lets a picture from another site be used in the scene.
      photo.crossOrigin = 'anonymous';
      photo.onload = () => {
        const g = face.canvas.getContext('2d');
        if (this.gone || !g) return;
        drawPhoto(g, photo, face.frames[i]);
        map.needsUpdate = true;
      };
      photo.src = address;
    });
    this.plate = new THREE.Mesh(
      shape,
      new THREE.MeshStandardMaterial({
        map,
        roughness: 0.85,
        side: THREE.DoubleSide,
        // A touch of its own light, so the paper stays bright and easy to read.
        emissive: 0xffffff,
        emissiveMap: map,
        emissiveIntensity: 0.28,
      }),
    );
    this.plate.position.y = middle;
    this.plate.castShadow = true;

    // A hard shadow, stepped down and right, so a white card shows against a white backdrop.
    this.shadow = new THREE.Mesh(
      shape,
      new THREE.MeshBasicMaterial({ color: 0x7f8fb8, transparent: true, opacity: 0.4, depthWrite: false }),
    );
    this.shadow.position.set(0.03, middle - 0.036, -0.04);
    this.shadow.userData.noAO = true;
    this.shadow.renderOrder = DRAWN_AFTER_PANES;

    // The mascot stands behind the card and peeks over its top edge.
    this.mascot = buildMascot(theme.mascot, theme.colors[0]);
    this.mascot.group.scale.setScalar(HEAD);
    this.mascot.group.position.set(PLATE_W / 2 - MASCOT_IN, this.top, 0);

    // The word sits over the top left corner, in front.
    const print = blockWord(theme.word, theme.colors);
    const letter = Math.min(LETTER, WORD_ROOM.w / print.width, WORD_ROOM.h / print.height);
    const w = print.width * letter;
    const h = print.height * letter;
    this.word = sticker(print.canvas, w, h, DRAWN_AFTER_PANES + 1);
    this.word.position.set(-PLATE_W / 2 - 0.05 + w / 2, this.top - 0.07 + h / 2, 0.03);

    this.group.add(this.shadow, this.mascot.group, this.plate, this.word);
    this.update(0);
  }

  /** Put the mascot and the word where `peek` and `stamp` say, and keep them alive a little. */
  update(t: number) {
    const up = THREE.MathUtils.clamp(this.peek, 0, 1);
    // He comes up from behind the card, stretched tall on the way.
    this.mascot.group.position.y = this.top - (1 - this.peek) * (OVER + 0.05);
    this.mascot.group.scale.set(HEAD, HEAD * (1 + 0.2 * Math.sin(Math.PI * up)), HEAD);
    this.mascot.update(t, up);

    // The word comes down big and lands. After that it twitches, redrawn in steps like hand-drawn animation.
    const down = THREE.MathUtils.clamp(this.stamp, 0, 1);
    this.word.visible = down > 0;
    this.word.scale.setScalar(1 + 1.6 * (1 - down) ** 3);
    const twitch = Math.sin(Math.floor(t * 8) * 12.9898) * 0.014;
    this.word.rotation.z = WORD_TILT + (1 - down) * 0.3 + twitch * down;
    this.word.material.opacity = Math.min(1, down * 3);
  }

  dispose() {
    this.gone = true;
    for (const mesh of [this.plate, this.word]) {
      mesh.material.map?.dispose();
      mesh.material.dispose();
      mesh.geometry.dispose();
    }
    this.shadow.material.dispose();
    this.mascot.dispose();
  }
}
