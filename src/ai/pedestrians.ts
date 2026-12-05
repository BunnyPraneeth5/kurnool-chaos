import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CollisionWorld } from '../map/collision';
import type { Pt } from '../map/types';
import { VEHICLES } from '../vehicles/params';
import { hullDistance, type Bumper } from '../vehicles/hull';
import { pointAlong, type Arc, type RoadGraph } from './graph';
import { Tumble, runOverForce } from '../combat/tumble';

// Pedestrians (task H.8): people walking along the road edges around the player (fewer on
// low quality), sometimes crossing at the end of a road. They jump out of the way of anything
// coming at them and are never hurt. Two instanced meshes (shirts tinted, the rest plain),
// so all of them cost two draw calls. Local to each player.

const SPAWN_MIN = 35;
const SPAWN_MAX = 150;
const DESPAWN = 190;
const WALK = 1.3; // m/s
const CROSS_CHANCE = 0.3; // at the end of a road
const DODGE_SPEED = 6;
const SHIRTS = [0xf4efe4, 0x3d8fd6, 0xd13b32, 0x49b08c, 0xf2b33d, 0xb25fc4, 0xf08a5d, 0x7a5cc4, 0xe0c9a6, 0x2f9e5b];

export interface Ped {
  /** network id in a room (Phase S) */
  nid: number;
  /** shirt colour index (SHIRTS), the same on every screen */
  shirt: number;
  arc: Arc;
  pts: Pt[];
  len: number;
  s: number;
  /** +1 walks on the left of the road (as you face along the arc), -1 on the right */
  side: number;
  /** metres from the road centre */
  off: number;
  speed: number;
  /** crossing: 0..1 progress from one side to the other */
  cross: number;
  crossFrom: number;
  /** dodge push, decays back to the path */
  ex: number;
  ez: number;
  vx: number;
  vz: number;
  x: number;
  z: number;
  y: number;
  a: number;
  phase: number;
  /** seconds left lying down after a hit (task M.8); they are never hurt for good */
  down: number;
  /** seconds left running away, and which way */
  flee: number;
  fx: number;
  fz: number;
  /** F.2: thrown by a hit or a vehicle (floppy body), made on the first knock */
  tum?: Tumble;
}

const FLEE_SPEED = 5;
/** Friends' people drawn with ours in a room (Phase S): room for this many more. */
export const EXTRA_CAP = 64;

/** A person a friend's phone runs, as drawn here (src/net/sharedWorld.ts). */
export interface DrawnPed {
  x: number;
  y: number;
  z: number;
  a: number;
  phase: number;
  down: boolean;
  shirt: number;
}
const KNOCK_DOWN_S = 2.5;
/** F.2: the person's hip height in the model (they tumble round it). */
const PED_HIP = 0.85;
/** F.2: the player's vehicle runs someone over at this speed or more (m/s). */
const RUN_OVER_SPEED = 5;

function box(w: number, h: number, d: number, x: number, y: number, z: number, colour?: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  if (colour !== undefined) {
    const c = new THREE.Color(colour);
    const n = g.attributes.position.count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }
  return g;
}

export class Pedestrians {
  readonly peds: Ped[] = [];
  private readonly shirts: THREE.InstancedMesh;
  private readonly rest: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly lie = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  /** People in the road right now (crossing or dodging): traffic stops for them. */
  readonly inRoad: Bumper[] = [];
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
  private readonly tint = new THREE.Color();

