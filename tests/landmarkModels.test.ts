import { expect, it } from 'vitest';
import { busShelter, busShelterWalls } from '../src/map/busShelter';
import { fortBuilding } from '../src/map/landmarkModels';
import { RoadIndex } from '../src/map/roadIndex';
import { pointInRing } from '../src/util/rng';
import { CollisionWorld } from '../src/map/collision';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { loadRealMapWithTerrain } from './realMap';

it('keeps the fort on its collision footprint and the bus stand clear of its access lanes', async () => {
  const map = await loadRealMapWithTerrain();
  const fort = map.landmarks.find(l => l.id === 'fort')!;
  expect(pointInRing(fort.x, fort.z, fortBuilding(map)!.pts)).toBe(true);
  const bus = busShelter(map)!;
  const roads = new RoadIndex(map);
  for (let x = -22; x <= 22; x += 2) {
    for (const z of [-4.5, 0, 4.5]) {
      const [wx, wz] = bus.point(x, z);
      const road = roads.nearest(wx, wz)!;
      expect(road.dist - road.hw).toBeGreaterThan(1);
    }
  }
  const vehicles = spawnParkedVehicles(map, roads, new CollisionWorld(map));
  const [centreX, centreZ] = bus.point(0, 10);
  const terminalBuses = vehicles.filter(v => v.type === 'bus' && Math.hypot(v.x - centreX, v.z - centreZ) < 20);
  expect(terminalBuses).toHaveLength(2);
  const posts = busShelterWalls(map);
  expect(posts).toHaveLength(12);
  for (const post of posts) expect(post[0]).toEqual(post.at(-1));
}, 30000);
