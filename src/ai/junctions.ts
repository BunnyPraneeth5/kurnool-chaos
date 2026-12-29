import type { MapData, Pt } from '../map/types';
import { inRajViharIsland } from '../map/landmarkModels';
import { RoadGraph, type Arc } from './graph';

// Controlled junctions (task H.6): traffic lights at the busiest junctions (4+ ways, 3+ of
// them trunk, primary or secondary, two of them trunk or primary, and at least 450 m from the
// next lit junction; Bunny asked for fewer lights on 2026-12-04, 84 were too many) and a
// traffic policeman at Raj Vihar and C-Camp.
// Found from the road graph, so every screen has the same ones; the light cycle runs from
// the clock, so friends see (about) the same colours.

const MAJOR = /^(trunk|primary|secondary)(_link)?$/;
const MERGE_M = 25; // junction nodes this close are one junction (dual carriageways, small circles)
const POLICE_AT = ['rajvihar', 'ccamp'];
const POLICE_RANGE = 90; // m from the landmark pin
const SPACING_M = 450; // lit junctions at least this far apart (the busiest one wins)

/** Seconds: green, amber, all red, for each of the two directions in turn. */
export const GREEN_S = 12;
export const AMBER_S = 3;
export const ALL_RED_S = 2;
export const CYCLE_S = 2 * (GREEN_S + AMBER_S + ALL_RED_S);

export type Light = 'green' | 'amber' | 'red';

export interface Approach {
  /** the arc that arrives at the junction */
  edge: number;
  from: number;
  /** on the traffic lane, before the zebra crossing: where vehicles stop */
  stop: Pt;
  /** metres from there to the end of the lane */
  back: number;
  /** heading of traffic arriving here, forward = (sin, cos) */
  heading: number;
  /** half width of the road */
  hw: number;
  /** 0 or 1: approaches in the same group (opposite each other) get green together */
  group: 0 | 1;
  /** signal pole beside the road */
  pole: Pt;
}

/** A zebra crossing over a whole road, both ways: from the kerb on the left (`from`) to the far kerb. */
export interface Zebra {
  from: Pt;
  to: Pt;
  /** heading of the traffic that stops at it */
  heading: number;
  /** the roads it is painted on: a point on each, level with the stop line; `bar` = with a stop line */
  on: { road: number; at: Pt; bar: boolean }[];
}

/** The zebra lies this far beyond the stop line, in metres. */
export const ZEBRA = { start: 0.9, end: 3.9 };
const CORNER_ROOM = 2.5; // m between a side road's edge and the zebra
const MAX_BACK = 30;

export interface Junction {
  id: number;
  x: number;
  z: number;
  nodes: Set<number>;
  approaches: Approach[];
  zebras: Zebra[];
  /** a traffic policeman instead of lights */
  police: boolean;
  /** seconds added to the clock so neighbouring junctions are not in step */
  offset: number;
}

export function lightFor(j: Junction, group: 0 | 1, nowMs: number): Light {
  let t = (nowMs / 1000 + j.offset) % CYCLE_S;
  if (group === 1) t = (t + CYCLE_S / 2) % CYCLE_S;
  if (t < GREEN_S) return 'green';
  if (t < GREEN_S + AMBER_S) return 'amber';
  return 'red';
}

function angDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Nearest point of a piece of road, its direction, and whether we are beside it (not past its end). */
function nearestOn(a: Pt, b: Pt, x: number, z: number): { x: number; z: number; d: number; dx: number; dz: number; beside: boolean } {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
  const raw = (x - a[0]) * dx + (z - a[1]) * dz;
  const t = Math.max(0, Math.min(l, raw));
  const px = a[0] + dx * t, pz = a[1] + dz * t;
  return { x: px, z: pz, d: Math.hypot(x - px, z - pz), dx, dz, beside: raw > -0.5 && raw < l + 0.5 };
}

/** Is a point on a zebra (or within `room` metres before or after it)? */
export function onZebra(z: Zebra, x: number, zz: number, room: number): boolean {
  const dx = z.to[0] - z.from[0], dz = z.to[1] - z.from[1];
  const l = Math.hypot(dx, dz) || 1;
  const across = ((x - z.from[0]) * dx + (zz - z.from[1]) * dz) / l;
  const along = ((x - z.from[0]) * dz - (zz - z.from[1]) * dx) / l;
  return across > -1 && across < l + 1 && Math.abs(along) < (ZEBRA.end - ZEBRA.start) / 2 + room;
}

