import { expect, it } from 'vitest';
import * as THREE from 'three';
import { loadRealMapWithTerrain } from './realMap';
import { bordersOf } from '../src/map/borders';
import { RoadIndex } from '../src/map/roadIndex';
import { junctionsOf, lightFor } from '../src/ai/junctions';
import { inRajViharIsland } from '../src/map/landmarkModels';
import { JunctionScenery } from '../src/map/signals';

it('keeps the RS Road garden and splitter outside the carriageways', async () => {
  const map = await loadRealMapWithTerrain();
  const borders = bordersOf(map);
  const roads = new RoadIndex(map);
  for (const feature of ['garden', 'splitter'] as const) {
    const island = borders.islands.find(i => i[feature])!;
    expect(island).toBeDefined();
    for (const [x, z] of island.ring) {
      const edge = roads.nearest(x, z)!;
      expect(edge.dist - edge.hw).toBeGreaterThan(0.2);
    }
  }
  for (const finish of ['flowers', 'triangles', 'blocks']) {
    expect(borders.medians.some(m => m.finish === finish)).toBe(true);
  }
  expect(borders.lights.some(l => l.y > 1 && Math.abs(l.x - 150) < 100)).toBe(true);
}, 60000);

it('aligns each Raj Vihar head with its stop and displays the traffic phase', async () => {
  const map = await loadRealMapWithTerrain();
  const raj = junctionsOf(map).list.find(j => inRajViharIsland(map, j.x, j.z))!;
  expect(raj.approaches.length).toBeGreaterThanOrEqual(3);
  const scenery = new JunctionScenery(map);
  const heads = [];
  for (const mesh of scenery.group.children) {
    if (!(mesh instanceof THREE.InstancedMesh)) continue;
    for (let i = 0; i < mesh.count; i += 3) {
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(i + 1, matrix);
      heads.push({ mesh, i, pos: new THREE.Vector3().setFromMatrixPosition(matrix) });
    }
  }
  const color = new THREE.Color();
  for (const a of raj.approaches) {
    const head = heads.find(h => Math.hypot(h.pos.x - a.stop[0], h.pos.z - a.stop[1]) < 0.3)!;
    expect(head).toBeDefined();
    for (let t = 0; t < 36000; t += 1000) {
      scenery.update(t);
      ['red', 'amber', 'green'].forEach((phase, k) => {
        head.mesh.getColorAt(head.i + k, color);
        expect(Math.max(color.r, color.g, color.b) > 0.5).toBe(phase === lightFor(raj, a.group, t));
      });
    }
  }
}, 60000);
