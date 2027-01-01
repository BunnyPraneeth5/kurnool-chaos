import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { GARAGE_PART } from '../assets/garageVehicles';

// Building blocks for the vehicles (A.15f), the police vehicles and the stations (A.15b). The shapes come from the sample
// pictures Bunny chose (docs/design/police), made light: a whole vehicle is one mesh, with its
// writing on one shared sheet, and one small mesh for the red and blue lamps.
// +z is the front, y up, +x the vehicle's left.

export type V = readonly [number, number, number];
/** Lamps: red and blue flash; head and tail are lit by the game; amber and inside only have their colour. A pane is a station's window, lit at night. */
export type Glow = 'red' | 'blue' | 'head' | 'tail' | 'amber' | 'inside' | 'pane';
const LAMP: Record<Glow, number> = { red: 0xff2a34, blue: 0x3f86ff, head: 0xfff8e2, tail: 0xc8242a, amber: 0xf0981c, inside: 0x8a2c2c, pane: 0xffffff };
/** Thin light lines on the city's vehicles (A.15f): a little by day, brighter at night, off when parked. */
export type Neon = 'cyan' | 'pink' | 'orange' | 'gold' | 'ice';
const NEON: Record<Neon, number> = { cyan: 0x12dcf5, pink: 0xff3cb4, orange: 0xff7b1a, gold: 0xffb52e, ice: 0xcdeeff };
/** Part tags after the garage's own (GARAGE_PART): a light line, and writing each vehicle picks its own of. */
export const PART_NEON = 4, PART_WORDS = 5;
/** A colour, a lamp, a light line, or the vehicle's own paint (white here; its material colours it). */
export type Tint = number | Glow | Neon | 'paint' | 'words';
export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

const ONE = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
const css = (hex: number): string => `#${hex.toString(16).padStart(6, '0')}`;
const GAP = 4; // px round each patch, in its own colour, so nothing leaks in from the next one

/** All the writing in one picture, packed in rows. Drawn when first asked for: only a page has a canvas. */
export class Sheet {
  /** Shelves of patches of about the same height; the first keeps the white spot. */
  private readonly rows = [{ y: 0, h: 24, x: 24 }];
  private end = 24;
  private readonly jobs: { x: number; y: number; w: number; h: number; back: number; draw: Draw }[] = [];
  private made: THREE.Texture | null = null;

  constructor(readonly w: number, readonly h: number) {}

  /** A white spot: everything without writing on it. */
  get blank(): [number, number] {
    return [10 / this.w, 1 - 10 / this.h];
  }

  /** Room for a patch of `w` x `h` px: its corners [left, bottom, right, top] on the picture. */
  put(w: number, h: number, back: number, draw: Draw): [number, number, number, number] {
    if (this.made) throw new Error('Writing sheet: it is drawn already');
    const W = w + GAP * 2, H = h + GAP * 2;
    let row = this.rows.find((r) => r.h >= H && r.h <= H * 1.5 + 8 && r.x + W <= this.w);
    if (!row) {
      if (W > this.w || this.end + H > this.h) throw new Error(`Writing sheet: no room for ${w} x ${h}`);
      this.rows.push((row = { y: this.end, h: H, x: 0 }));
      this.end += H;
    }
    const x = row.x + GAP, y = row.y + GAP;
    row.x += W;
    this.jobs.push({ x, y, w, h, back, draw });
    return [x / this.w, 1 - (y + h) / this.h, (x + w) / this.w, 1 - y / this.h];
  }

  texture(): THREE.Texture | null {
    if (this.made || typeof document === 'undefined') return this.made;
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const g = cv.getContext('2d');
    if (!g) throw new Error('2D canvas not available for the writing');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, this.w, this.h);
    for (const { x, y, w, h, back, draw } of this.jobs) {
      g.save();
      g.beginPath();
      g.rect(x - GAP, y - GAP, w + GAP * 2, h + GAP * 2);
      g.clip();
      g.fillStyle = css(back);
      g.fill();
      g.translate(x, y);
      draw(g, w, h);
      g.restore();
    }
    const tex = (this.made = new THREE.CanvasTexture(cv));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
}