export class Junctions {
  readonly list: Junction[] = [];
  /** `${edge}:${from}` of an arriving arc -> its junction and approach */
  private readonly byArc = new Map<string, { j: Junction; a: Approach }>();

  constructor(map: MapData, graph: RoadGraph) {
    const { nodes, edges } = map.graph;
    const roadOk = (r: number): boolean => {
      const road = map.roads[r];
      return road.id !== -1 && !road.bridge && !road.lift;
    };
    // Candidate nodes: 3+ road ends, at least one major road.
    const deg = new Map<number, { n: number; major: boolean }>();
    edges.forEach((e) => {
      if (!roadOk(e.road)) return;
      const major = MAJOR.test(map.roads[e.road].kind);
      for (const n of [e.a, e.b]) {
        const d = deg.get(n) ?? { n: 0, major: false };
        d.n++;
        d.major ||= major;
        deg.set(n, d);
      }
    });
    const cand = [...deg.entries()].filter(([, d]) => d.n >= 3 && d.major).map(([n]) => n);
    // Merge nearby candidates.
    const groupOf = new Map<number, number>();
    const groups: number[][] = [];
    for (const n of cand) {
      if (groupOf.has(n)) continue;
      const g: number[] = [n];
      groupOf.set(n, groups.length);
      for (let i = 0; i < g.length; i++) {
        const [x, z] = nodes[g[i]];
        for (const m of cand) {
          if (groupOf.has(m)) continue;
          if (Math.hypot(nodes[m][0] - x, nodes[m][1] - z) < MERGE_M) {
            groupOf.set(m, groups.length);
            g.push(m);
          }
        }
      }
      groups.push(g);
    }
    const policeSpots = POLICE_AT.map((id) => map.landmarks.find((l) => l.id === id)).filter((l): l is NonNullable<typeof l> => !!l);

    // Lights only make sense where traffic can really cross: the nodes of a junction must be joined
    // by road. Two side streets on opposite sides of an unbroken divider are two separate corners.
    const joined = (g: number[]): number[][] => {
      const left = new Set(g);
      const parts: number[][] = [];
      for (const n of g) {
        if (!left.delete(n)) continue;
        const part = [n];
        for (let i = 0; i < part.length; i++) for (const out of graph.out[part[i]]) if (left.delete(out.to)) part.push(out.to);
        parts.push(part);
      }
      return parts;
    };
    const found: { j: Junction; score: number }[] = [];
    for (const g of groups.flatMap(joined)) {
      const set = new Set(g);
      // Roads leading in from outside the junction.
      const arrive: Arc[] = [];
      const external = new Set<number>();
      const majorEdges = new Set<number>();
      let bigArms = 0;
      for (const n of g) {
        for (const out of graph.out[n]) {
          if (set.has(out.to) || !roadOk(out.road)) continue;
          external.add(out.edge);
          const kind = map.roads[out.road].kind;
          if (MAJOR.test(kind)) majorEdges.add(out.edge);
          if (/^(trunk|primary)/.test(kind)) bigArms++;
          // The reverse arc arrives here; keep it if traffic may drive that way.
          const back = graph.out[out.to].find((a) => a.edge === out.edge && a.to === n);
          if (back && back.legal && graph.length(back.edge) > 20) arrive.push(back);
        }
      }
      // Busy junctions only: 4+ ways, 3+ of them main roads, two trunk or primary.
      if (external.size < 4 || majorEdges.size < 3 || bigArms < 2 || arrive.length < 3) continue;
      const x = g.reduce((s, n) => s + nodes[n][0], 0) / g.length;
      const z = g.reduce((s, n) => s + nodes[n][1], 0) / g.length;
      const j: Junction = { id: 0, x, z, nodes: set, approaches: [], zebras: [], police: false, offset: 0 };
      // Approaches, grouped by direction: opposite ways share a group.
      arrive.sort((p, q) => map.roads[q.road].width - map.roads[p.road].width);
      let axis = 0;
      arrive.forEach((arc, i) => {
        const lane = graph.lane(arc);
        if (lane.length < 2) return;
        const { back, a, b } = this.stopLine(map, graph, arc, lane);
        const heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
        if (i === 0) axis = heading;
        const group: 0 | 1 = Math.abs(angDiff(2 * heading, 2 * axis)) < Math.PI / 2 ? 0 : 1;
        const road = map.roads[arc.road];
        const hw = road.width / 2;
        // Pole on the left verge (left of forward (sin h, cos h) is (cos h, -sin h)).
        const off = road.width * (road.oneway ? 0.15 : 0.25);
        const out = hw - off + 0.95; // on the footpath, just behind the kerb
        const pole: Pt = [b[0] + Math.cos(heading) * out, b[1] - Math.sin(heading) * out];
        const ap: Approach = { edge: arc.edge, from: arc.from, stop: b, back, heading, hw, group, pole };
        j.approaches.push(ap);
        if (road.width >= 5.5 && !road.roundabout) j.zebras.push(this.zebra(map, graph, arc.road, b, heading, hw, off));
      });
      if (!j.approaches.some((p) => p.group === 0) || !j.approaches.some((p) => p.group === 1)) continue; // nobody crosses anybody
      // Everyone comes from about the same way: a lane that joins a highway, not a junction.
      if (!j.approaches.some((p) => j.approaches.some((q) => Math.cos(p.heading - q.heading) < -0.4))) continue;
      const nearPin = policeSpots.some((l) => Math.hypot(l.x - x, l.z - z) < POLICE_RANGE);
      found.push({ j, score: (nearPin ? 1000 : 0) + majorEdges.size * 10 + bigArms * 3 + j.approaches.length });
    }
    // Keep the busiest, then drop any within SPACING_M of one already kept.
    found.sort((p, q) => q.score - p.score);
    for (const { j } of found) {
      if (this.list.some((k) => Math.hypot(k.x - j.x, k.z - j.z) < SPACING_M)) continue;
      this.list.push(j);
    }
    // Same order on every screen: west to east, then by z.
    this.list.sort((p, q) => p.x - q.x || p.z - q.z);
    this.list.forEach((j, i) => {
      j.id = i;
      j.offset = (i * 7.3) % CYCLE_S;
      for (const ap of j.approaches) this.byArc.set(`${ap.edge}:${ap.from}`, { j, a: ap });
    });
    // Traffic police at the named junctions (the controlled junction nearest each pin).
    for (const l of policeSpots) {
      let best: Junction | null = null;
      let bd = POLICE_RANGE;
      for (const j of this.list) {
        const d = Math.hypot(j.x - l.x, j.z - l.z);
        if (d < bd) {
          bd = d;
          best = j;
        }
      }
      if (best) best.police = true;
    }
  }