  constructor(
    scene: THREE.Scene,
    private readonly graph: RoadGraph,
    private readonly world: CollisionWorld,
    /** how many people around you (lowered by the automatic slow-down, task M.13); the mesh holds the first number */
    public count: number,
    /** network ids for new people (Phase S) */
    private readonly nextId: () => number = () => -1,
  ) {
    const shirtGeo = mergeGeometries([box(0.5, 0.62, 0.3, 0, 1.12, 0), box(0.14, 0.58, 0.16, 0.33, 1.12, 0), box(0.14, 0.58, 0.16, -0.33, 1.12, 0)]);
    const restGeo = mergeGeometries([
      box(0.2, 0.8, 0.22, 0.12, 0.4, 0, 0x2b2a4a),
      box(0.2, 0.8, 0.22, -0.12, 0.4, 0, 0x2b2a4a),
      box(0.32, 0.32, 0.32, 0, 1.62, 0, 0xc68a62),
      box(0.34, 0.1, 0.34, 0, 1.82, 0, 0x241c2e),
    ]);
    if (!shirtGeo || !restGeo) throw new Error('Could not build the pedestrian model');
    const cap = count + EXTRA_CAP;
    this.shirts = new THREE.InstancedMesh(shirtGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), cap);
    this.rest = new THREE.InstancedMesh(restGeo, new THREE.MeshLambertMaterial({ vertexColors: true }), cap);
    const c = new THREE.Color();
    for (let i = 0; i < cap; i++) this.shirts.setColorAt(i, c.setHex(SHIRTS[i % SHIRTS.length]));
    for (const mesh of [this.shirts, this.rest]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
  }

  /**
   * One frame. `vehicles` are everything that can come at people (with speeds); `player` is
   * the player's vehicle, if driving (for the heat check).
   */
  update(dt: number, focus: { x: number; z: number }, vehicles: readonly { b: Bumper; speed: number }[], player: { b: Bumper; speed: number } | null): void {
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const p = this.peds[i];
      if (Math.hypot(p.x - focus.x, p.z - focus.z) > DESPAWN && this.others.every((o) => Math.hypot(p.x - o.x, p.z - o.z) > DESPAWN)) this.peds.splice(i, 1);
    }
    if (this.peds.length > this.count) this.peds.length = this.count;
    for (let tries = 0; tries < 6 && this.peds.length < this.count - this.extraNear; tries++) this.spawn(focus);
    this.inRoad.length = 0;
    this.inRoadPeds.length = 0;
    this.scared = false;
    for (const p of this.peds) {
      this.walk(p, dt);
      if (p.down <= 0) this.dodge(p, dt, vehicles, player);
      if (player && Math.abs(player.speed) > 12 && hullDistance(player.b, p.x, p.z).d < 1.6 && p.cross === 0) this.scared = true;
    }
    this.draw(dt);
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

  /** Scared by something at (x, z): run away for a few seconds. */
  runFrom(p: Ped, fromX: number, fromZ: number, seconds = 3): void {
    const dx = p.x - fromX, dz = p.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    p.fx = dx / d;
    p.fz = dz / d;
    p.flee = Math.max(p.flee, seconds);
  }

  /** Everyone within r of (x, z) runs away from it (a blast, a splat, gunfire). */
  scare(x: number, z: number, r: number): void {
    for (const p of this.peds) if (Math.hypot(p.x - x, p.z - z) < r) this.runFrom(p, x, z, 3 + Math.random() * 2);
  }

  /** A driver pulled out of their vehicle (carjack, task M.8): a person at (x, z) running from (ax, az). */
  addRunner(x: number, z: number, ax: number, az: number): void {
    const e = this.graph.nearest(x, z, 60);
    if (!e) return;
    const edge = this.graph.map.graph.edges[e.edge];
    const arc = this.graph.out[edge.a].find((a) => a.edge === e.edge);
    if (!arc) return;
    const p: Ped = { nid: this.nextId(), shirt: Math.floor(Math.random() * SHIRTS.length), arc, pts: [], len: 0, s: e.along, side: 1, off: 0, speed: WALK, cross: 0, crossFrom: 1, ex: 0, ez: 0, vx: 0, vz: 0, x, z, y: this.world.heightAt(x, z), a: 0, phase: 0, down: 0, flee: 0, fx: 0, fz: 0 };
    this.setArc(p, arc);
    // Start exactly at the door: the path offset makes up the difference, then fades.
    const road = this.graph.map.roads[arc.road];
    const [cx, cz] = pointAlong(p.pts, p.s);
    const [nx, nz] = pointAlong(p.pts, Math.min(p.len, p.s + 1));
    const h = Math.atan2(nx - cx, nz - cz);
    const off = road.width / 2 + 1.2;
    p.ex = x - (cx + Math.cos(h) * off);
    p.ez = z - (cz - Math.sin(h) * off);
    this.runFrom(p, ax, az, 5);
    if (this.peds.length >= this.count) this.peds.shift();
    this.peds.push(p);
  }