/** Collects shapes; `body()` and `flash()` give them back as one mesh each. */
export class Kit {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly lamps: THREE.BufferGeometry[] = [];
  private readonly lit: THREE.BufferGeometry[] = [];
  private readonly glass: THREE.BufferGeometry[] = [];

  /** Everything added is moved by this much (m): a part of a building at another place or height. */
  shift: V = [0, 0, 0];

  constructor(
    private readonly sheet: Sheet,
    /** more corners on round things */
    readonly fine = true,
    /** pixels for a metre of writing */
    private readonly sharp = 330,
    /** a building: its writing and lamps are lit and do not flash (`boards`), its windows apart (`panes`) */
    private readonly house = false,
  ) {}

  private seg(n: number, least = 5): number {
    return Math.max(least, Math.round(n * (this.fine ? 0.72 : 0.48)));
  }

  add(g: THREE.BufferGeometry, tint: Tint, at: V = [0, 0, 0], turn: V = [0, 0, 0], uv?: readonly number[]): this {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2], uv ? 'YXZ' : 'XYZ')), ONE));
    if (this.shift[0] || this.shift[1] || this.shift[2]) g.translate(...this.shift);
    const n = g.attributes.position.count, c = new Float32Array(n * 3), part = new Float32Array(n), t = new Float32Array(n * 2), flash = !this.house && (tint === 'red' || tint === 'blue');
    const neon = typeof tint === 'string' && tint in NEON;
    col.setHex(tint === 'paint' || tint === 'words' ? 0xffffff : neon ? NEON[tint as Neon] : typeof tint === 'string' ? LAMP[tint as Glow] : tint);
    const [bu, bv] = this.sheet.blank;
    for (let i = 0; i < n; i++) {
      col.toArray(c, i * 3);
      part[i] = tint === 'head' ? GARAGE_PART.headlight : tint === 'tail' ? GARAGE_PART.tail : tint === 'paint' ? GARAGE_PART.paint : neon ? PART_NEON : tint === 'words' ? PART_WORDS : GARAGE_PART.fixed;
      // The flashing lamps' little picture is red on its left half and blue on its right.
      t[i * 2] = flash ? (tint === 'red' ? 0.25 : 0.75) : uv ? uv[i * 2] : bu;
      t[i * 2 + 1] = flash ? 0.5 : uv ? uv[i * 2 + 1] : bv;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('part', new THREE.BufferAttribute(part, 1));
    g.setAttribute('uv', new THREE.BufferAttribute(t, 2));
    (flash ? this.lamps : !this.house ? this.parts : tint === 'pane' ? this.glass : uv || typeof tint === 'string' ? this.lit : this.parts).push(g);
    return this;
  }

  /** A box; with `round` its edges are cut and shaded round (44 triangles, 12 without). */
  box(w: number, h: number, d: number, tint: Tint, at: V, turn?: V, round = 0.03): this {
    const small = Math.min(w, h, d);
    // Nobody sees the edges of thin things.
    if (round <= 0 || small < 0.05 || (!this.fine && Math.max(w, h, d) < 0.3)) return this.add(new THREE.BoxGeometry(w, h, d), tint, at, turn);
    return this.add(softBox(w, h, d, Math.min(round, small / 2.2)), tint, at, turn);
  }

  /** A round bar between two points. */
  bar(a: V, b: V, r: number, tint: Tint, seg = 8): this {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p);
    const g = new THREE.CylinderGeometry(r, r, d.length(), r < 0.02 ? 3 : Math.max(4, Math.round(seg * (this.fine ? 0.75 : 0.6))), 1, r < 0.05);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const m = p.add(q).multiplyScalar(0.5);
    return this.add(g, tint, [m.x, m.y, m.z]);
  }

  /** A round disc or drum; `axis` is the way it faces. */
  drum(r: number, long: number, tint: Tint, at: V, axis: 'x' | 'y' | 'z' = 'x', r2 = r, seg = 18): this {
    const g = new THREE.CylinderGeometry(r, r2, long, this.seg(seg, r < 0.06 ? 5 : 8));
    if (axis === 'x') g.rotateZ(-Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    return this.add(g, tint, at);
  }

  ball(size: V, tint: Tint, at: V, turn?: V, seg = 16): this {
    const n = this.seg(seg, 6);
    return this.add(new THREE.SphereGeometry(0.5, n, Math.max(4, Math.round(n * 0.7))).scale(...size), tint, at, turn);
  }

  /** A ring standing upright, facing along x. */
  ring(r: number, thick: number, tint: Tint, at: V, seg = 26, wide = 1): this {
    return this.add(new THREE.TorusGeometry(r, thick, this.fine ? 6 : 5, this.seg(seg, 10)).rotateY(Math.PI / 2).scale(wide, 1, 1), tint, at);
  }

  /**
   * A side view (z, y) pulled out to a width, with cut edges. `arches` cut out the wheels along the
   * bottom edge, which runs from the first point to the second; `lean` narrows it towards the top.
   */
  side(pts: readonly (readonly [number, number])[], width: number, tint: Tint, o: { x?: number; bevel?: number; arches?: { z: number; y: number; r: number }[]; lean?: [from: number, to: number, by: number] } = {}): this {
    const s = new THREE.Shape(), b = o.bevel ?? 0.05;
    s.moveTo(pts[0][0], pts[0][1]);
    for (const a of o.arches ?? []) {
      const k = Math.asin((pts[0][1] - a.y) / a.r);
      s.lineTo(a.z - a.r * Math.cos(k), pts[0][1]);
      s.absarc(a.z, a.y, a.r, Math.PI - k, k, true);
    }
    pts.slice(1).forEach((p) => s.lineTo(p[0], p[1]));
    s.closePath();
    let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(s, { depth: width - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: this.fine ? 2 : 1, curveSegments: this.fine ? 7 : 5 });
    g.translate(0, 0, b - width / 2).rotateY(-Math.PI / 2);
    if (o.lean) {
      const p = g.attributes.position, [from, to, by] = o.lean;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - by * THREE.MathUtils.clamp((p.getY(i) - from) / (to - from), 0, 1)));
    }
    g.deleteAttribute('normal');
    g = toCreasedNormals(g, 0.75);
    return this.add(g, tint, [o.x ?? 0, 0, 0]);
  }

  /** The rim round a wheel opening. */
  flare(x: number, z: number, y: number, r: number, bottom: number, tint: number, wide = 0.09, thick = 0.07): this {
    const k = Math.asin((bottom - y) / r), s = new THREE.Shape();
    s.absarc(z, y, r + thick, k, Math.PI - k, false);
    s.absarc(z, y, r - 0.01, Math.PI - k, k, true);
    return this.add(new THREE.ExtrudeGeometry(s, { depth: wide, bevelEnabled: false, curveSegments: this.fine ? 7 : 5 }).translate(0, 0, -wide / 2).rotateY(-Math.PI / 2), tint, [x, 0, 0]);
  }

  /** A tyre with a deep rim, spokes and a hub, facing out from the middle (or back, on `z`). */
  wheel(x: number, y: number, z: number, r: number, w: number, o: { rim?: number; spokes?: number; hub?: number; axis?: 'x' | 'z' } = {}): this {
    const out = x < 0 ? -1 : 1, rim = o.rim ?? 0xaeb4bc, n = o.spokes ?? 6, c = r * 0.13, h = w / 2, s = this.seg(24, 12), turn = o.axis === 'z' ? -out * Math.PI / 2 : 0;
    const put = (g: THREE.BufferGeometry, tint: number, dx: number): void => {
      this.add(g.translate(dx, 0, 0).rotateY(turn), tint, [x, y, z]);
    };
    // Across the tyre: rim edge, shoulder, tread, shoulder, rim edge.
    const tyre = new THREE.LatheGeometry([[r * 0.62, -h * 0.8], [r - c, -h], [r, -h + c], [r, h - c], [r - c, h], [r * 0.62, h * 0.8]].map(([a, b]) => new THREE.Vector2(a, b)), s).rotateZ(-Math.PI / 2);
    tyre.deleteAttribute('normal');
    put(toCreasedNormals(tyre, 0.6), 0x1c1d21, 0);
    put(new THREE.CylinderGeometry(r * 0.63, r * 0.63, w * 0.5, s).rotateZ(-Math.PI / 2), 0x2a2d33, 0);
    put(new THREE.TorusGeometry(r * 0.6, r * 0.055, 4, s).rotateY(Math.PI / 2), rim, out * w * 0.38);
    for (let i = 0; i < n; i++) put(new THREE.BoxGeometry(0.03, r * 0.56, r * 0.16).translate(0, r * 0.31, 0).rotateX((i / n) * Math.PI * 2), rim, out * w * 0.32);
    put(new THREE.CylinderGeometry(r * 0.17, r * 0.17, w * 0.24, 8).rotateZ(-Math.PI / 2), o.hub ?? rim, out * w * 0.32);
    return this;
  }

  lamp(kind: Glow, w: number, h: number, d: number, at: V): this {
    return this.box(w, h, d, kind, at, undefined, 0.02);
  }
  round(kind: Glow, r: number, long: number, at: V, axis: 'x' | 'y' | 'z' = 'z'): this {
    return this.drum(r, long, kind, at, axis, r, 14);
  }

  /** Writing (or anything drawn) on a flat patch, on the colour it stands on. `turn` 0 faces the front, a quarter turn the left. On the vehicle's own paint: `tint` 'paint' and a white `back` (dark words only). */
  sign(w: number, h: number, at: V, turn: V, back: number, draw: Draw, tint: Tint = 0xffffff): this {
    return this.patch(w, h, at, turn, this.room(w, h, back, draw), tint);
  }
  /** The same writing on both sides, `x` from the middle (`mid`). */
  signs(w: number, h: number, x: number, y: number, z: number, back: number, draw: Draw, tilt = 0, mid = 0, tint: Tint = 0xffffff): this {
    const uv = this.room(w, h, back, draw);
    return this.patch(w, h, [mid + x, y, z], [-tilt, Math.PI / 2, 0], uv, tint).patch(w, h, [mid - x, y, z], [-tilt, -Math.PI / 2, 0], uv, tint);
  }
  /** How many lines `words` drew, and how far apart they are on the picture. */
  choice = { count: 0, step: 0 };
  /** Writing with a choice: all of `draws` stand under each other on the picture; a vehicle shows one of them. */
  words(w: number, h: number, at: V, turn: V, back: number, draws: readonly Draw[]): this {
    const n = draws.length, [u0, v0, u1, v1] = this.room(w, h * n, back, (g, W, H) => draws.forEach((d, i) => { g.save(); g.translate(0, (H * i) / n); d(g, W, H / n); g.restore(); }));
    this.choice = { count: n, step: (v1 - v0) / n };
    return this.patch(w, h, at, turn, [u0, v1 - this.choice.step, u1, v1], 'words');
  }
  /** Room on the picture for a drawing `w` x `h` m: its corners there. */
  room(w: number, h: number, back: number, draw: Draw): [number, number, number, number] {
    const k = Math.min(this.sharp, (this.sheet.w - GAP * 2 - 1) / w);
    return this.sheet.put(Math.max(16, Math.round(w * k)), Math.max(12, Math.round(h * k)), back, draw);
  }
  private patch(w: number, h: number, at: V, turn: V, [u0, v0, u1, v1]: readonly number[], tint: Tint): this {
    // A finger's width in front, so it never flickers through what it stands on.
    const g = new THREE.PlaneGeometry(w, h).translate(0, 0, 0.006).toNonIndexed(), uv = g.attributes.uv, out: number[] = [];
    for (let i = 0; i < uv.count; i++) out.push(uv.getX(i) > 0.5 ? u1 : u0, uv.getY(i) > 0.5 ? v1 : v0);
    return this.add(g, tint, at, turn, out);
  }

  /** What was added so far, piece by piece; take them before `body` and `panes`. */
  pieces(): { body: readonly THREE.BufferGeometry[]; panes: readonly THREE.BufferGeometry[] } {
    return { body: this.parts, panes: this.glass };
  }

  body(): THREE.BufferGeometry {
    return one(this.parts);
  }
  flash(): THREE.BufferGeometry | null {
    return this.lamps.length ? one(this.lamps) : null;
  }
  boards(): THREE.BufferGeometry | null {
    return this.lit.length ? one(this.lit) : null;
  }
  panes(): THREE.BufferGeometry | null {
    return this.glass.length ? one(this.glass) : null;
  }
}

