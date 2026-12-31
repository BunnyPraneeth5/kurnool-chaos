import { expect, it, vi } from 'vitest';
import { Box3 } from 'three';
import { bordersOf } from '../src/map/borders';
import { BUS_BAYS_PER_WING, busParking, busShelter, busShelterWalls } from '../src/map/busShelter';
import { buildLandmarkModels, civicFixtureWalls, fortBuilding, landmarkPierWalls, landmarkWallColours } from '../src/map/landmarkModels';
import { RoadIndex } from '../src/map/roadIndex';
import grounds from '../src/map/transportGrounds.json';
import type { Pt } from '../src/map/types';
import { compoundWall } from '../src/map/buildingStyle';
import { onPlot } from '../src/police/sites';
import { pointInRing } from '../src/util/rng';
import { CollisionWorld } from '../src/map/collision';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { stationWalkway } from '../src/map/stationWalkway';
import { loadRealMapWithTerrain } from './realMap';

it('keeps the fort on its collision footprint and the bus stand clear of its access lanes', async () => {
  const map = await loadRealMapWithTerrain();
  const fort = map.landmarks.find(l => l.id === 'fort')!;
  expect(pointInRing(fort.x, fort.z, fortBuilding(map)!.pts)).toBe(true);
  const bus = busShelter(map)!;
  const roads = new RoadIndex(map);
  const world = new CollisionWorld(map);
  expect(bus.wings.length * BUS_BAYS_PER_WING).toBe(18);
  const vehicles = spawnParkedVehicles(map, roads, world);
  const parking = busParking(map);
  expect(parking.length).toBeGreaterThan(0);
  for (const { point: [x, z] } of parking) {
    expect(vehicles.some(v => v.type === 'bus' && Math.hypot(v.x - x, v.z - z) < 0.1)).toBe(true);
  }
  const posts = busShelterWalls(map);
  for (const post of posts) {
    expect(post[0]).toEqual(post.at(-1));
    for (const [x, z] of post) {
      const road = roads.nearest(x, z)!;
      expect(road.dist - road.hw).toBeGreaterThan(0);
    }
  }
}, 30000);

it('uses mapped footbridge spans as a walkable deck above the tracks', async () => {
  const map = await loadRealMapWithTerrain();
  const world = new CollisionWorld(map);
  const spans = stationWalkway(map);
  expect(spans).toHaveLength(6);
  expect(spans.filter((span) => span.ramp)).toHaveLength(3);
  for (const { a, b, ya, yb } of spans) {
    const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = (ya + yb) / 2;
    expect(world.heightAt(x, z, y, true)).toBeCloseTo(y);
    expect(world.heightAt(x, z, y)).toBeLessThan(y);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      expect(world.collide(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.38, ya + (yb - ya) * t).hit).toBe(false);
    }
  }
}, 30000);

it('keeps imported buildings and their compound walls out of the terminal and station grounds', async () => {
  const map = await loadRealMapWithTerrain();
  const clearAreas = [grounds.busClearGround, grounds.stationForecourt, grounds.stationTrackside] as Pt[][];
  const landmarks = map.landmarks.filter((landmark) => ['station', 'busstand'].includes(landmark.id));
  const intrusions = map.buildings.filter((b) => {
    if (b.kind === 'train_station') return false;
    if (!landmarks.some(({ x, z }) => Math.hypot(x - b.pts[0][0], z - b.pts[0][1]) < 200)) return false;
    const walls = compoundWall(b) ?? [];
    return clearAreas.some((ring) =>
      [...b.pts, ...walls.flat()].some(([x, z]) => pointInRing(x, z, ring)) ||
      ring.some(([x, z]) => pointInRing(x, z, b.pts))
    );
  });
  expect(intrusions).toEqual([]);
}, 30000);

it('places at least one median on each main transport corridor', async () => {
  const map = await loadRealMapWithTerrain();
  const borders = bordersOf(map);
  const dividedReviewed = new Set([...borders.dividedRoads]
    .map((index) => map.roads[index])
    .filter((road) => road.reviewed)
    .map((road) => road.carriageway));
  const hospitalCorridor = map.roads.find(road => road.id === 239851256)?.carriageway;
  expect(hospitalCorridor).toBeTruthy();
  for (const corridor of ['SH27', 'Railway Station Road', hospitalCorridor]) {
    expect(dividedReviewed.has(corridor), corridor).toBe(true);
  }
}, 30000);

it('clears the paved outer corner of a sharp turn on a mapped city road', async () => {
  const map = await loadRealMapWithTerrain();
  // 98% of the way across the outer miter of OSM way 279686335.
  const corner: Pt = [3122.64, -2097.99];
  for (const b of map.buildings.filter((building) => Math.hypot(
    building.pts[0][0] - corner[0], building.pts[0][1] - corner[1],
  ) < 30)) {
    expect(pointInRing(...corner, b.pts)).toBe(false);
  }
}, 30000);

it('uses the mapped landmark buildings and keeps the modeled entrance piers off roads', async () => {
  const map = await loadRealMapWithTerrain();
  const facades = [...landmarkWallColours(map).keys()];
  expect(facades.length).toBeGreaterThanOrEqual(3);
  const station = map.landmarks.find((l) => l.id === 'station')!;
  expect(facades.some((b) => b.kind === 'train_station' && pointInRing(station.x, station.z, b.pts))).toBe(true);
  const roads = new RoadIndex(map);
  const piers = landmarkPierWalls(map);
  expect(piers).toHaveLength(6);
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
  // The outer edge of the station canopy clears the adjacent footprint.
  const [left, right] = piers;
  for (const [a, b] of [[left[0], right[1]], [left[3], right[2]]]) {
    for (let j = 0; j <= 28; j++) {
      const t = j / 28;
      expect(inBuilding(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)).toBe(false);
    }
  }
}, 30000);

it('builds the civic landmarks and keeps the surveyed fixtures off the roads', async () => {
  const map = await loadRealMapWithTerrain();
  const roads = new RoadIndex(map);
  for (const ring of civicFixtureWalls(map)) {
    for (const [x, z] of ring) {
      const edge = roads.nearest(x, z)!;
      expect(edge.dist - edge.hw, `fixture at ${x}, ${z}`).toBeGreaterThan(0.2);
    }
  }
  const context = { fillRect() {}, strokeRect() {}, fillText() {} };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }), fonts: { add() {} } });
  vi.stubGlobal('FontFace', class { load() { return Promise.resolve(this); } });
  try {
    const scene = buildLandmarkModels(map);
    for (const id of ['ggh-gate', 'raj-vihar-stop', 'raj-vihar-hotel', 'abdul-wahab-gumbaj', 'indoor-stadium', 'outdoor-stadium']) {
      const model = scene.getObjectByName(id);
      expect(model, id).toBeDefined();
      expect(new Box3().setFromObject(model!).isEmpty(), id).toBe(false);
    }
    await Promise.resolve();
  } finally {
    vi.unstubAllGlobals();
  }
}, 30000);

it('keeps every kept landmark wall off the public buildings’ plots', async () => {
  const map = await loadRealMapWithTerrain();
  expect(map.civic?.length).toBeGreaterThan(0);
  for (const ring of [...civicFixtureWalls(map), ...landmarkPierWalls(map)]) {
    for (const [x, z] of ring) {
      for (const site of map.civic!) expect(onPlot(site, x, z), `${site.name} at ${x}, ${z}`).toBe(false);
    }
  }
}, 30000);