  /**
   * Start running a person a friend's phone ran (Phase S, task S.7): same id and shirt,
   * walking the road edge they were on, the way they faced, from exactly where they were.
   */
  adopt(w: { id: number; x: number; z: number; y: number; a: number; shirt: number; down: boolean; run: boolean }): Ped | null {
    const e = this.graph.nearest(w.x, w.z, 40);
    if (!e) return null;
    const edge = this.graph.map.graph.edges[e.edge];
    const fwd = this.graph.out[edge.a].find((a) => a.edge === e.edge);
    const back = this.graph.out[edge.b].find((a) => a.edge === e.edge);
    if (!fwd) return null;
    const p: Ped = { nid: w.id, shirt: w.shirt, arc: fwd, pts: [], len: 0, s: e.along, side: 1, off: 0, speed: WALK, cross: 0, crossFrom: 1, ex: 0, ez: 0, vx: 0, vz: 0, x: w.x, z: w.z, y: w.y, a: w.a, phase: 0, down: w.down ? KNOCK_DOWN_S : 0, flee: 0, fx: 0, fz: 0 };
    this.setArc(p, fwd);
    // Facing back along the edge: walk the other way.
    const [cx, cz] = pointAlong(p.pts, Math.min(p.len, p.s));
    const [nx, nz] = pointAlong(p.pts, Math.min(p.len, p.s + 1));
    if (back && Math.cos(Math.atan2(nx - cx, nz - cz) - w.a) < 0) {
      this.setArc(p, back);
      p.s = p.len - e.along;
    }
    // Which side of the road they are on, and the offset to their exact spot (it fades).
    const road = this.graph.map.roads[p.arc.road];
    const [ax, az] = pointAlong(p.pts, Math.min(p.len, p.s));
    const [bx, bz] = pointAlong(p.pts, Math.min(p.len, p.s + 1));
    const h = Math.atan2(bx - ax, bz - az);
    const left = (w.x - ax) * Math.cos(h) - (w.z - az) * Math.sin(h);
    p.side = left >= 0 ? 1 : -1;
    const off = (road.width / 2 + 1.2) * p.side;
    p.ex = w.x - (ax + Math.cos(h) * off);
    p.ez = w.z - (az - Math.sin(h) * off);
    if (w.run) {
      p.flee = 2;
      p.fx = Math.sin(w.a);
      p.fz = Math.cos(w.a);
    }
    this.peds.push(p);
    return p;
  }

  private walk(p: Ped, dt: number): void {
    if (p.down > 0) {
      // Flying, then lying where they fell (F.2).
      p.down -= dt;
      const tum = p.tum;
      if (tum?.active) {
        const d = tum.step(dt);
        if (d.dx !== 0 || d.dz !== 0) {
          const wx = p.x + d.dx, wz = p.z + d.dz;
          const r = this.world.collide(wx, wz, 0.35);
          if (Math.abs(r.x - wx) > 1e-3 || Math.abs(r.z - wz) > 1e-3) tum.stopSliding();
          // The walking offset takes the flight, so they get up where they landed.
          p.ex += r.x - p.x;
          p.ez += r.z - p.z;
          p.x = r.x;
          p.z = r.z;
          p.y = this.world.heightAt(p.x, p.z, p.y);
        }
        if (p.down <= 0) tum.end();
      }
      this.inRoad.push({ x: p.x, z: p.z, a: p.a, type: 'bike' });
      this.inRoadPeds.push(p);
      return;
    }
    if (p.flee > 0) {
      p.flee -= dt;
      p.vx = p.fx * FLEE_SPEED;
      p.vz = p.fz * FLEE_SPEED;
    }
    const road = this.graph.map.roads[p.arc.road];
    const hw = road.width / 2;
    if (p.cross > 0) {
      // Crossing straight over the road.
      p.cross += (dt * WALK) / (2 * (hw + 1.2));
      if (p.cross >= 1) {
        p.cross = 0;
        p.side = -p.crossFrom;
        this.nextRoad(p, false);
      }
    } else {
      p.s += p.speed * dt;
      if (p.s >= p.len) this.nextRoad(p, true);
    }
    const s = Math.min(p.s, p.len);
    const [cx, cz] = pointAlong(p.pts, s);
    const [nx, nz] = pointAlong(p.pts, Math.min(p.len, s + 1));
    const heading = Math.atan2(nx - cx, nz - cz);
    const off = hw + 1.2;
    p.off = p.cross > 0 ? off * p.crossFrom * (1 - 2 * p.cross) : off * p.side;
    // Left of forward (sin h, cos h) is (cos h, -sin h).
    const bx = cx + Math.cos(heading) * p.off;
    const bz = cz - Math.sin(heading) * p.off;
    if (p.flee <= 0) {
      p.vx *= Math.max(0, 1 - dt * 3);
      p.vz *= Math.max(0, 1 - dt * 3);
    }
    p.ex += p.vx * dt;
    p.ez += p.vz * dt;
    p.ex -= p.ex * Math.min(1, dt * 0.5);
    p.ez -= p.ez * Math.min(1, dt * 0.5);
    const r = this.world.collide(bx + p.ex, bz + p.ez, 0.35);
    const moving = Math.hypot(r.x - p.x, r.z - p.z);
    if (moving > 0.01) p.a = p.cross > 0 ? heading - (Math.PI / 2) * p.crossFrom : Math.atan2(r.x - p.x, r.z - p.z);
    p.x = r.x;
    p.z = r.z;
    p.y = this.world.heightAt(p.x, p.z, p.y);
    p.phase += moving * (p.flee > 0 ? 9 : 6);
    if (p.cross > 0 || Math.abs(p.off) < hw) {
      this.inRoad.push({ x: p.x, z: p.z, a: p.a, type: 'bike' });
      this.inRoadPeds.push(p);
    }
  }

