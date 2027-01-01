import type * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import type { MoveInput } from '../player/input';
import { REVERSE_ACC, REVERSE_TOP, VEHICLES, type VehicleParams, type VehicleType } from './params';
import { addDent, buildVehicleMesh, hitSide, setBrakeLight } from './models';
import { bump, flingDir } from './ram';
import { crash as touching, type Bumper } from './hull';

// Arcade driving model ported from the demo's updPlayer() car branch.
// Runs in fixed 1/120 s sub-steps so fast vehicles never pass through walls.

const SUBSTEP = 1 / 120;
const HARD_HIT = 9; // m/s; faster wall hits lose half their speed
const HARD_BUMP = 10; // m/s; faster vehicle hits are crashes
const GRAZE = 0.25; // a hit along the side costs at least this share of a full one
const RAM_ONCE_S = 0.8; // a vehicle we rammed counts again after this
const RIDE_Y = 0.12; // wheels sit on the road layers
// Jumps (F.13): when the ground falls away faster than this in one frame while we were going
// up (the lip of a ramp), we fly: we keep the upward speed, a bit more for fun, and fall.
const LIP_DROP = 0.3; // m in one frame
const MIN_CLIMB = 1; // m/s upward to count as leaving a lip
const LAUNCH = 1.5; // upward speed kept off the lip, times
const GRAVITY = 12; // m/s², a bit floaty-heavy for an arcade feel
const HARD_LANDING = 7; // m/s down: shake and thud

