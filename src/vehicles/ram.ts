// Who gives way in a crash (task F.7), by weight. Pure rules, tested in tests/driving.test.ts.

/** This many times heavier than the other: a battering ram, the other one is knocked away. */
const RAM_RATIO = 1.8;
const RAM_MIN_SPEED = 6; // m/s
const FLING_MAX = 18; // m/s

export interface Bump {
  /** how much of the overlap we move ourselves (the other moves the rest) */
  mine: number;
  /** the part of our speed left after a hard hit */
  kept: number;
  /** how fast the other is knocked away (m/s); 0 = only pushed */
  fling: number;
}

/** We (mass `m`, at `speed`) hit something that can move (mass `other`). */
export function bump(m: number, other: number, speed: number): Bump {
  const mine = other / (other + m);
  // Equal weights lose 55%; a lorry hitting a car about 12%.
  const kept = Math.min(1, Math.max(0.45, 1 - 0.55 * (2 * mine) ** 1.5));
  const v = Math.abs(speed);
  const fling = m >= other * RAM_RATIO && v > RAM_MIN_SPEED ? Math.min(FLING_MAX, v * (1 - mine) * 1.25) : 0;
  return { mine, kept, fling };
}

/** Which way a rammed vehicle flies: ahead and off to the side it was hit on, out of our way. */
export function flingDir(va: number, from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number } {
  const fx = Math.sin(va), fz = Math.cos(va);
  const side = (to.x - from.x) * fz - (to.z - from.z) * fx >= 0 ? 1 : -1;
  const x = fx * 0.75 + fz * side * 0.66, z = fz * 0.75 - fx * side * 0.66;
  return { x, z };
}

/** Damage to someone on foot hit by a vehicle (0: only a push). A bike hurts less than a bus. */
export function runOverDamage(speed: number, mass: number): number {
  const v = Math.abs(speed);
  if (v < 5) return 0;
  return Math.min(90, Math.round((v - 2) * 2.6 * Math.min(1.5, Math.max(0.5, Math.sqrt(mass)))));
}
