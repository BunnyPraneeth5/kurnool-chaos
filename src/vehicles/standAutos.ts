import type { MapData } from '../map/types';
import type { CollisionWorld } from '../map/collision';
import type { RoadIndex } from '../map/roadIndex';
import { autoSpots } from '../map/props';
import { Vehicle } from './vehicle';
import { VEHICLES, vehicleColour } from './params';

// Real, drivable autos parked at the auto stands (2 or 3 per stand). They are appended to the
// parked list after everything else (parked.ts), so the numbers of the older vehicles never
// change, and the spots come only from the map and the collision world, so they are the same
// on every screen. Traffic autos pull in around the stand point (traffic.ts, AUTO_STAND_S)
// on the carriageway: these wait beside the kerb, outside the road width, so they never sit
// where traffic stops.

const KERB_CLEAR = 0.5; // m between the road edge and the side of a parked auto
const SEARCH_OUT = 3; // m further out from the road we try before giving up on a spot
const STEP = 0.5;
const GAP = 0.3; // m of clear space between two parked vehicles (fore and aft)

/**
 * The stand autos. `others` are the vehicles parked already (not changed); `firstColour` is how
 * many autos came before (the colour follows the number of autos before it, as in the shared list).
 */
export function spawnStandAutos(map: MapData, roads: RoadIndex, world: CollisionWorld, others: readonly Vehicle[], firstColour: number): Vehicle[] {
  const t = VEHICLES.auto;
  const out: Vehicle[] = [];
  const clear = (x: number, z: number): boolean => {
    for (const c of [...others, ...out]) if (Math.hypot(c.x - x, c.z - z) < (c.t.len + t.len) / 2 + GAP) return false;
    return true;
  };
  for (const [sx, sz, a] of autoSpots(map)) {
    const r = roads.nearest(sx, sz, a);
    const need = r ? r.hw + KERB_CLEAR + t.w / 2 : 0;
    // Sideways from the road centre to the spot; the original spot first, then further out.
    let dx = 0, dz = 0, d = 0;
    if (r) {
      d = r.dist;
      dx = d > 0.01 ? (sx - r.x) / d : Math.cos(a);
      dz = d > 0.01 ? (sz - r.z) / d : -Math.sin(a);
    }
    const tries = r ? (d >= need ? [d] : []) : [0];
    if (r) for (let lat = Math.max(need, d); lat <= need + SEARCH_OUT; lat += STEP) tries.push(lat);
    for (const lat of tries) {
      const x = r ? r.x + dx * lat : sx;
      const z = r ? r.z + dz * lat : sz;
      if (!clear(x, z)) continue;
      const v = new Vehicle('auto', vehicleColour('auto', firstColour + out.length), x, z, a);
      if (v.pushOut(world) || Math.hypot(v.x - x, v.z - z) > 0.01) continue;
      const near = roads.nearest(v.x, v.z, a);
      if (near && near.dist - near.hw < t.w / 2 + 0.2) continue;
      v.settle(world);
      v.sync();
      out.push(v);
      break;
    }
  }
  return out;
}
