import * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import { CAMERA_SCALE, settings } from '../ui/settings';

// Third-person chase camera ported from the demo's updCamera(): trails behind the
// player's heading, stays out of buildings, and sits a little further back in portrait.

const FOOT_DIST = 6.2;
const FOOT_HEIGHT = 3.3;
/** In a room the camera comes this close and low, and stays this far under the ceiling. */
const ROOM_DIST = 3.7;
const ROOM_HEIGHT = 2.25;
const ROOM_TOP = 0.45;
/** Room it keeps free in front of a wall. */
const NEAR_WALL = 0.3;
/** Near a wall it comes in on a line to just over the player's head, so it passes under door frames. */
const OVER_HEAD = 2;
/** Looks this far to both sides (radians) for walls about to come between, and comes in early. */
const SIDES = [0.2, 0.4, 0.6], SIDE_MAX = 0.8;
/** Steps along the way to the camera: no wall fits between two of them (they are 0.3 m thick, plus the room in front). */
const STEP = 0.6;
const CAR_DIST = 9.5;
const CAR_HEIGHT = 4.4;

// Aiming on foot (plan 11, January 2027): over the right shoulder, turned only by the player. The
// middle of the picture is where a shot goes.
/** off, a gun or something to throw in hand, or the Aim button's closer view */
export type AimView = 0 | 1 | 2;
const AIM_DIST: readonly number[] = [0, 3.9, 2.3];
/** degrees narrower with the closer view */
const AIM_ZOOM = -14;
const SHOULDER = 0.6;
const EYES = 1.66, EYES_CROUCHED = 1.15;
/** how far up and down you can aim (radians) */
const AIM_UP = 0.9, AIM_DOWN = -1.1;
/** seconds to glide between the two kinds of camera */
const GLIDE_S = 0.22;
/** room kept to walls, ground and ceilings */
const AIM_ROOM = 0.25;

export interface Followable {
  x: number;
  y: number;
  z: number;
  a: number;
  speed: number;
  /** vehicles set their own camera distance and height */
  camDist?: number;
  camHeight?: number;
  /** seconds of nitro left */
  boostT?: number;
  /** riding along with a gun: you can look up; while shooting the view stays where it is */
  gunner?: boolean;
  holdView?: boolean;
  crouched?: boolean;
}

function angDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** How far up and down a swipe can tilt the view (task M.3). */
const PITCH_MIN = -0.45;
const PITCH_MAX = 1.1;
/** Riding along with a gun (plan 12): the view also tilts up past the road, this much per radian. */
const GUNNER_MIN = -1.2, GUNNER_LIFT = 8;
/** Seconds after letting go before the view swings back behind you. */
const RETURN_AFTER = 0.6;

/** How wide the picture is, in degrees up and down: wider when the phone is held upright. */
export function baseFov(aspect: number): number {
  return aspect < 1 ? 72 : 58;
}

/** Degrees added at speed: none in town traffic, all of it near the sports car's top speed. */
export function speedFov(speed: number, boost: boolean): number {
  const k = Math.min(1, Math.max(0, (Math.abs(speed) - 12) / 26));
  return 13 * k * k * (3 - 2 * k) + (boost ? 5 : 0);
}

export class ChaseCamera {
  /** Degrees wider than normal right now. */
  private wide = 0;
  /** People who asked their device for less motion keep a steady picture. */
  private readonly calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  private camA = 0;
  /** Swipe-to-look offsets (task M.3): turn round the target, and tilt up or down. */
  private yaw = 0;
  private pitch = 0;
  private idle = 0;
  private gunner = false;
  private shakeAmt = 0;
  /** walls all round (the palace), and inside a room */
  private walls = false;
  private room = false;
  /** metres from the player to the camera while walls keep it close (Infinity: nothing does) */
  private reach = Infinity;
  private hidden = false;
  /** the player's height, without the jerk of every step on the stairs */
  private feet = 0;
  private readonly pos = new THREE.Vector3();
  /** where the camera really is: `pos`, or nearer because of a wall */
  private readonly shown = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly lookPt = new THREE.Vector3();

