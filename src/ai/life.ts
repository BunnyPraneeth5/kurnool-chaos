import type * as THREE from 'three';
import { civicGuards } from '../civic/vehicles';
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
import { PoliceCase, againstPolice, starsAfter, type Crime } from './policeCase';
import { clearLine } from './sight';

// The city's life around this player: traffic, people, cops and heat (TASKS 5.2, 5.3).
// In a room each phone runs the life around its own player and friends draw copies of it
// (Phase S, src/net/sharedWorld.ts).

/** People this close with a clear view see a crime (and may ring the police). */
const WITNESS_M = 45;
/** Police this close with a clear view see it themselves. */
const POLICE_SEE_M = 60;
/** The traffic policeman's stand and a little more (m from its middle). */
const STAND_M = 2.2;
/** How high eyes are above the ground (m). */
const EYES_M = 1.3;
/** Whoever rings runs off for this long first. */
const CALLER_RUNS_S = 2;

/** News of the police for the player. shout: they saw it; ringing: someone calls them; the rest: policeCase.ts, cops.ts. */
export type LawNews = 'shout' | 'ringing' | 'cut' | 'search' | CopEvent;

/** Someone on the street: ours or a friend's. */
type Person = { nid: number; x: number; y: number; z: number };

export class Life {
  readonly graph: RoadGraph;
  readonly traffic: Traffic;
  readonly cops: Cops;
  /** Game rounds turn cops off (a Chor–Police round has its own police). */
  calm = false;
  /** Most Wanted (an event) starts you at 3 stars: lasting there does not bring the fourth. */
  bounty = false;
  readonly law = new PoliceCase();
  /** Police that are not in `cops` (officers on foot, friends' cops): they see crimes too. */
  moreEyes: () => readonly { x: number; z: number }[] = () => [];
  /** What happened with the police; the game reads and empties it every frame. */
  readonly news: LawNews[] = [];
  private readonly obstacles: Obstacle[] = [];
  readonly junctions: Junctions;
  readonly peds: Pedestrians;
  private lastPos: { x: number; z: number } | null = null;
  /** Friends' people in the road (Phase S, set by the shared world): traffic stops for them too. */
  readonly ghostInRoad: { body: Bumper; down: boolean }[] = [];
  /** True for the frame in which the player ran a red light (points and the radio; the police do not mind). */
  ranRed = false;

  /** Network ids for everything this screen spawns (Phase S); a room sets our slot. */
  private ids = new IdSource(0);

  /** Constables who stand guard at public buildings. */
  private readonly guards: readonly { x: number; z: number }[];

