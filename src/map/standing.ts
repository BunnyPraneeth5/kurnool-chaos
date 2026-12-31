import { pointInRing } from '../util/rng';
import { groundY } from './terrain';
import type { Pt } from './types';

// Roads, courtyards, lots and lawns are drawn a few centimetres above the ground they lie on.
// This tells how high people's shoes go, so nobody sinks into them or floats beside them.

/** Raised surfaces (footpaths, decks, floors, roofs) are walked at their drawn height. */
const CLEAR = 0.01;
/** Half a shoe over the edge still stands on the road. */
const EDGE = 0.2;
/** Nothing lying on the ground is drawn higher than this (m). */
const MOST = 0.4;
const CELL = 50;

interface Patch {
  ring: Pt[];
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  top: (x: number, z: number) => number;
}

type RoadLift = (x: number, z: number, margin: number) => number | null;
let roadLift: RoadLift = () => null;
const patches = new Map<string, Patch[]>();

/** How far a road's surface lies above the ground at a point, or null beside the roads. */
export function setRoadsUnderfoot(at: RoadLift): void {
  roadLift = at;
}

/** A surface laid over the ground: its outline and the height it is drawn at. */
export function addUnderfoot(ring: Pt[], top: Patch['top']): void {
  const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  const patch: Patch = { ring, x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs), top };
  for (let i = Math.floor(patch.x0 / CELL); i <= Math.floor(patch.x1 / CELL); i++) {
    for (let j = Math.floor(patch.z0 / CELL); j <= Math.floor(patch.z1 / CELL); j++) {
      const key = `${i},${j}`, list = patches.get(key);
      if (list) list.push(patch);
      else patches.set(key, [patch]);
    }
  }
}

/** How far above `y` (the height someone walks at) their shoes are drawn. */
export function shoeLift(x: number, y: number, z: number): number {
  const ground = groundY(x, z);
  if (y - ground > 0.1) return CLEAR;
  let lift = Math.max(CLEAR, roadLift(x, z, EDGE) ?? 0);
  for (const p of patches.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
    if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
    const up = p.top(x, z) - ground;
    if (up > lift && up < MOST && pointInRing(x, z, p.ring)) lift = up;
  }
  return lift;
}
