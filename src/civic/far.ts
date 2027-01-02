import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CivicPlan } from './plans';

// The light shape a public building wears when it is far away (Bunny, 2027-01-02): its biggest walls
// and roofs as plain blocks, a row of windows as one strip, treetops and the yard wall. It is worked
// out from the full shape, so no building has to be drawn twice. At most FAR_MOST triangles.

export const FAR_MOST = 300;
/** Triangles for each kind of thing; what one does not use stays unused. */
const BLOCKS = 150, STRIPS = 40, CROWNS = 60, WALLS = 28, GATE = 22;
/** A plot with no building to speak of (the hospital's wall) spends what is left on its gates and trees. */
const WIDE_GATES = 120;
/** Blocks smaller than this (m² seen from a side or above) are left out. */
const SMALL = 5;

type V3 = [number, number, number];
interface Part { x: number; z: number; y0: number; y1: number; /** half sizes at the bottom, in the middle and at the top */ a: [number, number]; m: [number, number]; b: [number, number]; colour: V3; sides: 4 | 6; g: THREE.BufferGeometry | null; size: number }

/** How much of it catches the eye from afar (m²): its sides over the ground, more the higher it stands; the top of a thin slab hardly shows. */
function seen(hw: number, hd: number, y0: number, y1: number): number {
  const h = y1 - Math.max(y0, 0);
  return h <= 0 ? 0 : (Math.max(hw, hd) * h * 2 + Math.min(hw, hd) * h + (h > 0.6 ? hw * hd * 0.5 : 0)) * (1 + Math.max(0, y1) / 12);
}

/** Measures one piece: a block or something round, and how wide it is low, half way and on top. */
function measure(g: THREE.BufferGeometry): Part {
  const p = g.attributes.position, c = g.attributes.color, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], colour: V3 = [0, 0, 0];
  for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) {
    const v = p.getComponent(i, k);
    lo[k] = Math.min(lo[k], v);
    hi[k] = Math.max(hi[k], v);
    colour[k] += c.getComponent(i, k) / p.count;
  }
  const x = (lo[0] + hi[0]) / 2, z = (lo[2] + hi[2]) / 2, hw = (hi[0] - lo[0]) / 2, hd = (hi[2] - lo[2]) / 2, h = hi[1] - lo[1];
  const a: [number, number] = [0, 0], m: [number, number] = [0, 0], b: [number, number] = [0, 0];
  let corner = false;
  for (let i = 0; i < p.count; i++) {
    const dx = Math.abs(p.getX(i) - x), dz = Math.abs(p.getZ(i) - z), t = h ? (p.getY(i) - lo[1]) / h : 0, at = t < 0.15 ? a : t > 0.85 ? b : m;
    at[0] = Math.max(at[0], dx);
    at[1] = Math.max(at[1], dz);
    if (dx > hw * 0.86 && dz > hd * 0.86) corner = true;
  }
  return { x, z, y0: lo[1], y1: hi[1], a, m, b, colour, sides: corner ? 4 : 6, g: p.count <= 36 ? g : null, size: seen(hw, hd, lo[1], hi[1]) };
}

