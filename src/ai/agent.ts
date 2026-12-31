import type * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import { buildVehicleMesh, setRider } from '../vehicles/models';
import { riderLook } from '../people/cast';
import { VEHICLES, type VehicleType } from '../vehicles/params';
import type { Bumper } from '../vehicles/hull';
import type { Pt } from '../map/types';

// A computer-driven vehicle (traffic or police). It moves along a polyline on the road, so
// it cannot get caught on walls; a knock from the player pushes it aside for a moment.

const RIDE_Y = 0.12;
const MAX_KNOCK = 2.5; // m
const KNOCK_RETURN = 1.5; // per second
const RETURN_MAX = 3.75; // m/s

export function angDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class Agent implements Bumper {
  readonly mesh: THREE.Object3D;
  /** where it is drawn and collides */
  x: number;
  z: number;
  y: number;
  a: number;
  pitch = 0;
  speed = 0;
  /** where it is on its path, before knocks and swerves */
  px: number;
  pz: number;
  /** points still to drive through */
  path: Pt[] = [];
  /** metres to the right of the path (steering round a parked vehicle) */
  side = 0;
  /** vehicle health (task M.12): 0 = wrecked */
  hp = 100;
  /** seconds since it was wrecked (0 = fine); it stops, burns and can blow up */
  wreck = 0;
  /** blew up already (a burnt-out shell) */
  blown = false;
  /** network id in a room (Phase S): the same on every screen, whoever runs it */
  nid = -1;
  /** colour index (vehicleColour), so friends draw the same colour */
  ci = 0;
  /** passengers on a bike or auto */
  people = 0;
  private kx = 0;
  private kz = 0;
  /** F.7: knocked away by something heavy: velocity, fading, and the spin it gives */
  private fx = 0;
  private fz = 0;
  private spin = 0;
  /** a knocked-away vehicle stays where it lands (a roadblock has no road to go back to) */
  stays = false;

  constructor(
    readonly type: VehicleType,
    readonly colour: number,
    x: number,
    z: number,
    heading: number,
    y: number,
  ) {
    this.mesh = buildVehicleMesh(type, colour);
    setRider(this.mesh, riderLook(colour, type === 'bullockCart'));
    this.x = this.px = x;
    this.z = this.pz = z;
    this.a = heading;
    this.y = y;
  }

  shove(dx: number, dz: number): void {
    this.kx += dx;
    this.kz += dz;
    const d = Math.hypot(this.kx, this.kz);
    const max = Math.max(MAX_KNOCK, Math.hypot(this.kx - dx, this.kz - dz)); // one knocked further stays there
    if (d > max) {
      this.kx *= max / d;
      this.kz *= max / d;
    }
    this.x += dx;
    this.z += dz;
    this.speed *= 0.9;
  }

  /** Knocked away by a much heavier vehicle (F.7). It slides off, then drives back to its road. */
  fling(vx: number, vz: number): void {
    this.fx = vx;
    this.fz = vz;
    this.spin = (vx * Math.cos(this.a) - vz * Math.sin(this.a)) * 0.2;
    this.speed = 0;
  }

  /** Still sliding from a fling. */
  get flying(): boolean {
    return Math.hypot(this.fx, this.fz) > 1.5;
  }

  private slide(dt: number, world: CollisionWorld): void {
    const r = VEHICLES[this.type].radius;
    const x = this.x + this.fx * dt, z = this.z + this.fz * dt;
    if (world.collide(x, z, r, this.y).hit) this.fx = this.fz = this.spin = 0; // against a wall
    else {
      this.kx += this.fx * dt;
      this.kz += this.fz * dt;
    }
    const keep = Math.exp(-2.2 * dt);
    this.fx *= keep;
    this.fz *= keep;
    this.spin *= keep;
    this.a += this.spin * dt;
    this.speed = 0;
  }

  /**
   * Draw it this far off its path for a moment, fading like a knock (Phase S: a vehicle
   * taken over from a friend slides from where we drew it instead of jumping).
   */
  nudge(dx: number, dz: number): void {
    this.kx += dx;
    this.kz += dz;
  }

  /** Metres left along the path. */
  left(): number {
    let d = 0;
    let x = this.px, z = this.pz;
    for (const [px, pz] of this.path) {
      d += Math.hypot(px - x, pz - z);
      x = px;
      z = pz;
    }
    return d;
  }

  /** Drive `dist` metres along the path, calling `more` when it runs short. False at a true dead end. */
  advance(dist: number, more: () => boolean): boolean {
    let left = dist;
    for (let guard = 0; guard < 32 && left > 0; guard++) {
      if (this.path.length === 0 && !more()) return false;
      const [tx, tz] = this.path[0];
      const dx = tx - this.px;
      const dz = tz - this.pz;
      const d = Math.hypot(dx, dz);
      if (d <= left) {
        this.px = tx;
        this.pz = tz;
        this.path.shift();
        left -= d;
      } else {
        this.px += (dx / d) * left;
        this.pz += (dz / d) * left;
        left = 0;
      }
    }
    return true;
  }

  /** Turn towards the path and put the model on the ground. */
  place(dt: number, world: CollisionWorld): void {
    const next = this.path[0];
    const flying = this.flying;
    if (flying) this.slide(dt, world);
    else if (next && Math.hypot(next[0] - this.px, next[1] - this.pz) > 0.3) {
      const want = Math.atan2(next[0] - this.px, next[1] - this.pz);
      const rate = (2 + this.speed * 0.35) * dt;
      this.a += Math.max(-rate, Math.min(rate, angDiff(want, this.a)));
    }
    const back = flying || this.stays || this.wreck > 0 ? 0 : Math.min(1, KNOCK_RETURN * dt);
    // One knocked far off drives back, it does not snap back.
    const part = Math.min(back, (RETURN_MAX * dt) / Math.max(0.01, Math.hypot(this.kx, this.kz)));
    this.kx -= this.kx * part;
    this.kz -= this.kz * part;
    // Right of forward (sin a, cos a) is (-cos a, sin a).
    this.x = this.px + this.kx - Math.cos(this.a) * this.side;
    this.z = this.pz + this.kz + Math.sin(this.a) * this.side;
    this.settle(world, Math.min(1, dt * 10));
  }

  settle(world: CollisionWorld, blend = 1): void {
    const ground = world.heightAt(this.x, this.z, this.y) + RIDE_Y;
    this.y += (ground - this.y) * blend;
    const reach = VEHICLES[this.type].len * 0.3;
    const fx = Math.sin(this.a) * reach, fz = Math.cos(this.a) * reach;
    const target = Math.atan2(world.heightAt(this.x + fx, this.z + fz, this.y) - world.heightAt(this.x - fx, this.z - fz, this.y), reach * 2);
    this.pitch += (target - this.pitch) * blend;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.a;
    this.mesh.rotation.x = -this.pitch;
  }
}
