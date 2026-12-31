import type { CollisionWorld } from '../map/collision';
import type { ComebackSpot } from '../map/hospitals';
import type { MapData } from '../map/types';
import { Vehicle } from './vehicle';
import { VEHICLES, vehicleColour } from './params';

// Only ten hospitals are left (Bunny, 2027-01-01), so the way back into the city is longer. An auto
// or a bike therefore always waits where you get up: when nothing you can drive stands there, one is
// put at the side of the road. It is yours alone, like a vehicle taken from traffic.

/** A vehicle you can take this near (m) is enough. */
export const RIDE_NEAR_M = 30;

/** The ride for a comeback spot, or null when there is no room beside the road (a test checks there is). */
export function hospitalRide(map: MapData, world: CollisionWorld, spot: ComebackSpot, others: readonly { x: number; z: number; t: { len: number } }[]): Vehicle | null {
  const r = map.roads[spot.road];
  if (!r) return null;
  const n = map.hospitals?.findIndex((h) => h.name === spot.name) ?? 0;
  // Along the road at the spot.
  let ux = 0, uz = 1, bd = Infinity;
  for (let i = 0; i + 1 < r.pts.length; i++) {
    const [ax, az] = r.pts[i], dx = r.pts[i + 1][0] - ax, dz = r.pts[i + 1][1] - az, l = Math.hypot(dx, dz);
    if (l < 1e-6) continue;
    const t = Math.max(0, Math.min(1, ((spot.x - ax) * dx + (spot.z - az) * dz) / (l * l)));
    const d = Math.hypot(ax + dx * t - spot.x, az + dz * t - spot.z);
    if (d < bd) (bd = d), (ux = dx / l), (uz = dz / l);
  }
  for (const type of n % 2 ? (['bike', 'auto'] as const) : (['auto', 'bike'] as const)) {
    for (const s of [4, -4, 6, -6, 8, -8, 11, -11, 14, -14]) {
      const x = spot.x + ux * s, z = spot.z + uz * s, a = Math.atan2(ux, uz);
      if (others.some((v) => Math.hypot(v.x - x, v.z - z) < (v.t.len + VEHICLES[type].len) / 2 + 0.5)) continue;
      const v = new Vehicle(type, vehicleColour(type, n), x, z, a);
      if (v.pushOut(world) || Math.hypot(v.x - x, v.z - z) > 0.01) continue;
      v.settle(world);
      v.sync();
      return v;
    }
  }
  return null;
}
