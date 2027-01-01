import * as THREE from 'three';
import type { RoadGraph } from '../ai/graph';
import type { Pt } from '../map/types';
import type { CollisionWorld } from '../map/collision';
import { buildVehicleMesh, seatedFigure, setRider } from '../vehicles/models';
import { DELIVERY_LOOK } from '../people/cast';
import { Tumble } from '../combat/tumble';
import type { WeaponId } from '../combat/weapons';
import type { FoodId } from '../combat/food';

// The delivery rider (task F.5): weapons bought on SeemaFonu come on a green scooter that rides
// the roads to you, ghosting through traffic (it never gets stuck). It hands the parcel over
// when it reaches you. Anyone can knock the rider off (a hit, a shot, a car): the parcel drops
// on the road and whoever walks over it first takes it; a friend who knocks the rider off on
// their screen gets it straight away (roomSession sends that). Friends see our riders through
// our state message (pack/ghost riders below), so they can chase and rob them.

/** One thing in the bag. */
export interface Thing {
  /** a weapon (with `count` shots), or food */
  weapon?: WeaponId;
  food?: FoodId;
  count: number;
  /** what the player bought, for toasts */
  label: string;
}

/** One order: everything in one bag. */
export interface Parcel {
  things: Thing[];
  label: string;
}

/** How it ended: handed over, dropped on the road, taken by a friend, or the rider gave up on the way. */
export type RideEnd = 'given' | 'road' | 'friend' | 'lost';

const SPAWN_MIN = 90;
const SPAWN_MAX = 140;
const TOP = 13;
const HAND_OVER_M = 3.2;
const REPLAN_S = 2.5;
const DIRECT_M = 25;
const MAX_RIDERS = 3;
/** A rider who cannot get to you (no road, a far-off island) gives up after this. */
const GIVE_UP_S = 90;
const DOWN_S = 20;
const DROP_S = 120;
const TAKE_M = 1.8;
const RUN_OVER_SPEED = 5;
const SCOOTER = 0x1e8f4e;
const PARCEL = 0xd8342c;

type RiderState = 'ride' | 'leave' | 'down';

export interface Rider {
  id: number;
  x: number;
  y: number;
  z: number;
  a: number;
  speed: number;
  state: RiderState;
  parcel: Parcel | null;
  readonly mesh: THREE.Object3D;
  /** the person, as a separate body once knocked off */
  readonly body: THREE.Group;
  readonly tum: Tumble;
  path: Pt[];
  replan: number;
  t: number;
  /** tipped: twice as fast */
  readonly fast: boolean;
  end: RideEnd | null;
  /** where they have been, for the tracking map */
  readonly trail: Pt[];
}

interface Drop {
  x: number;
  y: number;
  z: number;
  parcel: Parcel;
  t: number;
  mesh: THREE.Mesh;
}

const parcelGeo = new THREE.BoxGeometry(0.5, 0.4, 0.5);
const parcelMat = new THREE.MeshLambertMaterial({ color: PARCEL, emissive: 0x331000 });
const axis = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();

function riderMesh(): { mesh: THREE.Object3D; body: THREE.Group } {
  const mesh = buildVehicleMesh('bike', SCOOTER, true, 'scooter');
  setRider(mesh, DELIVERY_LOOK);
  const box = new THREE.Mesh(parcelGeo, parcelMat);
  box.name = 'parcel';
  box.position.set(0, 1.63, -0.76); // on the lid of the scooter's own delivery box
  mesh.add(box);
  // The rider's body once thrown off: the seated figure, moved so its hip is the pivot.
  const body = new THREE.Group();
  const fig = seatedFigure('bike', 0, DELIVERY_LOOK);
  fig.position.set(0, -0.1, 0);
  body.add(fig);
  body.visible = false;
  return { mesh, body };
}

export class Deliveries {
  readonly riders: Rider[] = [];
  private readonly drops: Drop[] = [];
  /** the next rider's number (after a reload it goes on from a new place: friends saw the old ones) */
  nextId = 1;
  /** A parcel reached you (or you picked up a dropped one). */
  onDelivered: (p: Parcel, how: 'rider' | 'picked') => void = () => {};

  constructor(
    private readonly scene: THREE.Scene,
    private readonly graph: RoadGraph,
    private readonly world: CollisionWorld,
  ) {}

