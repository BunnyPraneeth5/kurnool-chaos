import type * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import { VEHICLES, vehicleColour, type VehicleType } from '../vehicles/params';
import { overlap, type Bumper } from '../vehicles/hull';
import { seatedFigure, setBrakeLight, setDamageLook } from '../vehicles/models';
import { setAmbulanceLights } from '../modes/visuals';
import { YIELD_HOLD_S, YIELD_SPEED, shouldYield, type Siren } from '../vehicles/ambulance';
import { Agent, angDiff } from './agent';
import { pointAlong, type Arc, type RoadGraph } from './graph';
import { junctionsOf, lightFor } from './junctions';
import { bordersOf } from '../map/borders';
import type { MapData, Road } from '../map/types';

// Local traffic (TASKS 5.2, H.6, H.7): vehicles on the road graph around the player, keeping
// left, stopping for whatever is ahead and for red lights. They overtake slow vehicles on the
// right on wide two-way roads, buses pull in at stops and autos at auto stands. Each player
// has their own.
//
// Held up like in real Kurnool traffic (Bunny 2026-12-15: never drive through each other):
// honk after 1.5 s, then every few seconds; after 2.5 s go round (right on wide roads, or edge
// past on either side where there is a gap, using the other side when nothing comes); facing
// each other with no room, one reverses a little and gives way; blocked by the player's or a
// parked vehicle with no way round, creep up and nudge it (`onNudge`). Two tangled where lanes
// merge: the one in front drives out. At junctions without lights, first come, first through.
// Only after 12 s, and only where nobody can see it (`visible`), does a vehicle still squeeze through.

const SPAWN_MIN = 120; // m from the player, so vehicles do not pop up in front of them
const SPAWN_MIN_FIRST = 30; // the first fill may be closer
const SPAWN_MAX = 300;
const DESPAWN = 360;
const SPACE = 16; // m clear around a new vehicle
/** Last resort: stuck this long and out of sight, it squeezes through for GHOST_S. */
const GHOST_AFTER_S = 12;
/** Two traffic vehicles knotted this long (map lanes that overlap, e.g. at C-Camp) squeeze apart even in
 *  view: rare, and better than a jam that never clears. The player's and parked vehicles are pushed instead. */
const KNOT_S = 30;
const GHOST_S = 2.5;
/** Stuck this long: look for a way round (again every ROUND_RETRY_S), give up on one after ROUND_MAX_S. */
const ROUND_S = 2.5;
const ROUND_RETRY_S = 0.5;
const ROUND_MAX_S = 10;
/** m/s while edging past something */
const ROUND_V = 4;
/** m of road the other way that must be empty before using the other side */
const ONCOMING_M = 50;
/** Stuck this long behind the player's or a parked vehicle with no way round: creep up and push it. */
const NUDGE_S = 4.5;
const NUDGE_GAP_S = 1;
const NUDGE_M = 0.5; // m per push
const NUDGE_TOUCH = 0.35; // m: close enough to push
const CREEP_V = 0.7; // m/s
/** Giving way to a vehicle nose to nose: reverse this long at this speed, then wait. */
const BACK_S = 2;
const BACK_V = 1.5;
const HOLD_S = 3;
/** Unlit junctions: give way within this many metres of the lane's end to anyone in the junction (this close to its middle). */
const GIVE_LOOK_M = 10;
const BOX_M = 9;
const SWERVE_M = 1.8;
const BIG_ROAD_W = 9; // buses and lorries keep to roads at least this wide
const MAIN_ROAD = /^(trunk|primary|secondary)/;
/** F.1: how busy a road is. Main roads fill first, lanes stay light, `none` (the hill road) gets no traffic. */
type Busy = 'main' | 'road' | 'lane' | 'none';
export function busyOf(road: Road): Busy {
  if (road.id === -1 || road.traffic === 'none') return 'none';
  if (road.traffic === 'main') return 'main';
  return road.width >= 7 ? 'road' : 'lane';
}
/** At most this share of the traffic starts on lanes, and off the main roads: with one close by, and with none. */
const LANE_SHARE = 0.15;
const OFF_MAIN_SHARE = 0.3;
const NO_MAIN_SHARE = 0.5;
/** With fewer than this share on main roads (ahead of you when driving), move vehicles there. */
const MAIN_SHARE = 0.6;
const FAR_MAIN_SHARE = 0.35; // the nearest one is streets away
/** Main roads this close to the player get this many times more of the new traffic than far ones. */
const CLOSE_MAIN_M = 190;
const CLOSE_MAIN = 2.5;
const TURN_WEIGHT: Record<Busy, number> = { main: 5, road: 1, lane: 0.25, none: 0 };
const supportsHeavyTraffic = (road: Road): boolean => road.width >= BIG_ROAD_W || (road.width >= 6.5 && MAIN_ROAD.test(road.kind));

const CRUISE: Record<string, number> = { trunk: 13, primary: 12, secondary: 11, tertiary: 9, residential: 7, unclassified: 7, living_street: 5, service: 5 };
// Autos are everywhere on Kurnool roads: more of them, fewer cars (FC.6, Bunny 2026-12-12).
// SUVs are ordinary traffic too, never white (Bunny 2026-12-13).
// Sports cars and ambulances are rare (about 1 spawn in 65 and 1 in 100).
export const MIX: [VehicleType, number][] = [['auto', 0.36], ['bike', 0.30], ['car', 0.155], ['suv', 0.06], ['bus', 0.05], ['lorry', 0.05], ['sports', 0.015], ['ambulance', 0.01]];
const SPEED_FACTOR: Record<VehicleType, number> = { car: 1, auto: 0.8, bike: 1.05, bus: 0.8, lorry: 0.75, suv: 1, bicycle: 0.3, bullockCart: 0.15, sports: 1.1, ambulance: 1.2 };
// How briskly traffic pulls away (m/s^2). Its own numbers: the players' got quicker in F.7, the street did not.
const PULL: Record<VehicleType, number> = { car: 8.25, auto: 4.95, bike: 11, bus: 3.3, lorry: 3.85, suv: 7.7, bicycle: 2.75, bullockCart: 1.4, sports: 10, ambulance: 7 };
const PASSENGER_SHIRTS = [0xe8e2d2, 0x3d8fd6, 0xd13b32, 0x49b08c, 0xf2b33d, 0xb25fc4];
const OVERTAKE_ROAD_W = 9; // two-way roads at least this wide
const OVERTAKE_S = 9; // give up after this long
const BUS_STOP_EVERY = 300; // m on main roads
const BUS_STOP_S = 6;
/** Flagging a bus down: a player standing still on foot up to this far ahead of it... */
const FLAG_SEE_M = 40;
/** ...and this far to the side of its path (its lane plus the footpath) gets it to stop. */
const FLAG_SIDE_M = 7;
/** It waits this long at the kerb beside them, then will not stop for them again this soon after. */
const FLAG_STOP_S = 10;
const FLAG_COOL_S = 15;
const AUTO_STAND_S = 8;
const QUEUE_MAX = 20;
const PERSON_R = 0.3; // m
const ONE_SPOT = [0];
const HONK_AFTER_S = 1.5;
const HONK_GAP_S = 4;

