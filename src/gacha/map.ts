/**
 * The map on the card: the streets round the place, from OpenStreetMap, with
 * a pin on the spot. The map pictures are fetched from OpenStreetMap when a
 * card opens. Until they arrive, or if they never do, or for a place with no
 * position, the box is plain with just the pin.
 */

type G = CanvasRenderingContext2D;

/** OpenStreetMap's map pictures: where they are, and how many pixels across each square one is. */
const TILES = 'https://tile.openstreetmap.org';
const TILE = 256;
/** How close the map is (16 shows a few blocks each way), and how many of the card's pixels each map pixel takes. */
const ZOOM = 16;
const SCALE = 2;
/** The credit OpenStreetMap asks for, in the map's corner. */
const CREDIT = '© OpenStreetMap';

const LAND = '#f2efe9';
const EDGE = '#d6dae2';
const PIN = '#e2574c';
const PIN_EDGE = '#b5423a';
/** How far below the middle of the box the pin's point is, so the pin as a whole sits in the middle. */
const PIN_DROP = 34;

function box(g: G, x: number, y: number, w: number, h: number, radius: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
}

/** The pin, standing with its point on the spot. */
function pin(g: G, cx: number, tip: number) {
  g.fillStyle = 'rgba(40, 44, 60, 0.22)';
  g.beginPath();
  g.ellipse(cx, tip, 26, 9, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(cx, tip);
  g.bezierCurveTo(cx - 14, tip - 34, cx - 42, tip - 46, cx - 42, tip - 78);
  g.arc(cx, tip - 78, 42, Math.PI, 0);
  g.bezierCurveTo(cx + 42, tip - 46, cx + 14, tip - 34, cx, tip);
  g.fillStyle = PIN;
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = PIN_EDGE;
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(cx, tip - 78, 15, 0, Math.PI * 2);
  g.fill();
}

/** A thin line round the whole map. */
function outline(g: G, x: number, y: number, w: number, h: number, radius: number) {
  g.lineWidth = 4;
  g.strokeStyle = EDGE;
  box(g, x, y, w, h, radius);
  g.stroke();
}

/** The box with nothing in it but the pin. */
export function drawEmptyMap(g: G, x: number, y: number, w: number, h: number, radius: number) {
  g.save();
  box(g, x, y, w, h, radius);
  g.clip();
  g.fillStyle = LAND;
  g.fillRect(x, y, w, h);
  pin(g, x + w / 2, y + h / 2 + PIN_DROP);
  g.restore();
  outline(g, x, y, w, h, radius);
}

/** Where a place is, counted in map pictures across and down from the top left corner of the world. */
function tileAt(lat: number, lng: number) {
  const n = 2 ** ZOOM;
  const rad = (lat * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * n, y: ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n };
}

function fetchTile(tx: number, ty: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const picture = new Image();
    // Asked for in the way that lets a picture from another site be used in the scene.
    picture.crossOrigin = 'anonymous';
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(new Error('A map picture did not load'));
    picture.src = `${TILES}/${ZOOM}/${tx}/${ty}.png`;
  });
}

/**
 * Fetch the map round a place, enough of it for a box this size. It gives
 * back a function that paints that map into the box, with the pin on the
 * place. It fails if any of the map could not be fetched.
 */
export async function loadMap(lat: number, lng: number, w: number, h: number) {
  const at = tileAt(lat, lng);
  const size = TILE * SCALE;
  // The place goes under the pin's point. From there, how many map pictures the box reaches each way.
  const side = w / 2 / size;
  const up = (h / 2 + PIN_DROP) / size;
  const down = (h / 2 - PIN_DROP) / size;
  const first = { x: Math.floor(at.x - side), y: Math.floor(at.y - up) };
  const last = { x: Math.floor(at.x + side), y: Math.floor(at.y + down) };

  const wanted: Promise<{ tx: number; ty: number; picture: HTMLImageElement }>[] = [];
  for (let ty = first.y; ty <= last.y; ty++) {
    for (let tx = first.x; tx <= last.x; tx++) wanted.push(fetchTile(tx, ty).then((picture) => ({ tx, ty, picture })));
  }
  const tiles = await Promise.all(wanted);

  return (g: G, x: number, y: number, radius: number) => {
    const cx = x + w / 2;
    const tip = y + h / 2 + PIN_DROP;
    // Whole pixels, so the map pictures meet without a seam.
    const left = Math.round(cx - (at.x - first.x) * size);
    const top = Math.round(tip - (at.y - first.y) * size);

    g.save();
    box(g, x, y, w, h, radius);
    g.clip();
    g.fillStyle = LAND;
    g.fillRect(x, y, w, h);
    for (const { tx, ty, picture } of tiles) g.drawImage(picture, left + (tx - first.x) * size, top + (ty - first.y) * size, size, size);
    pin(g, cx, tip);

    // The credit, small in the top right corner.
    g.font = '500 24px system-ui, -apple-system, sans-serif';
    g.textAlign = 'right';
    g.textBaseline = 'alphabetic';
    const wide = g.measureText(CREDIT).width + 24;
    g.fillStyle = 'rgba(255, 255, 255, 0.82)';
    g.beginPath();
    g.roundRect(x + w - wide - 10, y + 10, wide, 36, 10);
    g.fill();
    g.fillStyle = '#5d6672';
    g.fillText(CREDIT, x + w - 22, y + 36);
    g.restore();
    outline(g, x, y, w, h, radius);
  };
}