  get busy(): boolean {
    return this.riders.length >= MAX_RIDERS;
  }

  /** Send a rider with this parcel from a road 90 to 140 m away. Null if none could start. */
  order(parcel: Parcel, px: number, pz: number, fast = false, rnd: () => number = Math.random): Rider | null {
    if (this.busy) return null;
    let at: { x: number; z: number } | null = null;
    for (let i = 0; i < 8 && !at; i++) {
      const ang = rnd() * Math.PI * 2;
      const d = SPAWN_MIN + rnd() * (SPAWN_MAX - SPAWN_MIN);
      const e = this.graph.nearest(px + Math.sin(ang) * d, pz + Math.cos(ang) * d, 80);
      if (e && Math.hypot(e.x - px, e.z - pz) > 40) at = e;
    }
    if (!at) at = this.graph.nearest(px, pz, 400);
    if (!at) return null;
    const { mesh, body } = riderMesh();
    const r: Rider = {
      id: this.nextId++,
      x: at.x,
      z: at.z,
      y: this.world.heightAt(at.x, at.z),
      a: Math.atan2(px - at.x, pz - at.z),
      speed: 0,
      state: 'ride',
      parcel,
      mesh,
      body,
      tum: new Tumble(),
      path: [],
      replan: 0,
      t: 0,
      fast,
      end: null,
      trail: [[at.x, at.z]],
    };
    this.scene.add(mesh, body);
    this.riders.push(r);
    this.place(r);
    return r;
  }

  /** The way a rider still has to go, from where they are now to (px, pz). */
  wayLeft(r: Rider, px: number, pz: number): Pt[] {
    return [[r.x, r.z], ...(r.path.length ? r.path.slice(0, -1) : []), [px, pz]];
  }

  /** Seconds until a rider is there, at least 1. */
  secondsLeft(r: Rider, px: number, pz: number): number {
    const way = this.wayLeft(r, px, pz);
    let m = 0;
    for (let i = 1; i < way.length; i++) m += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
    return Math.max(1, Math.round(m / (TOP * (r.fast ? 2 : 1))));
  }

  /**
   * One frame. (px, pz, py) is the player; `speed` their vehicle's speed (0 on foot) and
   * `onFoot` whether they can pick a dropped parcel up.
   */
  update(dt: number, px: number, pz: number, py: number, onFoot: boolean, speed: number): void {
    for (let i = this.riders.length - 1; i >= 0; i--) {
      const r = this.riders[i];
      r.t += dt;
      if (r.state === 'down') {
        const d = r.tum.step(dt);
        const hit = this.world.collide(r.body.position.x + d.dx, r.body.position.z + d.dz, 0.3);
        if (hit.hit) r.tum.stopSliding();
        else {
          r.body.position.x += d.dx;
          r.body.position.z += d.dz;
        }
        this.poseBody(r);
        if (r.t > DOWN_S) this.remove(i);
        continue;
      }
      if (r.state === 'ride') {
        const d = Math.hypot(px - r.x, pz - r.z);
        // Your vehicle running into the rider knocks them off.
        if (speed > RUN_OVER_SPEED && d < 2.6) {
          this.knock(r, px, pz, Math.min(14, speed * 0.7));
          continue;
        }
        if (d < HAND_OVER_M && r.parcel) {
          this.onDelivered(r.parcel, 'rider');
          r.parcel = null;
          r.end = 'given';
          r.mesh.getObjectByName('parcel')!.visible = false;
          r.state = 'leave';
          r.t = 0;
          r.path = [];
          continue;
        }
        if (r.t > GIVE_UP_S) {
          // Could not get there: dropped as close as it got, so it is not lost.
          if (r.parcel) this.drop(r.x, r.z, r.parcel);
          r.end = 'lost';
          this.remove(i);
          continue;
        }
        // Tipped: the same ride at double speed.
        this.steer(r, r.fast ? dt * 2 : dt, px, pz, d);
        const last = r.trail[r.trail.length - 1];
        if (Math.hypot(last[0] - r.x, last[1] - r.z) > 5) r.trail.push([r.x, r.z]);
      } else {
        // Delivered: ride off ahead and vanish.
        r.speed = Math.min(TOP, r.speed + 8 * dt);
        r.x += Math.sin(r.a) * r.speed * dt;
        r.z += Math.cos(r.a) * r.speed * dt;
        r.y = this.world.heightAt(r.x, r.z, r.y + 2);
        if (r.t > 5) {
          this.remove(i);
          continue;
        }
      }
      this.place(r);
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const p = this.drops[i];
      p.t += dt;
      p.mesh.rotation.y += dt * 1.5;
      p.mesh.position.y = p.y + 0.35 + Math.sin(p.t * 3) * 0.08;
      if (onFoot && Math.hypot(p.x - px, p.z - pz) < TAKE_M && Math.abs(p.y - py) < 2) {
        this.onDelivered(p.parcel, 'picked');
        this.scene.remove(p.mesh);
        this.drops.splice(i, 1);
      } else if (p.t > DROP_S) {
        this.scene.remove(p.mesh);
        this.drops.splice(i, 1);
      }
    }
  }

