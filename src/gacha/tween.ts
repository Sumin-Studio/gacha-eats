type Ease = (x: number) => number;

interface Tween {
  t: number;
  duration: number;
  fn: (k: number) => void;
  ease: Ease;
  resolve: () => void;
}

export const ease = {
  linear: (x: number) => x,
  in: (x: number) => x * x * x,
  out: (x: number) => 1 - Math.pow(1 - x, 3),
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  /** A gentler in and out: it never gets much faster than its average speed. */
  soft: (x: number) => 0.5 - Math.cos(Math.PI * x) / 2,
  outBack: (x: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  },
  outBounce: (x: number) => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
    if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
    return n1 * (x -= 2.625 / d1) * x + 0.984375;
  },
  inBack: (x: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return c3 * x * x * x - c1 * x * x;
  },
} satisfies Record<string, Ease>;

/** Tiny promise-based tween runner, stepped from the render loop. */
export class Tweens {
  private list: Tween[] = [];

  add(duration: number, fn: (k: number) => void, easing: Ease = ease.inOut): Promise<void> {
    return new Promise((resolve) => {
      fn(easing(0));
      this.list.push({ t: 0, duration, fn, ease: easing, resolve });
    });
  }

  wait(duration: number): Promise<void> {
    return this.add(duration, () => {}, ease.linear);
  }

  update(dt: number) {
    for (const tw of [...this.list]) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.duration);
      tw.fn(tw.ease(k));
      if (k >= 1) {
        this.list.splice(this.list.indexOf(tw), 1);
        tw.resolve();
      }
    }
  }

  clear() {
    this.list = [];
  }
}
