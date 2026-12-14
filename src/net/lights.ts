import type * as THREE from 'three';
import { brakingFromSpeed, reversingFromSpeed, setBrakeLight } from '../vehicles/models';

// Brake and reverse lights of vehicles we only see (friends' own vehicles, copies of their traffic):
// judged from how their drawn (interpolated) speed changes. Nothing extra goes over the wire.

export interface LightState {
  v: number;
  braking: boolean;
  reversing: boolean;
  /** false until the first speed is seen (no brake flash on the first frame) */
  seen: boolean;
}

/** Fold in the new drawn speed; returns true when the lights should change. Allocation free. */
export function stepLights(s: LightState, v: number, dt: number): boolean {
  if (!Number.isFinite(v)) return false;
  const braking = s.seen && brakingFromSpeed(s.v, v, dt);
  const reversing = reversingFromSpeed(v);
  s.v = v;
  s.seen = true;
  if (braking === s.braking && reversing === s.reversing) return false;
  s.braking = braking;
  s.reversing = reversing;
  return true;
}

const states = new WeakMap<THREE.Object3D, LightState>();

/** Update the brake lights of a drawn vehicle from its drawn speed; touches the mesh only on a change. */
export function updateBrakeLights(mesh: THREE.Object3D, v: number, dt: number): void {
  let s = states.get(mesh);
  if (!s) states.set(mesh, (s = { v: 0, braking: false, reversing: false, seen: false }));
  if (stepLights(s, v, dt)) setBrakeLight(mesh, s.braking, s.reversing);
}