  constructor(map: MapData, scene: THREE.Scene, private readonly world: CollisionWorld, trafficCount: number, pedCount: number) {
    this.graph = new RoadGraph(map);
    this.guards = civicGuards(map);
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
    this.ranRed = false;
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
        this.ranRed = true;
        return;
      }
    }
  }

  /**
   * One frame. `parked` are vehicles that do not move, `moving` the player's own vehicle,
   * friends' vehicles and the player on foot (traffic stops for them).
   */
  update(dt: number, focus: { x: number; z: number; a: number; speed: number; driving: boolean; walk?: number; quiet?: boolean; home?: boolean }, parked: readonly Bumper[], moving: readonly Bumper[]): void {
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
    else this.ranRed = false;
    flashLightBars(performance.now());
    if (this.calm) {
      this.forget();
      return;
    }
    const ev = this.cops.update(dt, focus);
    if (ev) this.news.push(ev);
    if (ev === 'busted') this.law.clear();
    else if (ev === 'spotted') this.cops.add(1, focus);
    this.runCase(dt, focus);
  }

  /** The police case: the call goes on, is cut, or brings the police. */
  private runCase(dt: number, me: { x: number; z: number }): void {
    this.checkCaller();
    const e = this.law.update(dt, this.cops.heat, this.cops.seen && !this.bounty, me);
    if (!e) return;
    this.hangUp();
    if (e.k === 'star') this.cops.add(e.to - this.cops.heat, me);
    else if (e.k === 'search') {
      this.cops.search(e.x, e.z);
      this.news.push('search');
    }
  }

  /** The person ringing the police now, if we still see them. */
  caller(): Person | null {
    const id = this.law.call?.id;
    if (id === undefined) return null;
    return this.peds.everyone().find((p) => p.nid === id) ?? this.peds.extra.find((p) => p.nid === id) ?? null;
  }

  /** Whoever was knocked down cannot ring any more. */
  private checkCaller(): void {
    const id = this.law.call?.id;
    if (id === undefined) return;
    if (!this.peds.everyone().some((p) => p.nid === id && p.down > 0) && !this.peds.extra.some((p) => p.nid === id && p.down)) return;
    this.law.cut();
    this.hangUp();
    this.news.push('cut');
  }

  /** Nobody rings (any more): people walk on. */
  private hangUp(): void {
    for (const p of this.peds.everyone()) p.calling = p.nid === this.law.call?.id;
  }

  /** No police, no stars, no case (knocked out, caught, a cheat, a game round). */
  forget(): void {
    if (this.cops.heat || this.cops.cops.length || this.cops.searching) this.cops.clear();
    if (this.law.call) {
      this.law.clear();
      this.hangUp();
    }
    this.law.clear();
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

  /**
   * A crime at `at`. No star yet: the police see it themselves and react, or a person who saw
   * it rings them, or nobody saw it and nothing happens. `victim` is too busy to ring.
   * `known`: the police hear of it whoever saw it (the Collector's own car).
   */
  crime(kind: Crime, at: { x: number; z: number }, victim: Person | null = null, known = false): void {
    if (this.calm) return;
    const heat = this.cops.heat;
    if (againstPolice(kind) || (starsAfter(kind, heat) > heat && (known || this.policeSee(at)))) {
      if (this.law.spotted(kind, heat)) this.news.push('shout');
      return;
    }
    this.checkCaller(); // it may have been the caller you hit
    if (!this.law.wantsCaller(heat)) return;
    const who = this.witness(at, victim);
    if (!who) return;
    this.law.ring(who.nid, kind, at.x, at.z);
    this.hangUp();
    const own = this.peds.everyone().find((p) => p.nid === who.nid);
    if (own) this.peds.runFrom(own, at.x, at.z, CALLER_RUNS_S);
    this.news.push('ringing');
  }

  private sees(x: number, z: number, at: { x: number; z: number }, reach: number): boolean {
    return Math.hypot(x - at.x, z - at.z) < reach && clearLine(this.world, x, z, at.x, at.z, this.world.heightAt(at.x, at.z) + EYES_M);
  }

  /** Do the police have a clear view of this place? */
  private policeSee(at: { x: number; z: number }): boolean {
    if (this.cops.cops.some((c) => c.wreck <= 0 && this.sees(c.x, c.z, at, POLICE_SEE_M))) return true;
    if (this.guards.some((g) => this.sees(g.x, g.z, at, POLICE_SEE_M))) return true;
    if (this.moreEyes().some((o) => this.sees(o.x, o.z, at, POLICE_SEE_M))) return true;
    // The traffic policeman looks over his own (solid) stand.
    return this.junctions.near(at.x, at.z, POLICE_SEE_M).some((j) => {
      const k = Math.min(1, STAND_M / (Math.hypot(at.x - j.x, at.z - j.z) || 1));
      return j.police && this.sees(j.x + (at.x - j.x) * k, j.z + (at.z - j.z) * k, at, POLICE_SEE_M);
    });
  }

  /** The nearest person who saw it. */
  private witness(at: { x: number; z: number }, victim: Person | null): Person | null {
    const near: { p: Person; d: number }[] = [];
    const look = (p: Person, down: boolean): void => {
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (!down && p !== victim && d < WITNESS_M) near.push({ p, d });
    };
    for (const p of this.peds.everyone()) look(p, p.down > 0);
    for (const p of this.peds.extra) look(p, p.down);
    near.sort((a, b) => a.d - b.d);
    return near.find(({ p }) => this.sees(p.x, p.z, at, WITNESS_M))?.p ?? null;
  }
}
