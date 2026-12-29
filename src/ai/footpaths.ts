import type { Pt, Road } from '../map/types';
import type { Arc, RoadGraph } from './graph';
import type { Bumper } from '../vehicles/hull';

// Where people walk (task F.1): the strip beside each road that no road covers, how one strip
// leads to the next at a junction, when it is safe to cross, and which way to run when scared.

const EDGE_GAP = 1.2; // m from the road edge to the walking line
const STEP = 2; // m between points of a walking line
const MIN_RUN = 6; // m, shorter strips are skipped
const ROAD_MARGIN = 0.3; // m, half a person
const MAX_CORNER = 14; // m, longest walk round a corner
const MAX_CROSS = 34; // m, longest walk over a road
const MAX_KERB = 18; // m, a strip end this far from its junction is not at the junction: no crossing from it
const DIVIDER_REACH = 18; // m beyond a strip to look for the other carriageway of a divided road
const WAY_STEP = 0.5; // m between looks along a walk
const WAY_MARGIN = 0.2; // m, a walk that clips a road's edge counts as over the road

/** A clear strip beside an edge, in the edge's own a -> b direction. */
export interface Foot {
  edge: number;
  /** +1 left of a -> b, -1 right */
  side: number;
  pts: Pt[];
  /** it is the strip nearest the edge's a / b end */
  atA: boolean;
  atB: boolean;
}

/** A way on from the end of a strip. */
export interface Link {
  foot: Foot;
  /** index in foot.pts to walk to, then on in direction `dir` */
  i: number;
  dir: 1 | -1;
  /** it goes over a road, so wait until that is safe */
  road: boolean;
}

export interface Mover {
  b: Bumper;
  speed: number;
}

/** F.1: the crossing rule. Nothing moving may reach the line from -> to in the seconds it takes to walk it. */
export function crossingSafe(from: Pt, to: Pt, seconds: number, vehicles: readonly Mover[]): boolean {
  const dx = to[0] - from[0], dz = to[1] - from[1];
  const l2 = dx * dx + dz * dz || 1;
  for (const { b, speed } of vehicles) {
    const t = Math.max(0, Math.min(1, ((b.x - from[0]) * dx + (b.z - from[1]) * dz) / l2));
    const tx = from[0] + t * dx - b.x, tz = from[1] + t * dz - b.z;
    const d = Math.hypot(tx, tz);
    const v = Math.abs(speed);
    if (v < 1.5) {
      if (d < 3) return false; // standing on the crossing
      continue;
    }
    if (d < 10) return false;
    const towards = ((tx * Math.sin(b.a) + tz * Math.cos(b.a)) / d) * Math.sign(speed);
    if (v > 8 && d < 25 && towards > -0.3) return false; // fast and near: it may turn this way
    if (towards > 0.3 && d < 6 + v * (seconds + 1)) return false;
  }
  return true;
}

/** F.1: the way to run from danger: as near (dx, dz) as possible without entering a road; out of it by the shortest way if in one. */
export function awayFromRoad(x: number, z: number, dx: number, dz: number, onRoad: (x: number, z: number) => boolean): Pt | null {
  const start = Math.atan2(dx, dz);
  const inRoad = onRoad(x, z);
  let best: Pt | null = null;
  let top = -Infinity;
  for (let k = 0; k < 12; k++) {
    const h = start + (k * Math.PI) / 6;
    const sx = Math.sin(h), cz = Math.cos(h);
    let score = Math.cos(h - start);
    let road = 0;
    for (const m of [1, 3, 5.5, 8]) if (onRoad(x + sx * m, z + cz * m)) road++;
    // From the footpath only ways that stay off the road for the first 3 m count.
    if (!inRoad && (onRoad(x + sx, z + cz) || onRoad(x + sx * 3, z + cz * 3))) continue;
    score -= road * 2;
    if (score > top) {
      top = score;
      best = [sx, cz];
    }
  }
  return best;
}

export class Footpaths {
  private readonly cache = new Map<number, Foot[]>();

  constructor(
    private readonly graph: RoadGraph,
    /** pushes a person out of walls and buildings */
    private readonly push: (x: number, z: number) => { x: number; z: number },
  ) {}

  onRoad = (x: number, z: number): boolean => this.graph.roadAt(x, z, 0) !== null;

  /** People walk along roads like this (no highways, bridges, flyovers or narrow lanes). */
  walkable(edge: number): boolean {
    const r = this.graph.map.roads[this.graph.map.graph.edges[edge].road];
    return r.id !== -1 && !r.lift && !r.bridge && r.width >= 5 && !/^trunk/.test(r.kind);
  }

