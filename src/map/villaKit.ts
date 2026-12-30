import type { Pt } from './types';

// Building blocks for the villas (task N.3): one list of simple parts, in plan metres. The mesh
// (villasMesh.ts) draws the list and the collision world makes its walls from the same list, so
// whatever is drawn as a solid thing is solid. No Three.js here: the tests read it too.

/** solid = painted, glass = lit at night, lamp = glows, water = glows a little at night. */
export type Mat = 'solid' | 'glass' | 'lamp' | 'water';

export interface Part {
  /**
   * box: wu x wv. frustum: base wu x wv, top tu x tv (sloped roofs, gables). cyl: bottom radius
   * wu, top radius tu. dome: radius wu. ball: radius wu, a low-poly bush. arch: a slab wu x wv
   * with a pointed opening cut out of its underside, tu wide and tv high (never solid).
   */
  shape: 'box' | 'frustum' | 'cyl' | 'dome' | 'ball' | 'arch';
  mat: Mat;
  u: number;
  v: number;
  /** heights in the world */
  y0: number;
  y1: number;
  wu: number;
  wv: number;
  tu: number;
  tv: number;
  seg: number;
  /** turn about the upright axis, forward = (sin, cos) */
  rot: number;
  c: number;
  solid: boolean;
  /** small detail: left out on Low quality, never solid */
  fine: boolean;
  /** fixed flat on a wall that faces this way (plan axes): its back never shows */
  out?: Pt;
  /** an upper floor over rooms you can walk into: it stops nobody below its underside */
  high?: boolean;
}

/** A floor people can step on to (vehicles bump into its edge). */
export interface Walk {
  ring: Pt[];
  y: number;
}

/** A name board: middle, way it faces, size, and which cell of the sign picture it shows. */
export interface Plate {
  u: number;
  v: number;
  y: number;
  rot: number;
  w: number;
  h: number;
  text: number;
}

export interface Look {
  mat?: Mat;
  rot?: number;
  /** default: solid, unless it is a lamp or a fine detail */
  solid?: boolean;
  fine?: boolean;
  seg?: number;
  /** fixed flat on a wall facing this way (the kit's own axes) */
  out?: Pt;
  high?: boolean;
}

export type Ground = (u: number, v: number) => number;
export type Face = 'front' | 'back' | 'left' | 'right';

const IRON = 0x3a3d44;

/**
 * Adds parts in a corner of the plan with its own axes: `a` across, `b` forward, heights from `y`.
 * Either axis can be mirrored, so one house design fits both sides of the avenue.
 */
export class Kit {
  constructor(
    private readonly ground: Ground,
    readonly parts: Part[],
    readonly walks: Walk[],
    readonly plates: Plate[],
    private readonly u0 = 0,
    private readonly v0 = 0,
    private readonly sa: 1 | -1 = 1,
    private readonly sb: 1 | -1 = 1,
    readonly y = 0,
  ) {}

  plan(a: number, b: number): Pt {
    return [this.u0 + a * this.sa, this.v0 + b * this.sb];
  }

  /** The same axes with their origin at (a, b), standing on the ground there (or at height `y`). */
  at(a: number, b: number, y?: number): Kit {
    const [u, v] = this.plan(a, b);
    return new Kit(this.ground, this.parts, this.walks, this.plates, u, v, this.sa, this.sb, y ?? this.ground(u, v));
  }

  private add(shape: Part['shape'], a: number, b: number, w: [number, number, number, number], y0: number, y1: number, c: number, o: Look): void {
    const [u, v] = this.plan(a, b);
    const t = o.rot ?? 0;
    const fine = o.fine ?? false, mat = o.mat ?? 'solid';
    this.parts.push({
      shape, mat, u, v, c, fine, y0: this.y + y0, y1: this.y + y1, wu: w[0], wv: w[1], tu: w[2], tv: w[3], seg: o.seg ?? 10,
      rot: t === 0 && this.sb === 1 ? 0 : Math.atan2(this.sa * Math.sin(t), this.sb * Math.cos(t)),
      solid: !fine && (o.solid ?? mat !== 'lamp'),
      out: o.out && [o.out[0] * this.sa, o.out[1] * this.sb],
      high: o.high,
    });
  }

  /** Box by its middle. */
  box(a: number, b: number, wa: number, wb: number, y0: number, y1: number, c: number, o: Look = {}): void {
    this.add('box', a, b, [wa, wb, wa, wb], y0, y1, c, o);
  }

  /** Box by its edges. */
  span(a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, c: number, o: Look = {}): void {
    this.box((a0 + a1) / 2, (b0 + b1) / 2, a1 - a0, b1 - b0, y0, y1, c, o);
  }