  // Aiming: how high the view points, and the camera's distance, side and height as they ease.
  private aim: AimView = 0;
  private el = 0;
  private aimDist = AIM_DIST[1];
  private aimReach = AIM_DIST[1];
  private side = SHOULDER;
  private eyes = EYES;
  private glideT = 0;
  private readonly glidePos = new THREE.Vector3();
  private readonly glideQuat = new THREE.Quaternion();
  private readonly dir = new THREE.Vector3();

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  /** Jump straight behind the target (on start or after leaving the map view). */
  snap(t: Followable, world: CollisionWorld, inCar = false): void {
    this.camA = t.a;
    this.yaw = this.pitch = 0;
    this.gunner = false;
    this.aim = 0;
    this.glideT = 0;
    this.place(t, world, inCar);
    this.pos.copy(this.target);
    this.reach = Infinity;
    this.feet = t.y;
    this.stayInSight(t, world, 1);
    this.widen(1e3, 0);
    this.apply(t);
  }

  /** Aim over the shoulder, closer with the Aim button, or go back to trailing behind the player. */
  setAim(v: AimView, t: Followable): void {
    if (v === this.aim) return;
    if (!v || !this.aim) {
      // Glide over from where the picture is now (kept relative to the player).
      this.glideT = GLIDE_S;
      this.glidePos.copy(this.camera.position).sub(this.lookPt.set(t.x, t.y, t.z));
      this.glideQuat.copy(this.camera.quaternion);
      if (v) {
        // Keep looking the same way.
        this.camera.getWorldDirection(this.dir);
        this.camA = Math.atan2(this.dir.x, this.dir.z);
        this.el = Math.max(AIM_DOWN, Math.min(AIM_UP, Math.asin(Math.max(-1, Math.min(1, this.dir.y)))));
        this.aimDist = this.aimReach = AIM_DIST[v];
        this.eyes = t.crouched ? EYES_CROUCHED : EYES;
        this.side = SHOULDER;
      } else {
        this.pos.copy(this.camera.position);
        this.reach = Infinity;
      }
      this.yaw = this.pitch = 0;
    }
    this.aim = v;
  }

  /** The way the view points (forward = (sin, cos)). */
  get heading(): number {
    return this.camA + this.yaw;
  }

  /** Short camera shake after a crash (demo values 0.5 to 0.55). */
  shake(amount: number): void {
    this.shakeAmt = Math.max(this.shakeAmt, amount);
  }

  /**
   * Swipe to look: add a turn (radians, positive = view turns right) and a tilt (positive =
   * look further down). `dragging` keeps the view where the finger left it.
   */
  look(yaw: number, pitch: number, dragging: boolean): void {
    if (this.aim) {
      this.camA = angDiff(this.camA - yaw, 0);
      this.el = Math.max(AIM_DOWN, Math.min(AIM_UP, this.el - pitch));
      return;
    }
    // Heading grows to the left, so turning the view right lowers the angle.
    this.yaw = angDiff(this.yaw - yaw, 0);
    this.pitch = Math.max(this.gunner ? GUNNER_MIN : PITCH_MIN, Math.min(PITCH_MAX, this.pitch + pitch));
    if (dragging || yaw !== 0 || pitch !== 0) this.idle = 0;
  }

  update(dt: number, t: Followable, world: CollisionWorld, inCar = false): void {
    if (this.aim) {
      this.updateAim(dt, t, world);
      this.glide(dt, t);
      this.shiver(dt);
      // Shots this frame go by this picture, not the last one.
      this.camera.updateMatrixWorld();
      return;
    }
    this.camA += angDiff(t.a, this.camA) * Math.min(1, dt * (inCar ? 3.4 : 4.5));
    // Swing back behind you after letting go: always when driving, on foot once you walk.
    this.gunner = !!t.gunner;
    this.idle = t.holdView ? 0 : this.idle + dt;
    if (this.idle > RETURN_AFTER && (inCar || Math.abs(t.speed) > 0.5)) {
      const k = Math.min(1, dt * 2.5);
      this.yaw -= this.yaw * k;
      this.pitch -= this.pitch * k;
    }
    this.place(t, world, inCar);
    this.pos.lerp(this.target, Math.min(1, dt * (this.room ? 10 : 6)));
    this.feet = inCar ? t.y : this.feet + (t.y - this.feet) * Math.min(1, dt * (Math.abs(t.y - this.feet) > 1.2 ? 30 : 10));
    this.stayInSight(t, world, dt);
    this.widen(dt, inCar && !this.calm ? speedFov(t.speed, (t.boostT ?? 0) > 0) : 0);
    this.apply(t);
    this.glide(dt, t);
    this.shiver(dt);
  }

