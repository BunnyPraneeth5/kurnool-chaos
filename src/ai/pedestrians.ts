import * as THREE from 'three';
import { createPedestrianShade } from '../world/pedestrianModels';
import { STREET } from '../people/cast';
import { Crowd, type Clip } from '../people/crowd';
import type { Look } from '../people/figure';
import { Staff, type Job } from '../civic/staff';
import { shoeLift } from '../map/standing';
import type { CollisionWorld } from '../map/collision';
import { VEHICLES } from '../vehicles/params';
import { hullDistance, type Bumper } from '../vehicles/hull';
import { pointAlong, type RoadGraph } from './graph';
import { busyOf } from './traffic';
import { Footpaths, awayFromRoad, crossingSafe, type Foot, type Link, type Mover } from './footpaths';
import { Tumble, runOverForce } from '../combat/tumble';

// Pedestrians (task H.8, reworked in F.1): people walking on the strips beside the roads around
// the player (fewer on low quality; src/ai/footpaths.ts). They go over a road only at a junction
// and only when nothing can reach them, and run away from the road when scared. The player can
// run them over (F.2). Outfits use instanced meshes shared by local and remote people.

const SPAWN_MIN = 35;
const SPAWN_MAX = 150;
const DESPAWN = 190;
/** Most people are on the main roads (Bunny 2026-12-30): this share of new ones when one is close by... */
const MAIN_SHARE = 0.75;
/** ...and only this share of the people in a colony with no main road near. */
const COLONY_SHARE = 0.7;
/** With fewer than this share on the main roads, someone this far away (m) elsewhere makes room. */
const MOVE_SHARE = 0.55;
const MOVE_M = 95;
const WALK = 1.3; // m/s
const CROSS_CHANCE = 0.45; // at a junction, go over a road (when it is safe)
const CROSS_SPEED = 2; // m/s, people do not dawdle in the road
const HURRY_SPEED = 3.8; // something fast turned up while they are in the road
const KERB_WAIT_S = 12; // then they give up and walk on
const CHECK_S = 0.4; // how often someone waiting looks again
const STUCK_S = 2;
const DODGE_SPEED = 6;
/** With this many people or fewer we are on low graphics. Near people at work, at least this share of the street's people stays. */
const FEW = 30, LEAST = 0.4;
/** Faster than this (m/s) they are drawn running. */
const RUN_FROM = 2.7;

export interface Ped {
  /** network id in a room (Phase S) */
  nid: number;
  /** who they are (an index in STREET, people/cast.ts), the same on every screen */
  shirt: number;
  /** the strip they walk on (null: none near, they stand where they are) */
  foot: Foot | null;
  /** the point of it they are walking to, and which way along it */
  i: number;
  dir: 1 | -1;
  speed: number;
  /** going over a road right now */
  crossing: boolean;
  /** waiting at the kerb for this way over, and for how long */
  wait: Link | null;
  waited: number;
  /** seconds to the next look (kerb, strip search) */
  check: number;
  stuck: number;
  /** off their strip (ran, jumped or thrown): find the nearest one again */
  lost: boolean;
  /** dodge push, fades */
  vx: number;
  vz: number;
  x: number;
  z: number;
  y: number;
  a: number;
  /** seconds left lying down after a hit (task M.8); they are never hurt for good */
  down: number;
  /** seconds left running away, and which way */
  flee: number;
  fx: number;
  fz: number;
  /** they saw a crime and stand ringing the police (src/ai/policeCase.ts) */
  calling?: boolean;
  /** F.2: thrown by a hit or a vehicle (floppy body), made on the first knock */
  tum?: Tumble;
  /** somebody at work at a public building (src/civic/staff.ts): on this phone only, never sent to friends */
  job?: Job;
}

/** Children run about at the public buildings; nothing ever hurts them. */
export const isKid = (p: Ped): boolean => p.job?.spot.who === 'kid';

/** Everybody who can be drawn here: the street's people first (their number travels to friends), then those who only work at the public buildings. */
const LOOKS: readonly Look[] = [...STREET, { who: 'constable' }, { who: 'kid' }];

const FLEE_SPEED = 5;
/** Friends' people drawn with ours in a room (Phase S): room for this many more. */
export const EXTRA_CAP = 64;

