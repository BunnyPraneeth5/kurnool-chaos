import { VEHICLES, type VehicleType } from '../vehicles/params';

// When tyres and air brakes sound (2026-12-29), apart from Web Audio so it can be tested. Sliding
// is a short bite and then the long squeal for as long as it lasts; a quick start or a jab on
// the brake is a chirp; a bus or lorry braking to a stop lets its air out.

export type DriveCue = 'biteA' | 'biteB' | 'start' | 'brake' | 'airBus' | 'airLorry';

export interface DriveIn {
  type: VehicleType;
  /** m/s, forwards positive */
  speed: number;
  /** -1..1 */
  throttle: number;
  hand: boolean;
  /** How far it slides on tarmac, 0..1 (driveFx.ts). */
  slip: number;
}

export interface DriveState {
  /** The long squeal is on. */
  sliding: boolean;
  /** Seconds sliding (or, while sliding, seconds without). */
  slipT: number;
  /** Fastest since it last stood still. */
  fastest: number;
  braking: boolean;
  /** Seconds until tyres may chirp again. */
  rest: number;
  odd: boolean;
}

export const newDrive = (): DriveState => ({ sliding: false, slipT: 0, fastest: 0, braking: false, rest: 0, odd: false });

/** A slide has to last this long to squeal, and be over this long to stop: no stutter. */
const ON_S = 0.07, OFF_S = 0.16;
const CHIRP_REST_S = 4;
const AIR: Partial<Record<VehicleType, DriveCue>> = { bus: 'airBus', lorry: 'airLorry' };
const CHIRPS: readonly VehicleType[] = ['car', 'bike', 'sports', 'suv', 'ambulance'];

/** One step. Changes `s`; returns what should sound once now, or null. */
export function stepDrive(s: DriveState, i: DriveIn, dt: number): DriveCue | null {
  if (VEHICLES[i.type].noEngine) return null;
  s.rest = Math.max(0, s.rest - dt);
  const v = Math.abs(i.speed);
  // The handbrake with the pedal down is a drift: that squeals by itself.
  const braking = i.speed > 0.3 && (i.throttle < -0.5 || (i.hand && i.throttle <= 0));
  const jab = braking && !s.braking;
  let cue: DriveCue | null = null;

  const slipping = i.slip > 0;
  s.slipT = slipping === s.sliding ? 0 : s.slipT + dt;
  if (s.slipT >= (s.sliding ? OFF_S : ON_S)) {
    s.sliding = slipping;
    s.slipT = 0;
    if (slipping) {
      s.odd = !s.odd;
      cue = s.odd ? 'biteA' : 'biteB';
    }
  }

  const stopped = i.speed < 0.4;
  if (stopped && s.fastest > 3 && (s.braking || i.throttle < -0.5 || i.hand)) cue ??= AIR[i.type] ?? null;
  if (!cue && !s.sliding && s.rest === 0 && CHIRPS.includes(i.type)) {
    if (jab && v > 9) cue = 'brake';
    // Flat out from standing still.
    else if (stopped === false && s.fastest < 0.4 && i.throttle > 0.9) cue = 'start';
    if (cue) s.rest = CHIRP_REST_S;
  }
  s.fastest = stopped ? 0 : Math.max(s.fastest, i.speed);
  s.braking = braking;
  return cue;
}
