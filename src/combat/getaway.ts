import type { Arc, RoadGraph } from '../ai/graph';
import { Agent, angDiff } from '../ai/agent';
import type { CollisionWorld } from '../map/collision';
import { palaceAt, yardY, DRIVE_END, HALF_B } from '../map/palace';
import type { MapData, Pt } from '../map/types';
import { overlap, type Bumper } from '../vehicles/hull';
import { flingDir } from '../vehicles/ram';
import { dressSuv } from './bossLook';

// The boss's SUV (task A.7a part 3). It stands in the palace yard, nose to the gate. Beaten in his
// room, he jumps off the balcony, gets in and drives out on to the city's roads; the chase ends when
// the SUV is wrecked or nobody is near it any more. He picks his way corner by corner: wide roads,
// away from who is after him, never into a dead end. In a room the phone that runs the gang drives.

/** Where it stands in the yard (plan metres), nose out of the gate, and where he lands beside it. */
export const SUV_SPOT = { a: 2.2, b: 14.4 };
export const LANDING: readonly [number, number] = [0.2, 13.4];
const BLACK = 0x24252b;
/** Colour index of that black among the SUV colours (vehicleColour), for friends' copies. */
const BLACK_CI = 1;

/** m/s: with somebody close behind, on his own, and when they fall back (a chase, not a race you lose at once). */
const FAST = 21, CRUISE = 18, WAITS = 12;
const CLOSE_M = 28, BACK_M = 95;
const PULL = 7, BRAKE = 15;
/** Roads narrower than this only when there is nothing else; what counts as a way on, not a dead end. */
const WIDE_M = 6, WAY_ON_M = 900;
/** Vehicles in his way are knocked aside, each at most once in this time. */
const KNOCK_AGAIN_S = 1.2;
const REMEMBER = 24;

/** How much road there is past `arc` without coming back over it, counted up to `enough` metres. */
export function roadPast(graph: RoadGraph, arc: Arc, enough: number): number {
  const seen = new Set([arc.edge]), open = [arc.to];
  let sum = arc.len;
  while (open.length && sum < enough) {
    for (const a of graph.out[open.shift()!]) {
      if (!a.legal || seen.has(a.edge)) continue;
      seen.add(a.edge);
      sum += a.len;
      open.push(a.to);
    }
  }
  return sum;
}

