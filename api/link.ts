import { get, put } from '@vercel/blob';

/**
 * Short share links. A machine is a long code (src/share.ts), and a long link
 * gets cut by some chat apps. So the site parks the code here and sends
 * `?g=<id>` instead. The id is made from the code itself, so the same machine
 * always gets the same link, and parking it twice changes nothing.
 *
 * This is a Vercel Function, and the codes are kept in a private Vercel Blob
 * store connected to the project (SETUP.md, "Short share links"). On a host
 * without it the site still works: it shares the long link.
 *
 * Kept in one file with nothing from `src/`, so it runs as it is.
 */

/** A code as src/share.ts writes it: `z` (squeezed) or `j` (plain), then base64url. A full list of 150 places is about 6,000 letters. */
const CODE = /^[zj][A-Za-z0-9_-]{2,16000}$/;
/** Letters and numbers only: a link that ends in - or _ gets clipped by some apps. */
const ID = /^[A-Za-z0-9]{10}$/;
/** The most a code may unpack to. */
const BIGGEST = 200_000;
const MOST_PLACES = 150;

const path = (id: string) => `links/${id}.txt`;
const no = (error: string, status: number) => Response.json({ error }, { status });

function fromB64Url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Everything a stream holds, as text. Gives up past BIGGEST. */
async function read(stream: ReadableStream<Uint8Array>): Promise<string> {
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > BIGGEST) {
      await reader.cancel();
      throw new Error('too big');
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return new TextDecoder().decode(all);
}

/** Is this code really a machine? Only those are kept: this is not somewhere to park anything else. */
async function isMachine(code: string): Promise<boolean> {
  try {
    const packed = new Blob([fromB64Url(code.slice(1))]).stream();
    const json = await read(code[0] === 'z' ? packed.pipeThrough(new DecompressionStream('deflate-raw')) : packed);
    const m: unknown = JSON.parse(json);
    if (typeof m !== 'object' || m === null || (m as { v?: unknown }).v !== 1) return false;
    const { p } = m as { p?: unknown };
    if (p === undefined) return true;
    return (
      Array.isArray(p) &&
      p.length > 0 &&
      p.length <= MOST_PLACES &&
      p.every((r) => Array.isArray(r) && typeof r[0] === 'string' && typeof r[2] === 'number' && typeof r[3] === 'number')
    );
  } catch {
    return false;
  }
}

async function idOf(code: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)));
  let bin = '';
  for (const b of hash) bin += String.fromCharCode(b);
  return btoa(bin).replace(/[^A-Za-z0-9]/g, '').slice(0, 10);
}

/** Park a code, get its id. */
async function park(request: Request): Promise<Response> {
  let code: unknown;
  try {
    code = ((await request.json()) as { code?: unknown }).code;
  } catch {
    code = null;
  }
  if (typeof code !== 'string' || !CODE.test(code) || !(await isMachine(code))) return no('Bad machine', 400);
  const id = await idOf(code);
  try {
    await put(path(id), code, { access: 'private', contentType: 'text/plain', addRandomSuffix: false, allowOverwrite: true });
    return Response.json({ id });
  } catch {
    return no('Could not save the link', 502);
  }
}

/** The code behind an id. A link never changes, so the answer can be kept for good. */
async function fetchCode(request: Request): Promise<Response> {
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!ID.test(id)) return no('No such link', 404);
  try {
    const found = await get(path(id), { access: 'private' });
    const code = found?.statusCode === 200 ? (await read(found.stream)).trim() : '';
    if (!CODE.test(code)) return no('No such link', 404);
    return Response.json({ code }, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=31536000, immutable' } });
  } catch {
    return no('No such link', 404);
  }
}

export default {
  fetch(request: Request): Promise<Response> | Response {
    if (request.method === 'POST') return park(request);
    if (request.method === 'GET') return fetchCode(request);
    return no('Not allowed', 405);
  },
};