  /** Sloped roof over a rectangle: the top is `ia` and `ib` smaller on each side (0 = straight up). */
  roof(a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, ia: number, ib: number, c: number, o: Look = {}): void {
    const wa = a1 - a0, wb = b1 - b0;
    this.add('frustum', (a0 + a1) / 2, (b0 + b1) / 2, [wa, wb, Math.max(0.02, wa - ia * 2), Math.max(0.02, wb - ib * 2)], y0, y1, c, { solid: false, ...o });
  }

  cyl(a: number, b: number, r0: number, r1: number, y0: number, y1: number, c: number, o: Look = {}): void {
    this.add('cyl', a, b, [r0, r0, r1, r1], y0, y1, c, o);
  }

  dome(a: number, b: number, r: number, y0: number, y1: number, c: number, o: Look = {}): void {
    this.add('dome', a, b, [r, r, 0, 0], y0, y1, c, { solid: false, seg: 12, ...o });
  }

  ball(a: number, b: number, r: number, y: number, c: number, o: Look = {}): void {
    this.add('ball', a, b, [r, r, 0, 0], y - r, y + r, c, { solid: false, ...o });
  }

  /** The top of a pointed arch: a slab from y0 to y1 with an opening `ow` wide and `oh` high in its underside. */
  arch(a: number, b: number, w: number, thick: number, y0: number, y1: number, ow: number, oh: number, c: number, rot = 0): void {
    this.add('arch', a, b, [w, thick, ow, oh], y0, y1, c, { solid: false, rot });
  }

  /** A floor to walk on. */
  walk(a0: number, a1: number, b0: number, b1: number, y: number): void {
    this.walks.push({ ring: [this.plan(a0, b0), this.plan(a1, b0), this.plan(a1, b1), this.plan(a0, b1)], y: this.y + y });
  }

  plate(a: number, b: number, y: number, w: number, h: number, text: number): void {
    const [u, v] = this.plan(a, b);
    this.plates.push({ u, v, y: this.y + y, rot: this.sb > 0 ? 0 : Math.PI, w, h, text });
  }

  /* ---------- pieces of a house ---------- */

  /** Something flat on a wall: `m` is the wall's position, `c` the middle along it. */
  private flat(face: Face, m: number, c: number, w: number, y0: number, y1: number, out: number, thick: number, col: number, o: Look): void {
    const s = face === 'front' || face === 'right' ? 1 : -1;
    const d = m + s * (out + thick / 2);
    if (face === 'front' || face === 'back') this.box(c, d, w, thick, y0, y1, col, { solid: false, out: [0, s], ...o });
    else this.box(d, c, thick, w, y0, y1, col, { solid: false, out: [s, 0], ...o });
  }

  /** A window: glass, a frame round it, a bar down the middle and a sill. */
  window(face: Face, m: number, c: number, w: number, y0: number, h: number, frame: number, bars = 1): void {
    this.flat(face, m, c, w, y0, y0 + h, 0, 0.06, 0xffffff, { mat: 'glass' });
    const f = 0.12;
    this.flat(face, m, c, w + f * 2, y0 + h, y0 + h + f * 1.6, 0, 0.16, frame, {});
    this.flat(face, m, c, w + f * 3, y0 - f * 1.4, y0, 0, 0.24, frame, {});
    for (const s of [-1, 1]) this.flat(face, m, c + s * (w / 2 + f / 2), f, y0, y0 + h, 0, 0.13, frame, { fine: true });
    for (let i = 1; i <= bars; i++) this.flat(face, m, c - w / 2 + (w * i) / (bars + 1), 0.07, y0, y0 + h, 0.04, 0.05, frame, { fine: true });
  }

  /** A row of the same window, `n` of them evenly between c0 and c1. */
  windows(face: Face, m: number, c0: number, c1: number, n: number, w: number, y0: number, h: number, frame: number, bars = 1): void {
    for (let i = 0; i < n; i++) this.window(face, m, c0 + ((c1 - c0) * (i + 0.5)) / n, w, y0, h, frame, bars);
  }

  /** Double front door with a frame and handles. */
  door(m: number, c: number, w: number, h: number, wood: number, frame: number): void {
    this.flat('front', m, c, w + 0.5, 0, h + 0.3, 0, 0.1, frame, {});
    for (const s of [-1, 1]) {
      this.flat('front', m, c + (s * w) / 4, w / 2 - 0.05, 0.05, h, 0.1, 0.08, wood, {});
      for (const y of [0.3, 1.45]) this.flat('front', m, c + (s * w) / 4, w / 2 - 0.4, y, y + 0.9, 0.18, 0.04, frame, { fine: true });
      this.flat('front', m, c + s * 0.14, 0.07, 1, 1.4, 0.18, 0.08, 0xe8c25a, { fine: true });
    }
  }

