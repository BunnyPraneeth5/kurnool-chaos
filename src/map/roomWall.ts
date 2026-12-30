import type { Kit } from './villaKit';

// Walls of buildings you can walk into (the palace, and Raja Bhavanam in the villas), with openings.

/** An opening in a wall: its middle along the wall, width and height; arched unless it says not. */
export interface Gap {
  c: number;
  w: number;
  h: number;
  flat?: boolean;
}

export type RoomWall = (dir: 'a' | 'b', m: number, c0: number, c1: number, y0: number, y1: number, s: -1 | 0 | 1, cIn: number, gaps?: Gap[]) => void;

/**
 * Makes walls `t` thick: along `a` (at b = m) or along `b`, painted outside and inside, with openings.
 * `s`: which side is outside, 0 = neither. What you only see from inside goes to `inside`.
 */
export function roomWall(k: Kit, inside: Kit, t: number, cOut: number, frame: number): RoomWall {
  return (dir, m, c0, c1, y0, y1, s, cIn, gaps = []) => {
    const box = (from: number, to: number, lo: number, hi: number, solid: boolean): void => {
      if (to - from < 0.01) return;
      const half = (side: number, w: number, kit: Kit, c: number): void => {
        const at = m + side;
        if (dir === 'a') kit.span(from, to, at - w / 2, at + w / 2, lo, hi, c, { solid });
        else kit.span(at - w / 2, at + w / 2, from, to, lo, hi, c, { solid });
      };
      if (s === 0) half(0, t, inside, cIn);
      else {
        half((s * t) / 4, t / 2, k, cOut);
        half((-s * t) / 4, t / 2, inside, cIn);
      }
    };
    let at = c0;
    for (const g of [...gaps].sort((p, q) => p.c - q.c)) {
      box(at, g.c - g.w / 2, y0, y1, true);
      at = g.c + g.w / 2;
      box(g.c - g.w / 2, at, y0 + g.h, y1, false);
      if (g.flat) continue;
      const rise = Math.min(1.5, g.w * 0.42), top = y0 + g.h, kit = s === 0 ? inside : k;
      if (dir === 'a') kit.arch(g.c, m, g.w, t * 0.9, top - rise, top, g.w, rise * 0.94, frame);
      else kit.arch(m, g.c, g.w, t * 0.9, top - rise, top, g.w, rise * 0.94, frame, Math.PI / 2);
      // A carved frame down both sides.
      for (const e of [-1, 1]) {
        const c = g.c + e * (g.w / 2 + 0.12);
        if (dir === 'a') kit.box(c, m, 0.24, t + 0.16, y0, top, frame, { solid: false });
        else kit.box(m, c, t + 0.16, 0.24, y0, top, frame, { solid: false });
      }
    }
    box(at, c1, y0, y1, true);
  };
}