  /** Follow the roads to the player (straight at them when close and nothing is in the way). */
  private steer(r: Rider, dt: number, px: number, pz: number, d: number): void {
    r.replan -= dt;
    if (d < DIRECT_M) r.path = [[px, pz]];
    else if (r.replan <= 0 || !r.path.length) {
      r.replan = REPLAN_S;
      const from = this.graph.nearest(r.x, r.z, 200);
      const to = this.graph.nearest(px, pz, 300);
      const path = from && to ? this.graph.path(from, to) : null;
      r.path = path ? path.slice(1) : [[px, pz]];
      if (path) r.path.push([px, pz]);
    }
    // Drop points already passed.
    while (r.path.length > 1 && Math.hypot(r.path[0][0] - r.x, r.path[0][1] - r.z) < 3) r.path.shift();
    const next = r.path[0];
    const want = Math.atan2(next[0] - r.x, next[1] - r.z);
    let da = want - r.a;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    r.a += Math.max(-dt * 3, Math.min(dt * 3, da));
    const target = d < 10 ? 4 : Math.abs(da) > 0.6 ? 6 : TOP;
    r.speed += Math.max(-14 * dt, Math.min(7 * dt, target - r.speed));
    r.x += Math.sin(r.a) * r.speed * dt;
    r.z += Math.cos(r.a) * r.speed * dt;
    r.y = this.world.heightAt(r.x, r.z, r.y + 2);
  }

  private place(r: Rider): void {
    r.mesh.position.set(r.x, r.y, r.z);
    r.mesh.rotation.y = r.a;
  }

  /** Lean the thrown body with its tumble (same as pedestrians: flip across the throw, then twist). */
  private poseBody(r: Rider): void {
    const t = r.tum;
    axis.set(Math.cos(t.heading), 0, -Math.sin(t.heading));
    qa.setFromAxisAngle(axis, t.flip);
    qb.setFromAxisAngle(UP, t.heading + t.twist);
    r.body.quaternion.copy(qa).multiply(qb);
    const g = this.world.heightAt(r.body.position.x, r.body.position.z, r.y + 2);
    r.body.position.y = g + t.hipHeight(1.0, 0.25);
  }

  /** Bodies combat can hit (riders still riding). */
  targets(): { id: number; x: number; y: number; z: number }[] {
    return this.riders.filter((r) => r.state === 'ride').map((r) => ({ id: r.id, x: r.x, y: r.y + 1.2, z: r.z }));
  }

  /**
   * Knock rider `id` off (hit from fromX, fromZ). The parcel drops on the road unless
   * `takenBy` is set (a friend knocked them off on their screen): then it is returned for them.
   */
  knockId(id: number, fromX: number, fromZ: number, force: number, takenBy = false): Parcel | null {
    const r = this.riders.find((q) => q.id === id && q.state === 'ride');
    if (!r) return null;
    return this.knock(r, fromX, fromZ, force, takenBy);
  }

  private knock(r: Rider, fromX: number, fromZ: number, force: number, takenBy = false): Parcel | null {
    const parcel = r.parcel;
    r.parcel = null;
    r.end = takenBy ? 'friend' : 'road';
    r.state = 'down';
    r.t = 0;
    setRider(r.mesh, null);
    r.mesh.getObjectByName('parcel')!.visible = false;
    // The scooter falls on its side where it was.
    r.mesh.rotation.z = Math.PI / 2 - 0.15;
    r.mesh.position.y = r.y + 0.3;
    r.body.visible = true;
    r.body.position.set(r.x, r.y + 1, r.z);
    r.tum.launch(r.x - fromX, r.z - fromZ, Math.max(5, force));
    this.poseBody(r);
    if (parcel && !takenBy) this.drop(r.x + Math.cos(r.a) * 1.2, r.z - Math.sin(r.a) * 1.2, parcel);
    return takenBy ? parcel : null;
  }

