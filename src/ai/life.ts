import type * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import type { MapData } from '../map/types';
import type { Bumper } from '../vehicles/hull';
import { flashLightBars } from '../modes/visuals';
import { roadY } from '../map/roads';
import { setRoadsUnderfoot } from '../map/standing';
import { RoadGraph } from './graph';
import { Traffic, type Obstacle, type TrafficCar } from './traffic';
import { Cops, type CopEvent } from './cops';
import { junctionsOf, lightFor, type Junctions } from './junctions';
import { Pedestrians } from './pedestrians';
import { IdSource } from '../net/owners';

// The city's life around this player: traffic, people, cops and heat (TASKS 5.2, 5.3).
// In a room each phone runs the life around its own player and friends draw copies of it
// (Phase S, src/net/sharedWorld.ts).

const CRIME_COOLDOWN_S = 5;

export class Life {
  readonly graph: RoadGraph;
  readonly traffic: Traffic;
  readonly cops: Cops;
  /** Game rounds turn cops off (a Chor–Police round has its own police). */
  calm = false;
  private crimeCd = 0;
  private readonly obstacles: Obstacle[] = [];
  readonly junctions: Junctions;
  readonly peds: Pedestrians;
  private lastPos: { x: number; z: number } | null = null;
  /** Friends' people in the road (Phase S, set by the shared world): traffic stops for them too. */
  readonly ghostInRoad: { body: Bumper; down: boolean }[] = [];
  /** Set for the frame in which the player ran a red light: whether a cop or traffic policeman saw it. */
  ranRed: { seen: boolean } | null = null;

  /** Network ids for everything this screen spawns (Phase S); a room sets our slot. */
  private ids = new IdSource(0);

  constructor(map: MapData, scene: THREE.Scene, private readonly world: CollisionWorld, trafficCount: number, pedCount: number) {
    this.graph = new RoadGraph(map);
    setRoadsUnderfoot((x, z, margin) => {
      const road = this.graph.roadAt(x, z, margin);
      return road && roadY(road.kind, false);
    });
    const nextId = (): number => this.ids.next();
    this.traffic = new Traffic(scene, this.graph, world, trafficCount, nextId);
    this.cops = new Cops(scene, this.graph, world, nextId);
    this.junctions = junctionsOf(map, this.graph);
    this.peds = new Pedestrians(scene, this.graph, world, pedCount, nextId);
  }

  /** A new network id (cops on foot use it too). */
  newId(): number {
    return this.ids.next();
  }

  /** In a room: ids carry our slot, so they are unique in the room. */
  setSlot(slot: number): void {
    this.ids = new IdSource(slot);
  }

  /** Did the player just drive past a red light's stop line? */
  private checkRed(f: { x: number; z: number; a: number; speed: number }): void {
    this.ranRed = null;
    const last = this.lastPos;
    this.lastPos = { x: f.x, z: f.z };
    if (!last || Math.abs(f.speed) < 3 || Math.hypot(f.x - last.x, f.z - last.z) > 10) return;
    const now = Date.now();
    for (const j of this.junctions.near(f.x, f.z, 70)) {
      for (const ap of j.approaches) {
        if (lightFor(j, ap.group, now) !== 'red') continue;
        const ux = Math.sin(ap.heading), uz = Math.cos(ap.heading);
        const fwNow = (f.x - ap.stop[0]) * ux + (f.z - ap.stop[1]) * uz;
        const fwPrev = (last.x - ap.stop[0]) * ux + (last.z - ap.stop[1]) * uz;
        const lat = (f.x - ap.stop[0]) * uz - (f.z - ap.stop[1]) * ux;
        if (!(fwPrev < 0 && fwNow >= 0) || Math.abs(lat) > ap.hw + 1.5) continue;
        if (Math.cos(f.a - ap.heading) < 0.6) continue;
        const seen = j.police || this.cops.cops.some((c) => Math.hypot(c.x - f.x, c.z - f.z) < 120);
        this.ranRed = { seen };
        return;
      }
    }
  }

  /**
   * One frame. `parked` are vehicles that do not move, `moving` the player's own vehicle,
   * friends' vehicles and the player on foot (traffic stops for them).
   */
  update(dt: number, focus: { x: number; z: number; a: number; speed: number; driving: boolean; walk?: number; quiet?: boolean; home?: boolean }, parked: readonly Bumper[], moving: readonly Bumper[]): CopEvent | null {
    this.crimeCd = Math.max(0, this.crimeCd - dt);
    const o = this.obstacles;
    o.length = 0;
    for (const b of parked) o.push({ body: b, still: true });
    // The last one is the player: on foot they are only in the way when really in a vehicle's path.
    // Only the player's own vehicle may be shoved by stuck traffic; friends' vehicles may not.
    moving.forEach((b, i) => o.push(i === moving.length - 1 && !focus.driving ? { body: b, person: true, still: Math.abs(focus.walk ?? 0) < 0.6 } : { body: b, nudge: i === moving.length - 1 }));
    for (const c of this.cops.cops) o.push({ body: c });
    for (const p of this.peds.inRoad) o.push({ body: p.body, person: true, still: p.down });
    for (const p of this.ghostInRoad) o.push({ body: p.body, person: true, still: p.down });
    // Standing barricades and cones (Phase R.6): steer round them like a parked vehicle.
    for (const it of this.world.standingItems(focus.x, focus.z, 300)) o.push({ body: { x: it.x, z: it.z, a: it.a, type: 'bike' }, still: true });
    this.traffic.update(dt, focus, o);
    // People jump out of the way of everything that moves.
    const movers: { b: Bumper; speed: number }[] = [];
    for (const c of this.traffic.cars) movers.push({ b: c, speed: c.speed });
    for (const c of this.cops.cops) movers.push({ b: c, speed: c.speed });
    // Your own figure on foot does not scare anyone.
    for (const b of moving) movers.push({ b, speed: b.speed ?? 0 });
    const player = focus.driving ? movers[movers.length - 1] ?? null : null;
    if (player) player.speed = focus.speed;
    this.peds.update(dt, focus, movers, player);
    if (focus.driving) this.checkRed(focus);
    else this.ranRed = null;
    flashLightBars(performance.now());
    if (this.calm) {
      if (this.cops.heat) this.cops.clear();
      return null;
    }
    return this.cops.update(dt, focus);
  }

  /** Vehicles the player's vehicle bumps into (traffic gives way, cops too). */
  solid(): Bumper[] {
    return [...this.traffic.solid(), ...this.cops.cops];
  }

  isCop(b: Bumper): boolean {
    return (this.cops.cops as Bumper[]).includes(b);
  }

  isTraffic(b: Bumper): b is TrafficCar {
    return (this.traffic.cars as Bumper[]).includes(b);
  }

  /** A crime: raise the heat (at most once every 5 s). True if it counted. */
  crime(n: number, at: { x: number; z: number }): boolean {
    if (this.calm || this.crimeCd > 0) return false;
    this.crimeCd = CRIME_COOLDOWN_S;
    this.cops.add(n, at);
    return true;
  }
}
