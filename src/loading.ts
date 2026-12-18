/**
 * The loading screen in index.html: it is there from the first moment, while
 * the code, the lighting and the surface scans arrive, and goes once the
 * machine has been drawn as it should look.
 */

/** Never longer than this: if something never arrives, the machine shows as it is. */
const LONGEST = 20000;

const screen = () => document.getElementById('loading');

/** How far along, from 0 to 1. The bar never goes back. */
let shown = 0.1;
export function loadingAt(done: number) {
  shown = Math.max(shown, Math.min(1, done));
  const bar = screen()?.querySelector<HTMLElement>('.bar b');
  if (bar) bar.style.transform = `scaleX(${shown})`;
}

export function loadingDone() {
  const el = screen();
  if (!el || el.classList.contains('done')) return;
  loadingAt(1);
  el.classList.add('done');
  setTimeout(() => el.remove(), 400);
}

setTimeout(loadingDone, LONGEST);
