import type { Arc, EdgePoint, RoadGraph } from '../ai/graph';
import type { MapData, Pt } from '../map/types';
import { VEHICLES, VEHICLE_TYPES, type VehicleType } from '../vehicles/params';
import { ROUND_MINUTES, type GameMode, type ModeCtx, type RoundState, type Spot } from './types';

// Race (Bunny, 2026-12-11): one race mode; the player who proposes it picks where it starts
// and ends (any two landmarks). Two ways between them (Bunny, 2026-12-29): the main roads, or a
// long way round. A checkpoint stands just past every real turn, and on long straights.

/** Landmarks that cannot be a start or finish (the river pin sits next to the bridge). */
const SKIP = new Set(['river']);

export const RACE_WAYS = ['main', 'long'] as const;
export type RaceWay = (typeof RACE_WAYS)[number];
export const WAY_NAME: Record<RaceWay, string> = { main: 'Main road', long: 'Long way' };

export interface RacePick {
  from: string;
  to: string;
  way: RaceWay;
}

export const isRace = (id: string): boolean => id === 'race';

/** Landmarks a race can start or end at, in map order. */
export function raceSpots(map: MapData): { id: string; name: string; x: number; z: number }[] {
  return map.landmarks.filter((l) => !SKIP.has(l.id)).map((l) => ({ id: l.id, name: l.nameEn, x: l.x, z: l.z }));
}

/** How much longer a metre of each road kind counts, so races keep to the main roads. */
const KIND_COST: Record<string, number> = {
  trunk: 1, primary: 1, secondary: 1.05, tertiary: 1.2, unclassified: 1.8, residential: 3, service: 5, living_street: 5,
};
/** Against a one-way road: never worth it on a divided road, allowed where nothing else connects. */
const WRONG_WAY = 4;
/** A race's long way is this many times the main one, at least and at most. */
const LONG_MIN = 1.15;
const LONG_MAX = 2.6;
const USED_CELL = 60;

const lengthOf = (pts: readonly Pt[]): number => {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return d;
};

const U_TURN = 500; // m a turn back counts as, when choosing where to start and end
/** How many times the line comes back on itself within 25 m of road. */
function turnsBack(line: readonly Pt[]): number {
  const at: Pt[] = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1];
    const dx = line[i][0] - ax, dz = line[i][1] - az;
    const l = Math.hypot(dx, dz);
    for (let s = 0; s < l; s += 10) at.push([ax + (dx * s) / l, az + (dz * s) / l]);
  }
  let n = 0;
  for (let i = 5; i < at.length - 5; i++) {
    if (Math.hypot(at[i + 5][0] - at[i - 5][0], at[i + 5][1] - at[i - 5][1]) < 25) {
      n++;
      i += 10;
    }
  }
  return n;
}

/** Where a race can meet the road at a landmark: the nearest point, and the other side of a divided road. */
function roadPoints(graph: RoadGraph, x: number, z: number): EdgePoint[] {
  const near = graph.nearest(x, z, 300);
  if (!near) return [];
  const out = [near];
  for (const r of [18, 36]) {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const p = graph.nearest(near.x + Math.sin(a) * r, near.z + Math.cos(a) * r, 12);
      if (p && !out.some((o) => o.edge === p.edge)) out.push(p);
    }
  }
  return out;
}