  private drop(x: number, z: number, parcel: Parcel): void {
    const y = this.world.heightAt(x, z);
    const mesh = new THREE.Mesh(parcelGeo, parcelMat);
    mesh.position.set(x, y + 0.35, z);
    this.scene.add(mesh);
    this.drops.push({ x, y, z, parcel, t: 0, mesh });
  }

  private remove(i: number): void {
    const r = this.riders[i];
    this.scene.remove(r.mesh, r.body);
    this.riders.splice(i, 1);
  }

  /** For the minimap: riders on the way and dropped parcels. */
  dots(): { x: number; z: number }[] {
    return [...this.riders.filter((r) => r.state === 'ride'), ...this.drops];
  }

  /** Our riders for friends' screens: [id, x, z, heading]. */
  pack(): [number, number, number, number][] {
    return this.riders.filter((r) => r.state === 'ride').map((r) => [r.id, Math.round(r.x * 10) / 10, Math.round(r.z * 10) / 10, Math.round(r.a * 100) / 100]);
  }

  clear(): void {
    for (let i = this.riders.length - 1; i >= 0; i--) this.remove(i);
    for (const p of this.drops) this.scene.remove(p.mesh);
    this.drops.length = 0;
  }
}

/** A friend's rider drawn here (from their state message); hitting it robs the parcel. */
export interface GhostRider {
  owner: string;
  id: number;
  x: number;
  y: number;
  z: number;
  a: number;
  /** last reported pose, eased towards */
  tx: number;
  tz: number;
  ta: number;
  seen: number;
  mesh: THREE.Object3D;
}

/** Friends' riders: one scooter each, eased towards the last reported pose. */
export class GhostRiders {
  readonly list: GhostRider[] = [];
  /** Riders we robbed: their owner may still list them for a message or two. */
  private readonly robbed = new Set<string>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly world: CollisionWorld,
  ) {}

  /** A friend's state message: their riders now. */
  receive(owner: string, riders: readonly [number, number, number, number][] | undefined, now: number): void {
    const keep = new Set<number>();
    for (const [id, x, z, a] of riders ?? []) {
      if (this.robbed.has(`${owner}:${id}`)) continue;
      keep.add(id);
      let g = this.list.find((q) => q.owner === owner && q.id === id);
      if (!g) {
        const { mesh } = riderMesh();
        g = { owner, id, x, z, a, y: this.world.heightAt(x, z), tx: x, tz: z, ta: a, seen: now, mesh };
        this.scene.add(mesh);
        this.list.push(g);
      }
      g.tx = x;
      g.tz = z;
      g.ta = a;
      g.seen = now;
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const g = this.list[i];
      if (g.owner === owner && !keep.has(g.id)) this.removeAt(i);
    }
  }

  /** Per frame: ease towards the reported poses; forget riders not heard of for 4 s. */
  update(dt: number, now: number): void {
    const k = Math.min(1, dt * 6);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const g = this.list[i];
      if (now - g.seen > 4000) {
        this.removeAt(i);
        continue;
      }
      g.x += (g.tx - g.x) * k;
      g.z += (g.tz - g.z) * k;
      let da = g.ta - g.a;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      g.a += da * k;
      g.y = this.world.heightAt(g.x, g.z, g.y + 2);
      g.mesh.position.set(g.x, g.y, g.z);
      g.mesh.rotation.y = g.a;
    }
  }

  /** Robbed (on our screen): it vanishes here until its owner's next message says otherwise. */
  remove(owner: string, id: number): void {
    this.robbed.add(`${owner}:${id}`);
    const i = this.list.findIndex((g) => g.owner === owner && g.id === id);
    if (i >= 0) this.removeAt(i);
  }

  forget(owner: string): void {
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].owner === owner) this.removeAt(i);
  }

  private removeAt(i: number): void {
    this.scene.remove(this.list[i].mesh);
    this.list.splice(i, 1);
  }
}
