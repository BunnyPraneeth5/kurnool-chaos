import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../src/map/collision';
import { comebackSpots, hospitals } from '../src/map/hospitals';
import { loadRealMapWithTerrain } from './realMap';

// Task P.2: every hospital's comeback spot is on a public road, joined to the city, clear of
// buildings and walls; at the General Hospital it is on the road outside, not the lane inside.
describe('hospital comeback spots (real map)', () => {
  it('are all clear, on public roads, near their hospital', async () => {
    const map = await loadRealMapWithTerrain();
    const world = new CollisionWorld(map);
    const list = hospitals(map);
    const spots = comebackSpots(map, world);
    expect(list.length).toBe(84);
    expect(spots.length).toBe(84);
    spots.forEach((s, i) => {
      expect(s.road, s.name).toBeGreaterThanOrEqual(0);
      expect(map.roads[s.road].kind).not.toBe('service');
      expect(world.collide(s.x, s.z, 1.0).hit, s.name).toBe(false);
      expect(Math.hypot(s.x - list[i].x, s.z - list[i].z)).toBeLessThan(250);
    });
    const hospitalName = map.landmarks.find(pin => pin.id === 'ggh')?.nameEn;
    const ggh = spots.find(s => s.name === hospitalName)!;
    expect(ggh).toBeTruthy();
    expect(map.roads[ggh.road].kind).toMatch(/^(trunk|primary|secondary|tertiary)/);
    console.log(`GGH spot ${ggh.x.toFixed(1)}, ${ggh.z.toFixed(1)} on ${map.roads[ggh.road].kind} road ${ggh.road}; moved`, spots.filter((s, i) => Math.hypot(s.x - list[i].x, s.z - list[i].z) > 5).length, 'of 84');
  }, 30000);
});
