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
const CAR_DIST = 9.5;
const CAR_HEIGHT = 4.4;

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
  private shakeAmt = 0;
  /** walls all round (the palace), and inside a room */
  private walls = false;
  private room = false;
  /** metres left between the camera and the player */
  private squeezed = Infinity;
  private readonly pos = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly lookPt = new THREE.Vector3();

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  /** Jump straight behind the target (on start or after leaving the map view). */
  snap(t: Followable, world: CollisionWorld, inCar = false): void {
    this.camA = t.a;
    this.yaw = this.pitch = 0;
    this.place(t, world, inCar);
    this.pos.copy(this.target);
    if (this.walls) this.stayInSight(t, world);
    this.widen(1e3, 0);
    this.apply(t);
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
    // Heading grows to the left, so turning the view right lowers the angle.
    this.yaw = angDiff(this.yaw - yaw, 0);
    this.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, this.pitch + pitch));
    if (dragging || yaw !== 0 || pitch !== 0) this.idle = 0;
  }

  update(dt: number, t: Followable, world: CollisionWorld, inCar = false): void {
    this.camA += angDiff(t.a, this.camA) * Math.min(1, dt * (inCar ? 3.4 : 4.5));
    // Swing back behind you after letting go: always when driving, on foot once you walk.
    this.idle += dt;
    if (this.idle > RETURN_AFTER && (inCar || Math.abs(t.speed) > 0.5)) {
      const k = Math.min(1, dt * 2.5);
      this.yaw -= this.yaw * k;
      this.pitch -= this.pitch * k;
    }
    this.place(t, world, inCar);
    this.pos.lerp(this.target, Math.min(1, dt * (this.room ? 10 : 6)));
    if (this.walls) this.stayInSight(t, world);
    this.widen(dt, inCar && !this.calm ? speedFov(t.speed, (t.boostT ?? 0) > 0) : 0);
    this.apply(t);
    if (this.shakeAmt > 0) {
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.6);
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt;
    }
  }

  /** Open the picture up as you go faster, so speed is felt; it closes again gently. */
  private widen(dt: number, want: number): void {
    this.wide += (want - this.wide) * Math.min(1, dt * 2.6);
    if (want === 0 && this.wide < 0.05) this.wide = 0;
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
      const top = inCar ? null : world.ceilingAt(t.x, t.z, t.y);
      this.room = top !== null;
      const back = top === null ? d : ROOM_DIST * CAMERA_SCALE[settings().camera] * (1 - Math.max(0, this.pitch) * 0.25);
      const up = top === null ? h : Math.max(0.8, Math.min(top - t.y - ROOM_TOP, ROOM_HEIGHT * (1 + this.pitch)));
      const x = t.x - Math.sin(a) * back, z = t.z - Math.cos(a) * back;
      // Just outside a door with the camera still in the room behind: under that ceiling and its lamps.
      const over = inCar || top !== null ? null : world.ceilingAt(x, z, t.y);
      const y = over === null ? t.y + up : Math.min(t.y + up, t.y + ROOM_HEIGHT * (1 + this.pitch), over - ROOM_TOP);
      this.target.set(x, Math.max(y, world.heightAt(x, z, t.y) + (this.room || over !== null ? 0.8 : 1.5)), z);
      return;
    }
    this.room = false;
    const r = world.collide(t.x - Math.sin(a) * d, t.z - Math.cos(a) * d, 1.2);
    // Never inside a hill behind the player.
    this.target.set(r.x, Math.max(t.y + h, world.heightAt(r.x, r.z) + 1.5), r.z);
  }

  /** So close behind the player (back to a wall) that their head would fill the picture. */
  get tooClose(): boolean {
    return this.walls && this.squeezed < 0.9;
  }

  /** Pull the camera in along its line to the player until no wall stands between them. */
  private stayInSight(t: Followable, world: CollisionWorld): void {
    const dx = this.pos.x - t.x, dz = this.pos.z - t.z, d = Math.hypot(dx, dz);
    const n = Math.ceil(d / 0.35);
    this.squeezed = d;
    for (let i = 1; i <= n; i++) {
      if (!world.collide(t.x + (dx * i) / n, t.z + (dz * i) / n, 0.3, this.pos.y).hit) continue;
      const k = Math.max(0.25 / Math.max(d, 0.25), (i - 1) / n);
      this.pos.x = t.x + dx * k;
      this.pos.z = t.z + dz * k;
      this.squeezed = d * k;
      return;
    }
  }

  private apply(t: Followable): void {
    this.camera.position.copy(this.pos);
    const a = this.camA + this.yaw;
    this.lookPt.set(t.x + Math.sin(a) * 3.5, t.y + 1.7, t.z + Math.cos(a) * 3.5);
    this.camera.lookAt(this.lookPt);
  }
}
