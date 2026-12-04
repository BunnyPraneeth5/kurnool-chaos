import { expect, it } from 'vitest';
import { busShelter, busShelterWalls } from '../src/map/busShelter';
import { fortBuilding, landmarkPierWalls, landmarkWallColours } from '../src/map/landmarkModels';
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

it('uses the mapped landmark buildings and keeps the modeled entrance piers off roads', async () => {
  const map = await loadRealMapWithTerrain();
  const facades = [...landmarkWallColours(map).keys()];
  expect(facades).toHaveLength(3);
  for (const [id, buildingKind] of [['station', 'train_station'], ['ggh', 'hospital']]) {
    const pin = map.landmarks.find((l) => l.id === id)!;
    expect(facades.some((b) => b.kind === buildingKind && pointInRing(pin.x, pin.z, b.pts))).toBe(true);
  }
  const roads = new RoadIndex(map);
  const piers = landmarkPierWalls(map);
  expect(piers).toHaveLength(8);
  const localBuildings = map.buildings.filter((b) => piers.some((rim) =>
    Math.hypot(b.pts[0][0] - rim[0][0], b.pts[0][1] - rim[0][1]) < 100
  ));
  const inBuilding = (x: number, z: number) => localBuildings.some((b) => pointInRing(x, z, b.pts));
  for (const rim of piers) {
    for (const [x, z] of rim) {
      const road = roads.nearest(x, z)!;
      expect(road.dist - road.hw).toBeGreaterThan(1);
      expect(inBuilding(x, z)).toBe(false);
    }
  }
  // The full railway crossbeam must clear the adjacent building as well as both piers.
  const [left, right] = piers;
  for (const [a, b] of [[left[0], right[1]], [left[3], right[2]]]) {
    for (let j = 0; j <= 28; j++) {
      const t = j / 28;
      expect(inBuilding(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)).toBe(false);
    }
  }
}, 30000);