  private shiver(dt: number): void {
    if (this.shakeAmt <= 0) return;
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.6);
    this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt;
    this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt;
  }

  /** On the way from one kind of camera to the other. */
  private glide(dt: number, t: Followable): void {
    if (this.glideT <= 0) return;
    this.glideT = Math.max(0, this.glideT - dt);
    const u = this.glideT / GLIDE_S, k = u * u * (3 - 2 * u); // 1 at the start, 0 when there
    this.lookPt.set(t.x, t.y, t.z).add(this.glidePos);
    this.camera.position.lerp(this.lookPt, k);
    this.camera.quaternion.slerp(this.glideQuat, k);
  }

  /** Over the right shoulder, in front of any wall, never under the ground or through a ceiling. */
  private updateAim(dt: number, t: Followable, world: CollisionWorld): void {
    this.feet += (t.y - this.feet) * Math.min(1, dt * (Math.abs(t.y - this.feet) > 1.2 ? 30 : 10));
    this.eyes += ((t.crouched ? EYES_CROUCHED : EYES) - this.eyes) * Math.min(1, dt * 10);
    const scale = CAMERA_SCALE[settings().camera] * (this.camera.aspect < 1 ? 1.12 : 1);
    this.aimDist += (AIM_DIST[this.aim] * scale - this.aimDist) * Math.min(1, dt * 12);
    const a = this.camA, ce = Math.cos(this.el), f = this.dir.set(Math.sin(a) * ce, Math.sin(this.el), Math.cos(a) * ce);
    const y = this.feet + this.eyes;
    const rx = -Math.cos(a), rz = Math.sin(a);
    // A wall beside the shoulder: back behind the head.
    let side = SHOULDER;
    for (let s = 0.2; s <= SHOULDER + 0.01; s += 0.2) {
      if (!world.collide(t.x + rx * s, t.z + rz * s, AIM_ROOM, y).hit) continue;
      side = Math.max(0, s - 0.2);
      break;
    }
    this.side = side < this.side ? side : this.side + (side - this.side) * Math.min(1, dt * 6);
    const px = t.x + rx * this.side, pz = t.z + rz * this.side;
    const top = world.ceilingAt(t.x, t.z, t.y);
    let free = this.aimDist;
    for (let m = 0.3; ; m += 0.3) {
      const d = Math.min(m, this.aimDist);
      const x = px - f.x * d, z = pz - f.z * d, cy = y - f.y * d;
      if (world.collide(x, z, AIM_ROOM, cy).hit || cy < world.heightAt(x, z, cy + 0.5) + AIM_ROOM || (top !== null && cy > top - AIM_ROOM)) {
        free = Math.max(0.15, d - 0.3);
        break;
      }
      if (d >= this.aimDist) break;
    }
    // In at once (never behind a wall), back out gently.
    this.aimReach = free < this.aimReach ? free : this.aimReach + (free - this.aimReach) * Math.min(1, dt * 5);
    this.hidden = this.aimReach < (this.hidden ? 1 : 0.8);
    this.widen(dt, this.aim === 2 ? AIM_ZOOM : 0);
    this.camera.position.set(px - f.x * this.aimReach, y - f.y * this.aimReach, pz - f.z * this.aimReach);
    this.lookPt.copy(this.camera.position).add(f);
    this.camera.lookAt(this.lookPt);
  }

  /** Open the picture up as you go faster, so speed is felt; it closes again gently. */
  private widen(dt: number, want: number): void {
    this.wide += (want - this.wide) * Math.min(1, dt * (this.aim || this.wide < 0 ? 12 : 2.6));
    if (want === 0 && Math.abs(this.wide) < 0.05) this.wide = 0;
    const fov = baseFov(this.camera.aspect) + this.wide;
    if (Math.abs(fov - this.camera.fov) < 0.01) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  private place(t: Followable, world: CollisionWorld, inCar: boolean): void {
    const portrait = this.camera.aspect < 1;
    const sp = Math.abs(t.speed);
    const dist = (inCar ? (t.camDist ?? CAR_DIST) + sp * 0.11 : FOOT_DIST) * (portrait ? 1.12 : 1) * CAMERA_SCALE[settings().camera];
    const base = inCar ? (t.camHeight ?? CAR_HEIGHT) : FOOT_HEIGHT;
    // Tilting down raises the camera and pulls it in a little; tilting up lowers it.
    const h = Math.max(0.8, base * (1 + this.pitch));
    const d = dist * (1 - Math.max(0, this.pitch) * 0.25);
    const a = this.camA + this.yaw;
    this.walls = world.closeWalls(t.x, t.z);
    if (this.walls) {
      // In and around the palace walls are for people of one floor only: go close, then stayInSight().
      const top = world.ceilingAt(t.x, t.z, t.y);
      this.room = top !== null && !inCar;
      const back = !this.room ? d : ROOM_DIST * CAMERA_SCALE[settings().camera] * (1 - Math.max(0, this.pitch) * 0.25);
      const up = top === null ? h : Math.max(0.8, Math.min(top - t.y - ROOM_TOP, ROOM_HEIGHT * (1 + this.pitch)));
      const x = t.x - Math.sin(a) * back, z = t.z - Math.cos(a) * back;
      // Just outside a door with the camera still in the room behind: under that ceiling and its lamps.
      const over = inCar || top !== null ? null : world.ceilingAt(x, z, t.y);
      const y = over === null ? t.y + up : Math.min(t.y + up, t.y + ROOM_HEIGHT * (1 + this.pitch), over - ROOM_TOP);
      this.target.set(x, Math.max(y, world.heightAt(x, z, t.y) + (top !== null || over !== null ? 0.8 : 1.5)), z);
      return;
    }
    this.room = false;
    const r = world.collide(t.x - Math.sin(a) * d, t.z - Math.cos(a) * d, 1.2);
    // Never inside a hill behind the player.
    this.target.set(r.x, Math.max(t.y + h, world.heightAt(r.x, r.z) + 1.5), r.z);
  }

  /** So close behind the player (back to a wall) that their head would fill the picture. */
  get tooClose(): boolean {
    return this.hidden;
  }

  /**
   * Keep the camera on the player's side of the walls. `pos` glides on as if there were none; what
   * you see is `reach` metres along the line to it. It comes in fast and goes back out slowly, so
   * door frames and corners passing between do not make the picture jump (Bunny, 2026-12-31).
   */
  private stayInSight(t: Followable, world: CollisionWorld, dt: number): void {
    const dx = this.pos.x - t.x, dz = this.pos.z - t.z, d = Math.hypot(dx, dz);
    this.shown.copy(this.pos);
    if (!this.walls && this.reach >= d - 0.01) {
      this.reach = Infinity;
      this.hidden = false;
      return;
    }
    let free = d, want = d;
    if (this.walls && d > 0) {
      const a = Math.atan2(dx, dz);
      free = want = this.freeWay(t, world, a, d, 6);
      for (const s of SIDES) for (const side of [-s, s]) {
        const f = this.freeWay(t, world, a + side, d, 2);
        want = Math.min(want, f + (d - f) * (s / SIDE_MAX));
      }
    }
    const was = Math.min(this.reach, d);
    // Never further into a wall than the room kept free in front of it.
    this.reach = want < was ? Math.min(was + (want - was) * Math.min(1, dt * 10), free + NEAR_WALL * 0.6) : was + (want - was) * Math.min(1, dt * 3);
    const k = d > 0 ? this.reach / d : 0;
    this.shown.set(t.x + dx * k, this.feet + OVER_HEAD + (this.pos.y - this.feet - OVER_HEAD) * k, t.z + dz * k);
    this.hidden = this.walls && this.reach < (this.hidden ? 1.1 : 0.9);
  }

  /** Metres from the player towards the camera before a wall is in the way; `fine`: how exact. */
  private freeWay(t: Followable, world: CollisionWorld, a: number, d: number, fine: number): number {
    const sx = Math.sin(a), sz = Math.cos(a), y0 = t.y + OVER_HEAD, up = (this.pos.y - y0) / d;
    const hit = (m: number): boolean => world.collide(t.x + sx * m, t.z + sz * m, NEAR_WALL, y0 + up * m).hit;
    for (let m = 0; m < d; ) {
      const next = Math.min(d, m + STEP);
      if (hit(next)) {
        // Exactly where, or the picture would step along with the player.
        let lo = m, hi = next;
        for (let i = 0; i < fine; i++) {
          const mid = (lo + hi) / 2;
          if (hit(mid)) hi = mid;
          else lo = mid;
        }
        return Math.max(0.25, lo);
      }
      m = next;
    }
    return d;
  }

  private apply(t: Followable): void {
    this.camera.position.copy(this.shown);
    const a = this.camA + this.yaw;
    this.lookPt.set(t.x + Math.sin(a) * 3.5, this.feet + 1.7 + (this.gunner ? Math.max(0, -this.pitch) * GUNNER_LIFT : 0), t.z + Math.cos(a) * 3.5);
    this.camera.lookAt(this.lookPt);
  }
}
