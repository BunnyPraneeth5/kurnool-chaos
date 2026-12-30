import { expect, it } from 'vitest';
import * as THREE from 'three';
import { loadRealMapWithTerrain } from './realMap';
import { bordersOf } from '../src/map/borders';
import { buildingSamples } from '../src/map/buildingSamples';
import { RoadIndex } from '../src/map/roadIndex';
import { CollisionWorld } from '../src/map/collision';
import { rajPoint } from '../src/map/rajStreet';
import { junctionsOf, lightFor } from '../src/ai/junctions';
import { inRajViharIsland } from '../src/map/landmarkModels';
import { JunctionScenery } from '../src/map/signals';

it('makes every signal pole at the Raj Vihar police junction solid', async () => {
  const map = await loadRealMapWithTerrain();
  const raj = junctionsOf(map).list.find(j => j.police && inRajViharIsland(map, j.x, j.z))!;
  expect(raj.approaches.length).toBeGreaterThanOrEqual(3);
  const world = new CollisionWorld(map);
  for (const { pole } of raj.approaches) {
    expect(world.collide(...pole, 0.2).hit).toBe(true);
  }
}, 60000);

it('flags map rebuilds that move the reviewed Raj Vihar and RS Road layouts', async () => {
  const map = await loadRealMapWithTerrain();
  const road = (id: number) => map.roads.find(r => r.id === id)!;
  const pin = map.landmarks.find(l => l.id === 'rajvihar')!;
  expect([pin.x, pin.z]).toEqual([1966.7, -2184.2]);
  // The landmark pin is on the north edge, not the divider origin.
  expect(rajPoint(0, 0)).toEqual([1969.3, -2176.8]);
  expect(road(1436494149).pts).toEqual([
    [1964.2, -2172.6], [1962.3, -2179.3], [1966.7, -2184.2],
    [1973.3, -2183.4], [1976, -2179.8], [1974.9, -2173.3],
    [1970.9, -2170.7], [1966.2, -2171.2], [1964.2, -2172.6],
  ]);
  const rs = road(279947197);
  expect(rs.roundabout).toBe(true);
  const centre = (axis: 0 | 1) => {
    const values = rs.pts.map(p => p[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  expect(centre(0)).toBeCloseTo(1760.6, 2);
  expect(centre(1)).toBeCloseTo(-2443.25, 2);
  // The paved splitter depends on both exit arms even when the circle stays put.
  expect(road(377804616).pts).toEqual(expect.arrayContaining([
    [1804.7, -2390], [1776.5, -2411.4], [1766.7, -2427],
  ]));
  expect(road(743376914).pts).toEqual(expect.arrayContaining([
    [1760, -2398.2], [1751.7, -2428.4],
  ]));
}, 60000);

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

it('has one footpath at Raj Vihar, off the roads, with a green bed in both corners', async () => {
  const map = await loadRealMapWithTerrain();
  const [cx, cz] = rajPoint(0, 0);
  const near = ([x, z]: number[]): boolean => Math.hypot(x - cx, z - cz) < 60;
  const borders = bordersOf(map);
  const walks = borders.footpaths.filter((f) => !f.crossing && f.y > 0 && f.l.some(near));
  expect(walks.length).toBeGreaterThan(30);
  const segs = new RoadIndex(map).segs.filter((s) => Math.hypot((s.ax + s.bx) / 2 - cx, (s.az + s.bz) / 2 - cz) < 200);
  const gap = (x: number, z: number, s: { ax: number; az: number; bx: number; bz: number }): number => {
    const dx = s.bx - s.ax, dz = s.bz - s.az;
    const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - s.ax - t * dx, z - s.az - t * dz);
  };
  const mid = (f: (typeof walks)[number]): [number, number] => [(f.l[0][0] + f.r[1][0]) / 2, (f.l[0][1] + f.r[1][1]) / 2];
  for (const f of walks) {
    const [x, z] = mid(f);
    for (const s of segs) expect(gap(x, z, s) - s.hw).toBeGreaterThan(0.15);
    // Nothing runs beside it: straight behind and in front, 2 to 5 m away, there is no second footpath.
    const h = Math.atan2(f.l[1][0] - f.l[0][0], f.l[1][1] - f.l[0][1]);
    for (const d of [-5, -4, -3, -2, 2, 3, 4, 5]) {
      const p = [x + Math.cos(h) * d, z - Math.sin(h) * d];
      for (const o of walks) {
        const turn = Math.abs(Math.sin(Math.atan2(o.l[1][0] - o.l[0][0], o.l[1][1] - o.l[0][1]) - h));
        if (o !== f && turn < 0.2) expect(gap(p[0], p[1], { ax: mid(o)[0], az: mid(o)[1], bx: mid(o)[0], bz: mid(o)[1] })).toBeGreaterThan(0.7);
      }
    }
  }
  expect(borders.islands.filter((i) => i.bed && i.ring.some(near))).toHaveLength(2);
  // 2 m wide all over the city (Bunny), 1.4 m only where something stands too close.
  const widths = borders.footpaths.filter((f) => !f.crossing && f.y > 0).map((f) => Math.hypot(f.l[0][0] - f.r[0][0], f.l[0][1] - f.r[0][1]));
  expect(widths.filter((w) => w > 1.95).length / widths.length).toBeGreaterThan(0.95);
  expect(Math.min(...widths)).toBeGreaterThan(1.35);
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