class Shape {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  /** The blocks in it, for what stands in front of what. */
  readonly parts: Part[] = [];
  get triangles(): number { return this.pos.length / 9; }
  tri(a: V3, b: V3, c: V3, colour: V3): void {
    this.pos.push(...a, ...b, ...c);
    this.col.push(...colour, ...colour, ...colour);
  }
  quad(a: V3, b: V3, c: V3, d: V3, colour: V3): void { this.tri(a, b, c, colour); this.tri(a, c, d, colour); }
  /** Both sides of an upright sheet from p to q. */
  sheet(p: readonly [number, number], q: readonly [number, number], y0: number, y1: number, colour: V3): void {
    const a: V3 = [p[0], y0, p[1]], b: V3 = [q[0], y0, q[1]], c: V3 = [q[0], y1, q[1]], d: V3 = [p[0], y1, p[1]];
    this.quad(a, b, c, d, colour);
    this.quad(b, a, d, c, colour);
  }
  /** As it is, without the faces that look down. */
  copy(g: THREE.BufferGeometry): void {
    const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
    for (let i = 0; i < p.count; i += 3) {
      if (n.getY(i) < -0.9) continue;
      for (let k = i; k < i + 3; k++) { this.pos.push(p.getX(k), p.getY(k), p.getZ(k)); this.col.push(c.getX(k), c.getY(k), c.getZ(k)); }
    }
  }
  /** Straight or sloping sides between two rings, and a lid. */
  block(q: Part): void {
    const ring = (y: number, [hx, hz]: readonly [number, number]): V3[] => Array.from({ length: q.sides }, (_, i): V3 => {
      const t = ((i + 0.5) / q.sides) * Math.PI * 2, s = q.sides === 4 ? Math.SQRT2 : 1;
      return [q.x + Math.sin(t) * hx * s, y, q.z + Math.cos(t) * hz * s];
    });
    const low = ring(q.y0, q.a), up = ring(q.y1, q.b), n = q.sides;
    for (let i = 0; i < n; i++) this.quad(low[i], low[(i + 1) % n], up[(i + 1) % n], up[i], q.colour);
    if (Math.max(...q.b) > 0.2) for (let i = 1; i < n - 1; i++) this.tri(up[0], up[i], up[i + 1], q.colour);
  }
  /** A treetop: five sides, widest in the middle. */
  crown(x: number, z: number, y0: number, y1: number, r: number, colour: V3): void {
    const at = (i: number): V3 => [x + Math.sin((i / 5) * Math.PI * 2) * r, y0 + (y1 - y0) * 0.45, z + Math.cos((i / 5) * Math.PI * 2) * r];
    for (let i = 0; i < 5; i++) { this.tri(at(i), at(i + 1), [x, y1, z], colour); this.tri(at(i + 1), at(i), [x, y0, z], colour); }
  }
  build(): THREE.BufferGeometry | null {
    if (!this.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }
}

const near = (a: number, b: number, by: number): boolean => Math.abs(a - b) < by;

/** The building's biggest blocks; rows of tiles on top of each other become one slope. */
function blocks(pieces: readonly THREE.BufferGeometry[], to: Shape, budget: number): V3 {
  const parts = pieces.map(measure), out: Part[] = [];
  for (const q of parts) {
    const under = out[out.length - 1];
    if (under && !under.g && !q.g && q.sides === 4 && under.sides === 4 && near(under.x, q.x, 0.2) && near(under.z, q.z, 0.2) && near(under.y1, q.y0, 0.2) && near(under.b[0], q.a[0], 0.5) && near(under.b[1], q.a[1], 0.5) && q.b[0] < q.a[0] - 0.05) {
      under.y1 = q.y1;
      under.b = q.b;
      under.size += q.size;
    } else out.push(q);
  }
  out.sort((a, b) => b.size - a.size);
  const most = to.triangles + budget;
  for (const q of out) {
    if (q.size < SMALL) break;
    const cost = q.g ? q.g.attributes.position.count / 3 : q.sides * 3 - 2;
    if (to.triangles + cost > most) continue;
    to.parts.push(q);
    if (q.g) to.copy(q.g);
    else to.block(q);
  }
  return out[0]?.colour ?? [1, 1, 1];
}

/** Where a row of windows shows on the street side: on its own wall, or on a gallery up to 4 m before it; null when something hides it. */
function streetSide(x: number, y: number, z: number, parts: readonly Part[]): number | null {
  let at = z, most = z;
  for (const q of parts) {
    const front = q.z + Math.max(q.a[1], q.m[1], q.b[1]);
    if (Math.abs(x - q.x) > Math.max(q.a[0], q.m[0], q.b[0]) || y < q.y0 || y > q.y1 || front < z) continue;
    if (front < z + 4) at = Math.max(at, front + 0.06);
    most = Math.max(most, front);
  }
  return most > at ? null : at;
}

/** Windows in a row on one wall become one strip, as much lower as there is wall between them. The street side comes first. */
function strips(panes: readonly THREE.BufferGeometry[], to: Shape, parts: readonly Part[]): void {
  const rows = new Map<string, { across: boolean; at: number; y: number; h: number; from: number; to: number; wide: number }[]>();
  for (const g of panes) {
    const q = measure(g), w = Math.max(q.a[0], q.m[0], q.b[0]) * 2, d = Math.max(q.a[1], q.m[1], q.b[1]) * 2, across = w > d, mid = across ? q.x : q.z, at = across ? q.z : q.x, y = (q.y0 + q.y1) / 2, l = Math.max(w, d);
    const key = `${across} ${Math.round(at / 0.4)} ${Math.round(y / 0.8)}`, row = rows.get(key) ?? [];
    rows.set(key, row);
    const hit = row.find((r) => mid > r.from - 6 && mid < r.to + 6);
    if (hit) Object.assign(hit, { from: Math.min(hit.from, mid - l / 2), to: Math.max(hit.to, mid + l / 2), wide: hit.wide + l, h: Math.max(hit.h, q.y1 - q.y0) });
    else row.push({ across, at, y, h: q.y1 - q.y0, from: mid - l / 2, to: mid + l / 2, wide: l });
  }
  const most = to.triangles + STRIPS, white: V3 = [1, 1, 1];
  const all = [...rows.values()].flat().map((r) => {
    const street = r.across ? streetSide((r.from + r.to) / 2, r.y, r.at, parts) : null;
    return { ...r, street, worth: r.wide * r.h * (street === null ? 1 : 4) };
  });
  for (const r of all.sort((a, b) => b.worth - a.worth)) {
    if (to.triangles + (r.street === null ? 4 : 2) > most) break;
    const h = (r.h * Math.min(1, r.wide / (r.to - r.from))) / 2;
    if (r.street !== null) to.quad([r.from, r.y - h, r.street], [r.to, r.y - h, r.street], [r.to, r.y + h, r.street], [r.from, r.y + h, r.street], white);
    else if (r.across) to.sheet([r.from, r.at], [r.to, r.at], r.y - h, r.y + h, white);
    else to.sheet([r.at, r.from], [r.at, r.to], r.y - h, r.y + h, white);
  }
}

/** Treetops: the leaves that touch each other are one. */
function crowns(pieces: readonly THREE.BufferGeometry[], to: Shape, budget: number): void {
  const list: { x: number; z: number; r: number; y0: number; y1: number; colour: V3 }[] = [];
  for (const g of pieces) {
    if (g.attributes.position.count <= 36) continue;
    const q = measure(g), r = Math.max(...q.m, ...q.a, ...q.b);
    if (r < 0.9 || q.y0 < 2 || q.colour[1] < q.colour[0]) continue;
    const hit = list.find((t) => Math.hypot(t.x - q.x, t.z - q.z) < (t.r + r) * 0.8);
    if (!hit) { list.push({ x: q.x, z: q.z, r, y0: q.y0, y1: q.y1, colour: q.colour }); continue; }
    hit.r = Math.max(hit.r, Math.hypot(hit.x - q.x, hit.z - q.z) + r * 0.7);
    hit.y0 = Math.min(hit.y0, q.y0);
    hit.y1 = Math.max(hit.y1, q.y1);
  }
  list.sort((a, b) => b.r - a.r).slice(0, budget / 10).forEach((t) => to.crown(t.x, t.z, t.y0, t.y1, t.r, t.colour));
}

/** The wall round the yard, in pieces short enough to follow the ground. */
function yardWall(solids: CivicPlan['solids'], colour: V3, to: Shape): void {
  const runs = solids.filter((s) => s.pts.length === 2 && s.h >= 1.4 && s.h < 3).map((s) => ({ s, l: Math.hypot(s.pts[1][0] - s.pts[0][0], s.pts[1][1] - s.pts[0][1]) })).filter((r) => r.l > 8).sort((a, b) => b.l - a.l).slice(0, WALLS / 4);
  const most = to.triangles + WALLS, all = runs.reduce((n, r) => n + r.l, 0);
  for (const { s, l } of runs) {
    const [p, q] = s.pts, n = Math.max(1, Math.floor((l / all) * (WALLS / 4)));
    const at = (i: number): [number, number] => [p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n];
    for (let i = 0; i < n && to.triangles < most; i++) to.sheet(at(i), at(i + 1), -0.4, s.h * 0.75, colour);
  }
}

export interface FarShape { /** stands level */ house: THREE.BufferGeometry; panes: THREE.BufferGeometry | null; /** follows the ground */ yard: THREE.BufferGeometry | null }

/** Call it before the plan's shapes are put together. */
export function farShape(plan: CivicPlan): FarShape {
  const house = new Shape(), panes = new Shape(), yard = new Shape(), own = plan.house.pieces(), wall = blocks(own.body, house, BLOCKS);
  strips(own.panes, panes, house.parts);
  const open = own.body.length < 12;
  crowns(plan.yard.pieces().body, yard, open ? CROWNS * 2 : CROWNS);
  yardWall(plan.solids, wall, yard);
  // The beam over the gate with its piers, and the like: high things in the yard that are not trees.
  blocks(plan.yard.pieces().body.filter((g) => { const b = (g.computeBoundingBox(), g.boundingBox!); return b.max.y > 3.5 && b.max.y < 9 && g.attributes.position.count <= 36 && b.max.x - b.min.x < 30; }), yard, open ? WIDE_GATES : GATE);
  return { house: house.build()!, panes: panes.build(), yard: yard.build() };
}

/** One shape for drawing. */
export function together(list: readonly (THREE.BufferGeometry | null)[]): THREE.BufferGeometry | null {
  const g = list.filter((q) => q !== null);
  if (g.length < 2) return g[0] ?? null;
  const all = mergeGeometries(g);
  if (!all) throw new Error('Could not put the far shape together');
  return all;
}