/** A person a friend's phone runs, as drawn here (src/net/sharedWorld.ts). */
export interface DrawnPed {
  nid: number;
  x: number;
  y: number;
  z: number;
  a: number;
  down: boolean;
  shirt: number;
}
const KNOCK_DOWN_S = 2.5;
/** F.2: the person's hip height in the model (they tumble round it). */
const PED_HIP = 0.9;
/** F.2: the player's vehicle runs someone over at this speed or more (m/s). */
const RUN_OVER_SPEED = 5;

export class Pedestrians {
  readonly peds: Ped[] = [];
  /** The people at work at the public buildings near you. */
  readonly staff: Staff | null;
  private readonly crowd: Crowd;
  private readonly shade: THREE.InstancedMesh;
  private readonly graph: RoadGraph;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly lie = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  /** People on the road surface right now: traffic stops for them, and steers round those lying down. */
  readonly inRoad: { body: Bumper; down: boolean }[] = [];
  readonly paths: Footpaths;
  /** main-road edges people can walk along, and their middles */
  private readonly mains: { edge: number; len: number; x: number; z: number }[] = [];
  private readonly mainEdges = new Set<number>();
  /** the ones close to the player (looked up twice a second) */
  private near: { edge: number; len: number }[] = [];
  private lookT = 0;
  /** The same people as `inRoad` (for the shared world's in-road flag, Phase S). */
  readonly inRoadPeds: Ped[] = [];
  /** Set for a frame when the player drove fast right past someone on the roadside. */
  scared = false;
  /** Friends' people, drawn with ours (set by the shared world each frame). */
  extra: readonly DrawnPed[] = [];
  /** Friends' people in our bubble: they count towards `count` (Phase S, merged bubbles do not double). */
  extraNear = 0;
  /** F.2: the player's vehicle ran someone over (points, heat, effects in the game). */
  onRunOver: (p: Ped, speed: number) => void = () => {};
  private readonly axis = new THREE.Vector3();
  private readonly q2 = new THREE.Quaternion();
  private readonly hipOff = new THREE.Vector3();
  /** Friends' positions: a person is removed only when far from all of us (Phase S). */
  others: readonly { x: number; z: number }[] = [];

  constructor(
    scene: THREE.Scene,
    graph: RoadGraph,
    private readonly world: CollisionWorld,
    /** how many people around you (lowered by the automatic slow-down, task M.13); the mesh holds the first number */
    public count: number,
    /** network ids for new people (Phase S) */
    private readonly nextId: () => number = () => -1,
  ) {
    this.paths = new Footpaths(graph, (x, z) => {
      const r = world.collide(x, z, 0.35, world.heightAt(x, z, -1e9) + 0.3); // not by balconies overhead
      return { x: r.x, z: r.z };
    });
    this.graph = graph;
    graph.map.graph.edges.forEach((e, edge) => {
      const road = graph.map.roads[e.road];
      if (busyOf(road) !== 'main' || e.len < 12 || !this.paths.walkable(edge)) return;
      const [x, z] = pointAlong(road.pts.slice(e.i0, e.i1 + 1), e.len / 2);
      this.mains.push({ edge, len: e.len, x, z });
      this.mainEdges.add(edge);
    });
    this.staff = graph.map.civic?.length ? new Staff(graph.map, scene, world, this.paths.onRoad, count > FEW, (s, y) => this.make(this.nextId(), LOOKS.findIndex((l) => l.who === s.who), s.x, s.z, y, s.a)) : null;
    this.crowd = new Crowd(LOOKS, count + EXTRA_CAP);
    this.shade = createPedestrianShade(count + EXTRA_CAP);
    scene.add(...this.crowd.meshes, this.shade);
  }