  /** At the end of a road: carry on along another one, sometimes crossing first. */
  private nextRoad(p: Ped, mayCross: boolean): void {
    const outs = this.graph.out[p.arc.to].filter((a) => a.edge !== p.arc.edge && this.walkable(a));
    if (mayCross && Math.random() < CROSS_CHANCE) {
      p.cross = 0.001;
      p.crossFrom = p.side;
      p.s = p.len;
      return;
    }
    const next = outs.length ? outs[Math.floor(Math.random() * outs.length)] : this.graph.out[p.arc.to].find((a) => a.edge === p.arc.edge);
    if (!next) {
      p.s = p.len;
      return;
    }
    this.setArc(p, next);
    p.s = 0;
  }

  private walkable(a: Arc): boolean {
    const r = this.graph.map.roads[a.road];
    return r.id !== -1 && !r.lift && !r.bridge && r.width >= 5 && !/^trunk/.test(r.kind);
  }

  private setArc(p: Ped, arc: Arc): void {
    p.arc = arc;
    p.pts = this.graph.points(arc);
    p.len = this.graph.length(arc.edge);
  }

  /** Jump out of the way of anything coming; never end up inside a vehicle. */
  private dodge(p: Ped, dt: number, vehicles: readonly { b: Bumper; speed: number }[], player: { b: Bumper; speed: number } | null): void {
    for (const { b, speed } of vehicles) {
      const dx = p.x - b.x, dz = p.z - b.z;
      if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
      const near = hullDistance(b, p.x, p.z);
      const mine = player !== null && b === player.b;
      if (mine && near.d < 0.45 && Math.abs(speed) >= RUN_OVER_SPEED) {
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
        p.ex += ((p.x - near.cx) / d) * (0.5 - near.d);
        p.ez += ((p.z - near.cz) / d) * (0.5 - near.d);
      }
      if (Math.abs(speed) < 2.5) continue;
      const fx = Math.sin(b.a) * Math.sign(speed), fz = Math.cos(b.a) * Math.sign(speed);
      const fw = dx * fx + dz * fz;
      const lat = dx * fz - dz * fx;
      // F.2: people see the player's vehicle late when it is fast, so fast drivers can hit them.
      const reach = mine ? Math.min(7, 2 + Math.abs(speed) * 0.3) : Math.min(14, 3 + Math.abs(speed) * 0.7);
      if (fw < 0 || fw > reach || Math.abs(lat) > VEHICLES[b.type].w / 2 + 1.2) continue;
      // Jump sideways, away from the vehicle's line.
      const away = lat >= 0 ? 1 : -1;
      p.vx = fz * away * DODGE_SPEED;
      p.vz = -fx * away * DODGE_SPEED;
    }
    void dt;
  }

