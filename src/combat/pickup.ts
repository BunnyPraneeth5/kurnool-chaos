import * as THREE from 'three';
import type { RoadGraph } from '../ai/graph';
import type { Pt } from '../map/types';
import { buildVehicleMesh } from '../vehicles/models';
// Interface from the vehicles agent (docs/design/ambulance-sports-car.md step 4): roof lights.
import { setAmbulanceLights } from '../modes/visuals';

// The pick-up ambulance (design note section 3): a mesh only, no rules. It drives up the road
// inside the 5 s knock-out, takes the body and drives off. It runs on every phone from the
// knock-out that phone already knows (own Health.down, or a friend's `down` bit), so nothing
// new is sent. Not solid, not stealable, not hittable; traffic and people ignore it.

export const PICKUP_POOL = 2;
/** Where the ambulance appears, metres back along the lane (design: 30 to 60). */
export const PICKUP_FROM_M = 40;
/** A lane further than this from the body means no drive (a park, a roof). */
export const PICKUP_LANE_M = 15;
/** Knock-outs further than this from the camera get the siren only. */
export const PICKUP_FAR_M = 150;
/** The mesh goes back to the pool once this far from the camera. */
export const PICKUP_GONE_M = 80;
export const T_APPEAR = 1.0;
export const T_STOP = 3.2;
export const T_HIDE = 3.8;
export const T_END = 8.0;
const LIFT_M = 0.6;
const DRIVE_OFF_ACCEL = 6;
const SIREN_M = 120;

export interface PickupFrame {
  /** 0..1 siren loudness before distance. */
  siren: number;
  /** Ambulance on the road. */
  ambulance: boolean;
  /** Metres along the lane from the stop spot: negative while arriving, positive driving off. */
  along: number;
  /** The downed body: still lying (0), sliding to the rear bumper (0..1), or hidden. */
  slide: number;
  lift: number;
  bodyHidden: boolean;
  done: boolean;
}

export function newFrame(): PickupFrame {
  return { siren: 0, ambulance: false, along: 0, slide: 0, lift: 0, bodyHidden: false, done: false };
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * The whole pick-up as a pure function of t (seconds since the knock-out). `lane`: a road lane was
 * found; `ambulance`: a pool mesh was given (false: siren only). `from`: arrival distance in metres.
 * Writes into `out` (no allocation).
 */
export function pickupFrame(t: number, lane: boolean, ambulance: boolean, from: number, out: PickupFrame): PickupFrame {
  const drive = lane && ambulance;
  out.done = t >= T_END;
  // Siren: in 1.0-2.0 s (no lane: 1.0-3.0 s, as the note), out over the last two seconds.
  const fadeIn = clamp01((t - T_APPEAR) / (lane ? 1 : 2));
  out.siren = out.done ? 0 : fadeIn * clamp01((T_END - t) / 2);
  out.ambulance = drive && t >= T_APPEAR && !out.done;
  if (t < T_STOP) {
    const u = clamp01((t - T_APPEAR) / (T_STOP - T_APPEAR));
    out.along = -from * (1 - u) * (1 - u); // s = D(1-(1-u)^2) metres driven, so D - s left to the stop
  } else if (t < T_HIDE) out.along = 0;
  else {
    const d = t - T_HIDE;
    out.along = 0.5 * DRIVE_OFF_ACCEL * d * d;
  }
  out.bodyHidden = t >= T_HIDE;
  out.slide = clamp01((t - T_STOP) / (T_HIDE - T_STOP));
  out.lift = out.slide * LIFT_M;
  return out;
}

/** Early stop (a friend's `down` cleared before 3.8 s): drive off from `t` at once, speed kept. */
export function leaveSpeed(t: number, from: number): number {
  if (t < T_APPEAR || t >= T_STOP) return 0;
  const u = (t - T_APPEAR) / (T_STOP - T_APPEAR);
  return (from * 2 * (1 - u)) / (T_STOP - T_APPEAR);
}

/** Position `along`+`stopS` metres on a polyline, with its heading; extrapolates straight past the ends. */
export function sampleLane(pts: Pt[], s: number, out: { x: number; z: number; a: number }): void {
  const n = pts.length;
  let i = 1;
  let rest = s;
  while (i < n - 1) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (rest <= l) break;
    rest -= l;
    i++;
  }
  const ax = pts[i - 1][0];
  const az = pts[i - 1][1];
  const dx = pts[i][0] - ax;
  const dz = pts[i][1] - az;
  const l = Math.hypot(dx, dz) || 1;
  out.x = ax + (dx / l) * rest;
  out.z = az + (dz / l) * rest;
  out.a = Math.atan2(dx, dz);
}

