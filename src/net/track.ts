// Positions of one shared thing (a friend's traffic, person or cop, Phase S) in its owner's
// clock, sampled a little in the past like a player (src/net/interp.ts). Pure.

/** Past the newest point we carry on along its heading: this much longer than its points usually lie apart. */
const MAX_EXTRAPOLATE_MS = 300;
const MAX_GAP_MS = 900;
/** A wrong guess is made good over about this long; a bigger one is a jump. */
const EASE_MS = 150;
const EASE_MAX_M = 5;
const MAX_EXTRAPOLATE_BACK_MS = 1000;
const TELEPORT_M = 30;
const KEEP_MS = 3000;

export interface Snap {
  t: number;
  x: number;
  z: number;
  y: number;
  h: number;
  v: number;
}

function angLerp(a: number, b: number, f: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * f;
}

/** Positions of one copy in its owner's clock; sampled in the past like a player. */
export class Track {
  private readonly snaps: Snap[] = [];
  /** the moment last drawn, and how far the drawing still is from the track after a wrong guess */
  private drawn = -Infinity;
  private ox = 0;
  private oz = 0;
  private oy = 0;
  private oh = 0;

  push(s: Snap): void {
    const last = this.snaps[this.snaps.length - 1];
    if (last && s.t <= last.t) return;
    // We had guessed on past the last point: glide from the guess to what really happened.
    const guess = last && this.drawn > last.t ? this.sample(this.drawn) : null;
    this.snaps.push(s);
    if (guess) {
      const now = this.sample(this.drawn)!;
      this.ox += guess.x - now.x;
      this.oz += guess.z - now.z;
      this.oy += guess.y - now.y;
      this.oh += Math.atan2(Math.sin(guess.h - now.h), Math.cos(guess.h - now.h));
      if (Math.hypot(this.ox, this.oz) > EASE_MAX_M) this.ox = this.oy = this.oz = this.oh = 0;
    }
    while (this.snaps.length > 2 && this.snaps[1].t < s.t - KEEP_MS) this.snaps.shift();
  }

  clear(): void {
    this.snaps.length = 0;
    this.ox = this.oy = this.oz = this.oh = 0;
    this.drawn = -Infinity;
  }

  get last(): Snap | undefined {
    return this.snaps[this.snaps.length - 1];
  }

  /** Where to draw it at sender time `t`: as sample(), without a jerk when a guess was wrong. Once a frame. */
  draw(t: number): Snap | null {
    const s = this.sample(t);
    if (!s) return null;
    const k = Number.isFinite(this.drawn) ? Math.exp(-Math.max(0, t - this.drawn) / EASE_MS) : 0;
    this.ox *= k;
    this.oz *= k;
    this.oy *= k;
    this.oh *= k;
    this.drawn = t;
    return { ...s, x: s.x + this.ox, z: s.z + this.oz, y: s.y + this.oy, h: s.h + this.oh };
  }

  get empty(): boolean {
    return this.snaps.length === 0;
  }

  /** Where it was at sender time `t`. */
  sample(t: number): Snap | null {
    const n = this.snaps.length;
    if (!n) return null;
    const first = this.snaps[0];
    if (t <= first.t) {
      // A fresh copy (one point, e.g. just handed over) runs back along its heading instead
      // of standing still until that point is old enough to draw.
      if (n > 1) return first;
      const back = Math.min(first.t - t, MAX_EXTRAPOLATE_BACK_MS) / 1000;
      return { ...first, t, x: first.x - Math.sin(first.h) * first.v * back, z: first.z - Math.cos(first.h) * first.v * back };
    }
    const last = this.snaps[n - 1];
    if (t >= last.t) {
      const gap = n > 1 ? Math.min(MAX_GAP_MS, last.t - this.snaps[n - 2].t) : 0;
      const dt = Math.min(t - last.t, MAX_EXTRAPOLATE_MS + gap) / 1000;
      // Uphill and downhill too, as steep as between the last two points.
      const climb = gap > 0 && last.v > 1 ? Math.max(-3, Math.min(3, ((last.y - this.snaps[n - 2].y) / gap) * 1000)) : 0;
      return { ...last, y: last.y + climb * dt, x: last.x + Math.sin(last.h) * last.v * dt, z: last.z + Math.cos(last.h) * last.v * dt };
    }
    let i = n - 2;
    while (i > 0 && this.snaps[i].t > t) i--;
    const a = this.snaps[i], b = this.snaps[i + 1];
    const f = (t - a.t) / (b.t - a.t);
    if (Math.hypot(b.x - a.x, b.z - a.z) > TELEPORT_M) return f < 0.5 ? a : b;
    return { t, x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f, h: angLerp(a.h, b.h, f), v: a.v + (b.v - a.v) * f };
  }
}