/** Something traffic stops for. `still` = a parked vehicle it can steer around. */
export interface Obstacle {
  body: Bumper;
  still?: boolean;
  /** Someone on foot (F.1): only in the way when really in the vehicle's path. */
  person?: boolean;
  /**
   * Stuck traffic may push it (`Traffic.onNudge`): the player's own vehicle. Unset, parked
   * (`still`) things may be pushed and moving ones not. People are never pushed.
   */
  nudge?: boolean;
}

/** The player: where they are, and which way and how fast they drive. */
interface Focus {
  x: number;
  z: number;
  a?: number;
  speed?: number;
}

/** A main-road edge near the player, and its share of the new traffic. */
interface MainRoad {
  edge: number;
  len: number;
  share: number;
}

export class TrafficCar extends Agent {
  arc!: Arc;
  stuck = 0;
  /** seconds left of squeezing past (not solid, ignores what is ahead) */
  ghost = 0;
  /** stopped for a red light, or queued behind someone who is (does not count as stuck) */
  waiting = false;
  /** how many vehicles ahead in that queue */
  queue = 0;
  /** the slow vehicle being overtaken */
  overtaking: TrafficCar | null = null;
  overtakeT = 0;
  /** seconds left pulled in at the kerb (bus stop, auto stand) */
  pulledIn = 0;
  sinceStop = Math.random() * BUS_STOP_EVERY;
  /** a bus slowing to pick up a player who flagged it down */
  flagged = false;
  /** seconds before it stops for a flag again */
  flagCool = 0;
  standsDone = new Set<number>();
  blockedT = 0;
  honkCd = 0;
  /** brake lamps as last shown */
  braking = false;
  /** seconds left pulled over to let a siren through (0 = not giving way) */
  yieldT = 0;
  /** ambulance roof lights as last shown (on until wrecked) */
  lit = false;
  /** the wreck toast for an ambulance was shown */
  wreckToasted = false;
  /** what it stopped for this frame (null: nothing close, or a red light) */
  blockedBy: Bumper | null = null;
  /** going round something stuck in its way: metres right of its lane (0 = not) */
  dodge = 0;
  /** what it is going round */
  dodgeOf: Bumper | null = null;
  dodgeT = 0;
  /** seconds before it looks for a way round again */
  dodgeCd = 0;
  /** seconds before it may push what is in its way again */
  nudgeCd = 0;
  /** seconds left reversing to give way, then waiting */
  backT = 0;
  holdT = 0;
}