  private spawn(focus: { x: number; z: number }): void {
    const ang = Math.random() * Math.PI * 2;
    const dist = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
    const e = this.graph.nearest(focus.x + Math.sin(ang) * dist, focus.z + Math.cos(ang) * dist, 40);
    if (!e) return;
    const edge = this.graph.map.graph.edges[e.edge];
    const arc = this.graph.out[edge.a].find((a) => a.edge === e.edge);
    if (!arc || !this.walkable(arc) || Math.hypot(e.x - focus.x, e.z - focus.z) < SPAWN_MIN) return;
    // Not next to a friend either (Phase S): they would see them pop up.
    if (this.others.some((o) => Math.hypot(e.x - o.x, e.z - o.z) < SPAWN_MIN)) return;
    const p: Ped = {
      nid: this.nextId(),
      shirt: Math.floor(Math.random() * SHIRTS.length),
      arc,
      pts: [],
      len: 0,
      s: e.along,
      side: Math.random() < 0.5 ? 1 : -1,
      off: 0,
      speed: WALK * (0.8 + Math.random() * 0.4) * (Math.random() < 0.5 ? 1 : 1),
      cross: 0,
      crossFrom: 1,
      ex: 0,
      ez: 0,
      vx: 0,
      vz: 0,
      x: e.x,
      z: e.z,
      y: this.world.heightAt(e.x, e.z),
      a: 0,
      phase: Math.random() * 6,
      down: 0,
      flee: 0,
      fx: 0,
      fz: 0,
    };
    this.setArc(p, arc);
    // Half of them walk the other way.
    if (Math.random() < 0.5) {
      const back = this.graph.out[edge.b].find((a) => a.edge === e.edge);
      if (back) {
        this.setArc(p, back);
        p.s = p.len - e.along;
      }
    }
    this.peds.push(p);
  }

  private draw(dt: number): void {
    const n = this.peds.length;
    const cap = this.shirts.instanceMatrix.count;
    let k = 0;
    // Shirts follow the person, not the slot, so friends see the same colours (Phase S).
    const put = (x: number, y: number, z: number, a: number, phase: number, down: boolean, shirt: number, tum?: Tumble): void => {
      const bob = Math.abs(Math.sin(phase)) * 0.06;
      this.q.setFromAxisAngle(this.up, a);
      if (tum?.active) {
        // F.2: tumbling round the hip, across the way they were thrown.
        this.q2.setFromAxisAngle(this.axis.set(Math.cos(tum.heading), 0, -Math.sin(tum.heading)), tum.flip);
        this.q.setFromAxisAngle(this.up, a + tum.twist).premultiply(this.q2);
        this.hipOff.set(0, -PED_HIP, 0).applyQuaternion(this.q);
        this.m.compose(this.p.set(x + this.hipOff.x, y + 0.12 + tum.hipHeight(PED_HIP) + this.hipOff.y, z + this.hipOff.z), this.q, this.one);
      } else if (down) {
        // Lying on their back: tip over round the feet.
        this.q.multiply(this.lie);
        this.m.compose(this.p.set(x, y + 0.3, z), this.q, this.one);
      } else this.m.compose(this.p.set(x, y + 0.12 + bob, z), this.q, this.one);
      this.shirts.setMatrixAt(k, this.m);
      this.rest.setMatrixAt(k, this.m);
      this.shirts.setColorAt(k, this.tint.setHex(SHIRTS[shirt % SHIRTS.length]));
      k++;
    };
    for (let i = 0; i < n && k < cap; i++) {
      const p = this.peds[i];
      put(p.x, p.y, p.z, p.a, p.phase, p.down > 0, p.shirt, p.tum);
    }
    for (const p of this.extra) {
      if (k >= cap) break;
      put(p.x, p.y, p.z, p.a, p.phase, p.down, p.shirt);
    }
    for (const mesh of [this.shirts, this.rest]) {
      mesh.count = k;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.shirts.instanceColor) this.shirts.instanceColor.needsUpdate = true;
    void dt;
  }
}
