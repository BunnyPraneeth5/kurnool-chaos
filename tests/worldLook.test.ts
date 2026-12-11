import { expect, it } from 'vitest';
import { buildCowMesh } from '../src/vehicles/models';
import { loadRealMapWithTerrain } from './realMap';
import { bordersOf } from '../src/map/borders';
import { compoundWall, GATE_W } from '../src/map/buildingStyle';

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
  const wall = compoundWall(map.buildings.find(b => b.gate !== undefined)!)![0];
  expect(Math.hypot(wall[0][0] - wall.at(-1)![0], wall[0][1] - wall.at(-1)![1])).toBeCloseTo(GATE_W);
}, 90000);