export type VehicleKind = 'parked' | 'player';

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}
function angDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class Vehicle implements Bumper {
  readonly t: VehicleParams;
  readonly mesh: THREE.Object3D;
  kind: VehicleKind = 'parked';
  x: number;
  z: number;
  y = RIDE_Y;
  pitch = 0; // radians, nose up positive
  /** nose heading */
  a: number;
  /** travel direction (lags behind the nose when drifting) */
  va: number;
  speed = 0;
  /** Seconds of boost left (Chor–Police, task H.11; nitro, F.13): faster and quicker off the line. */
  boostT = 0;
  /** Breakable pieces this vehicle went through since the game last collected them. */
  broke: number[] = [];
  /** The vehicle hit hard during the last drive() call, if any. */
  bumped: Bumper | null = null;
  /** Vehicle health (task M.12): 0 = wrecked, it will not drive. */
  hp = 100;
  /** seconds since it was wrecked (0 = fine) */
  wreck = 0;
  blown = false;
  /** Ambulance siren and roof lights (it starts on: it was on a call); the Horn button toggles it. */
  siren = true;
  /** The black team's SUV, stolen (A.15b): the police never lose you in it. */
  blackTeam = false;
  /** In a room: a friend's own (bought) vehicle, by their name; you cannot take it. */
  lentBy: string | null = null;
  /** roof lights as last shown by the game */
  lit = false;
  /** Biggest speed lost in a crash during the last drive() call (m/s), for damage. */
  impact = 0;
  /** Where a shared parked vehicle lives: wrecks come back here after 2 minutes. */
  home: { x: number; z: number; a: number } | null = null;
  /** What we rammed (F.7) during the last drive() call, and how hard (m/s it flew off at). */
  readonly rammed: { what: Bumper; v: number }[] = [];
  /** Sliding with the handbrake (F.13): the tyres find their grip again bit by bit. */
  private slip = 0;
  /** Knocked away by a friend's much heavier vehicle: extra velocity, fading. */
  private kvx = 0;
  private kvz = 0;
  /** hits of the last moment, so each vehicle counts once (two at a time in a roadblock) */
  private rams: { o: Bumper; t: number }[] = [];
  private roll = 0;
  /** Flying off a ramp (F.13): upward speed in m/s while in the air. */
  air = false;
  vy = 0;
  /** Upward speed while on the ground (smoothed), to launch with. */
  private climb = 0;
  private wasHit = false;
  private acc = 0;
  /** Brake and reverse lamps as last shown (so the mesh is only touched on a change). */
  private brakeOn = false;
  private reverseOn = false;
  /** Where the last hard crash came from (world), to dent that side once the mesh is in place. */
  private dentX = NaN;
  private dentZ = NaN;
  /** How far the last wall push-out moved us (away from the wall). */
  private pushX = 0;
  private pushZ = 0;

  constructor(
    readonly type: VehicleType,
    readonly colour: number,
    x: number,
    z: number,
    heading: number,
  ) {
    this.t = VEHICLES[type];
    this.mesh = buildVehicleMesh(type, colour);
    this.x = x;
    this.z = z;
    this.a = heading;
    this.va = heading;
    this.mesh.rotation.order = 'YXZ'; // heading, then nose up/down on slopes, then body roll
    this.sync();
  }

  get camDist(): number {
    return this.t.camDist;
  }

  get camHeight(): number {
    return this.t.camHeight;
  }

  /** Sit on the ground (or bridge deck) and tilt with the slope. */
  settle(world: CollisionWorld, blend = 1): void {
    // The surface nearest the vehicle's height: stays under a flyover or on it.
    if (blend >= 1) {
      // A full settle puts us on the ground (spawns, teleports, landings).
      this.air = false;
      this.vy = this.climb = 0;
    }
    const ground = world.heightAt(this.x, this.z, this.y) + RIDE_Y;
    this.y += (ground - this.y) * blend;
    const reach = this.t.len * 0.3; // from the centre to where the wheels touch
    const fx = Math.sin(this.a) * reach, fz = Math.cos(this.a) * reach;
    const target = Math.atan2(world.heightAt(this.x + fx, this.z + fz, this.y) - world.heightAt(this.x - fx, this.z - fz, this.y), reach * 2);
    this.pitch += (target - this.pitch) * blend;
  }

  /**
   * Drive for one frame. Returns the strength of any hard crash this frame
   * (0 if none) so the camera can shake.
   */
  drive(dt: number, inp: MoveInput, world: CollisionWorld, others: readonly Bumper[]): number {
    let crash = 0;
    this.bumped = null;
    this.impact = 0;
    this.rammed.length = 0;
    if (this.rams.length) this.rams = this.rams.filter((r) => (r.t -= dt) > 0);
    this.acc += dt;
    while (this.acc >= SUBSTEP) {
      this.acc -= SUBSTEP;
      crash = Math.max(crash, this.step(SUBSTEP, inp, world, others));
    }
    crash = Math.max(crash, this.fly(dt, world));
    this.sync();
    if (!Number.isNaN(this.dentX)) {
      addDent(this.mesh, hitSide(this.mesh, this.dentX, this.dentZ));
      this.dentX = NaN;
    }
    this.lamps(inp);
    return crash;
  }

  /** Brake lights: footbrake while rolling forwards or the handbrake; reverse lamp backing up. */
  private lamps(inp: MoveInput): void {
    const brake = (inp.thr < 0 && this.speed > 0.3) || inp.hand;
    const reverse = inp.thr < 0 && this.speed < -0.3;
    if (brake === this.brakeOn && reverse === this.reverseOn) return;
    this.brakeOn = brake;
    this.reverseOn = reverse;
    setBrakeLight(this.mesh, brake, reverse);
  }

  /** Remember where a crash came from so drive() can dent that side. */
  private dentFrom(x: number, z: number): void {
    this.dentX = x;
    this.dentZ = z;
  }

  /** Ground or air for this frame (F.13). Returns a landing shake (0 for none). */
  private fly(dt: number, world: CollisionWorld): number {
    const ground = world.heightAt(this.x, this.z, this.y) + RIDE_Y;
    this.mesh.userData.lift = this.air ? Math.max(0, this.y - ground) : 0; // its shade stays below
    if (this.air) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      this.pitch += (-0.2 - this.pitch) * Math.min(1, dt * 1.5); // nose drops slowly
      if (this.y > ground) return 0;
      const hit = -this.vy;
      this.air = false;
      this.vy = 0;
      this.climb = 0;
      this.settle(world, 1);
      return hit > HARD_LANDING ? Math.min(1, (hit - HARD_LANDING) / 8 + 0.3) : 0;
    }
    const before = this.y;
    if (dt > 0 && before - ground > LIP_DROP && this.climb > MIN_CLIMB && Math.abs(this.speed) > 4) {
      this.air = true;
      this.vy = this.climb * LAUNCH;
      return 0;
    }
    this.settle(world, Math.min(1, dt * 10));
    if (dt > 0) this.climb += ((this.y - before) / dt - this.climb) * Math.min(1, dt * 20);
    return 0;
  }

  private step(h: number, inp: MoveInput, world: CollisionWorld, others: readonly Bumper[]): number {
    const t = this.t;
    const { thr, steer, hand } = inp;
    let crash = 0;
    const boost = this.boostT > 0;
    if (boost) this.boostT -= h;
    const top = boost ? t.top * 1.35 : t.top;
    const acc = boost ? t.acc * 1.8 : t.acc;
    if (thr > 0) this.speed += (this.speed < 0 ? 32 : acc * (1 - clamp(this.speed / top, 0, 1))) * thr * h;
    else if (thr < 0) {
      // Brake hard while still rolling forwards, then back up at the vehicle's own reverse pace.
      this.speed += (this.speed > 0 ? 34 : t.acc * REVERSE_ACC) * thr * h;
      const back = -t.top * REVERSE_TOP;
      if (this.speed < back) this.speed = back;
    }
    this.speed -= this.speed * 0.04 * h;
    if (thr === 0) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 2.5 * h);
    // F.13: the handbrake with the gas on and the wheel turned is a drift: it keeps most of the
    // speed and swings the tail out to about 45 degrees. Otherwise it is a brake.
    const drift = hand && thr > 0 && Math.abs(steer) > 0.15 && this.speed > 7;
    if (hand) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), (drift ? 5 : 13) * h);
    this.slip = hand ? 1 : Math.max(0, this.slip - 2.2 * h);
    const sf = clamp(Math.abs(this.speed) / 7, 0, 1) * (1 - 0.5 * clamp(Math.abs(this.speed) / top, 0, 1));
    let turn = -steer * (hand ? t.turn * 1.45 : t.turn) * sf * (this.speed < 0 ? -1 : 1);
    const slide = angDiff(this.a, this.va);
    if (hand && this.speed > 7 && slide * turn > 0) turn *= clamp(1.6 - Math.abs(slide) * 1.4, 0.25, 1); // no spinning out
    this.a += turn * h;
    this.va += angDiff(this.a, this.va) * Math.min(1, (t.grip + (Math.min(t.grip, t.slideGrip ?? 1.9) - t.grip) * this.slip) * h);
    this.x += (Math.sin(this.va) * this.speed + this.kvx) * h;
    this.z += (Math.cos(this.va) * this.speed + this.kvz) * h;
    this.kvx -= this.kvx * 2.2 * h;
    this.kvz -= this.kvz * 2.2 * h;

    // Walls: push the collision circles out.
    const hit = this.pushOut(world, true);
    if (hit) {
      if (!this.wasHit && Math.abs(this.speed) > HARD_HIT) {
        // The wall is the way opposite to how it pushed us out. Along it is a scrape, straight on the full hit.
        const pl = Math.hypot(this.pushX, this.pushZ);
        const square = pl > 1e-6 ? Math.abs(Math.sin(this.va) * this.pushX + Math.cos(this.va) * this.pushZ) / pl : 1;
        this.impact = Math.max(this.impact, Math.abs(this.speed) * 0.55 * Math.max(0.3, square));
        this.speed *= 1 - 0.55 * Math.max(GRAZE, square); // along a wall you keep most of it
        crash = 0.5 * Math.max(0.4, square);
        if (pl > 1e-6) this.dentFrom(this.x - (this.pushX / pl) * 2.5, this.z - (this.pushZ / pl) * 2.5);
        else this.dentFrom(this.x + Math.sin(this.va) * Math.sign(this.speed || 1) * 2.5, this.z + Math.cos(this.va) * Math.sign(this.speed || 1) * 2.5);
      } else {
        this.speed -= this.speed * 2.2 * h;
      }
      this.va = this.a;
    }
    this.wasHit = hit;

    // Other vehicles: parked ones do not move; traffic and cops give way by weight (ram.ts). A
    // friend's does too, on their own screen, so each of us moves our own part.
    for (const o of others) {
      if (o === this) continue;
      const push = touching(this, o);
      if (!push) continue;
      const movable = !!o.shove || !!o.id;
      const b = movable ? bump(t.mass, VEHICLES[o.type].mass, this.speed) : { mine: 1, kept: 0.45, fling: 0 };
      const mine = b.mine;
      o.shove?.(-push.x * (1 - mine), -push.z * (1 - mine));
      if (o.id && !this.justRammed(o)) {
        // A friend's lorry, bus or SUV ran into us: we fly.
        const hit = bump(VEHICLES[o.type].mass, t.mass, o.speed ?? 0);
        const way = o.a + ((o.speed ?? 0) < 0 ? Math.PI : 0);
        const towards = Math.sin(way) * (this.x - o.x) + Math.cos(way) * (this.z - o.z) > 0;
        if (hit.fling && towards) {
          const dir = flingDir(way, o, this);
          this.kvx = dir.x * hit.fling;
          this.kvz = dir.z * hit.fling;
          this.impact = Math.max(this.impact, hit.fling * 0.7);
          this.bumped = o;
          this.dentFrom(o.x, o.z);
          this.rams.push({ o, t: RAM_ONCE_S });
          crash = Math.max(crash, 0.6);
        }
      }
      if (b.fling) {
        // We are the battering ram: one hit each, then on through.
        this.x += push.x * mine;
        this.z += push.z * mine;
        if (this.justRammed(o)) continue;
        this.rams.push({ o, t: RAM_ONCE_S });
        const dir = flingDir(this.va + (this.speed < 0 ? Math.PI : 0), this, o);
        o.fling?.(dir.x * b.fling, dir.z * b.fling);
        this.impact = Math.max(this.impact, Math.abs(this.speed) * (1 - b.kept));
        this.speed *= b.kept;
        crash = Math.max(crash, 0.4);
        this.bumped = o;
        this.dentFrom(o.x, o.z);
        this.rammed.push({ what: o, v: b.fling });
        continue;
      }
      this.x += push.x * mine;
      this.z += push.z * mine;
      if (Math.abs(this.speed) > HARD_BUMP) {
        // Side by side it is a scrape, nose on it is the full hit.
        const square = Math.abs(Math.sin(this.va) * push.x + Math.cos(this.va) * push.z) / (Math.hypot(push.x, push.z) || 1);
        const kept = 1 - (1 - b.kept) * Math.max(GRAZE, square);
        this.impact = Math.max(this.impact, Math.abs(this.speed) * (1 - kept));
        this.speed *= kept;
        crash = Math.max(crash, 0.55);
        this.bumped = o;
        this.dentFrom(o.x, o.z);
      } else {
        this.speed -= this.speed * 3 * h;
      }
      this.va = this.a;
    }

    this.roll += (steer * sf * t.roll - this.roll) * Math.min(1, t.rollRate * h);
    return crash;
  }

  /** One hit per ram. A friend's vehicle is a new object every frame, so those go by player. */
  private justRammed(o: Bumper): boolean {
    return this.rams.some((r) => r.o === o || (!!o.id && r.o.id === o.id));
  }

  /** Push every collision circle out of walls (with `corners` the body's four corners too); true if anything was hit. */
  pushOut(world: CollisionWorld, corners = false): boolean {
    const t = this.t;
    let hit = false;
    // Kerbs stop slow vehicles; hard hits break railings, fences and barricades (Phase R).
    const veh = { speed: Math.abs(this.speed), heavy: t.mass >= 4, corner: false };
    const x0 = this.x, z0 = this.z;
    const s = Math.sin(this.a), c = Math.cos(this.a), n = t.circles.length;
    const cr = Math.min(0.3, t.w / 2), cl = t.len / 2 - cr, cw = t.w / 2 - cr;
    for (let i = 0; i < (corners ? n + 4 : n); i++) {
      const k = i - n; // from 0: the corners
      const off = k < 0 ? t.circles[i] : k < 2 ? cl : -cl, side = k < 0 ? 0 : k % 2 ? cw : -cw;
      veh.corner = k >= 0;
      const fx = s * off + c * side;
      const fz = c * off - s * side;
      const r = world.collide(this.x + fx, this.z + fz, k < 0 ? t.radius : cr, this.y, veh);
      for (const id of r.broke) {
        if (this.broke.includes(id) || world.broken[id]) continue;
        this.broke.push(id);
        this.speed *= 0.85; // breaking through costs some speed
      }
      hit = hit || r.hit;
      this.x = r.x - fx;
      this.z = r.z - fz;
    }
    this.pushX = this.x - x0;
    this.pushZ = this.z - z0;
    return hit;
  }

  /** Stop and settle (used when the player gets out). */
  park(): void {
    this.kind = 'parked';
    this.speed = 0;
    this.roll = this.slip = this.kvx = this.kvz = 0;
    this.air = false;
    this.vy = this.climb = 0;
    this.va = this.a;
    this.sync();
    if (this.brakeOn || this.reverseOn) {
      this.brakeOn = this.reverseOn = false;
      setBrakeLight(this.mesh, false);
    }
  }

  sync(): void {
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.a;
    this.mesh.rotation.x = -this.pitch; // the nose points along +z, so nose up is a negative x turn
    this.mesh.rotation.z = this.roll;
  }
}
