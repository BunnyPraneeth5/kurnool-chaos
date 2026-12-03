// Positions of one shared thing (a friend's traffic, person or cop, Phase S) in its owner's
// clock, sampled a little in the past like a player (src/net/interp.ts). Pure.

const MAX_EXTRAPOLATE_MS = 300;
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

  push(s: Snap): void {
    const last = this.snaps[this.snaps.length - 1];
    if (last && s.t <= last.t) return;
    this.snaps.push(s);
    while (this.snaps.length > 2 && this.snaps[1].t < s.t - KEEP_MS) this.snaps.shift();
  }

  clear(): void {
    this.snaps.length = 0;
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
      const dt = Math.min(t - last.t, MAX_EXTRAPOLATE_MS) / 1000;
      return { ...last, x: last.x + Math.sin(last.h) * last.v * dt, z: last.z + Math.cos(last.h) * last.v * dt };
    }
    let i = n - 2;
    while (i > 0 && this.snaps[i].t > t) i--;
    const a = this.snaps[i], b = this.snaps[i + 1];
    const f = (t - a.t) / (b.t - a.t);
    if (Math.hypot(b.x - a.x, b.z - a.z) > TELEPORT_M) return f < 0.5 ? a : b;
    return { t, x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f, h: angLerp(a.h, b.h, f), v: a.v + (b.v - a.v) * f };
  }
}