  /**
   * One frame. `vehicles` are everything that can come at people (with speeds); `player` is
   * the player's vehicle, if driving (for the heat check).
   */
  update(dt: number, focus: { x: number; z: number }, vehicles: readonly Mover[], player: Mover | null): void {
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const p = this.peds[i];
      if (Math.hypot(p.x - focus.x, p.z - focus.z) > DESPAWN && this.others.every((o) => Math.hypot(p.x - o.x, p.z - o.z) > DESPAWN)) this.peds.splice(i, 1);
    }
    if (this.peds.length > this.count) this.peds.length = this.count;
    this.lookT -= dt;
    if (this.lookT <= 0) this.lookAround(focus);
    this.staff?.update(dt, focus);
    // People at work count too, so a phone never has more to draw than in a busy street.
    const working = this.staff?.list.length ?? 0, most = Math.max(Math.ceil(this.count * LEAST), this.count - working);
    if (this.peds.length > most) this.sendAway(focus);
    const want = Math.min(most, Math.ceil((this.count - this.extraNear) * (this.near.length ? 1 : COLONY_SHARE)));
    for (let tries = 0; tries < 6 && this.peds.length < want; tries++) this.spawn(focus);
    this.inRoad.length = 0;
    this.inRoadPeds.length = 0;
    this.scared = false;
    for (const p of this.everyone()) {
      this.walk(p, dt, vehicles);
      if (p.down <= 0) this.dodge(p, vehicles, player);
      if (player && Math.abs(player.speed) > 12 && hullDistance(player.b, p.x, p.z).d < 1.6 && !p.crossing) this.scared = true;
    }
    this.draw(dt, focus);
  }

  /** The street's people and those at work here: for what happens on this phone. */
  everyone(): readonly Ped[] {
    return this.staff?.list.length ? [...this.peds, ...this.staff.list] : this.peds;
  }

  /** One of the street's people too many: whoever is furthest, if too far to be missed. */
  private sendAway(focus: { x: number; z: number }): void {
    let far = -1, fd = SPAWN_MIN * 2;
    this.peds.forEach((p, i) => {
      const d = Math.min(Math.hypot(p.x - focus.x, p.z - focus.z), ...this.others.map((o) => Math.hypot(p.x - o.x, p.z - o.z)));
      if (d > fd && p.down <= 0) [far, fd] = [i, d];
    });
    if (far >= 0) this.peds.splice(far, 1);
  }

  /** Stop running a person (a friend's phone runs it now, Phase S). */
  remove(p: Ped): void {
    const i = this.peds.indexOf(p);
    if (i >= 0) this.peds.splice(i, 1);
  }

  /**
   * Knocked over by a hit from (fromX, fromZ): thrown `force` m/s away from it (F.2 floppy
   * body), lie a moment, then get up and run away. A friend's report uses the default force.
   */
  knock(p: Ped, fromX: number, fromZ: number, force = 5): void {
    p.down = KNOCK_DOWN_S + (force > 0 ? 1 : 0);
    if (force > 0) {
      p.tum ??= new Tumble();
      p.tum.launch(p.x - fromX, p.z - fromZ, force);
    }
    this.runFrom(p, fromX, fromZ, 4);
  }

  /** Scared by something at (x, z): run away for a few seconds, never into the road. */
  runFrom(p: Ped, fromX: number, fromZ: number, seconds = 3): void {
    const dx = p.x - fromX, dz = p.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    this.run(p, dx / d, dz / d, seconds);
  }

  private run(p: Ped, dx: number, dz: number, seconds: number): void {
    const way = awayFromRoad(p.x, p.z, dx, dz, this.paths.onRoad) ?? [0, 0];
    p.fx = way[0];
    p.fz = way[1];
    p.flee = Math.max(p.flee, seconds);
    p.crossing = false;
    p.wait = null;
    p.lost = true;
  }

  private make(nid: number, shirt: number, x: number, z: number, y: number, a: number): Ped {
    return { nid, shirt, foot: null, i: 0, dir: 1, speed: WALK * (0.8 + Math.random() * 0.4), crossing: false, wait: null, waited: 0, check: 0, stuck: 0, lost: true, vx: 0, vz: 0, x, z, y, a, down: 0, flee: 0, fx: 0, fz: 0 };
  }

  /** Everyone within r of (x, z) runs away from it (a blast, a splat, gunfire). */
  scare(x: number, z: number, r: number): void {
    for (const p of this.everyone()) if (Math.hypot(p.x - x, p.z - z) < r) this.runFrom(p, x, z, 3 + Math.random() * 2);
  }

  /** A driver pulled out of their vehicle (carjack, task M.8): a person at (x, z) running from (ax, az). */
  addRunner(x: number, z: number, ax: number, az: number): Ped {
    const p = this.make(this.nextId(), Math.floor(Math.random() * STREET.length), x, z, this.world.heightAt(x, z), 0);
    this.runFrom(p, ax, az, 5);
    if (this.peds.length >= this.count) this.peds.shift();
    this.peds.push(p);
    return p;
  }

  /**
   * Start running a person a friend's phone ran (Phase S, task S.7): same id and shirt,
   * from exactly where they were, walking on the way they faced.
   */
  adopt(w: { id: number; x: number; z: number; y: number; a: number; shirt: number; down: boolean; run: boolean }): Ped | null {
    const p = this.make(w.id, w.shirt, w.x, w.z, w.y, w.a);
    p.down = w.down ? KNOCK_DOWN_S : 0;
    p.fx = Math.sin(w.a);
    p.fz = Math.cos(w.a);
    if (w.run) this.run(p, p.fx, p.fz, 2);
    this.peds.push(p);
    return p;
  }

  private walk(p: Ped, dt: number, vehicles: readonly Mover[]): void {
    if (p.down > 0) {
      // Flying, then lying where they fell (F.2).
      p.down -= dt;
      const tum = p.tum;
      if (tum?.active) {
        const d = tum.step(dt);
        if (d.dx !== 0 || d.dz !== 0) {
          const wx = p.x + d.dx, wz = p.z + d.dz;
          const r = this.world.collide(wx, wz, 0.35, p.y + 0.3);
          if (Math.abs(r.x - wx) > 1e-3 || Math.abs(r.z - wz) > 1e-3) tum.stopSliding();
          p.x = r.x;
          p.z = r.z;
          p.y = this.world.heightAt(p.x, p.z, p.y);
        }
        if (p.down <= 0) tum.end();
      }
      // Up again: they landed somewhere else, so pick the way to run from here.
      if (p.down <= 0 && p.flee > 0) this.run(p, p.fx, p.fz, p.flee);
      if (this.paths.onRoad(p.x, p.z)) this.markInRoad(p);
      return;
    }
    // At work, and nothing bothers them.
    if (p.job && p.flee <= 0 && !p.calling && Math.abs(p.vx) + Math.abs(p.vz) < 0.3) {
      p.vx = p.vz = 0;
      this.staff!.work(p, dt);
      if (this.paths.onRoad(p.x, p.z)) this.markInRoad(p);
      return;
    }
    // On their strip people are clear of the road; look only when they may not be.
    if (Math.abs(p.vx) + Math.abs(p.vz) < 0.3) p.vx = p.vz = 0;
    const off = p.lost || p.crossing || p.flee > 0 || p.vx !== 0 || p.vz !== 0;
    const inRoad = off && this.paths.onRoad(p.x, p.z);
    let mx = p.vx, mz = p.vz; // m/s
    p.vx *= Math.max(0, 1 - dt * 3);
    p.vz *= Math.max(0, 1 - dt * 3);
    p.check -= dt;
    let walking = false;
    if (p.flee > 0) {
      p.flee -= dt;
      mx = p.fx * FLEE_SPEED;
      mz = p.fz * FLEE_SPEED;
    } else if (!p.calling || inRoad) {
      if (p.lost && p.check <= 0 && !p.job) this.findFoot(p);
      if (p.wait) this.lookToCross(p, vehicles);
      const aim = p.foot && !p.wait ? p.foot.pts[p.i] : null;
      if (aim) {
        const dx = aim[0] - p.x, dz = aim[1] - p.z;
        const d = Math.hypot(dx, dz);
        let v = p.speed;
        if (inRoad) v = crossingSafe([p.x, p.z], aim, d / CROSS_SPEED, vehicles) ? CROSS_SPEED : HURRY_SPEED;
        if (d < Math.max(0.3, v * dt)) this.reached(p);
        else {
          mx += (dx / d) * v;
          mz += (dz / d) * v;
          walking = true;
        }
      }
    }
    let nx = p.x + mx * dt, nz = p.z + mz * dt;
    // Nobody goes from the footpath into the road except on a crossing.
    if (off && !inRoad && !p.crossing && this.paths.onRoad(nx, nz)) {
      nx = p.x;
      nz = p.z;
      p.vx = p.vz = 0;
      if (p.flee > 0) this.run(p, p.fx, p.fz, 0);
      else p.lost = true;
    }
    // One last look at the kerb: something may have turned up since they set off.
    if (p.crossing && !inRoad && p.foot && this.paths.onRoad(nx, nz)) {
      const to = p.foot.pts[p.i];
      if (!crossingSafe([p.x, p.z], to, Math.hypot(to[0] - p.x, to[1] - p.z) / CROSS_SPEED, vehicles)) {
        nx = p.x;
        nz = p.z;
        walking = false;
        p.waited += dt;
        if (p.waited > KERB_WAIT_S) {
          p.waited = 0;
          p.crossing = false;
          p.lost = true;
        }
      }
    }
    const r = this.world.collide(nx, nz, 0.35, p.y + 0.3);
    const moving = Math.hypot(r.x - p.x, r.z - p.z);
    if (moving > dt * 0.3) p.a = Math.atan2(r.x - p.x, r.z - p.z);
    // Something in the way: turn round.
    p.stuck = walking && moving < p.speed * dt * 0.3 ? p.stuck + dt : 0;
    if (p.stuck > STUCK_S && p.foot) {
      p.stuck = 0;
      p.dir = p.dir > 0 ? -1 : 1;
      p.i = Math.max(0, Math.min(p.foot.pts.length - 1, p.i + p.dir));
      p.crossing = false;
      p.lost = true;
    }
    p.x = r.x;
    p.z = r.z;
    p.y = this.world.heightAt(p.x, p.z, p.y);
    if (inRoad) this.markInRoad(p);
  }

  private markInRoad(p: Ped): void {
    this.inRoad.push({ body: { x: p.x, z: p.z, a: p.a, type: 'bike' }, down: p.down > 0 });
    this.inRoadPeds.push(p);
  }

  /** Off their strip: walk to the closest one, on the way they face. */
  private findFoot(p: Ped): void {
    p.check = 1 + Math.random();
    const near = this.paths.nearest(p.x, p.z);
    p.foot = near?.foot ?? null;
    if (!near) return;
    const pts = near.foot.pts;
    p.i = near.i;
    const a = pts[Math.max(0, near.i - 1)], b = pts[Math.min(pts.length - 1, near.i + 1)];
    p.dir = (b[0] - a[0]) * Math.sin(p.a) + (b[1] - a[1]) * Math.cos(p.a) >= 0 ? 1 : -1;
  }

  /** At the point they were walking to: the next one, or a way on at the end of the strip. */
  private reached(p: Ped): void {
    const foot = p.foot!;
    const crossed = p.crossing;
    p.crossing = false;
    p.lost = false;
    const n = p.i + p.dir;
    if (n >= 0 && n < foot.pts.length) {
      p.i = n;
      return;
    }
    const links = this.paths.links(foot, p.dir);
    const over = links.filter((l) => l.road);
    const round = links.filter((l) => !l.road);
    if (over.length && !crossed && (!round.length || Math.random() < CROSS_CHANCE)) {
      p.wait = over[Math.floor(Math.random() * over.length)];
      p.waited = 0;
      p.check = 0;
    } else if (round.length) this.take(p, round[Math.floor(Math.random() * round.length)]);
    else this.turnBack(p);
  }

  private take(p: Ped, l: Link): void {
    p.foot = l.foot;
    p.i = l.i;
    p.dir = l.dir;
    p.crossing = l.road;
  }

  private turnBack(p: Ped): void {
    p.dir = p.dir > 0 ? -1 : 1;
    p.i += p.dir;
  }

  /** Waiting at the kerb: go when nothing can reach them on the way over. */
  private lookToCross(p: Ped, vehicles: readonly Mover[]): void {
    p.waited += CHECK_S * (p.check <= 0 ? 1 : 0);
    if (p.check > 0) return;
    p.check = CHECK_S;
    const l = p.wait!;
    const to = l.foot.pts[l.i];
    if (crossingSafe([p.x, p.z], to, Math.hypot(to[0] - p.x, to[1] - p.z) / CROSS_SPEED, vehicles)) {
      p.wait = null;
      this.take(p, l);
    } else if (p.waited > KERB_WAIT_S) {
      p.wait = null;
      this.turnBack(p);
    }
  }

  /** Jump out of the way of anything coming; never end up inside a vehicle. */
  private dodge(p: Ped, vehicles: readonly Mover[], player: Mover | null): void {
    for (const { b, speed } of vehicles) {
      const dx = p.x - b.x, dz = p.z - b.z;
      if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
      const near = hullDistance(b, p.x, p.z);
      const mine = player !== null && b === player.b;
      if (mine && near.d < 0.45 && Math.abs(speed) >= RUN_OVER_SPEED && !isKid(p)) {
        // F.2: run over by the player: thrown ahead and to the side of the vehicle.
        const fx = Math.sin(b.a) * Math.sign(speed), fz = Math.cos(b.a) * Math.sign(speed);
        const side = (dx * fz - dz * fx) >= 0 ? 1 : -1;
        this.knock(p, p.x - (fx + fz * side * 0.6), p.z - (fz - fx * side * 0.6), runOverForce(speed));
        this.onRunOver(p, speed);
        return;
      }
      if (near.d < 0.45) {
        // Already touching: step clear at once.
        const d = Math.hypot(p.x - near.cx, p.z - near.cz) || 1;
        const r = this.world.collide(p.x + ((p.x - near.cx) / d) * (0.5 - near.d), p.z + ((p.z - near.cz) / d) * (0.5 - near.d), 0.35, p.y + 0.3);
        p.x = r.x;
        p.z = r.z;
        p.lost = true;
      }
      if (Math.abs(speed) < 2.5) continue;
      const fx = Math.sin(b.a) * Math.sign(speed), fz = Math.cos(b.a) * Math.sign(speed);
      const fw = dx * fx + dz * fz;
      const lat = dx * fz - dz * fx;
      // F.2: people see the player's vehicle late when it is fast, so fast drivers can hit them.
      const reach = mine ? Math.min(7, 2 + Math.abs(speed) * 0.3) : Math.min(14, 3 + Math.abs(speed) * 0.7);
      if (fw < 0 || fw > reach || Math.abs(lat) > VEHICLES[b.type].w / 2 + 1.2) continue;
      // Jump sideways, away from the vehicle's line, but never off the footpath into the road:
      // then jump the other way if its line is close enough to clear, or stay put.
      let away = lat >= 0 ? 1 : -1;
      const road = (k: number): boolean => this.paths.onRoad(p.x + fz * k * 1.8, p.z - fx * k * 1.8);
      if (!this.paths.onRoad(p.x, p.z) && road(away)) {
        if (Math.abs(lat) > 0.6 || road(-away)) continue;
        away = -away;
      }
      p.vx = fz * away * DODGE_SPEED;
      p.vz = -fx * away * DODGE_SPEED;
      p.wait = null;
      p.crossing = false;
      p.lost = true;
    }
  }

  /** Every half second: which main roads are close, and do enough of the people walk there? */
  private lookAround(focus: { x: number; z: number }): void {
    this.lookT = 0.5;
    this.near = this.mains.filter((m) => Math.hypot(m.x - focus.x, m.z - focus.z) < SPAWN_MAX);
    if (!this.near.length || this.peds.length < this.count - this.extraNear) return;
    const onMain = (p: Ped): boolean => p.foot !== null && this.mainEdges.has(p.foot.edge);
    if (this.peds.filter(onMain).length >= this.peds.length * MOVE_SHARE) return;
    let far = -1, fd = MOVE_M;
    this.peds.forEach((p, i) => {
      const d = Math.min(Math.hypot(p.x - focus.x, p.z - focus.z), ...this.others.map((o) => Math.hypot(p.x - o.x, p.z - o.z)));
      if (d > fd && p.down <= 0 && !onMain(p)) [far, fd] = [i, d];
    });
    if (far >= 0) this.peds.splice(far, 1);
  }

  private spawn(focus: { x: number; z: number }): void {
    let edge: number;
    if (this.near.length && Math.random() < MAIN_SHARE) {
      let r = Math.random() * this.near.reduce((s, m) => s + m.len, 0);
      edge = (this.near.find((m) => (r -= m.len) <= 0) ?? this.near[0]).edge;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const dist = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
      const e = this.graph.nearest(focus.x + Math.sin(ang) * dist, focus.z + Math.cos(ang) * dist, 40);
      if (!e || !this.paths.walkable(e.edge)) return;
      edge = e.edge;
    }
    const feet = this.paths.feet(edge, Math.random() < 0.5 ? 1 : -1);
    const foot = feet[Math.floor(Math.random() * feet.length)];
    if (!foot) return;
    const i = Math.floor(Math.random() * foot.pts.length);
    const [x, z] = foot.pts[i];
    const far = Math.hypot(x - focus.x, z - focus.z);
    // Not next to a friend either (Phase S): they would see them pop up.
    if (far < SPAWN_MIN || far > SPAWN_MAX + 20 || this.others.some((o) => Math.hypot(x - o.x, z - o.z) < SPAWN_MIN)) return;
    const p = this.make(this.nextId(), Math.floor(Math.random() * STREET.length), x, z, this.world.heightAt(x, z), Math.random() * Math.PI * 2);
    p.foot = foot;
    p.i = i;
    p.dir = Math.random() < 0.5 ? 1 : -1;
    p.lost = false;
    this.peds.push(p);
  }

  /** How each drawn person moves: where they were, how fast they go and how far through a step they are. */
  private readonly steps = new WeakMap<object, { x: number; z: number; v: number; t: number }>();

  private draw(dt: number, focus: { x: number; z: number }): void {
    const n = this.peds.length;
    const cap = this.shade.instanceMatrix.count;
    const crowd = this.crowd;
    crowd.begin();
    let k = 0;
    // Both local and room copies use the same appearance code.
    const put = (who: Ped | DrawnPed, down: boolean, tum?: Tumble, job?: Job): void => {
      const { x, y, z, a } = who, look = job ? who.shirt : who.shirt % STREET.length, hip = PED_HIP * crowd.tall(look);
      let s = this.steps.get(who);
      if (!s) this.steps.set(who, (s = { x, z, v: 0, t: Math.random() }));
      const moved = Math.hypot(x - s.x, z - s.z);
      s.x = x;
      s.z = z;
      if (dt > 0 && moved < 3) s.v += (moved / dt - s.v) * Math.min(1, dt * 8); // further is a jump, not a step
      const lift = shoeLift(x, y, z);
      let clip: Clip = s.v > RUN_FROM ? 'run' : s.v > 0.15 ? 'walk' : 'stand';
      this.q.setFromAxisAngle(this.up, a);
      if (tum?.active) {
        // F.2: tumbling round the hip, across the way they were thrown.
        this.q2.setFromAxisAngle(this.axis.set(Math.cos(tum.heading), 0, -Math.sin(tum.heading)), tum.flip);
        this.q.setFromAxisAngle(this.up, a + tum.twist).premultiply(this.q2);
        this.hipOff.set(0, -hip, 0).applyQuaternion(this.q);
        this.p.set(x + this.hipOff.x, y + lift + tum.hipHeight(hip) + this.hipOff.y, z + this.hipOff.z);
        clip = tum.rest > 0 ? 'lie' : 'fly';
        s.t += dt / 0.8;
      } else if (down) {
        // Lying on their back: tip over round the feet.
        this.q.multiply(this.lie);
        this.p.set(x, y + lift + 0.18, z);
        clip = 'lie';
      } else {
        this.p.set(x, y + lift, z);
        if (clip === 'walk' || clip === 'run') { if (moved < 3) s.t += moved / crowd.stride(look, clip); }
        else if (job) clip = job.act;
      }
      crowd.put(look, this.m.compose(this.p, this.q, this.one), clip, job && clip === job.act ? job.t : s.t, Math.hypot(x - focus.x, z - focus.z));
      this.shade.setMatrixAt(k, this.m.makeTranslation(x, y + lift + 0.1, z));
      k++;
    };
    for (let i = 0; i < n && k < cap; i++) {
      const p = this.peds[i];
      put(p, p.down > 0, p.tum);
    }
    for (const p of this.staff?.list ?? []) {
      if (k >= cap) break;
      put(p, p.down > 0, p.tum, p.job);
    }
    for (const p of this.extra) {
      if (k >= cap) break;
      put(p, p.down);
    }
    crowd.end();
    this.shade.count = k;
    this.shade.instanceMatrix.needsUpdate = true;
  }
}