  /** Where to stop: back from the end of the lane until the zebra is clear of every other road and the rounded corner. */
  private stopLine(map: MapData, graph: RoadGraph, arc: Arc, lane: Pt[]): { back: number; a: Pt; b: Pt } {
    const road = map.roads[arc.road];
    const hw = road.width / 2;
    const off = road.width * (road.oneway ? 0.15 : 0.25);
    let L = 0;
    for (let i = 1; i < lane.length; i++) L += Math.hypot(lane[i][0] - lane[i - 1][0], lane[i][1] - lane[i - 1][1]);
    const at = (back: number): { a: Pt; b: Pt } => {
      for (let i = lane.length - 1; ; i--) {
        const p = lane[i - 1], q = lane[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (back < l || i === 1) return { a: p, b: [q[0] + ((p[0] - q[0]) * back) / (l || 1), q[1] + ((p[1] - q[1]) * back) / (l || 1)] };
        back -= l;
      }
    };
    const most = Math.min(MAX_BACK, L * 0.6);
    let clear = 0;
    for (let s = 0; s <= most; s += 0.5) {
      const { a, b } = at(s);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
      // Left of forward (ux, uz) is (uz, -ux): from the left kerb to the right one.
      const busy = [hw - off + 0.5, 0, -hw - off - 0.5].some((t) => this.otherRoad(map, graph, arc.road, b[0] + uz * t, b[1] - ux * t, ux, uz));
      if (busy) clear = s + 0.5;
    }
    const back = Math.min(most, clear + CORNER_ROOM + ZEBRA.end);
    return { back, ...at(back) };
  }

  /** Is (x, z) on a road that is not `mine`, nor the other way of the same divided road? */
  private otherRoad(map: MapData, graph: RoadGraph, mine: number, x: number, z: number, ux: number, uz: number): boolean {
    for (const ei of graph.edgesNear(x, z, 12)) {
      const e = map.graph.edges[ei];
      const road = map.roads[e.road];
      if (e.road === mine || road.bridge) continue;
      for (let i = e.i0 + 1; i <= e.i1; i++) {
        const hit = nearestOn(road.pts[i - 1], road.pts[i], x, z);
        if (hit.d < road.width / 2 && !(road.oneway && map.roads[mine].oneway && hit.dx * ux + hit.dz * uz < -0.8)) return true;
      }
    }
    return false;
  }

  /** The zebra in front of a stop line, on over the divider to the far kerb. */
  private zebra(map: MapData, graph: RoadGraph, road: number, stop: Pt, heading: number, hw: number, off: number): Zebra {
    const ux = Math.sin(heading), uz = Math.cos(heading);
    const mid = (ZEBRA.start + ZEBRA.end) / 2;
    const side = (t: number): Pt => [stop[0] + ux * mid + uz * t, stop[1] + uz * mid - ux * t]; // t to the left
    const on: Zebra['on'] = [{ road, at: stop, bar: true }];
    let right = -hw - off;
    if (map.roads[road].oneway) {
      const [x, z] = side(right - 2);
      let best = null as { road: number; at: Pt; far: number } | null;
      for (const ei of graph.edgesNear(x, z, 14)) {
        const e = map.graph.edges[ei];
        const other = map.roads[e.road];
        if (!other.oneway || e.road === road || other.roundabout || other.bridge) continue;
        for (let i = e.i0 + 1; i <= e.i1; i++) {
          const hit = nearestOn(other.pts[i - 1], other.pts[i], x, z);
          if (hit.dx * ux + hit.dz * uz > -0.8 || !hit.beside) continue;
          const t = (hit.x - stop[0]) * uz - (hit.z - stop[1]) * ux; // to the left
          const gap = right - (t + other.width / 2);
          if (gap < -1 || gap > 8 || (best && t - other.width / 2 < best.far)) continue;
          best = { road: e.road, at: [stop[0] + uz * t, stop[1] - ux * t], far: t - other.width / 2 };
        }
      }
      if (best) {
        on.push({ road: best.road, at: best.at, bar: false });
        right = best.far;
      }
    }
    return { from: side(hw - off), to: side(right), heading, on };
  }

  /** The junction and approach an arc arrives at, if it is controlled. */
  approachOf(arc: Arc): { j: Junction; a: Approach } | null {
    return this.byArc.get(`${arc.edge}:${arc.from}`) ?? null;
  }

  /** Junctions within `r` metres. */
  near(x: number, z: number, r: number): Junction[] {
    return this.list.filter((j) => Math.abs(j.x - x) < r && Math.abs(j.z - z) < r);
  }
}

const cache = new WeakMap<MapData, Junctions>();

/** The junctions of a map (built once; the collision world and the game share them). */
export function junctionsOf(map: MapData, graph?: RoadGraph): Junctions {
  let j = cache.get(map);
  if (!j) cache.set(map, (j = new Junctions(map, graph ?? new RoadGraph(map))));
  return j;
}

/** Solid parts: signal poles (0.3 m) and the traffic policeman's stand (1.3 m). */
export function junctionWalls(map: MapData): Pt[][] {
  const out: Pt[][] = [];
  const square = (x: number, z: number, r: number): Pt[] => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r], [x - r, z - r]];
  for (const j of junctionsOf(map).list) {
    if (j.police) {
      const ring: Pt[] = [];
      for (let k = 0; k <= 8; k++) ring.push([j.x + Math.sin((k / 8) * Math.PI * 2) * 1.3, j.z + Math.cos((k / 8) * Math.PI * 2) * 1.3]);
      out.push(ring);
      if (!inRajViharIsland(map, j.x, j.z)) continue;
    }
    for (const a of j.approaches) out.push(square(a.pole[0], a.pole[1], 0.15));
  }
  return out;
}