export class Traffic {
  readonly cars: TrafficCar[] = [];
  /** Friends' vehicles in our bubble (Phase S): they count towards `count`, so merged bubbles do not double. */
  extraNear = 0;
  /** Friends' positions (Phase S): a vehicle is removed only when it is far from all of us. */
  others: readonly { x: number; z: number }[] = [];
  /**
   * Vehicles with their siren on that are not ours to drive (set each frame, like `others`): your own
   * ambulance and friends'. Traffic ambulances count too, without being listed here.
   */
  sirens: readonly Siren[] = [];
  /** every siren this frame: the list above and the traffic ambulances (objects reused: no allocation) */
  private readonly live: Siren[] = [];
  private nLive = 0;
  /** Where the player stands still on foot (null while driving or moving): buses stop for them. */
  flagger: { x: number; z: number } | null = null;
  /** A bus has seen the player and is pulling in for them. */
  onFlag: () => void = () => {};
  private first = true;
  private spawnWait = 0;
  readonly junctions;
  private readonly divided: Set<number>;
  private readonly dividedEdges: Set<number>;
  /** main-road edges and their middles (F.1) */
  private readonly mains: { edge: number; len: number; x: number; z: number }[] = [];
  /** A vehicle honks (for the sound): when held up 1.5 s, then every few seconds while it is. */
  onHonk: (c: TrafficCar) => void = () => {};
  /**
   * A stuck vehicle pushes what is in its way (the player's or a parked vehicle, never a person
   * or other traffic), at most once a second each: move `blocker` by `push` (m, world x/z) and
   * dent it a little. `push` is reused: copy it to keep it. Unset, traffic does not creep up.
   */
  onNudge?: (c: TrafficCar, blocker: Bumper, push: { x: number; z: number }) => void;
  /** Can the player see this spot (camera view and distance)? Unset counts as seen: never squeeze through. */
  visible?: (x: number, z: number) => boolean;
  private readonly push = { x: 0, z: 0 };
  private readonly stands: { x: number; z: number }[] = [];
  private readonly busStops: MapData['busStops'];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly graph: RoadGraph,
    private readonly world: CollisionWorld,
    /** how many vehicles around you (lowered by the automatic slow-down, task M.13) */
    public count: number,
    /** network ids for new vehicles (Phase S) */
    private readonly nextId: () => number,
  ) {
    this.junctions = junctionsOf(graph.map, graph);
    this.divided = bordersOf(graph.map).dividedRoads;
    this.dividedEdges = bordersOf(graph.map).dividedEdges;
    this.busStops = graph.map.busStops;
    graph.map.graph.edges.forEach((e, edge) => {
      const road = graph.map.roads[e.road];
      if (busyOf(road) !== 'main' || e.len < 12) return;
      const [x, z] = pointAlong(road.pts.slice(e.i0, e.i1 + 1), e.len / 2);
      this.mains.push({ edge, len: e.len, x, z });
    });
    const a = graph.map.props.autoStands;
    for (let i = 0; i + 3 < a.length; i += 4) this.stands.push({ x: a[i] / 10, z: a[i + 1] / 10 });
  }

  /** Vehicles you collide with (not the ones squeezing past). */
  solid(): TrafficCar[] {
    return this.cars.filter((c) => c.ghost <= 0);
  }

  /** Take a vehicle out of traffic (the player got in). */
  remove(car: TrafficCar): void {
    const i = this.cars.indexOf(car);
    if (i < 0) return;
    this.cars.splice(i, 1);
    this.scene.remove(car.mesh); // bodies are shared: nothing to free
  }

  /** Clear the road around a spot (a game round puts a player there). */
  clearNear(x: number, z: number, r: number): void {
    for (const c of [...this.cars]) if (Math.hypot(c.x - x, c.z - z) < r) this.remove(c);
  }

  update(dt: number, focus: Focus, others: readonly Obstacle[]): void {
    const far = (c: TrafficCar): boolean => Math.hypot(c.x - focus.x, c.z - focus.z) > DESPAWN && this.others.every((o) => Math.hypot(c.x - o.x, c.z - o.z) > DESPAWN);
    for (const c of [...this.cars]) if (far(c)) this.remove(c);
    // Count lowered: the farthest go first.
    if (this.cars.length > this.count) {
      const far = [...this.cars].sort((a, b) => Math.hypot(b.x - focus.x, b.z - focus.z) - Math.hypot(a.x - focus.x, a.z - focus.z));
      for (const c of far.slice(0, this.cars.length - this.count)) this.remove(c);
    }
    // A jump (teleport, round start) empties the area: fill it again from close in.
    if (this.cars.length === 0) this.first = true;
    this.spawnWait -= dt;
    const want = this.count - this.extraNear;
    if (this.first || this.spawnWait <= 0) {
      const mains = this.mainsNear(focus);
      const close = mains.some((m) => m.share > m.len);
      if (!this.first && this.cars.length >= want && mains.length) this.freeForMain(focus, want * (close ? MAIN_SHARE : FAR_MAIN_SHARE));
      const tries = this.first ? this.count * 8 : 4;
      for (let i = 0; i < tries && this.cars.length < want; i++) this.trySpawn(focus, this.first ? SPAWN_MIN_FIRST : SPAWN_MIN, others, (close ? i % 4 === 3 : i % 2 === 1) ? [] : mains, close);
      this.first = false;
      this.spawnWait = 0.25;
    }
    this.gatherSirens();
    for (const c of [...this.cars]) this.drive(c, dt, others);
  }

  /** This frame's sirens: the ones we were given and the ambulances in traffic. */
  private gatherSirens(): void {
    let n = 0;
    const put = (x: number, z: number, a: number, speed: number): void => {
      const s = this.live[n] ?? (this.live[n] = { x: 0, z: 0, a: 0, speed: 0 });
      s.x = x;
      s.z = z;
      s.a = a;
      s.speed = speed;
      n++;
    };
    for (const s of this.sirens) put(s.x, s.z, s.a, s.speed);
    for (const c of this.cars) if (c.type === 'ambulance' && c.wreck <= 0) put(c.x, c.z, c.a, c.speed);
    this.nLive = n;
  }

  /** Is a siren coming up behind this vehicle? (Ambulances never ask.) */
  private sirenBehind(c: TrafficCar): boolean {
    for (let i = 0; i < this.nLive; i++) {
      const s = this.live[i];
      if (shouldYield(c.x, c.z, c.a, s)) return true;
    }
    return false;
  }

  /** Main-road edges around the player, further out the way they drive. */
  private mainsNear(focus: Focus): MainRoad[] {
    const ahead = Math.max(-100, Math.min(100, (focus.speed ?? 0) * 5));
    const x = focus.x + Math.sin(focus.a ?? 0) * ahead, z = focus.z + Math.cos(focus.a ?? 0) * ahead;
    const out: MainRoad[] = [];
    for (const m of this.mains) {
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < SPAWN_MAX) out.push({ edge: m.edge, len: m.len, share: m.len * (d < CLOSE_MAIN_M ? CLOSE_MAIN : 1) });
    }
    return out;
  }

  /** Full, but the main roads (ahead, when driving) are nearly empty: drop a far vehicle that is elsewhere. */
  private freeForMain(focus: Focus, enough: number): void {
    const v = focus.speed ?? 0;
    const sx = Math.sin(focus.a ?? 0) * Math.sign(v), cz = Math.cos(focus.a ?? 0) * Math.sign(v);
    const useful = (c: TrafficCar): boolean =>
      busyOf(this.graph.map.roads[c.arc.road]) === 'main' && (Math.abs(v) < 8 || (c.x - focus.x) * sx + (c.z - focus.z) * cz > 0);
    if (this.cars.filter(useful).length >= enough) return;
    let far: TrafficCar | null = null;
    let fd = SPAWN_MIN;
    for (const c of this.cars) {
      const d = Math.min(Math.hypot(c.x - focus.x, c.z - focus.z), ...this.others.map((o) => Math.hypot(c.x - o.x, c.z - o.z)));
      if (d <= fd || c.wreck > 0 || useful(c)) continue;
      fd = d;
      far = c;
    }
    if (far) this.remove(far);
  }

  private drive(c: TrafficCar, dt: number, others: readonly Obstacle[]): void {
    if (c.wreck > 0) {
      // Wrecked (task M.12): rolls to a stop where it is.
      c.wreck += dt;
      if (c.lit) {
        c.lit = false;
        setAmbulanceLights(c.mesh, false); // a wrecked ambulance goes dark
      }
      c.speed = Math.max(0, c.speed - 12 * dt);
      c.px += Math.sin(c.a) * c.speed * dt;
      c.pz += Math.cos(c.a) * c.speed * dt;
      c.path.length = 0;
      c.blockedBy = null;
      c.place(dt, this.world);
      return;
    }
    const t = VEHICLES[c.type];
    c.ghost = Math.max(0, c.ghost - dt);
    c.honkCd = Math.max(0, c.honkCd - dt);
    c.nudgeCd = Math.max(0, c.nudgeCd - dt);
    c.dodgeCd = Math.max(0, c.dodgeCd - dt);
    const road = this.graph.map.roads[c.arc.road];
    const cruise = (CRUISE[road.kind] ?? CRUISE[road.kind.replace('_link', '')] ?? 8) * SPEED_FACTOR[c.type];
    let target = cruise;
    // Slow for a bend.
    const next = c.path[0];
    if (next) {
      const bend = Math.abs(angDiff(Math.atan2(next[0] - c.px, next[1] - c.pz), c.a));
      if (bend > 0.5) target = Math.min(target, 4.5);
    }
    const laneLeft = c.left();

    // A siren behind us (an ambulance in traffic, or a friend's or the player's): pull to the kerb
    // and slow down, and hold it a moment after it has passed. An ambulance itself never gives way.
    if (c.type !== 'ambulance' && this.sirenBehind(c)) c.yieldT = YIELD_HOLD_S;
    else c.yieldT = Math.max(0, c.yieldT - dt);
    if (c.yieldT > 0) target = Math.min(target, YIELD_SPEED);
    const amb = c.type === 'ambulance';
    let passing = false;

    // Look ahead.
    const sa = Math.sin(c.a);
    const ca = Math.cos(c.a);
    let gap = Infinity;
    let swerve = 0;
    let blocker = null as Bumper | null;
    let blockNudge = false as boolean;
    let blockPerson = false as boolean;
    if (c.ghost <= 0) {
      // The vehicle being overtaken counts too: we pull out round it, never through it.
      const look = (o: Bumper, still: boolean, person = false, nudge = false): void => {
        const dx = o.x - c.x;
        const dz = o.z - c.z;
        if (Math.abs(dx) > 32 || Math.abs(dz) > 32) return;
        const ot = VEHICLES[o.type];
        const radius = person ? PERSON_R : ot.radius;
        for (const off of person ? ONE_SPOT : ot.circles) {
          const ex = dx + Math.sin(o.a) * off;
          const ez = dz + Math.cos(o.a) * off;
          const fw = ex * sa + ez * ca;
          if (fw <= 0) continue;
          const left = ex * ca - ez * sa;
          const clear = t.w / 2 + radius + (person ? 0 : 0.15);
          // A parked vehicle in our lane: steer right, round it.
          // So too for someone standing or lying on the kerb side; in mid lane they are waited for.
          if (still && fw < 22 && Math.abs(left - c.side) < clear && (!person || left - c.side > 0)) swerve = SWERVE_M;
          if (Math.abs(left) >= clear) continue;
          const g = fw - t.len / 2 - radius;
          if (g < gap) {
            gap = g;
            blocker = o;
            blockNudge = nudge;
            blockPerson = person;
          }
        }
      };
      for (const o of this.cars) {
        if (o === c || o.ghost > 0) continue;
        // An ambulance on a call drives past vehicles giving way to it, a little to the right.
        if (amb && o.yieldT > 0) {
          const fw = (o.x - c.x) * sa + (o.z - c.z) * ca;
          if (fw > -4 && fw < 25) passing = true;
          continue;
        }
        // Already in a tangle with it (two lanes merged into one spot): the one in front drives out.
        if (c.stuck > ROUND_S && waitsFor(o, c) && this.leadsTangle(c, o)) continue;
        look(o, false);
      }
      for (const o of others) look(o.body, !!o.still, o.person, !o.person && (o.nudge ?? !!o.still));
    }

    // Junction lights and traffic police (H.6): stop at the end of the lane unless green
    // (on amber, carry on if too close to stop).
    let atRed = false;
    const ctl = amb ? null : this.junctions.approachOf(c.arc); // an ambulance on a call ignores red lights
    if (ctl) {
      const light = lightFor(ctl.j, ctl.a.group, Date.now());
      const left = laneLeft - ctl.a.back; // to the stop line, before the zebra
      if (light !== 'green' && left > -1.5 && (light === 'red' || left > 9) && left + 1 < gap) {
        gap = left + 1;
        blocker = null;
        blockNudge = blockPerson = false;
        atRed = left < 12;
      }
    } else if (!amb && laneLeft < GIVE_LOOK_M && laneLeft + 1 < gap && this.graph.out[c.arc.to].length > 2 && this.junctionBusy(c, laneLeft)) {
      // No lights: wait at the edge of the junction while someone from another road is in it or
      // nearer to it (first come, first through), instead of meeting nose to nose in the middle.
      gap = laneLeft + 1;
      blocker = null;
      blockNudge = blockPerson = false;
      atRed = true;
    }

    // Overtaking (H.7): a slow vehicle ahead on a wide two-way road, nothing coming the other way.
    // Never across a divider (Phase R.2).
    const twoWay = !road.oneway && road.width >= OVERTAKE_ROAD_W && !this.divided.has(c.arc.road) && !this.dividedEdges.has(c.arc.edge);
    const shift = road.width * 0.5; // from our lane into the other one
    if (c.overtaking) {
      c.overtakeT += dt;
      const o = c.overtaking;
      const fw = (o.x - c.x) * sa + (o.z - c.z) * ca;
      const behind = fw < -(t.len + VEHICLES[o.type].len) / 2 - 3;
      // Beside it already: pulling back in would hit it, so finish the pass (oncoming traffic waits).
      const beside = fw - VEHICLES[o.type].len / 2 < t.len / 2 + 0.3;
      if (behind || !this.cars.includes(o) || (!beside && (c.overtakeT > OVERTAKE_S || !twoWay || this.oncoming(c, shift, 25)))) c.overtaking = null;
      else target = Math.max(target, cruise * 1.15);
    } else if (
      twoWay &&
      c.yieldT <= 0 &&
      blocker instanceof TrafficCar &&
      gap < 14 &&
      !atRed &&
      !blocker.waiting &&
      blocker.speed < cruise * 0.8 &&
      laneLeft > 45 &&
      c.pulledIn <= 0 &&
      !this.oncoming(c, shift, 70)
    ) {
      c.overtaking = blocker;
      c.overtakeT = 0;
      gap = Infinity;
      blocker = null;
    }

    // Flagged down: a player waiting on foot at the roadside ahead. Ease off so the bus stops
    // with them beside its front half, then wait at the kerb long enough for them to get in.
    c.flagCool = Math.max(0, c.flagCool - dt);
    const f = this.flagger;
    let flagNow = false;
    if (c.type === 'bus' && f && c.pulledIn <= 0 && c.flagCool <= 0 && !c.overtaking) {
      const along = (f.x - c.x) * sa + (f.z - c.z) * ca;
      const side = Math.abs((f.x - c.x) * ca - (f.z - c.z) * sa);
      if (side < FLAG_SIDE_M && along > -2 && along < FLAG_SEE_M) {
        flagNow = true;
        if (!c.flagged) this.onFlag();
        target = Math.min(target, Math.max(0, (along - 1) * 0.6));
        // Stopped close by (it may have braked for them standing at the kerb): wait here.
        if (along < 10 && c.speed < 1) {
          c.pulledIn = FLAG_STOP_S;
          c.flagCool = FLAG_STOP_S + FLAG_COOL_S;
          c.sinceStop = 0;
          flagNow = false;
        }
      }
    }
    c.flagged = flagNow;

    // Buses brake for stops along their road, and autos pull in at auto stands.
    if (c.pulledIn > 0) {
      c.pulledIn -= dt;
      target = 0;
    } else if (!c.overtaking && c.type === 'bus' && this.busStops) {
      for (const [i, stop] of this.busStops.entries()) {
        if (stop.road !== c.arc.road || c.standsDone.has(i)) continue;
        const dx = stop.x - c.px, dz = stop.z - c.pz;
        const side = dx * ca - dz * sa;
        const along = dx * sa + dz * ca;
        if (side < -0.3 || side > road.width / 2 + 10 || along < -2 || along > Math.min(laneLeft + 3, 28)) continue;
        target = Math.min(target, Math.max(0, (along - 1) * 0.65));
        if (along < 3 && c.speed < 1) {
          c.standsDone.add(i);
          c.pulledIn = BUS_STOP_S;
          target = 0;
          break;
        }
      }
    } else if (!c.overtaking && laneLeft > 30) {
      if (c.type === 'bus' && MAIN_ROAD.test(road.kind) && c.sinceStop > BUS_STOP_EVERY) {
        c.sinceStop = 0;
        c.pulledIn = BUS_STOP_S;
      } else if (c.type === 'auto') {
        this.stands.forEach((st, i) => {
          if (c.standsDone.has(i) || Math.hypot(st.x - c.px, st.z - c.pz) > 25) return;
          c.standsDone.add(i);
          if (Math.random() < 0.5) c.pulledIn = AUTO_STAND_S;
        });
      }
    }
    c.sinceStop += c.speed * dt;

    c.blockedBy = gap < 6 ? blocker : null;
    if (c.dodge !== 0) this.keepDodge(c, road, dt);

    // Where to sit across the road: overtaking lane, round something stuck, pulled in at the kerb,
    // or round a parked car.
    const want = c.overtaking ? shift : c.dodge !== 0 ? c.dodge : c.pulledIn > 0 || c.flagged || c.yieldT > 0 ? -road.width * 0.18 : passing ? road.width * 0.12 : swerve;
    // Edging round from standing: sideways only slowly until it rolls.
    const rate = c.overtaking ? 3 : c.dodge !== 0 ? Math.min(2.5, 1.2 + c.speed * 0.5) : 2.5;
    const step = Math.max(-rate * dt, Math.min(rate * dt, want - c.side));
    // Never sideways into something beside us (back into the lane beside a bike, out beside a car).
    if (step !== 0 && this.sideClear(c, step, others)) c.side += step;
    if (c.dodge !== 0) target = Math.min(target, ROUND_V);

    // Stuck behind the player's or a parked vehicle with no way round: creep up to it and push.
    const nudging = c.stuck > NUDGE_S && blockNudge && !!this.onNudge && blocker !== c.dodgeOf;
    if (gap < Infinity) target = Math.min(target, Math.max(0, nudging ? Math.min(CREEP_V, (gap - NUDGE_TOUCH / 2) * 1.5) : (gap - 1.5) * 1.1));
    if (nudging && blocker && gap < NUDGE_TOUCH && c.nudgeCd <= 0) {
      c.nudgeCd = NUDGE_GAP_S;
      this.push.x = sa * NUDGE_M;
      this.push.z = ca * NUDGE_M;
      this.onNudge!(c, blocker, this.push);
    }
    // Giving way nose to nose: back off, then wait a moment.
    if (c.holdT > 0) {
      c.holdT -= dt;
      target = 0;
    }
    // Vehicles waiting for each other in a circle count up past QUEUE_MAX: then they are stuck (F.1).
    // Behind a bus at its stop it is not waiting but held up: it honks and goes round.
    if (atRed || c.pulledIn > 0 || c.holdT > 0) {
      c.waiting = true;
      c.queue = 0;
    } else {
      c.waiting = blocker instanceof TrafficCar && blocker.waiting && blocker.pulledIn <= 0 && blocker.queue < QUEUE_MAX && gap < 6;
      c.queue = c.waiting ? (blocker as unknown as TrafficCar).queue + 1 : 0;
    }
    // Honk when held up by something that is not waiting at a light: after 1.5 s, then every few
    // seconds. Further back in a jam (what is ahead is held up by something else) only now and then.
    if (target < 1 && gap < 6 && !c.waiting) {
      c.blockedT += dt;
      const queued = blocker instanceof TrafficCar && blocker.blockedBy !== null && blocker.blockedBy !== c;
      if (c.blockedT > HONK_AFTER_S && c.honkCd <= 0 && (!queued || Math.random() < 0.02)) {
        c.honkCd = HONK_GAP_S + Math.random() * 3;
        this.onHonk(c);
      }
    } else c.blockedT = 0;
    const held = target < 0.5 && gap < 4 && !c.waiting;
    if (held) c.stuck += dt;
    else if (c.speed > 1) c.stuck = 0;
    // The vehicle ahead backs off towards us (giving way to someone): back off with it.
    if (blocker instanceof TrafficCar && blocker.backT > 0 && c.backT <= 0 && gap < 2.5 && Math.cos(blocker.a - c.a) > 0.5) {
      c.backT = blocker.backT;
      c.holdT = Math.max(c.holdT, blocker.holdT);
    }
    // Stuck: go round it if there is room (again and again; also when still held up by what it
    // went round), else, nose to nose with another vehicle, one of the two backs off.
    const settled = c.dodgeT > 2 || Math.abs(c.side - c.dodge) < 0.1;
    if (held && blocker && c.stuck > ROUND_S && c.dodgeCd <= 0 && c.backT <= 0 && !c.overtaking && (blocker !== c.dodgeOf || settled)) {
      if (!this.tryDodge(c, blocker, blockPerson, road, others)) {
        c.dodgeCd = ROUND_RETRY_S;
        if (blocker instanceof TrafficCar && blocker.blockedBy === c && this.givesWay(c, blocker, others)) {
          c.backT = BACK_S;
          c.holdT = HOLD_S;
        }
      }
    }
    // The last resort, so nothing jams for good: squeeze through, but never where the player can see.
    if ((c.stuck > GHOST_AFTER_S && !(this.visible?.(c.x, c.z) ?? true)) || (c.stuck > KNOT_S && blocker instanceof TrafficCar)) {
      c.ghost = GHOST_S;
      c.stuck = 0;
      c.dodge = 0;
      c.dodgeOf = null;
      c.backT = c.holdT = 0;
    }
    // Brake lamps: slowing down firmly, or standing still held up (red light, queue, kerb).
    const brake = c.speed > 0.3 ? target < c.speed - 1 : target < 0.5;
    if (brake !== c.braking) {
      c.braking = brake;
      setBrakeLight(c.mesh, brake);
    }
    if (c.backT > 0) {
      // Reversing straight back, while there is room behind.
      c.backT -= dt;
      if (this.roomBehind(c, others) > 0.4) {
        c.speed = -BACK_V;
        c.px -= sa * BACK_V * dt;
        c.pz -= ca * BACK_V * dt;
      } else {
        c.backT = 0;
        c.speed = 0;
      }
    } else {
      c.speed += Math.max(-18 * dt, Math.min(PULL[c.type] * dt, target - c.speed));
      if (!c.advance(c.speed * dt, () => this.extend(c))) {
        this.remove(c);
        return;
      }
    }
    c.place(dt, this.world);
  }

  /** Lane-sideways span of a body (m right of our lane) and how far ahead its ends are (from our middle). */
  private span(c: TrafficCar, b: Bumper, person: boolean, out: { lo: number; hi: number; near: number; far: number }): void {
    const sa = Math.sin(c.a), ca = Math.cos(c.a);
    const bt = VEHICLES[b.type];
    const r = person ? PERSON_R : bt.radius;
    out.lo = out.near = Infinity;
    out.hi = out.far = -Infinity;
    for (const off of person ? ONE_SPOT : bt.circles) {
      const ex = b.x + Math.sin(b.a) * off - c.x, ez = b.z + Math.cos(b.a) * off - c.z;
      const fw = ex * sa + ez * ca;
      const lat = c.side - (ex * ca - ez * sa);
      out.lo = Math.min(out.lo, lat - r);
      out.hi = Math.max(out.hi, lat + r);
      out.near = Math.min(out.near, fw - r);
      out.far = Math.max(out.far, fw + r);
    }
  }
  private readonly sp = { lo: 0, hi: 0, near: 0, far: 0 };

  /** Room on this road for a vehicle, in metres right of its lane: [left limit, right limit, where the other side starts]. */
  private roadRoom(c: TrafficCar, road: Road): [number, number, number] {
    const w = road.width;
    const half = VEHICLES[c.type].w / 2 + 0.1;
    const leftEdge = w * (road.oneway ? 0.35 : 0.25);
    const rightEdge = road.oneway ? w * 0.65 : this.divided.has(c.arc.road) ? w * 0.25 : w * 0.75;
    return [-leftEdge + half, rightEdge - half, road.oneway ? Infinity : w * 0.25];
  }

  /**
   * Stuck behind `b`: find a line past it that is on the road and clear, and steer onto it. Away
   * from the side it sits on; square ahead, round its right (its left when it faces us).
   */
  private tryDodge(c: TrafficCar, b: Bumper, person: boolean, road: Road, others: readonly Obstacle[]): boolean {
    const t = VEHICLES[c.type];
    const s = this.sp;
    this.span(c, b, person, s);
    const [lo, hi, centre] = this.roadRoom(c, road);
    const room = t.w / 2 + 0.3;
    const right = Math.max(c.side, s.hi + room), left = Math.min(c.side, s.lo - room);
    // Away from where it sits (two vehicles meeting at an angle part ways); square in our way:
    // round its right, or its left when it faces us (both keep left).
    const off = -((b.x - c.x) * Math.cos(c.a) - (b.z - c.z) * Math.sin(c.a)); // its middle, right of ours
    const leftFirst = off > 0.4 || (off > -0.4 && Math.cos(b.a - c.a) < -0.5 && !person);
    const reach = s.far + t.len + 1.5; // our middle this far past it pulls back in
    for (let k = 0; k < 2; k++) {
      const line = (k === 0) === leftFirst ? left : right;
      if (line < lo || line > hi || Math.abs(line - c.side) < 0.05) continue;
      const other = line + t.w / 2 > centre;
      if (!this.lineClear(c, line, reach, b, others, other)) continue;
      c.dodge = line;
      c.dodgeOf = b;
      c.dodgeT = 0;
      return true;
    }
    // Face to face with another vehicle and no room to get clear alone: each moves over as far as
    // it can, away from the other, and between them that may be enough.
    if (b instanceof TrafficCar && Math.cos(b.a - c.a) < -0.5) {
      const part = leftFirst ? Math.max(lo, left) : Math.min(hi, right);
      if (Math.abs(part - c.side) > 0.5 && this.lineClear(c, part, reach, b, others, part + t.w / 2 > centre)) {
        c.dodge = part;
        c.dodgeOf = b;
        c.dodgeT = 0;
        return true;
      }
    }
    return false;
  }

  /**
   * Is there room to move sideways onto `line` (m right of our lane) and drive on it for `reach`
   * metres? On the other side of the road, nothing may be coming either.
   */
  private lineClear(c: TrafficCar, line: number, reach: number, skip: Bumper, others: readonly Obstacle[], otherSide: boolean): boolean {
    const t = VEHICLES[c.type];
    const s = this.sp;
    const from = Math.min(c.side, line), to = Math.max(c.side, line);
    const near = t.len / 2 + 1;
    const rear = t.len / 2 + 0.1; // behind our back bumper is out of the way
    const blocks = (b: Bumper, person: boolean, follow: boolean, coming: boolean): boolean => {
      if (Math.abs(b.x - c.x) > reach + ONCOMING_M + 10 || Math.abs(b.z - c.z) > reach + ONCOMING_M + 10) return false;
      this.span(c, b, person, s);
      const pad = t.w / 2 + 0.2;
      // Beside us: anything between here and the new line is in the way of moving over.
      if (s.far > -rear && s.near < near && s.hi > from - pad && s.lo < to + pad) return true;
      // Ahead on the new line (following something that drives on is fine).
      if (!follow && s.far > -rear && s.near < reach && s.hi > line - pad && s.lo < line + pad) return true;
      // Coming the other way down the new line.
      return coming && s.far > -5 && s.near < reach + ONCOMING_M && s.hi > line - pad - 1.5 && s.lo < line + pad + 1.5;
    };
    for (const o of this.cars) {
      if (o === c || o === skip || o.ghost > 0) continue;
      const dir = Math.cos(o.a - c.a);
      if (blocks(o, false, dir > 0.5 && o.speed > 2 && o.wreck <= 0, otherSide && dir < -0.3 && o.wreck <= 0)) return false;
    }
    for (const o of others) {
      if (o.body === skip) continue;
      const coming = otherSide && !o.still && !o.person && Math.cos(o.body.a - c.a) < -0.3;
      if (blocks(o.body, !!o.person, false, coming)) return false;
    }
    return true;
  }

  /** Going round something: carry on until past it; give up (before drawing level) if it takes too long or traffic comes. */
  private keepDodge(c: TrafficCar, road: Road, dt: number): void {
    c.dodgeT += dt;
    const b = c.dodgeOf;
    const t = VEHICLES[c.type];
    let end = !b;
    if (b) {
      const s = this.sp;
      this.span(c, b, false, s);
      const beside = s.near < t.len / 2 + 0.3;
      if (s.far < -t.len / 2 - 1 || s.near > 30) end = true; // past it, or it went away
      else if (!beside && (c.dodgeT > ROUND_MAX_S || c.yieldT > 0 || c.pulledIn > 0 || c.overtaking || (c.dodge + t.w / 2 > this.roadRoom(c, road)[2] && this.oncoming(c, c.dodge, 25)))) {
        end = true;
        c.dodgeCd = 1.5;
      }
    }
    if (end) {
      c.dodge = 0;
      c.dodgeOf = null;
    }
  }

  /**
   * Two traffic vehicles each waiting for the other (side by side where two lanes merge, or
   * already touching): is `c` the one to drive on? The one in front (else the older one), when
   * driving straight on cannot touch the other, or they touch already (only driving out unpicks it).
   */
  private leadsTangle(c: TrafficCar, o: TrafficCar): boolean {
    const dc = (c.x - o.x) * Math.sin(c.a) + (c.z - o.z) * Math.cos(c.a);
    const dO = (o.x - c.x) * Math.sin(o.a) + (o.z - c.z) * Math.cos(o.a);
    if (Math.abs(dc - dO) > 0.2 ? dc < dO : c.nid > o.nid) return false;
    if (overlap(c, o)) return true;
    const sa = Math.sin(c.a), ca = Math.cos(c.a);
    const ot = VEHICLES[o.type];
    const touch = VEHICLES[c.type].radius + ot.radius; // the same test as `overlap`
    for (const off of ot.circles) {
      const ex = o.x + Math.sin(o.a) * off - c.x, ez = o.z + Math.cos(o.a) * off - c.z;
      if (ex * sa + ez * ca > 0 && Math.abs(ex * ca - ez * sa) < touch) return false;
    }
    return true;
  }

  /**
   * About to enter a junction without lights: is a vehicle from another road driving through it,
   * or coming up to it and nearer (the older one first when level)?
   */
  private junctionBusy(c: TrafficCar, laneLeft: number): boolean {
    const node = c.arc.to;
    const [nx, nz] = this.graph.map.graph.nodes[node];
    for (const o of this.cars) {
      if (o === c || o.ghost > 0 || o.wreck > 0 || o.arc.edge === c.arc.edge) continue;
      const dx = o.x - nx, dz = o.z - nz;
      if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
      // Only those on the move: one standing (held up, or waiting itself) is in the way or not,
      // which looking ahead sees; waiting for it could make a ring of waits.
      if (o.speed < 0.5) continue;
      if (o.arc.from === node) {
        if (Math.hypot(dx, dz) < BOX_M) return true;
      } else if (o.arc.to === node) {
        const l = o.left();
        if (l < GIVE_LOOK_M && (l < laneLeft - 0.5 || (l <= laneLeft + 0.5 && o.nid < c.nid))) return true;
      }
    }
    return false;
  }

  /** Can it move `step` metres sideways (right +) without touching anything beside it? */
  private sideClear(c: TrafficCar, step: number, others: readonly Obstacle[]): boolean {
    for (const o of this.cars) if (o !== c && o.ghost <= 0 && this.beside(c, step, o, false)) return false;
    for (const o of others) if (this.beside(c, step, o.body, !!o.person)) return false;
    return true;
  }

  /** Is `b` beside the vehicle, on the side it is moving to, within `step` metres? */
  private beside(c: TrafficCar, step: number, b: Bumper, person: boolean): boolean {
    const t = VEHICLES[c.type];
    const reach = t.len + 4;
    if (Math.abs(b.x - c.x) > reach || Math.abs(b.z - c.z) > reach) return false;
    const s = this.sp;
    this.span(c, b, person, s);
    if (s.near > t.len / 2 + 0.3 || s.far < -t.len / 2 - 0.1) return false;
    const to = c.side + step;
    return step > 0 ? s.lo > c.side && s.lo < to + t.w / 2 + 0.1 : s.hi < c.side && s.hi > to - t.w / 2 - 0.1;
  }

  /** Free metres straight behind a vehicle (for reversing). */
  private roomBehind(c: TrafficCar, others: readonly Obstacle[]): number {
    const t = VEHICLES[c.type];
    const sa = Math.sin(c.a), ca = Math.cos(c.a);
    let room = Infinity;
    const check = (b: Bumper, person: boolean): void => {
      if (Math.abs(b.x - c.x) > 25 || Math.abs(b.z - c.z) > 25) return;
      const bt = VEHICLES[b.type];
      const r = person ? PERSON_R : bt.radius;
      for (const off of person ? ONE_SPOT : bt.circles) {
        const ex = b.x + Math.sin(b.a) * off - c.x, ez = b.z + Math.cos(b.a) * off - c.z;
        const fw = ex * sa + ez * ca;
        if (fw >= 0) continue;
        if (Math.abs(ex * ca - ez * sa) >= t.w / 2 + r + 0.15) continue;
        room = Math.min(room, -fw - t.len / 2 - r);
      }
    };
    for (const o of this.cars) if (o !== c && o.ghost <= 0) check(o, false);
    for (const o of others) check(o.body, !!o.person);
    return room;
  }

  /**
   * Two vehicles nose to nose and neither can go round: which one backs off? The one that pulled
   * out to go round something, else the newer one; but only one with room behind it.
   */
  private givesWay(c: TrafficCar, o: TrafficCar, others: readonly Obstacle[]): boolean {
    // A queue stops 1.5 m apart: at least a little room behind the last car in it.
    if (this.roomBehind(c, others) < 1) return false;
    if (this.roomBehind(o, others) < 1 || o.backT > 0) return o.backT <= 0;
    const cd = c.dodge !== 0, od = o.dodge !== 0;
    if (cd !== od) return cd;
    if (c.nid !== o.nid) return c.nid > o.nid;
    return this.cars.indexOf(c) > this.cars.indexOf(o);
  }

  /**
   * Start running a vehicle a friend's phone ran (Phase S, task S.7: handed to us, or its
   * owner left): same id, look, place, speed and damage, on the lane that matches its heading.
   */
  adopt(w: { id: number; type: VehicleType; ci: number; x: number; z: number; y: number; h: number; v: number; hp: number; wreck: boolean; blown: boolean; people: number }): TrafficCar | null {
    const p = this.graph.nearest(w.x, w.z, 30);
    if (!p) return null;
    const e = this.graph.map.graph.edges[p.edge];
    const arcs = [...this.graph.out[e.a], ...this.graph.out[e.b]].filter((a) => a.edge === p.edge && a.legal);
    let best: { arc: Arc; lane: [number, number][]; i: number; score: number } | null = null;
    for (const arc of arcs) {
      const lane = this.graph.lane(arc);
      if (lane.length < 2) continue;
      // The lane segment nearest the vehicle, and how well it points its way.
      let bi = 0, bd = Infinity;
      for (let i = 0; i + 1 < lane.length; i++) {
        const d = Math.hypot((lane[i][0] + lane[i + 1][0]) / 2 - w.x, (lane[i][1] + lane[i + 1][1]) / 2 - w.z);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const dir = Math.atan2(lane[bi + 1][0] - lane[bi][0], lane[bi + 1][1] - lane[bi][1]);
      const score = Math.cos(dir - w.h) - bd * 0.05;
      if (!best || score > best.score) best = { arc, lane, i: bi, score };
    }
    if (!best) return null;
    const car = new TrafficCar(w.type, vehicleColour(w.type, w.ci), w.x, w.z, w.h, w.y);
    car.ci = w.ci;
    car.nid = w.id;
    car.arc = best.arc;
    car.path = best.lane.slice(best.i + 1);
    car.speed = Math.max(0, w.v);
    car.hp = w.hp;
    if (w.wreck || w.hp <= 0) car.wreck = 0.001;
    car.blown = w.blown;
    setDamageLook(car.mesh, car.hp, car.blown);
    lightIfAmbulance(car);
    addPassengers(car, w.people);
    car.settle(this.world);
    this.cars.push(car);
    this.scene.add(car.mesh);
    return car;
  }

  /** Something coming the other way in the lane we would overtake in, within a distance ahead. */
  private oncoming(c: TrafficCar, shift: number, ahead: number): boolean {
    const sa = Math.sin(c.a), ca = Math.cos(c.a);
    for (const o of this.cars) {
      if (o === c || Math.cos(o.a - c.a) > -0.3) continue;
      const dx = o.x - c.x, dz = o.z - c.z;
      const fw = dx * sa + dz * ca;
      if (fw < -5 || fw > ahead) continue;
      // Right of forward is (-cos a, sin a); the overtaking line is shift metres that way.
      const right = -dx * ca + dz * sa;
      if (Math.abs(right - (shift - c.side)) < 3) return true;
    }
    return false;
  }

  /** Pick the next road at the end of this one and add its lane to the path. */
  private extend(c: TrafficCar): boolean {
    const here = c.arc.to;
    const all = this.graph.out[here].filter((a) => a.legal);
    // Never onto a road without traffic (F.1), unless there is nothing else.
    const open = all.filter((a) => busyOf(this.graph.map.roads[a.road]) !== 'none');
    let options = open.filter((a) => a.edge !== c.arc.edge);
    if (options.length === 0) options = open.length ? open : all.filter((a) => a.edge !== c.arc.edge); // dead end: turn round
    if (options.length === 0) options = all;
    if (options.length === 0) return false;
    const big = VEHICLES[c.type].len > 6;
    const weight = (a: Arc): number => {
      const road = this.graph.map.roads[a.road];
      return big && !supportsHeavyTraffic(road) ? 0.02 : Math.max(0.01, (road.width - 3) ** 2 * TURN_WEIGHT[busyOf(road)]);
    };
    let r = Math.random() * options.reduce((s, a) => s + weight(a), 0);
    const arc = options.find((a) => (r -= weight(a)) <= 0) ?? options[options.length - 1];
    c.arc = arc;
    c.path.push(...this.graph.lane(arc));
    return true;
  }

  /** A main-road edge by length (F.1), close ones more often. */
  private mainSpot(mains: readonly MainRoad[]): { edge: number; x: number; z: number } {
    let r = Math.random() * mains.reduce((s, m) => s + m.share, 0);
    const m = mains.find((q) => (r -= q.share) <= 0) ?? mains[mains.length - 1];
    const e = this.graph.map.graph.edges[m.edge];
    const [x, z] = pointAlong(this.graph.map.roads[e.road].pts.slice(e.i0, e.i1 + 1), Math.random() * e.len);
    return { edge: m.edge, x, z };
  }

  private trySpawn(focus: { x: number; z: number }, min: number, others: readonly Obstacle[], mains: readonly MainRoad[], mainNear: boolean): void {
    const ang = Math.random() * Math.PI * 2;
    const dist = min + Math.random() * (SPAWN_MAX - min);
    const p = mains.length ? this.mainSpot(mains) : this.graph.nearest(focus.x + Math.sin(ang) * dist, focus.z + Math.cos(ang) * dist, 60);
    if (!p || Math.hypot(p.x - focus.x, p.z - focus.z) > DESPAWN || Math.hypot(p.x - focus.x, p.z - focus.z) < min) return;
    // Not in front of a friend either (Phase S): they would see it pop up.
    if (this.others.some((o) => Math.hypot(p.x - o.x, p.z - o.z) < min)) return;
    const e = this.graph.map.graph.edges[p.edge];
    const road = this.graph.map.roads[e.road];
    const busy = busyOf(road);
    if (busy === 'none' || e.len < 12) return;
    if (busy !== 'main') {
      // Lanes stay light, and main roads always keep a share.
      let lanes = 0, off = 0;
      for (const c of this.cars) {
        const b = busyOf(this.graph.map.roads[c.arc.road]);
        if (b === 'lane') lanes++;
        if (b !== 'main') off++;
      }
      if (off >= this.count * (mainNear ? OFF_MAIN_SHARE : NO_MAIN_SHARE) || (busy === 'lane' && lanes >= this.count * LANE_SHARE)) return;
    }
    let r = Math.random();
    let type = MIX.find(([, share]) => (r -= share) <= 0)?.[0] ?? 'car';
    if (VEHICLES[type].len > 6 && !supportsHeavyTraffic(road)) type = 'car';
    const dirs = [...this.graph.out[e.a], ...this.graph.out[e.b]].filter((a) => a.edge === p.edge && a.legal);
    if (!dirs.length) return;
    const arc = dirs[Math.floor(Math.random() * dirs.length)];
    const lane = this.graph.lane(arc);
    const i = Math.floor(Math.random() * (lane.length - 1));
    const f = Math.random();
    const x = lane[i][0] + (lane[i + 1][0] - lane[i][0]) * f;
    const z = lane[i][1] + (lane[i + 1][1] - lane[i][1]) * f;
    // The spot on the lane can be far from p on a long edge.
    if (Math.hypot(x - focus.x, z - focus.z) < min || this.others.some((o) => Math.hypot(x - o.x, z - o.z) < min)) return;
    if (Math.hypot(x - focus.x, z - focus.z) > DESPAWN) return;
    const near = (o: { x: number; z: number }): boolean => Math.hypot(o.x - x, o.z - z) < SPACE;
    if (this.cars.some(near) || others.some((o) => near(o.body))) return;
    const heading = Math.atan2(lane[i + 1][0] - lane[i][0], lane[i + 1][1] - lane[i][1]);
    // A flyover's road is up on its deck; everything else starts on the ground.
    const y = this.world.heightAt(x, z, road.lift || road.bridge ? 1e9 : this.world.heightAt(x, z, -1e9) + 0.5);
    const ci = Math.floor(Math.random() * 8);
    const car = new TrafficCar(type, vehicleColour(type, ci), x, z, heading, y);
    if (others.some((o) => overlap(car, o.body))) return;
    car.ci = ci;
    car.arc = arc;
    car.path = lane.slice(i + 1);
    car.speed = 4;
    lightIfAmbulance(car);
    // Passengers: a pillion on some bikes, people in the back of some autos.
    const people = type === 'bike' ? (Math.random() < 0.35 ? 1 : 0) : type === 'auto' ? Math.floor(Math.random() * 3) : 0;
    addPassengers(car, people);
    car.nid = this.nextId();
    car.settle(this.world);
    this.cars.push(car);
    this.scene.add(car.mesh);
  }
}

/** Does `o` wait for `c`, straight or through a short ring of vehicles waiting for each other? */
function waitsFor(o: TrafficCar, c: TrafficCar): boolean {
  let x: Bumper | null = o.blockedBy;
  for (let k = 0; k < 4 && x instanceof TrafficCar; k++) {
    if (x === c) return true;
    x = x.blockedBy;
  }
  return x === c;
}

/** An ambulance in traffic is always on a call: lights flashing until it is wrecked. */
function lightIfAmbulance(car: TrafficCar): void {
  if (car.type !== 'ambulance' || car.wreck > 0 || car.blown) return;
  car.lit = true;
  setAmbulanceLights(car.mesh, true);
}

/** Passengers: a pillion on a bike, people in the back of an auto (same shirts on every screen). */
export function addPassengers(car: { mesh: THREE.Object3D; type: VehicleType; people: number }, n: number): void {
  car.people = n;
  for (let k = 1; k <= n; k++) car.mesh.add(seatedFigure(car.type, k, PASSENGER_SHIRTS[k % PASSENGER_SHIRTS.length]));
}