/** The next road after `arc`: wide, straight on, away from `from`, not one he just used. */
export function nextRoad(graph: RoadGraph, arc: Arc, from: { x: number; z: number } | null, used: readonly number[], random: () => number): Arc {
  const all = graph.out[arc.to], on = all.filter((a) => a.edge !== arc.edge);
  const open = on.filter((a) => a.legal && roadPast(graph, a, WAY_ON_M) >= WAY_ON_M);
  const wide = open.filter((a) => graph.map.roads[a.road].width >= WIDE_M);
  const list = wide.length ? wide : open.length ? open : on.length ? on : all;
  const heading = (a: Arc, end: boolean): number => {
    const p = graph.points(a), i = end ? p.length - 2 : 0;
    return Math.atan2(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
  };
  const [x, z] = graph.map.graph.nodes[arc.to], h = heading(arc, true);
  const away = from && Math.hypot(from.x - x, from.z - z) > 1 ? Math.atan2(x - from.x, z - from.z) : null;
  let best = list[0], bs = -Infinity;
  for (const a of list) {
    const out = heading(a, false), i = used.lastIndexOf(a.edge);
    const score = Math.min(12, graph.map.roads[a.road].width) / 6 + Math.cos(out - h) * 0.9 + (away === null ? 0 : Math.cos(out - away) * 0.8) + random() * 0.6 - (i < 0 ? 0 : 1.5);
    if (score > bs) {
      bs = score;
      best = a;
    }
  }
  return best;
}

export class Getaway {
  readonly car: Agent;
  driving = false;
  private arc: Arc | null = null;
  private readonly used: number[] = [];
  private readonly knocked = new Map<Bumper, number>();
  /** his speed at the end of the last frame */
  private pace = 0;
  private from: { x: number; z: number } | null = null;

  /** `at`: a friend's phone had it there on the road; without it, it stands in the yard. */
  constructor(
    private readonly graph: RoadGraph,
    private readonly world: CollisionWorld,
    private readonly map: MapData,
    nid: number,
    private readonly random: () => number,
    at: { x: number; y: number; z: number; a: number; v: number; hp: number } | null = null,
  ) {
    const [x, z] = at ? [at.x, at.z] : palaceAt(map, SUV_SPOT.a, SUV_SPOT.b);
    this.car = new Agent('suv', BLACK, x, z, at?.a ?? map.palace!.heading, at?.y ?? yardY(map) + 0.2);
    this.car.nid = nid;
    this.car.ci = BLACK_CI;
    this.car.settle(world);
    dressSuv(this.car.mesh);
    if (!at) return;
    this.car.hp = at.hp;
    this.car.speed = at.v;
    this.join(at.a);
    this.driving = true;
  }

  /** He is in: out through the gate and down to the road. */
  go(): void {
    this.driving = true;
    this.car.path = ([[1, HALF_B - 4], [0, HALF_B], [0, DRIVE_END - 2]] as Pt[]).map(([a, b]) => palaceAt(this.map, a, b));
  }

  /** Get on to the nearest road, the way he is facing. */
  private join(heading: number): void {
    const c = this.car, p = this.graph.nearest(c.px, c.pz, 250);
    if (!p) return;
    const e = this.graph.map.graph.edges[p.edge];
    const ways = [...this.graph.out[e.a], ...this.graph.out[e.b]].filter((a) => a.edge === p.edge);
    // Coming down the ramp both ways are open: the one with more road ahead, then the way he faces.
    const worth = (a: Arc): number => {
      const pts = this.graph.points(a), h = Math.atan2(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]);
      return (a.legal ? 2 : 0) + (roadPast(this.graph, a, WAY_ON_M) >= WAY_ON_M ? 2 : 0) + Math.cos(h - heading);
    };
    const arc = ways.sort((a, b) => worth(b) - worth(a))[0];
    if (!arc) return;
    this.arc = arc;
    // Only what is still ahead of him on it.
    const ux = Math.sin(this.wayOf(arc)), uz = Math.cos(this.wayOf(arc)), pts = this.graph.lane(arc, 5, 0.12);
    c.path = pts.filter(([x, z]) => (x - p.x) * ux + (z - p.z) * uz > 4);
    if (!c.path.length) c.path = [pts[pts.length - 1]];
  }

  private wayOf(a: Arc): number {
    const p = this.graph.points(a);
    return Math.atan2(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]);
  }

  private readonly more = (): boolean => {
    if (!this.arc) this.join(this.car.a);
    else {
      this.arc = nextRoad(this.graph, this.arc, this.from, this.used, this.random);
      this.used.push(this.arc.edge);
      if (this.used.length > REMEMBER) this.used.shift();
      // Nearer the middle of the road than traffic: past parked vehicles.
      this.car.path.push(...this.graph.lane(this.arc, 5, 0.12));
    }
    return this.car.path.length > 0;
  };

  /** How fast he may go now to make the bends ahead. */
  private bendSpeed(): number {
    const c = this.car;
    let x = c.px, z = c.pz, h = c.a, d = 0, most = 99;
    for (let i = 0; i < c.path.length && d < 45; i++) {
      const [px, pz] = c.path[i], l = Math.hypot(px - x, pz - z);
      if (l < 0.5) continue;
      const to = Math.atan2(px - x, pz - z), bend = Math.abs(angDiff(to, h));
      if (bend > 0.2) most = Math.min(most, Math.sqrt(Math.max(6.5, 24 - bend * 13) ** 2 + 2 * 8 * d));
      d += l;
      x = px;
      z = pz;
      h = to;
    }
    return most;
  }

  /** Rammed or shot this hard: it slows him for a moment. */
  rammed(n: number): void {
    this.pace *= 1 - Math.min(0.5, n * 0.025);
    this.car.speed = Math.min(this.car.speed, this.pace);
  }

  /** One frame. `near`: who is closest to him, `solids`: other vehicles. Returns those he knocked aside. */
  update(dt: number, near: { x: number; z: number } | null, solids: readonly Bumper[]): Bumper[] {
    const c = this.car, hit: Bumper[] = [];
    if (c.wreck > 0) {
      c.wreck += dt;
      c.speed = Math.max(0, c.speed - 16 * dt);
      if (c.speed > 0) c.advance(c.speed * dt, () => false);
    } else if (this.driving) {
      this.from = near;
      // Leaning on it does not hold a heavy SUV back: only a real ram costs him speed (`rammed`).
      if (!c.flying) c.speed = Math.max(c.speed, this.pace);
      if (c.path.length < 3 && this.arc) this.more();
      const d = near ? Math.hypot(near.x - c.x, near.z - c.z) : Infinity;
      const want = d < CLOSE_M ? FAST : d > BACK_M ? WAITS : CRUISE + ((FAST - CRUISE) * (BACK_M - d)) / (BACK_M - CLOSE_M) / 2;
      const to = Math.min(want * (c.hp < 25 ? 0.72 : c.hp < 55 ? 0.87 : 1), this.bendSpeed());
      c.speed += Math.max(-BRAKE * dt, Math.min(PULL * dt, to - c.speed));
      if (!c.flying) c.advance(c.speed * dt, this.more);
      this.pace = c.speed;
    }
    c.place(dt, this.world);
    if (!this.driving) return hit;
    for (const [o, t] of this.knocked) if (t > dt) this.knocked.set(o, t - dt);
    else this.knocked.delete(o);
    if (c.speed < 4) return hit;
    for (const o of solids) {
      if (o === c || this.knocked.has(o) || !overlap(c, o)) continue;
      this.knocked.set(o, KNOCK_AGAIN_S);
      const dir = flingDir(c.a, c, o), v = c.speed * 0.55;
      o.fling?.(dir.x * v, dir.z * v);
      c.speed *= 0.86;
      this.pace = c.speed;
      hit.push(o);
    }
    return hit;
  }
}