/** The road line of a race, or null (no road between them, or no long way worth driving). */
export function raceLine(map: MapData, graph: RoadGraph, from: string, to: string, way: RaceWay): Pt[] | null {
  if (from === to) return null;
  const [starts, ends] = [from, to].map((key) => {
    const place = map.landmarks.find((l) => l.id === key);
    return place ? roadPoints(graph, place.x, place.z) : [];
  });
  // Roads near a way already found count as longer, so the next one goes round another way.
  const used = new Map<string, number>();
  const cell = (x: number, z: number): string => `${Math.round(x / USED_CELL)},${Math.round(z / USED_CELL)}`;
  const nodes = map.graph.nodes;
  const weigh = (a: Arc): number => {
    const kind = map.roads[a.road].kind.replace('_link', '');
    const [ax, az] = nodes[a.from];
    const [bx, bz] = nodes[a.to];
    return (KIND_COST[kind] ?? 3) * (a.legal ? 1 : WRONG_WAY) * 2.5 ** (used.get(cell((ax + bx) / 2, (az + bz) / 2)) ?? 0);
  };
  // The nearest road points; when that needs a U-turn, the other side of a divided road too.
  let main: Pt[] | null = null;
  let start = starts[0];
  let end = ends[0];
  let base = Infinity;
  let clean = false;
  for (const a of starts) for (const b of ends) {
    if (clean) break;
    const line = graph.path(a, b, 20000, weigh);
    const d = line ? lengthOf(line) + U_TURN * turnsBack(line) : Infinity;
    if (d < base - 60) [main, start, end, base] = [line, a, b, d];
    clean = !!line && !turnsBack(line);
  }
  if (!main || way === 'main') return main;
  base = lengthOf(main);
  let best: Pt[] | null = null;
  let last = main;
  // The longest of the first three; more only while none is long enough.
  for (let k = 0; k < 3 || (k < 6 && !best); k++) {
    const seen = new Set<string>();
    for (let i = 1; i < last.length; i++) {
      const [ax, az] = last[i - 1];
      const dx = last[i][0] - ax, dz = last[i][1] - az;
      const n = Math.ceil(Math.hypot(dx, dz) / 20) || 1;
      for (let s = 0; s <= n; s++) seen.add(cell(ax + (dx * s) / n, az + (dz * s) / n));
    }
    for (const c of seen) used.set(c, (used.get(c) ?? 0) + 1);
    const next = graph.path(start, end, 20000, weigh);
    if (!next) break;
    const d = lengthOf(next) / base;
    if (d >= LONG_MIN && d <= LONG_MAX && (!best || d * base > lengthOf(best))) best = next;
    last = next;
  }
  return best;
}

/** A checkpoint; `i` is the first point of the course line past it. */
export interface Gate extends Spot {
  i: number;
}

const TURN = 0.7; // rad over 50 m of road: a real turn, not a bend
const PAST_TURN = 25; // m
const GATE_EVERY = 300;
const GATE_GAP = 80;

