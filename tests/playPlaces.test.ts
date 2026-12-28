import { expect, it } from 'vitest';
import { CollisionWorld } from '../src/map/collision';
import { groundY } from '../src/map/terrain';
import { pointInRing } from '../src/util/rng';
import { loadRealMapWithTerrain } from './realMap';

it('places delivery, cow crossing and jumps beside mapped roads with clear landings', async () => {
  const map = await loadRealMapWithTerrain();
  const world = new CollisionWorld(map);
  const nearest = (x: number, z: number) => Math.min(...map.roads.flatMap(road => road.pts.slice(1).map((b, i) => {
    const a = road.pts[i];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) - road.width / 2;
  })));
  const { market, cowStretch, ramps } = map;
  expect(market).toBeDefined();
  expect(nearest(market!.x, market!.z)).toBeLessThan(10);
  for (let s = -5; s <= 5; s++) {
    const x = market!.x + Math.sin(market!.heading) * s, z = market!.z + Math.cos(market!.heading) * s;
    expect(world.collide(x, z, 1.4, groundY(x, z) + 0.5).hit, 'lorry stopping bay').toBe(false);
  }
  expect(map.foodStalls?.length).toBe(8);
  for (const stall of map.foodStalls!) {
    expect(nearest(stall.x, stall.z)).toBeLessThan(10);
    expect(stall.nameTe).toMatch(/[\u0C00-\u0C7F]/);
  }
  expect(cowStretch).toBeDefined();
  let distance = 0;
  cowStretch!.forEach(([x, z], i) => {
    expect(nearest(x, z)).toBeLessThanOrEqual(0);
    if (i) distance += Math.hypot(x - cowStretch![i - 1][0], z - cowStretch![i - 1][1]);
  });
  expect(distance).toBeGreaterThan(400);
  expect(distance).toBeLessThan(800);
  expect(ramps!.length).toBeGreaterThanOrEqual(6);
  expect(ramps!.length).toBeLessThanOrEqual(10);
  for (const { x, z, heading, length } of ramps!) {
    expect(nearest(x, z)).toBeLessThan(10);
    // From just past the lip, which is solid from behind (N.4).
    for (let s = length + 1.5; s <= length + 8.5; s += 1) {
      const px = x + Math.sin(heading) * s, pz = z + Math.cos(heading) * s;
      expect(world.collide(px, pz, 1.3, groundY(px, pz) + 0.4).hit, `landing at ${x}, ${z}, +${s}`).toBe(false);
      expect(map.water.some(w => pointInRing(px, pz, w.pts) && !w.holes?.some(h => pointInRing(px, pz, h)))).toBe(false);
    }
  }
}, 90000);
