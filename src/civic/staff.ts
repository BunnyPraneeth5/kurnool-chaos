import * as THREE from 'three';
import type { Clip } from '../people/crowd';
import type { CollisionWorld } from '../map/collision';
import type { MapData } from '../map/types';
import type { Ped } from '../ai/pedestrians';
import { Cricket } from './cricket';
import { spotsOf, stopsOf, type Spot, type Stop } from './jobs';

// The people at the public buildings who are near enough to see (src/civic/jobs.ts says what they do):
// brings them out when you come near, and moves them from stop to stop.

/** They come out this near and go again a little further away (m), and at most this many at once. */
const NEAR = { high: 75, low: 50 }, AWAY_M = 12, MOST = { high: 30, low: 16 };
const LOOK_S = 0.25;
/** One act lasts this long before the next (s). */
const ACT_S = [4, 9] as const;
const WALK = 1.25, RUN = 3.1;
const STUCK_S = 1.5;

export interface Job {
  spot: Spot;
  stops: Stop[];
  at: number;
  /** seconds left at this stop; 0: on the way to it */
  stay: number;
  act: Clip;
  actT: number;
  /** how far through what they do (0 to 1, any number repeats) */
  t: number;
  stuck: number;
  /** somebody else tells them where to go (the cricket game) */
  led?: { x: number; z: number; a: number; run: boolean; act: Clip; t: number | null };
}

export class Staff {
  readonly list: Ped[] = [];
  private readonly all: Spot[];
  private readonly out = new Map<Spot, Ped>();
  private readonly near: number;
  private readonly most: number;
  private lookT = 0;
  private readonly cricket: Cricket;

  constructor(map: MapData, scene: THREE.Scene, private readonly world: CollisionWorld, private readonly onRoad: (x: number, z: number) => boolean, fine: boolean, private readonly make: (who: Spot, y: number) => Ped) {
    this.all = spotsOf(map);
    this.near = fine ? NEAR.high : NEAR.low;
    this.most = fine ? MOST.high : MOST.low;
    this.cricket = new Cricket(scene, this.all.filter((s) => s.kind === 'game'));
  }

  /** Once a frame: who is out, and the game on the sports ground. */
  update(dt: number, me: { x: number; z: number }): void {
    this.lookT -= dt;
    if (this.lookT <= 0) {
      this.lookT = LOOK_S;
      for (const [s, p] of this.out) {
        // Measured from where they are now: nobody vanishes before your eyes.
        if (Math.hypot(p.x - me.x, p.z - me.z) < this.near + AWAY_M) continue;
        this.out.delete(s);
        this.list.splice(this.list.indexOf(p), 1);
      }
      // One at a time, the nearest first: working out where somebody can walk takes a moment.
      let best: Spot | null = null, bd = this.near;
      if (this.out.size < this.most) for (const s of this.all) { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < bd && !this.out.has(s)) { bd = d; best = s; } }
      if (best) {
        this.lookT = 0.03;
        const p = this.make(best, this.world.heightAt(best.x, best.z, this.world.heightAt(best.x, best.z, -1e9) + 0.3));
        const stops = stopsOf(best, this.all, this.world, this.onRoad);
        p.job = { spot: best, stops, at: 0, stay: between(stops[0].stay) * Math.random(), act: pick(stops[0].acts), actT: between(ACT_S) * Math.random(), t: Math.random(), stuck: 0 };
        this.out.set(best, p);
        this.list.push(p);
      }
    }
    this.cricket.update(dt, this.out);
  }

  /** Somebody at work: on with it, or on to the next stop. */
  work(p: Ped, dt: number): void {
    const j = p.job!, led = j.led;
    if (led) {
      const there = this.go(p, led, led.run ? RUN : WALK, dt);
      j.act = there ? led.act : 'stand';
      if (there) turn(p, led.a, dt);
      j.t = led.t ?? j.t + dt / 2.4;
      return;
    }
    const s = j.stops[j.at];
    if (j.stay <= 0) {
      if (!this.go(p, s, p.job!.spot.kind === 'plays' ? RUN : WALK, dt)) return;
      j.stay = Math.max(0.01, between(s.stay));
      j.act = pick(s.acts);
      j.actT = between(ACT_S);
    }
    turn(p, s.a, dt);
    j.t += dt / 2.4;
    if ((j.actT -= dt) <= 0) {
      j.act = pick(s.acts);
      j.actT = between(ACT_S);
    }
    if ((j.stay -= dt) <= 0) {
      j.at = j.stops.length > 1 ? (j.at + 1) % j.stops.length : 0;
      j.stay = 0;
      j.act = 'stand';
    }
  }

  /** A step towards a place; true when there. */
  private go(p: Ped, to: { x: number; z: number }, v: number, dt: number): boolean {
    const j = p.job!, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.12 || (d < 0.6 && j.stuck > 0.3)) { j.stuck = 0; return true; }
    const step = Math.min(d, v * dt), nx = p.x + (dx / d) * step, nz = p.z + (dz / d) * step;
    // The last bit may be behind a counter or beside a bench, where they belong.
    const r = d < 1 ? { x: nx, z: nz } : this.world.collide(nx, nz, 0.35, p.y + 0.3), moved = Math.hypot(r.x - p.x, r.z - p.z);
    turn(p, Math.atan2(dx, dz), dt);
    p.x = r.x;
    p.z = r.z;
    p.y = this.world.heightAt(p.x, p.z, p.y);
    j.stuck = moved < step * 0.3 ? j.stuck + dt : 0;
    if (j.stuck > STUCK_S) {
      // Ran away and something is in between now: this is their place from here on.
      j.stuck = 0;
      if (!j.led) j.stops = [{ x: p.x, z: p.z, a: p.a, acts: ['phone', 'stand'], stay: [1e9, 1e9] }];
      j.at = 0;
      return true;
    }
    return false;
  }
}

const between = ([a, b]: readonly [number, number]): number => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
function turn(p: Ped, a: number, dt: number): void {
  const d = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a));
  p.a += d * Math.min(1, dt * 7);
}