export function streetCourse(map: MapData, graph: RoadGraph, from: string, to: string, way: RaceWay = 'main') {
  const line = raceLine(map, graph, from, to, way);
  if (!line) return null;
  const upTo = [0];
  for (let i = 1; i < line.length; i++) upTo.push(upTo[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const distance = upTo[upTo.length - 1];
  if (distance < 300) return null;
  const at = (d: number): Gate => {
    let i = 1;
    while (i < line.length - 1 && upTo[i] <= d) i++;
    const [x, z] = line[i - 1];
    const l = upTo[i] - upTo[i - 1] || 1;
    const t = (Math.min(d, distance) - upTo[i - 1]) / l;
    const dx = line[i][0] - x, dz = line[i][1] - z;
    return { x: x + dx * t, z: z + dz * t, heading: Math.atan2(dx, dz), i };
  };
  /** How much the road turns at `d` metres along. */
  const turnAt = (d: number): number => {
    const a = at(d - 25), b = at(d), c = at(d + 25);
    const t = Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z);
    return Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
  };
  const starts: Spot[] = [];
  for (let k = 0; k < 8; k++) {
    const { x, z, heading } = at(k * 8);
    starts.push({ x, z, heading });
  }
  const gates: Gate[] = [];
  let last = 0;
  for (let d = 70; d < distance - GATE_GAP; d += 10) {
    const t = turnAt(d);
    const turn = t > TURN && t >= turnAt(d - 10) && t > turnAt(d + 10);
    const g = turn ? d + PAST_TURN : d;
    if (g - last < (turn ? GATE_GAP : GATE_EVERY) || g > distance - GATE_GAP) continue;
    gates.push(at(g));
    last = g;
  }
  const end = line[line.length - 1];
  gates.push({ x: end[0], z: end[1], heading: 0, i: line.length - 1 });
  return { line, starts, gates, distance };
}

export type Course = NonNullable<ReturnType<typeof streetCourse>>;

/** Minutes a race gets: enough at about 35 km/h (slower for a bicycle or a bullock cart); it ends sooner once everyone has finished. */
const pace = (type: VehicleType): number => Math.min(9.7, VEHICLES[type].top * 0.75);
export function raceMinutes(distance: number, type: VehicleType = 'car'): number {
  return ROUND_MINUTES.find((m) => m * 60 >= distance / pace(type)) ?? ROUND_MINUTES[ROUND_MINUTES.length - 1];
}

/** Can this vehicle make it in the longest race time? */
export function canRace(distance: number, type: VehicleType): boolean {
  return distance / pace(type) <= ROUND_MINUTES[ROUND_MINUTES.length - 1] * 60 || pace(type) >= 9.7;
}

export function finishTime(s: RoundState, id: string): number | undefined {
  const ms = (s.data.times as Record<string, unknown> | undefined)?.[id];
  return typeof ms === 'number' && Number.isFinite(ms) ? ms : undefined;
}

/** You finished, and nobody was faster. */
export function wonRace(s: RoundState, id: string): boolean {
  const mine = finishTime(s, id);
  return mine !== undefined && s.players.every((p) => (finishTime(s, p) ?? Infinity) >= mine);
}

/** Who leads now: finished first, then more checkpoints, then nearer to the next one. */
export function raceOrder(s: RoundState, toNext: (id: string) => number): string[] {
  return [...s.players].sort((a, b) => {
    const fa = finishTime(s, a) ?? Infinity, fb = finishTime(s, b) ?? Infinity;
    if (fa !== fb) return fa - fb;
    return (s.scores[b] ?? 0) - (s.scores[a] ?? 0) || toNext(a) - toNext(b);
  });
}

export function raceClock(ms: number): string {
  const t = Math.floor(ms / 10);
  return Math.floor(t / 6000) + ':' + String(Math.floor(t / 100) % 60).padStart(2, '0') + '.' + String(t % 100).padStart(2, '0');
}

/** The name a race's times are saved under: the long way is its own race. */
export function raceId(d: Record<string, unknown>): string {
  return `${String(d.from)}-${String(d.to)}${d.way === 'long' ? '-long' : ''}`;
}

/** The one race mode; courses are worked out on every screen from the picked landmarks. */
export function raceMode(map: MapData, graph: RoadGraph): GameMode & { courseFor(p: RacePick): Course | null; places(s: RoundState, ctx: ModeCtx): (readonly [string, string])[] } {
  const cache = new Map<string, Course | null>();
  const courseFor = (p: RacePick): Course | null => {
    const key = `${p.from}>${p.to}>${p.way}`;
    if (!cache.has(key)) cache.set(key, streetCourse(map, graph, p.from, p.to, p.way));
    return cache.get(key)!;
  };
  const nameOf = (id: string): string => map.landmarks.find((l) => l.id === id)?.nameEn ?? id;
  const ends = (d: Record<string, unknown>): RacePick | null =>
    typeof d.from === 'string' && typeof d.to === 'string' ? { from: d.from, to: d.to, way: d.way === 'long' ? 'long' : 'main' } : null;
  /** The picked vehicle, or undefined: everyone their own room car. */
  const typeOf = (d: Record<string, unknown>): VehicleType | undefined => VEHICLE_TYPES.find((t) => t === d.vehicle);
  const course = (s: RoundState): Course | null => {
    const e = ends(s.data);
    return e ? courseFor(e) : null;
  };
  let retryAt = 0;
  let lastGate = -1;
  return {
    id: 'race',
    courseFor,
    /** Live places, best first, for the score boards: the finish time, or the checkpoints passed. */
    places(s, ctx) {
      const gates = course(s)?.gates;
      if (!gates || s.phase !== 'playing') return [];
      const toNext = (id: string): number => {
        const gate = gates[s.scores[id] ?? 0], pos = ctx.posOf(id);
        return gate && pos ? Math.hypot(pos.x - gate.x, pos.z - gate.z) : 1e6;
      };
      return raceOrder(s, toNext).map((id) => {
        const t = finishTime(s, id);
        return [ctx.nickOf(id), t === undefined ? `${s.scores[id] ?? 0}/${gates.length}` : raceClock(t)] as const;
      });
    },
    name: 'Race',
    blurb: 'Pick a start, a finish and the way. Follow the blue line through the checkpoints; fastest wins.',
    cleanPick(raw) {
      const p = raw && typeof raw === 'object' ? ends(raw as Record<string, unknown>) : null;
      const c = p && courseFor(p), type = typeOf((raw ?? {}) as Record<string, unknown>);
      return p && c ? { ...p, ...(type && canRace(c.distance, type) ? { vehicle: type } : {}) } : null;
    },
    pickText(pick) {
      const p = ends(pick);
      if (!p) return '';
      const c = courseFor(p), type = typeOf(pick);
      return `${type ? `${VEHICLES[type].name} race · ` : ''}${nameOf(p.from)} to ${nameOf(p.to)} · ${WAY_NAME[p.way]}${c ? ` · ${(c.distance / 1000).toFixed(1)} km` : ''}`;
    },
    setup(players, _mins, _ctx, pick) {
      let p = pick ? ends(pick) : null;
      if (!p || !courseFor(p)) {
        // No pick (or a broken one): a random pair that has a course.
        const spots = raceSpots(map).map((x) => x.id).sort(() => Math.random() - 0.5);
        p = null;
        for (const a of spots) for (const b of spots) if (!p && courseFor({ from: a, to: b, way: 'main' })) p = { from: a, to: b, way: 'main' };
      }
      return { roles: {}, scores: Object.fromEntries(players.map(id => [id, 0])), data: { ...(p ?? {}), ...(pick && typeOf(pick) ? { vehicle: typeOf(pick) } : {}), times: {} } };
    },
    startSpot(player, s, ctx) {
      retryAt = 0;
      lastGate = -1;
      const c = course(s);
      if (!c) throw new Error('Race: no course between the picked places');
      return c.starts[ctx.slotOf(player) % c.starts.length];
    },
    vehicle: (s) => typeOf(s.data),
    holdMs: () => 0,
    tick(s, ctx, claim) {
      const index = s.scores[ctx.myId];
      const gate = course(s)?.gates[index], pos = ctx.posOf(ctx.myId);
      const now = performance.now();
      if (!gate || !pos || (index === lastGate && now < retryAt)) return;
      if (Math.hypot(pos.x - gate.x, pos.z - gate.z) <= 18) {
        lastGate = index;
        retryAt = now + 600;
        claim({ kind: 'gate', index });
      }
    },
    claim(s, player, claim, ctx) {
      const c = course(s);
      const index = s.scores[player];
      const gate = c?.gates[index], pos = ctx.posOf(player);
      if (!c || !gate || !pos || claim.kind !== 'gate' || claim.index !== index ||
          Math.hypot(pos.x - gate.x, pos.z - gate.z) > 42) return false;
      s.scores[player] = index + 1;
      if (index + 1 === c.gates.length) {
        s.data.times = { ...(s.data.times as Record<string, number>), [player]: Math.round(s.elapsedMs) };
      }
      return true;
    },
    done: (s, ctx) => s.players.every(p => !ctx.present(p) || finishTime(s, p) !== undefined),
    finish() {},
    hud(s, me, _ctx, elapsed) {
      const time = finishTime(s, me);
      if (time !== undefined) return { role: 'Finished · ' + raceClock(time), goal: 'Waiting for the field' };
      const c = course(s);
      const index = s.scores[me];
      const gate = c?.gates[index];
      if (!c || !gate) return { goal: 'Race' };
      const label = index === c.gates.length - 1 ? 'Finish line' : 'Checkpoint ' + (index + 1);
      return { role: 'Race · ' + raceClock(elapsed), goal: label + ' / ' + c.gates.length,
        target: { x: gate.x, z: gate.z, label }, beacon: true,
        route: { line: c.line, from: index ? c.gates[index - 1] : null } };
    },
    isPolice: () => false,
  };
}
