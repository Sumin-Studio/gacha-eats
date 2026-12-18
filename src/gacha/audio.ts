/** Small synthesised sound effects, so there are no audio files to ship. */
export class Sfx {
  private ctx: AudioContext | null = null;

  /**
   * Make the sound player ahead of time. It stays silent (suspended) until
   * `unlock` wakes it on a tap, but making it takes a moment, best spent
   * while nothing is moving.
   */
  prepare() {
    if (this.ctx) return;
    try {
      this.ctx = new AudioContext();
    } catch {
      // No sound in this browser.
    }
  }

  /** Browsers only allow sound after a tap or key press, so call this from one. */
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, slideTo?: number, delay = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, gain: number, freq: number, delay = 0) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(t0);
  }

  /** One tooth of the ratchet. Quiet, and a little different each time, so a run of them does not buzz. */
  click(delay = 0) {
    const vary = 0.85 + Math.random() * 0.3;
    this.noise(0.022, 0.13 * vary, 2300 * vary, delay);
    this.tone(1100 * vary, 0.02, 'triangle', 0.012, undefined, delay);
  }

  clunk() {
    this.tone(150, 0.2, 'sine', 0.5, 55);
    this.noise(0.07, 0.35, 500);
  }

  thud(delay = 0) {
    this.tone(210, 0.1, 'sine', 0.35, 90, delay);
    this.noise(0.04, 0.25, 900, delay);
  }

  whoosh() {
    this.noise(0.4, 0.18, 700);
  }

  pop() {
    this.tone(380, 0.18, 'sine', 0.5, 1200);
    this.noise(0.06, 0.4, 1800);
  }

  chime() {
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.16, undefined, 0.05 + i * 0.09));
  }
}
