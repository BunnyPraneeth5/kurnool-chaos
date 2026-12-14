import { expect, it } from 'vitest';
import * as THREE from 'three';
import { loadRealMapWithTerrain } from './realMap';
import { bordersOf } from '../src/map/borders';
import { buildingSamples } from '../src/map/buildingSamples';
import { RoadIndex } from '../src/map/roadIndex';
import { junctionsOf, lightFor } from '../src/ai/junctions';
import { inRajViharIsland } from '../src/map/landmarkModels';
import { JunctionScenery } from '../src/map/signals';

it('keeps the RS Road garden and splitter outside the carriageways', async () => {
  const map = await loadRealMapWithTerrain();
  const borders = bordersOf(map);
  const roads = new RoadIndex(map);
  for (const feature of ['garden', 'splitter'] as const) {
    const island = borders.islands.find(i => i[feature] && i.ring[0][0] < 1800)!;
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

it('keeps the Raj Vihar footpaths outside the circle and slip lanes', async () => {
  const map = await loadRealMapWithTerrain();
  const walks = bordersOf(map).footpaths.filter(f => f.frontage);
  expect(walks).toHaveLength(3);
  const nearby = new RoadIndex(map).segs.filter(s =>
    Math.min(s.ax, s.bx) < 2040 && Math.max(s.ax, s.bx) > 1900 &&
    Math.min(s.az, s.bz) < -2100 && Math.max(s.az, s.bz) > -2250);
  for (const f of walks) {
    for (const [x, z] of [...f.l, ...f.r]) {
      for (const s of nearby) {
        const dx = s.bx - s.ax, dz = s.bz - s.az;
        const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz)));
        const gap = Math.hypot(x - s.ax - t * dx, z - s.az - t * dz) - s.hw;
        if (gap < 0.15) throw new Error('Footpath at ' + [x, z] + ' too close to ' + map.roads[s.road].id + ' gap ' + gap);
      }
    }
  }
}, 60000);

it('uses the existing Raj Vihar hotel shell for a continuous shop row', async () => {
  const map = await loadRealMapWithTerrain();
  const street = buildingSamples(map).find(s => s.kind === 'rajvihar')!;
  const panels = street.panels.filter(p => p.host.pts[0][0] === 1966.9 && p.edge === 1);
  const signs = panels.filter(p => p.row === 'sign');
  expect(signs).toHaveLength(11);
  expect(panels.filter(p => p.row === 'shop')).toHaveLength(signs.length);
  expect(new Set(signs.map(p => p.tile)).size).toBe(signs.length);
  expect(street.solids.some(s => s.fixed && s.bottom > 2)).toBe(true);
}, 60000);