/** The closest point on a polyline to (x, z): metres along it and the distance. */
export function projectOnLane(pts: Pt[], x: number, z: number): { s: number; dist: number } {
  let best = { s: 0, dist: Infinity };
  let along = 0;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1];
    const dx = pts[k][0] - ax;
    const dz = pts[k][1] - az;
    const l = Math.hypot(dx, dz);
    if (l < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l)));
    const d = Math.hypot(x - (ax + t * dx), z - (az + t * dz));
    if (d < best.dist) best = { s: along + t * l, dist: d };
    along += l;
  }
  return best;
}

/** Pick which of the road's lanes passes the body's side; null when none is within `PICKUP_LANE_M`. */
export function chooseLane(lanes: Pt[][], x: number, z: number): { pts: Pt[]; s: number } | null {
  let best: { pts: Pt[]; s: number } | null = null;
  let bestD = PICKUP_LANE_M;
  for (const pts of lanes) {
    if (pts.length < 2) continue;
    const p = projectOnLane(pts, x, z);
    if (p.dist <= bestD) {
      bestD = p.dist;
      best = { pts, s: p.s };
    }
  }
  return best;
}

export interface PickupEnv {
  scene: THREE.Object3D;
  graph: RoadGraph;
  /** Ground height like traffic: `heightAt(x, z, near)`. */
  heightAt: (x: number, z: number, near: number) => number;
  /** Local player's figure for key 'me'; friends: see `onBody`. */
  hideMe: (hidden: boolean) => void;
  /** Friends' figures (the network step hooks this): hide or show the body of `key`. */
  onBody?: (key: string, hidden: boolean) => void;
}

interface Entry {
  key: string;
  t: number;
  x: number;
  z: number;
  lane: Pt[] | null;
  stopS: number;
  deck: boolean;
  from: number;
  slot: number;
  hidden: boolean;
  /** Set by an early stop: drive-off from `leaveAlong` at `leaveV`, `leaveT` seconds ago. */
  leaving: boolean;
  leaveAlong: number;
  leaveV: number;
  leaveT: number;
  frame: PickupFrame;
}

interface Slot {
  mesh: THREE.Object3D;
  used: boolean;
}

let env: PickupEnv | null = null;
let slots: Slot[] = [];
const entries = new Map<string, Entry>();
const tmp = { x: 0, z: 0, a: 0 };

/** The pool meshes: built once at load (no mesh built mid-game). Lights on, shadow off. */
export function buildPickupMeshes(): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  for (let i = 0; i < PICKUP_POOL; i++) {
    const m = buildVehicleMesh('ambulance', 0xf5f7fa, false);
    setAmbulanceLights(m, true);
    m.visible = false;
    out.push(m);
  }
  return out;
}

/** Set up once (the Combat constructor): adds the pool to the scene, hidden. */
export function initPickups(e: PickupEnv, meshes: THREE.Object3D[] = buildPickupMeshes()): void {
  clearPickups();
  env = e;
  slots = meshes.map((mesh) => {
    mesh.visible = false;
    e.scene.add(mesh);
    return { mesh, used: false };
  });
}

/** The network step hooks friends' figures here: hide or show the body of friend `key`. */
export function setBodyHook(fn: (key: string, hidden: boolean) => void): void {
  if (env) env.onBody = fn;
}

export function clearPickups(): void {
  for (const k of [...entries.keys()]) release(entries.get(k)!);
  entries.clear();
  for (const s of slots) {
    s.mesh.visible = false;
    s.mesh.parent?.remove(s.mesh);
  }
  slots = [];
  env = null;
}

function setHidden(en: Entry, hidden: boolean): void {
  if (en.hidden === hidden) return;
  en.hidden = hidden;
  if (en.key === 'me') env?.hideMe(hidden);
  else env?.onBody?.(en.key, hidden);
}

function release(en: Entry): void {
  if (en.slot >= 0) {
    slots[en.slot].used = false;
    slots[en.slot].mesh.visible = false;
    en.slot = -1;
  }
  setHidden(en, false);
}

/**
 * A knock-out at (x, z), seen from `focus` (the camera). `key` is 'me' or a friend's id. Restarts if
 * the key is already running. Pool busy or farther than 150 m: siren only; no lane within 15 m:
 * siren only, body still hidden at 3.8 s.
 */
