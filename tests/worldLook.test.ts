import { expect, it } from 'vitest';
import { buildCowMesh } from '../src/vehicles/models';
import { loadRealMapWithTerrain } from './realMap';
import { bordersOf } from '../src/map/borders';
import { compoundWall, GATE_W } from '../src/map/buildingStyle';
import { aqueductPiers } from '../src/map/waterways';

it('builds a single low-poly cow with independent walk poses', () => {
  const a = buildCowMesh(), b = buildCowMesh();
  expect(a.mesh.geometry).toBe(b.mesh.geometry);
  expect(a.mesh.geometry.index!.count / 3).toBeLessThanOrEqual(216);
  a.walk(Math.PI / 4);
  expect(a.mesh.skeleton.bones[1].rotation.x).not.toBe(0);
  expect(a.mesh.skeleton.bones[2].rotation.x).toBe(-a.mesh.skeleton.bones[3].rotation.x);
  expect(b.mesh.skeleton.bones[2].rotation.x).toBe(0);
  a.walk(1, 0);
  expect(Math.abs(a.mesh.skeleton.bones[2].rotation.x)).toBe(0);
});

it('keeps the residential gates open and merges solid shoreline and campus segments', async () => {
  const map = await loadRealMapWithTerrain();
  const borders = bordersOf(map);
  expect(borders.stoneEdges.length).toBeGreaterThan(500);
  expect(borders.compoundWalls.length).toBeGreaterThan(40);
  const underpasses = map.roads.filter(r => [374243404, 1130927090, 620907579, 620907581].includes(r.id));
  expect(underpasses.every(r => r.tunnel && !borders.dividedRoads.has(map.roads.indexOf(r)))).toBe(true);
  const canal = map.waterways.find(w => w.part === 'aqueduct')!;
  const piers = aqueductPiers(map, canal);
  expect(piers.length).toBeGreaterThan(0);
  for (const [cx, cz] of [[1420.05, -1753.82], [1425.41, -1742.75]]) {
    expect(piers.every(p => Math.hypot(p.x - cx, p.z - cz) > canal.w / 2 + 2)).toBe(true);
  }
  const wall = compoundWall(map.buildings.find(b => b.gate !== undefined)!)![0];
  expect(Math.hypot(wall[0][0] - wall.at(-1)![0], wall[0][1] - wall.at(-1)![1])).toBeCloseTo(GATE_W);
}, 90000);