  /** The clear strips on one side of an edge (worked out on first use). */
  feet(edge: number, side: number): Foot[] {
    const k = edge * 2 + (side > 0 ? 1 : 0);
    let list = this.cache.get(k);
    if (!list) this.cache.set(k, (list = this.build(edge, side)));
    return list;
  }

  private build(edge: number, side: number): Foot[] {
    const e = this.graph.map.graph.edges[edge];
    const road = this.graph.map.roads[e.road];
    const pts = road.pts.slice(e.i0, e.i1 + 1);
    const off = (road.width / 2 + EDGE_GAP) * side;
    const out: Foot[] = [];
    let run: Pt[] = [];
    const close = (): void => {
      if ((run.length - 1) * STEP >= MIN_RUN) out.push({ edge, side, pts: run, atA: false, atB: false });
      run = [];
    };
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1];
      const dx = pts[k][0] - ax, dz = pts[k][1] - az;
      const l = Math.hypot(dx, dz);
      if (l < 1e-6) continue;
      const n = Math.max(1, Math.round(l / STEP));
      for (let i = k === 1 ? 0 : 1; i <= n; i++) {
        // Left of forward (ux, uz) is (uz, -ux).
        const r = this.push(ax + (dx * i) / n + (dz / l) * off, az + (dz * i) / n - (dx / l) * off);
        const last = run[run.length - 1];
        if (this.graph.roadAt(r.x, r.z, ROAD_MARGIN) || this.onDivider(r.x, r.z, side, e.road, pts)) {
          close();
          continue;
        }
        if (last && (Math.hypot(r.x - last[0], r.z - last[1]) > STEP * 2.5 || this.graph.roadAt((r.x + last[0]) / 2, (r.z + last[1]) / 2))) close();
        run.push([r.x, r.z]);
      }
    }
    close();
    if (out.length) {
      out[0].atA = true;
      out[out.length - 1].atB = true;
    }
    return out;
  }

  /**
   * Is a strip point on the median of a divided road? Divided main roads are mapped as two
   * one-way carriageways side by side, so the strip on the inner side of each one lies between
   * them. If a one-way road runs the other way, close and parallel, on this side of the point,
   * it is the other carriageway and nobody walks here. `mine` is our edge's shape.
   */
  private onDivider(x: number, z: number, side: number, roadIndex: number, mine: Pt[]): boolean {
    if (!this.graph.map.roads[roadIndex].oneway) return false;
    // The way our road runs at the point nearest this one (at a bend, not the segment the point came from).
    let fx = 0, fz = 0, best = Infinity;
    for (let k = 1; k < mine.length; k++) {
      const dx = mine[k][0] - mine[k - 1][0], dz = mine[k][1] - mine[k - 1][1];
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((x - mine[k - 1][0]) * dx + (z - mine[k - 1][1]) * dz) / l2));
      const d = Math.hypot(mine[k - 1][0] + t * dx - x, mine[k - 1][1] + t * dz - z);
      if (d < best) {
        best = d;
        fx = dx / Math.sqrt(l2);
        fz = dz / Math.sqrt(l2);
      }
    }
    const nx = fz * side, nz = -fx * side; // out, away from our road
    for (const ei of this.graph.edgesNear(x, z, DIVIDER_REACH)) {
      const oe = this.graph.map.graph.edges[ei];
      const other = this.graph.map.roads[oe.road];
      if (oe.road === roadIndex || !other.oneway || other.lift || other.bridge) continue;
      const pts = other.pts;
      for (let k = oe.i0 + 1; k <= oe.i1; k++) {
        const dx = pts[k][0] - pts[k - 1][0], dz = pts[k][1] - pts[k - 1][1];
        const l2 = dx * dx + dz * dz;
        if (l2 < 1e-6) continue;
        const raw = ((x - pts[k - 1][0]) * dx + (z - pts[k - 1][1]) * dz) / l2;
        if ((k === oe.i0 + 1 && raw <= 0) || (k === oe.i1 && raw >= 1)) continue; // beside its end, a junction, not a median
        const t = Math.max(0, Math.min(1, raw)); // a bend counts too
        const cx = pts[k - 1][0] + t * dx - x, cz = pts[k - 1][1] + t * dz - z;
        if (Math.hypot(cx, cz) > DIVIDER_REACH || cx * nx + cz * nz <= 0) continue;
        const l = Math.sqrt(l2);
        if ((dx * fx + dz * fz) / l < -0.85) return true;
      }
    }
    return false;
  }

  /** Ways on from the end of a strip: round the corner, straight over the side road, or over this road. */
  links(foot: Foot, dir: 1 | -1): Link[] {
    if (!(dir > 0 ? foot.atB : foot.atA)) return [];
    const e = this.graph.map.graph.edges[foot.edge];
    const node = dir > 0 ? e.b : e.a;
    const arms = this.graph.out[node].map((arc) => ({ arc, h: this.heading(arc) })).sort((p, q) => p.h - q.h);
    const me = arms.findIndex((a) => a.arc.edge === foot.edge);
    const n = arms.length;
    // Our side seen from the junction, looking out along this road: +1 left (headings go up that way).
    const q = dir > 0 ? -foot.side : foot.side;
    const from = foot.pts[dir > 0 ? foot.pts.length - 1 : 0];
    // A strip cut short by a wall or a divider may end far from the junction: no crossing there.
    const [jx, jz] = this.graph.map.graph.nodes[node];
    const junction = n >= 3 && Math.hypot(from[0] - jx, from[1] - jz) <= MAX_KERB;
    const out: Link[] = [];
    const add = (arc: Arc, crossing: boolean): void => {
      if (!this.walkable(arc.edge)) return;
      const fwd = this.graph.map.graph.edges[arc.edge].a === node;
      const list = this.feet(arc.edge, fwd ? -q : q);
      const to = fwd ? list[0] : list[list.length - 1];
      if (!to || to === foot) return;
      const i = fwd ? 0 : to.pts.length - 1;
      const way = this.way(from, to.pts[i]);
      if (!way.ok || (way.road && !junction) || way.len > (crossing || way.road ? MAX_CROSS : MAX_CORNER)) return;
      out.push({ foot: to, i, dir: fwd ? 1 : -1, road: way.road });
    };
    if (n > 1) add(arms[(me + q + n) % n].arc, false);
    if (n > 2) add(arms[(me + 2 * q + 2 * n) % n].arc, true);
    if (junction) add(arms[me].arc, true);
    return out;
  }

  /** A straight walk: its length, whether it goes over a road, and false if a wall or highway is in it. */
  private way(a: Pt, b: Pt): { ok: boolean; road: boolean; len: number } {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let road = false;
    if (len > MAX_CROSS) return { ok: false, road, len };
    const n = Math.ceil(len / WAY_STEP);
    for (let i = 1; i < n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n;
      // Fine steps and a small margin: a corner cut that only nicks a road's edge is still on the road.
      const r: Road | null = this.graph.roadAt(x, z, WAY_MARGIN);
      if (r) {
        if (/^trunk/.test(r.kind) || r.id === -1) return { ok: false, road, len };
        road = true;
      }
      const c = this.push(x, z);
      if (Math.hypot(c.x - x, c.z - z) > 0.8) return { ok: false, road, len };
    }
    return { ok: true, road, len };
  }

  private heading(arc: Arc): number {
    const pts = this.graph.points(arc);
    // The first point at least 3 m out, so tiny kinks at the node do not matter.
    const p = pts.find((q) => Math.hypot(q[0] - pts[0][0], q[1] - pts[0][1]) >= 3) ?? pts[pts.length - 1];
    return Math.atan2(p[0] - pts[0][0], p[1] - pts[0][1]);
  }

  /** The closest strip to a spot, preferring one that needs no road crossed to reach it. */
  nearest(x: number, z: number, r = 25): { foot: Foot; i: number } | null {
    const start = this.onRoad(x, z);
    const all: { foot: Foot; i: number; d: number }[] = [];
    for (const e of this.graph.edgesNear(x, z, r)) {
      if (!this.walkable(e) || !this.close(e, x, z, r)) continue;
      for (const side of [1, -1]) {
        for (const foot of this.feet(e, side)) {
          let bi = 0, bd = Infinity;
          foot.pts.forEach((p, i) => {
            const d = Math.hypot(p[0] - x, p[1] - z);
            if (d < bd) {
              bd = d;
              bi = i;
            }
          });
          if (bd <= r) all.push({ foot, i: bi, d: bd });
        }
      }
    }
    all.sort((p, q) => p.d - q.d);
    if (start) return all[0] ?? null;
    // From off the road: never over one.
    return all.slice(0, 5).find((c) => {
      const w = this.way([x, z], c.foot.pts[c.i]);
      return !w.road && w.ok;
    }) ?? null;
  }

  /** Does an edge pass within r metres (plus its width) of a spot? */
  private close(edge: number, x: number, z: number, r: number): boolean {
    const e = this.graph.map.graph.edges[edge];
    const road = this.graph.map.roads[e.road];
    const reach = r + road.width / 2 + EDGE_GAP;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = e.i0; i <= e.i1; i++) {
      const [px, pz] = road.pts[i];
      x0 = Math.min(x0, px); x1 = Math.max(x1, px);
      z0 = Math.min(z0, pz); z1 = Math.max(z1, pz);
    }
    return x > x0 - reach && x < x1 + reach && z > z0 - reach && z < z1 + reach;
  }
}
