// Which of our traffic and people go on this message (ARCHITECTURE: Shared world). Near a friend
// about 3 times a second, farther off less, standing still seldom. Something that does not go on
// as friends' phones expect (turns, brakes, is hit, falls) goes out at once. Pure.

const NEAR_M = 120;
const MIDDLE_M = 250;
export const NEAR_MS = 300;
const MIDDLE_MS = 500;
const FAR_MS = 900;
/** Standing still; also the longest a friend hears nothing of a thing (a copy lasts 4 s). */
export const STILL_MS = 1500;
/** Friends draw it this far from where it is: too much. */
const OFF_NEAR_M = 0.4;
const OFF_FAR_M = 1.5;
const TURN_NEAR = 0.2; // rad
const TURN_FAR = 0.5;
const STILL_V = 0.2; // m/s

export interface Moving {
  x: number;
  z: number;
  /** heading */
  h: number;
  v: number;
  /** everything else friends see of it (damage, lying down): any change goes out at once */
  look: number;
}

interface Sent extends Moving {
  at: number;
}

/** How fast someone walks who was here and is now there, `ms` later (people send no speed). */
export function walkSpeed(a: { x: number; z: number }, b: { x: number; z: number }, ms: number): number {
  return ms > 0 ? Math.min(7, (Math.hypot(b.x - a.x, b.z - a.z) / ms) * 1000) : 0;
}

export class SendPlan {
  private readonly last = new Map<number, Sent>();
  private tickAt = -Infinity;
  /** half the time between two messages: a bit early is better than a whole message late */
  private early = 0;

  /** A new message is made now. */
  begin(nowMs: number): void {
    this.early = Math.min(150, Math.max(0, nowMs - this.tickAt) / 2);
    this.tickAt = nowMs;
  }

  /** Should it go on this message? `dist`: to the nearest friend. 0 = no, higher = more urgent. */
  need(id: number, m: Moving, dist: number, nowMs: number): number {
    const s = this.last.get(id);
    if (!s) return 3;
    if (s.look !== m.look) return 3;
    const ms = nowMs - s.at, near = dist < NEAR_M;
    const gx = s.x + Math.sin(s.h) * s.v * (ms / 1000), gz = s.z + Math.cos(s.h) * s.v * (ms / 1000);
    const turn = Math.abs(Math.atan2(Math.sin(m.h - s.h), Math.cos(m.h - s.h)));
    if (Math.hypot(m.x - gx, m.z - gz) > (near ? OFF_NEAR_M : OFF_FAR_M) || turn > (near ? TURN_NEAR : TURN_FAR)) return near ? 3 : 2;
    const still = Math.abs(m.v) < STILL_V && Math.abs(s.v) < STILL_V;
    const gap = still ? STILL_MS : near ? NEAR_MS : dist < MIDDLE_M ? MIDDLE_MS : FAR_MS;
    return ms >= gap - this.early ? 1 + Math.min(0.9, 1 / (1 + dist / NEAR_M)) : 0;
  }

  /** It goes on this message. */
  sent(id: number, m: Moving, nowMs: number): void {
    this.last.set(id, { ...m, at: nowMs });
  }

  lastOf(id: number): (Moving & { at: number }) | undefined {
    return this.last.get(id);
  }

  /** Forget what friends no longer get; returns those ids. */
  keep(live: ReadonlySet<number>): number[] {
    const out: number[] = [];
    for (const id of this.last.keys()) if (!live.has(id)) out.push(id);
    for (const id of out) this.last.delete(id);
    return out;
  }

  /** Someone needs everything (joined, or we were away). */
  reset(): void {
    for (const s of this.last.values()) s.look = NaN;
  }
}
