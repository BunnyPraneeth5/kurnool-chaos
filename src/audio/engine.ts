import type { VehicleType } from '../vehicles/params';
import type { ClipName } from './clips';

// How an engine sounds (2026-12-29), worked out apart from Web Audio so it can be tested: gears
// that go up and down with speed, revs that fall while the gear changes, and one to three
// recordings of the same engine (standing, driving, fast) mixed by how high it revs.

export interface EngineLayer {
  clip: ClipName;
  /** How high the engine was revving in this recording, as pitch (1 = standing still). */
  pitch: number;
  /** Loudness, so every vehicle is about as loud as the next (1 = as recorded). */
  level?: number;
}

export interface EngineSet {
  /** From the slowest revs to the fastest. */
  layers: EngineLayer[];
  /** Pitch standing still and at full revs. */
  idle: number;
  top: number;
  /** Top speed of each gear, as a share of the vehicle's top speed. */
  gears: number[];
  /** Seconds a gear change takes: quick in a sports car, slow in a lorry. */
  shift: number;
  /** Rolling noise that grows with speed. */
  road?: { clip: ClipName; level: number };
}

export interface Revs {
  gear: number;
  /** 0 standing still, 1 as high as it goes. */
  revs: number;
  /** Seconds left of a gear change. */
  shifting: number;
}

export const newRevs = (): Revs => ({ gear: 0, revs: 0, shifting: 0 });

/** Change down only once this far below the lower gear's top, so it does not hunt between two. */
const DOWN = 0.72;

/** One step: speed as a share of top speed, throttle 0..1. Changes `r`; true when it changes up. */
export function stepRevs(r: Revs, set: EngineSet, speed: number, throttle: number, dt: number): boolean {
  const k = Math.abs(speed), g = set.gears;
  let up = false;
  r.shifting = Math.max(0, r.shifting - dt);
  if (r.shifting === 0) {
    if (r.gear < g.length - 1 && k > g[r.gear]) {
      r.gear++;
      r.shifting = set.shift;
      up = true;
    } else {
      while (r.gear > 0 && k < g[r.gear - 1] * DOWN) r.gear--;
    }
  }
  // Pulling away the clutch slips, so revs lead the speed a little.
  const pull = r.gear === 0 ? 0.28 * throttle * (1 - Math.min(1, k / g[0])) : 0;
  const want = Math.min(1.12, k / g[r.gear] + pull);
  const rate = r.shifting > 0 ? 9 : want > r.revs ? 7 : 5;
  r.revs += (want - r.revs) * Math.min(1, dt * rate);
  return up;
}

export function pitchAt(set: EngineSet, revs: number): number {
  return set.idle + (set.top - set.idle) * revs;
}

/** Loudness of each layer at this pitch: the two nearest are mixed, at an even total power. */
export function mix(set: EngineSet, pitch: number): number[] {
  const L = set.layers;
  const out = L.map(() => 0);
  if (pitch <= L[0].pitch) out[0] = 1;
  else if (pitch >= L[L.length - 1].pitch) out[L.length - 1] = 1;
  else {
    const i = L.findIndex((l) => l.pitch > pitch) - 1;
    const t = Math.log(pitch / L[i].pitch) / Math.log(L[i + 1].pitch / L[i].pitch);
    out[i] = Math.cos((t * Math.PI) / 2);
    out[i + 1] = Math.sin((t * Math.PI) / 2);
  }
  return out;
}

export interface Heard {
  x: number;
  z: number;
  type: VehicleType;
  speed?: number;
  /** A friend's vehicle: their player id. */
  id?: string;
}

/** The `n` nearest vehicles that are moving, within `reach` metres. */
export function nearestEngines<T extends Heard>(list: readonly T[], x: number, z: number, n: number, reach: number): T[] {
  return list
    .filter((v) => Math.abs(v.speed ?? 0) > 0.8 && Math.abs(v.x - x) < reach && Math.abs(v.z - z) < reach)
    .map((v) => ({ v, d: Math.hypot(v.x - x, v.z - z) }))
    .filter((e) => e.d < reach)
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((e) => e.v);
}
