import type { CollisionWorld } from '../map/collision';
import { overlap, type Bumper } from '../vehicles/hull';
import { flingDir } from '../vehicles/ram';
import { angDiff, type Agent } from './agent';

// Somebody who drives hard along the roads: Sultan Bhai's SUV and the thief (combat/getaway.ts) and
// the rival in a race (missions/rival.ts). Slows for bends, knocks aside what is in the way.

const PULL = 7, BRAKE = 15;
/** Vehicles in the way are knocked aside, each at most once in this time. */
const KNOCK_AGAIN_S = 1.2;
/** Steering round something: this far ahead (plus time at this speed), and at most this far to the side. */
const LOOK_M = 7, LOOK_S = 1, ASIDE_M = 2.8;

export class RoadDriver {
  private readonly knocked = new Map<Bumper, number>();
  /** the speed at the end of the last frame */
  protected pace = 0;
  /** metres to the right of its line it likes to be, with nothing in the way */
  protected lane = 0;

  constructor(
    readonly car: Agent,
    protected readonly world: CollisionWorld,
    /** steers round vehicles; without it, straight through them */
    private readonly polite = false,
  ) {}

  /** How fast it may go now to make the bends ahead. */
  private bendSpeed(): number {
    const c = this.car;
    let x = c.px, z = c.pz, h = c.a, d = 0, most = 99;
    for (let i = 0; i < c.path.length && d < 45; i++) {
      const [px, pz] = c.path[i], l = Math.hypot(px - x, pz - z);
      if (l < 0.5) continue;
      const to = Math.atan2(px - x, pz - z), bend = Math.abs(angDiff(to, h));
      if (bend > 0.2) most = Math.min(most, Math.sqrt(Math.max(6.5, 24 - bend * 13) ** 2 + 2 * 8 * d));
      d += l;
      x = px;
      z = pz;
      h = to;
    }
    return most;
  }

  /** Rammed or shot this hard: it slows for a moment. */
  rammed(n: number): void {
    this.pace *= 1 - Math.min(0.5, n * 0.025);
    this.car.speed = Math.min(this.car.speed, this.pace);
  }

  /** One frame at up to `want` m/s. Returns what it knocked aside. */
  protected step(dt: number, want: number, solids: readonly Bumper[], more: () => boolean, driving = true): Bumper[] {
    const c = this.car, hit: Bumper[] = [];
    if (c.wreck > 0) {
      c.wreck += dt;
      c.speed = Math.max(0, c.speed - 16 * dt);
      if (c.speed > 0) c.advance(c.speed * dt, () => false);
    } else if (driving) {
      // Leaning on it does not hold a heavy SUV back: only a real ram costs speed (`rammed`).
      if (!c.flying) c.speed = Math.max(c.speed, this.pace);
      const to = Math.min(want * (c.hp < 25 ? 0.72 : c.hp < 55 ? 0.87 : 1), this.bendSpeed());
      c.speed += Math.max(-BRAKE * dt, Math.min(PULL * dt, to - c.speed));
      if (this.polite) this.steerRound(dt, solids);
      if (!c.flying) c.advance(c.speed * dt, more);
      this.pace = c.speed;
    }
    c.place(dt, this.world);
    if (!driving) return hit;
    for (const [o, t] of this.knocked) if (t > dt) this.knocked.set(o, t - dt);
    else this.knocked.delete(o);
    if (c.speed < 4) return hit;
    for (const o of solids) {
      if (o === c || this.knocked.has(o) || !overlap(c, o)) continue;
      this.knocked.set(o, KNOCK_AGAIN_S);
      const dir = flingDir(c.a, c, o), v = c.speed * 0.55;
      o.fling?.(dir.x * v, dir.z * v);
      c.speed *= 0.86;
      this.pace = c.speed;
      hit.push(o);
    }
    return hit;
  }

  /** Past what is ahead on the side with more room. */
  private steerRound(dt: number, solids: readonly Bumper[]): void {
    const c = this.car, s = Math.sin(c.a), k = Math.cos(c.a), reach = LOOK_M + c.speed * LOOK_S;
    let best = reach, to = this.lane;
    for (const o of solids) {
      const dx = o.x - c.x, dz = o.z - c.z, ahead = dx * s + dz * k;
      if (o === c || ahead < 0 || ahead > best) continue;
      const right = -dx * k + dz * s + c.side; // from the middle of its line
      if (Math.abs(right) > 3) continue;
      best = ahead;
      to = right > 0 ? right - 2.6 : right + 2.6;
    }
    to = Math.max(-ASIDE_M, Math.min(ASIDE_M, to));
    c.side += Math.max(-5 * dt, Math.min(5 * dt, to - c.side));
  }
}