export function startPickup(key: string, x: number, z: number, focus: { x: number; z: number }): void {
  if (!env) return;
  const old = entries.get(key);
  if (old) release(old);
  const far = Math.hypot(x - focus.x, z - focus.z) > PICKUP_FAR_M;
  let lane: Pt[] | null = null;
  let stopS = 0;
  let deck = false;
  const p = far ? null : env.graph.nearest(x, z, PICKUP_LANE_M);
  if (p) {
    const lanes: Pt[][] = [];
    for (const arc of env.graph.out[env.graph.map.graph.edges[p.edge].a]) if (arc.edge === p.edge && arc.legal) lanes.push(env.graph.lane(arc));
    for (const arc of env.graph.out[env.graph.map.graph.edges[p.edge].b]) if (arc.edge === p.edge && arc.legal) lanes.push(env.graph.lane(arc));
    const c = chooseLane(lanes, x, z);
    if (c) {
      lane = c.pts;
      stopS = c.s;
      const road = env.graph.map.roads[env.graph.map.graph.edges[p.edge].road];
      deck = !!(road.lift || road.bridge);
    }
  }
  const slot = lane ? slots.findIndex((s) => !s.used) : -1;
  if (slot >= 0) slots[slot].used = true;
  entries.set(key, {
    key, t: 0, x, z, lane, stopS, deck, slot,
    from: Math.min(PICKUP_FROM_M, stopS), // a short edge: it starts at the lane's start
    hidden: false, leaving: false, leaveAlong: 0, leaveV: 0, leaveT: 0, frame: newFrame(),
  });
}

/**
 * The knock-out ended (own getUp, or a friend's `down` cleared). The body shows again. Before 3.8 s the
 * ambulance drives off at once; after, it just keeps driving off.
 */
export function stopPickup(key: string): void {
  const en = entries.get(key);
  if (!en) return;
  setHidden(en, false);
  if (en.t < T_HIDE) {
    if (en.slot >= 0 && !en.leaving) {
      en.leaving = true;
      en.leaveAlong = en.frame.along;
      en.leaveV = leaveSpeed(en.t, en.from);
      en.leaveT = 0;
    } else if (en.slot < 0) {
      release(en);
      entries.delete(key);
    }
  }
}

export function pickupActive(key: string): boolean {
  return entries.has(key);
}

/** Loudness 0..1 of the nearest pick-up siren from `focus` (for the audio step). */
export function pickupSiren(focus: { x: number; z: number }): number {
  let best = 0;
  for (const en of entries.values()) {
    if (en.frame.siren <= 0) continue;
    let x = en.x;
    let z = en.z;
    if (en.slot >= 0 && en.lane) {
      const m = slots[en.slot].mesh;
      x = m.position.x;
      z = m.position.z;
    }
    const d = Math.hypot(x - focus.x, z - focus.z);
    const l = en.frame.siren * (d < SIREN_M ? (1 - d / SIREN_M) ** 1.5 : 0);
    if (l > best) best = l;
  }
  return best;
}

/** Every frame, from Combat.update. `focus`: the camera (or the player). No allocation. */
export function updatePickups(dt: number, focus: { x: number; z: number }): void {
  if (!env) return;
  for (const [key, en] of entries) {
    en.t += dt;
    if (en.leaving) en.leaveT += dt;
    const f = pickupFrame(en.t, !!en.lane, en.slot >= 0, en.from, en.frame);
    if (en.leaving) {
      f.along = en.leaveAlong + en.leaveV * en.leaveT + 0.5 * DRIVE_OFF_ACCEL * en.leaveT * en.leaveT;
      f.ambulance = en.t >= T_APPEAR;
      f.bodyHidden = false;
      f.done = en.leaveT > 4;
      f.siren *= clamp01(1 - en.leaveT / 2);
    }
    if (!en.leaving) setHidden(en, f.bodyHidden);
    let gone = f.done;
    if (en.slot >= 0 && en.lane) {
      const m = slots[en.slot].mesh;
      m.visible = f.ambulance && !gone;
      if (m.visible) {
        sampleLane(en.lane, en.stopS + f.along, tmp);
        // Like traffic: a flyover's deck is its road; everything else is the ground.
        m.position.set(tmp.x, env.heightAt(tmp.x, tmp.z, en.deck ? 1e9 : env.heightAt(tmp.x, tmp.z, -1e9) + 0.5), tmp.z);
        m.rotation.y = tmp.a;
        if (en.t >= T_HIDE || en.leaving) {
          if (Math.hypot(tmp.x - focus.x, tmp.z - focus.z) > PICKUP_GONE_M) gone = true;
        }
      }
    }
    if (gone) {
      release(en);
      entries.delete(key);
    }
  }
}