  /** Round column on a square foot with a square head. */
  column(a: number, b: number, r: number, y0: number, y1: number, c: number, trim = c): void {
    this.box(a, b, r * 2.8, r * 2.8, y0, y0 + r * 1.1, trim);
    this.cyl(a, b, r, r * 0.84, y0 + r * 1.1, y1 - r, c, { seg: 10 });
    this.box(a, b, r * 2.7, r * 2.7, y1 - r, y1, trim, { solid: false });
  }

  /** Stone railing with little posts, straight along one axis. */
  balustrade(a0: number, b0: number, a1: number, b1: number, y: number, c: number, h = 1): void {
    const L = Math.hypot(a1 - a0, b1 - b0), along = Math.abs(a1 - a0) > Math.abs(b1 - b0);
    const am = (a0 + a1) / 2, bm = (b0 + b1) / 2;
    const bar = (y0: number, y1: number, w: number, o: Look): void => this.box(am, bm, along ? L : w, along ? w : L, y + y0, y + y1, c, o);
    bar(h - 0.14, h, 0.26, {});
    bar(0, 0.12, 0.24, { solid: false });
    const n = Math.max(1, Math.round(L / 0.62)), posts = Math.max(1, Math.round(n / 6));
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = a0 + (a1 - a0) * t, b = b0 + (b1 - b0) * t;
      if (i % Math.max(1, Math.round(n / posts)) === 0 || i === n) this.box(a, b, 0.32, 0.32, y, y + h + 0.1, c, { solid: false });
      else this.box(a, b, 0.13, 0.13, y + 0.12, y + h - 0.14, c, { fine: true });
    }
  }

  /** Glass railing with a metal rail on top. */
  glassRail(a0: number, b0: number, a1: number, b1: number, y: number): void {
    const L = Math.hypot(a1 - a0, b1 - b0), along = Math.abs(a1 - a0) > Math.abs(b1 - b0);
    const am = (a0 + a1) / 2, bm = (b0 + b1) / 2;
    this.box(am, bm, along ? L : 0.06, along ? 0.06 : L, y, y + 0.95, 0xffffff, { mat: 'glass' });
    this.box(am, bm, along ? L : 0.12, along ? 0.12 : L, y + 0.95, y + 1.03, IRON, { solid: false });
  }

  /** Steps going forward and down from `b` at floor height, `n` of them, with a side wall each side. */
  steps(a0: number, a1: number, b: number, n: number, drop: number, c: number, side: number): void {
    const D = 0.42;
    for (let i = 0; i < n; i++) {
      const y = -(drop * (i + 1)) / (n + 1);
      this.span(a0, a1, b + i * D, b + (i + 1) * D, -drop - 0.4, y, c, { solid: false });
      this.walk(a0, a1, b + i * D, b + (i + 1) * D, y);
    }
    for (const a of [a0 - 0.25, a1 + 0.25]) this.box(a, b + (n * D) / 2, 0.5, n * D, -drop - 0.4, 0.12, side);
  }

  /** A plant pot with a round bush. */
  pot(a: number, b: number, pot: number, leaf: number, flower?: number, y = 0): void {
    this.cyl(a, b, 0.28, 0.4, y, y + 0.62, pot, { seg: 8 });
    this.ball(a, b, 0.5, y + 0.95, leaf);
    if (flower !== undefined) for (const [x, z] of [[0.25, 0.3], [-0.3, 0.2], [0.05, -0.35]]) this.ball(a + x, b + z, 0.16, y + 1.28, flower, { fine: true });
  }

  /** A strip of flowers: earth, leaves and coloured heads. */
  flowerBed(a0: number, a1: number, b0: number, b1: number, colours: readonly number[]): void {
    this.span(a0, a1, b0, b1, -0.2, 0.2, 0x5c4030, { solid: false });
    this.span(a0 + 0.12, a1 - 0.12, b0 + 0.12, b1 - 0.12, 0.2, 0.36, 0x4a8a3c, { solid: false });
    const L = Math.max(a1 - a0, b1 - b0), along = a1 - a0 > b1 - b0, n = Math.floor(L / 0.8);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, w = i % 2 ? 0.3 : 0.7;
      const a = along ? a0 + (a1 - a0) * t : a0 + (a1 - a0) * w, b = along ? b0 + (b1 - b0) * w : b0 + (b1 - b0) * t;
      this.ball(a, b, 0.27, 0.5, colours[i % colours.length], { fine: true });
    }
  }

  /** Wall lamp or standing lantern: a glowing cube with a cap. */
  lantern(a: number, b: number, y: number, s = 0.34): void {
    this.box(a, b, s, s, y, y + s * 1.3, 0xfff0c0, { mat: 'lamp' });
    this.box(a, b, s * 1.4, s * 1.4, y + s * 1.3, y + s * 1.5, IRON, { fine: true });
  }

  /** Domed kiosk on four posts, as on forts and old mansions. */
  chhatri(a: number, b: number, w: number, y: number, stone: number, top: number): void {
    this.box(a, b, w, w, y, y + 0.25, stone, { solid: false });
    for (const s of [-1, 1]) for (const t of [-1, 1]) this.box(a + (s * (w - 0.3)) / 2, b + (t * (w - 0.3)) / 2, 0.22, 0.22, y + 0.25, y + w, stone, { solid: false });
    this.roof(a - w * 0.66, a + w * 0.66, b - w * 0.66, b + w * 0.66, y + w, y + w + 0.25, 0.2, 0.2, stone);
    this.dome(a, b, w * 0.5, y + w + 0.25, y + w * 1.62, top, { seg: 10 });
    this.cyl(a, b, 0.09, 0.02, y + w * 1.6, y + w * 1.6 + 0.7, 0xe8c25a, { solid: false, seg: 5 });
  }

  /** Square teeth along the top of a fort wall. */
  battlements(a0: number, b0: number, a1: number, b1: number, y: number, c: number): void {
    const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(L / 1.5)), along = Math.abs(a1 - a0) > Math.abs(b1 - b0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      this.box(a0 + (a1 - a0) * t, b0 + (b1 - b0) * t, along ? 0.85 : 0.4, along ? 0.4 : 0.85, y, y + 0.8, c, { solid: false });
    }
  }

  /** A sitting lion, looking forward. */
  lion(a: number, b: number, c: number, mane: number, base: number): void {
    this.box(a, b, 1.1, 1.7, -0.3, 0.7, base);
    this.box(a, b - 0.3, 0.7, 0.9, 0.7, 1.25, c, { solid: false });
    this.box(a, b + 0.15, 0.62, 0.5, 0.7, 1.75, c, { solid: false });
    for (const s of [-0.2, 0.2]) this.box(a + s, b + 0.55, 0.2, 0.25, 0.7, 1.3, c, { solid: false });
    this.ball(a, b + 0.25, 0.52, 1.95, mane);
    this.box(a, b + 0.6, 0.42, 0.4, 1.75, 2.2, c, { solid: false });
  }

  /** A standing elephant with a decorated back, looking forward. */
  elephant(a: number, b: number, c: number, cloth: number, base: number): void {
    this.box(a, b, 2, 3.4, -0.3, 0.45, base);
    for (const s of [-0.5, 0.5]) for (const t of [-0.8, 0.75]) this.box(a + s, b + t, 0.42, 0.45, 0.45, 1.5, c, { solid: false });
    this.box(a, b, 1.5, 2.3, 1.35, 2.7, c);
    this.box(a, b - 0.1, 1.56, 1.2, 1.7, 2.78, cloth, { solid: false });
    this.box(a, b - 0.1, 1.6, 0.14, 1.62, 1.74, 0xe8c25a, { fine: true });
    this.box(a, b + 1.4, 1, 0.9, 1.8, 2.95, c);
    for (const s of [-1, 1]) {
      this.box(a + s * 0.72, b + 1.2, 0.5, 0.14, 1.85, 2.8, c, { solid: false });
      this.box(a + s * 0.32, b + 2, 0.1, 0.5, 1.75, 1.87, 0xfaf4e6, { solid: false });
    }
    this.box(a, b + 1.95, 0.3, 0.3, 0.9, 2.3, c);
    this.box(a, b + 2.15, 0.26, 0.5, 0.75, 1, c);
  }
}

/** The outline of a part on the ground, closed; null for shapes that are never solid. */
export function outline(p: Part): Pt[] {
  const s = Math.sin(p.rot), c = Math.cos(p.rot);
  const turn = (x: number, z: number): Pt => [p.u + x * c + z * s, p.v - x * s + z * c];
  if (p.shape === 'box' || p.shape === 'frustum') {
    const w = p.wu / 2, d = p.wv / 2;
    return [turn(-w, -d), turn(w, -d), turn(w, d), turn(-w, d), turn(-w, -d)];
  }
  const r = Math.max(p.wu, p.tu), n = r > 3 ? 16 : 8;
  return Array.from({ length: n + 1 }, (_, i) => turn(Math.sin((i * Math.PI * 2) / n) * r, Math.cos((i * Math.PI * 2) / n) * r));
}