function one(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list);
  if (!g) throw new Error('Could not put the shapes together');
  for (const q of list) q.dispose();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** A box with cut edges; each face keeps its own direction, so the light runs round the cuts. */
function softBox(w: number, h: number, d: number, c: number): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2], pos: number[] = [], nor: number[] = [], index: number[] = [], id = new Map<string, number>();
  /** The corner point (signs s) that belongs to the face across axis `k`. */
  const at = (s: readonly number[], k: number): number => {
    const key = `${s.join()}${k}`;
    let i = id.get(key);
    if (i === undefined) {
      id.set(key, (i = pos.length / 3));
      for (let a = 0; a < 3; a++) {
        pos.push(s[a] * (half[a] - (a === k ? 0 : c)));
        nor.push(a === k ? s[a] : 0);
      }
    }
    return i;
  };
  const face = (a: number, b: number, e: number, f?: number): void => {
    // Turned so that it looks outward: away from the middle.
    const p = (i: number): THREE.Vector3 => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), A = p(a), n = p(b).sub(A).cross(p(e).sub(A));
    const good = n.dot(A.add(p(b)).add(p(e))) > 0;
    index.push(...(good ? [a, b, e] : [a, e, b]));
    if (f !== undefined) index.push(...(good ? [a, e, f] : [a, f, e]));
  };
  for (let k = 0; k < 3; k++) for (const s of [1, -1]) {
    const u = (k + 1) % 3, v = (k + 2) % 3;
    const S = (a: number, b: number): number[] => { const q = [0, 0, 0]; q[k] = s; q[u] = a; q[v] = b; return q; };
    face(at(S(1, 1), k), at(S(-1, 1), k), at(S(-1, -1), k), at(S(1, -1), k));
    // The cut edge between this face and the next one round, along v.
    for (const t of [1, -1]) face(at(S(t, 1), k), at(S(t, -1), k), at(S(t, -1), u), at(S(t, 1), u));
  }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) face(at([x, y, z], 0), at([x, y, z], 1), at([x, y, z], 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(index);
  return g;
}

/** Bold words that fill the patch. */
export const text = (lines: string | string[], ink: string, o: { back?: string; edge?: string; round?: number; fill?: number } = {}): Draw => (g, w, h) => {
  const list = Array.isArray(lines) ? lines : [lines], line = h / list.length;
  if (o.back) { g.fillStyle = o.back; g.beginPath(); g.roundRect(0, 0, w, h, (o.round ?? 0.1) * h); g.fill(); }
  if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = h * 0.05; g.beginPath(); g.roundRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9, (o.round ?? 0.1) * h); g.stroke(); }
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  list.forEach((s, i) => {
    let px = line * (o.fill ?? 0.95);
    do g.font = `900 ${px}px "Arial Black", Arial, sans-serif`; while (g.measureText(s).width > w * 0.95 && (px -= 1) > 6);
    g.fillText(s, w / 2, line * (i + 0.54));
  });
};
/** Letters under each other. */
export const upright = (word: string, k = 0.92): Draw => (g, w, h) => {
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${w * k}px "Arial Black", Arial, sans-serif`;
  [...word].forEach((s, i) => g.fillText(s, w / 2, (h / word.length) * (i + 0.53)));
};
export const plate = (s: string): Draw => text(s, '#14171a', { back: '#f4f6f8', edge: '#1e2228', fill: 0.6 });
