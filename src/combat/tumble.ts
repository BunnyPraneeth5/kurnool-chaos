// Floppy bodies (task F.2): a light tumble instead of a physics engine. A hit throws a body
// up and along the hit's direction with a spin; it bounces, slides, rolls to lie flat face
// down or face up, then lies there until the owner lets it get up. One small state object
// per body, no allocations per frame. Each screen plays its own tumble from the hit, so only
// the hit (direction) goes over the network, never the body parts.
// Heading convention: forward = (sin a, cos a).

const GRAVITY = 20;
/** Bounce: how much of the fall speed comes back up, and what is kept along the ground. */
const BOUNCE_UP = 0.35;
const BOUNCE_KEEP = 0.6;
/** Below this fall speed a landing is a stop, not a bounce. */
const STOP_FALL = 2.2;
const SLIDE_DRAG = 5;
const SPIN_DRAG = 4;
/** Strongest throw (m/s along the ground), so a lorry does not send people into orbit. */
export const MAX_FORCE = 18;

export class Tumble {
  active = false;
  /** F.11 low gravity cheat: less than 1 floats */
  gravityMul = 1;
  /** metres above the ground the hip rises (beyond lying height) */
  h = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  /** the way it was thrown (world heading) */
  heading = 0;
  /** forward flip round the axis across the throw (radians); lying is ±π/2 */
  flip = 0;
  /** spin round the body's own long axis */
  twist = 0;
  private wf = 0;
  private wt = 0;
  /** seconds lying still after coming to rest */
  rest = 0;
  /** seconds since the throw (for flailing limbs) */
  t = 0;

  /** Throw the body along (dirX, dirZ) at `force` m/s. `rnd` is for tests. */
  launch(dirX: number, dirZ: number, force: number, rnd: () => number = Math.random): void {
    const l = Math.hypot(dirX, dirZ);
    const dx = l > 1e-6 ? dirX / l : 0;
    const dz = l > 1e-6 ? dirZ / l : 1;
    const f = Math.max(0, Math.min(MAX_FORCE, force));
    this.vx = dx * f;
    this.vz = dz * f;
    this.vy = 1.8 + f * 0.42;
    this.heading = Math.atan2(dx, dz);
    // Mostly head over heels the way it was hit; sometimes backwards.
    this.wf = (3 + f * 0.7) * (rnd() < 0.8 ? 1 : -1);
    this.wt = (rnd() - 0.5) * (2 + f * 0.4);
    if (!this.active) {
      this.flip = 0;
      this.twist = 0;
      this.h = 0;
    }
    this.active = true;
    this.rest = 0;
    this.t = 0;
  }

  /** One step. Returns how far the body moved along the ground this step. */
  step(dt: number): { dx: number; dz: number } {
    if (!this.active) return { dx: 0, dz: 0 };
    this.t += dt;
    this.vy -= GRAVITY * this.gravityMul * dt;
    this.h += this.vy * dt;
    let grounded = false;
    if (this.h <= 0) {
      this.h = 0;
      if (this.vy < -STOP_FALL) {
        this.vy = -this.vy * BOUNCE_UP;
        this.vx *= BOUNCE_KEEP;
        this.vz *= BOUNCE_KEEP;
        this.wf *= 0.6;
      } else {
        this.vy = 0;
        grounded = true;
      }
    }
    if (grounded) {
      const k = Math.max(0, 1 - dt * SLIDE_DRAG);
      this.vx *= k;
      this.vz *= k;
      this.wf *= Math.max(0, 1 - dt * SPIN_DRAG);
      this.wt *= Math.max(0, 1 - dt * SPIN_DRAG);
    }
    this.flip += this.wf * dt;
    this.twist += this.wt * dt;
    if (grounded && Math.abs(this.wf) < 1.5) {
      // Settle flat: face down or face up, whichever is nearer.
      const target = lyingAngle(this.flip);
      this.flip += (target - this.flip) * Math.min(1, dt * 8);
      // And not half rolled over, with an arm in the air and the other in the floor.
      this.twist += (Math.round(this.twist / (Math.PI * 2)) * Math.PI * 2 - this.twist) * Math.min(1, dt * 8);
      if (Math.hypot(this.vx, this.vz) < 0.3) this.rest += dt;
    }
    return { dx: this.vx * dt, dz: this.vz * dt };
  }

  /** Stop: the wall it hit takes the speed along the ground. */
  stopSliding(): void {
    this.vx = this.vz = 0;
  }

  /** Lying still for a moment (safe to get up or to switch to the plain lying pose). */
  get settled(): boolean {
    return this.active && this.rest > 0.25;
  }

  /** +1 lying face down, -1 face up (sign of the nearest lying angle). */
  get lieSign(): number {
    return Math.sin(lyingAngle(this.flip)) >= 0 ? 1 : -1;
  }

  /** Hip height above the feet's ground for the current flip (standing 0.9, lying 0.25). */
  hipHeight(hip = 0.9, lying = 0.25): number {
    return lying + (hip - lying) * Math.abs(Math.cos(this.flip)) + this.h;
  }

  end(): void {
    this.active = false;
    this.h = 0;
    this.vx = this.vy = this.vz = 0;
  }
}

/** The lying angle (an odd multiple of π/2) nearest to `flip`. */
export function lyingAngle(flip: number): number {
  return Math.round((flip - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2;
}

/** How hard a hit throws a body (m/s), from the weapon's knock and the damage actually done. */
export function knockForce(knock: number, damage: number, fullDamage: number): number {
  if (knock <= 0) return 0;
  const k = fullDamage > 0 ? damage / fullDamage : 1;
  return Math.min(MAX_FORCE, knock * Math.max(0.3, k));
}

/** A vehicle running someone over: faster means farther, capped. */
export function runOverForce(speed: number): number {
  return Math.min(MAX_FORCE, Math.abs(speed) * 0.75);
}
