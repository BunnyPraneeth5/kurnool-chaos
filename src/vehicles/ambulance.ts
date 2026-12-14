// The ambulance rules, as pure functions (docs/design/ambulance-sports-car.md): who gives way to a
// siren, and how fast people heal inside. No three.js, no allocation: safe to call every frame.

/** A vehicle with its siren on: where it is, which way it points (radians, 0 = +z) and its speed (m/s). */
export interface Siren {
  x: number;
  z: number;
  a: number;
  speed: number;
}

/** Traffic gives way to a siren up to this far behind it (m). */
export const YIELD_BEHIND_M = 35;
/** ...when it is within this far sideways (m)... */
export const YIELD_SIDE_M = 3.5;
/** ...and heading within this angle of the siren's (radians)... */
export const YIELD_ANGLE = Math.PI / 4;
/** ...and the siren vehicle is going faster than this (m/s). */
export const YIELD_MIN_SPEED = 3;
/** A vehicle giving way slows to this (m/s) and stays pulled in this long after the siren has gone (s). */
export const YIELD_SPEED = 3;
export const YIELD_HOLD_S = 1.5;

/** Hit points per second everyone inside an ambulance heals (no waiting first). */
export const AMBU_HEAL_PER_S = 15;

function angDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Should a traffic vehicle at (x, z) heading `a` give way to this siren? Yes when the siren is
 * behind it (0 to YIELD_BEHIND_M back along the siren's own heading), in the same lane (within
 * YIELD_SIDE_M sideways), heading the same way (within 45 degrees) and moving.
 */
export function shouldYield(x: number, z: number, a: number, s: Siren): boolean {
  if (s.speed <= YIELD_MIN_SPEED) return false;
  const dx = x - s.x, dz = z - s.z;
  const sa = Math.sin(s.a), ca = Math.cos(s.a);
  const ahead = dx * sa + dz * ca; // how far in front of the siren vehicle we are
  if (ahead < 0 || ahead > YIELD_BEHIND_M) return false;
  if (Math.abs(dx * ca - dz * sa) > YIELD_SIDE_M) return false;
  return Math.abs(angDiff(a, s.a)) < YIELD_ANGLE;
}

/** Health after `dt` seconds inside an ambulance (capped at `max`). */
export function healInAmbulance(hp: number, dt: number, max = 100): number {
  return Math.min(max, hp + AMBU_HEAL_PER_S * dt);
}

/** Does this vehicle's siren sound and flash: an ambulance with the siren on that is not wrecked? */
export function sirenActive(type: string, siren: boolean, wreck: number, blown: boolean): boolean {
  return type === 'ambulance' && siren && wreck <= 0 && !blown;
}

/** Ambulance sirens are heard this far (m), at a lower level than the police. */
export const AMBU_SIREN_M = 120;
/** The hi-lo "nee-naa": the siren recording at these two speeds, switching every AMBU_SWITCH_S. */
export const AMBU_RATES = [1.25, 1.5] as const;
export const AMBU_SWITCH_S = 0.5;

/** Which of the two hi-lo notes plays at time `t` (seconds). */
export function ambuNote(t: number): 0 | 1 {
  return Math.floor(t / AMBU_SWITCH_S) % 2 === 0 ? 0 : 1;
}

/** Loudness (0 to 1) of an ambulance siren `nearestM` metres away (Infinity = none), before the gain. */
export function ambuLevel(nearestM: number): number {
  return nearestM < AMBU_SIREN_M ? (1 - nearestM / AMBU_SIREN_M) ** 1.5 : 0;
}
