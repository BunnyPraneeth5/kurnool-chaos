import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { loadRealMapWithTerrain } from './realMap';
import { RoadGraph } from '../src/ai/graph';
import { bordersOf } from '../src/map/borders';
import { CollisionWorld } from '../src/map/collision';
import { pointInRing } from '../src/util/rng';
import type { Pt } from '../src/map/types';
import { buildPlaces } from '../src/ui/places';
import { WayFinder, WayGuide } from '../src/ui/wayTo';
import { ARROW_GAP_M, WayArrows } from '../src/world/wayArrows';

// The arrows on the road ahead (Bunny, 2026-12-31), on the real map.
let dividers: Pt[][], graph: RoadGraph, world: CollisionWorld, finder: WayFinder, spot: (id: string) => { x: number; z: number };
beforeAll(async () => {
  const map = await loadRealMapWithTerrain(), places = buildPlaces(map);
  dividers = bordersOf(map).medians.map((m) => [...m.l, ...m.r.slice().reverse()]);
  graph = new RoadGraph(map);
  world = new CollisionWorld(map);
  finder = new WayFinder(graph);
  spot = (id) => {
    const p = places.find((q) => q.id === id)!;
    return p.gate ?? p;
  };
}, 60000);

interface Seen { x: number; y: number; z: number; ux: number; uz: number; size: number }
const seen = (a: WayArrows): Seen[] => Array.from({ length: a.mesh.count }, (_, i) => {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  a.mesh.getMatrixAt(i, m);
  m.decompose(p, q, s);
  const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  return { x: p.x, y: p.y, z: p.z, ux: f.x, uz: f.z, size: s.x };
});
const make = (): WayArrows => new WayArrows(new THREE.Scene(), graph, (x, z, y) => world.heightAt(x, z, y));
const start = (a: string, b: string): WayGuide => new WayGuide(finder, spot(b), finder.find(spot(a), spot(b), false)!, spot(a));

describe('arrows on the road ahead', () => {
  for (const [a, b] of [['fort', 'station'], ['station', 'villas'], ['busstand', 'gattu']]) it(`lie flat on the road in the left lane all the way from ${a} to ${b}`, () => {
    const g = start(a, b), arrows = make();
    const spots = new Map<string, Seen>();
    let y = 1e9, n = 0;
    while (g.roadLeft > 30) {
      const p = g.pointAt(6);
      expect(g.update(p, false)).toBe(false);
      y = world.heightAt(p.x, p.z, y);
      arrows.update(g, y);
      const list = seen(arrows);
      if (g.roadLeft > 100) expect(list.length).toBeGreaterThan(8);
      for (const s of list) {
        n++;
        if (!spots.has(`${s.x},${s.z}`)) spots.set(`${s.x},${s.z}`, s);
        const road = graph.nearest(s.x, s.z, 12);
        const r = road && graph.map.roads[graph.map.graph.edges[road.edge].road];
        const at = `${s.x.toFixed(0)}, ${s.z.toFixed(0)}`;
        expect(r && road.dist < r.width / 2, `on a road at ${at}`).toBe(true);
        expect(Math.abs(world.heightAt(s.x, s.z, s.y) + 0.2 - s.y), `on the ground at ${at}`).toBeLessThan(0.05);
      }
    }
    expect(n).toBeGreaterThan(1000);
    const on = [...spots.values()].filter((s) => dividers.some((d) => pointInRing(s.x, s.z, d))).map((s) => `${s.x.toFixed(0)}, ${s.z.toFixed(0)}`);
    expect(on, `on a divider, of ${spots.size}`).toEqual([]);
  }, 30000);

  it('stay where they are while you drive over them, and point the way you go', () => {
    const g = start('fort', 'station'), arrows = make();
    arrows.update(g, 1e9);
    const before = seen(arrows);
    g.update(g.pointAt(ARROW_GAP_M), false);
    arrows.update(g, 1e9);
    const after = seen(arrows);
    for (const b of before.slice(1, -1)) expect(after.some((s) => Math.hypot(s.x - b.x, s.z - b.z) < 0.01)).toBe(true);
    for (let i = 1; i < after.length; i++) {
      const dx = after[i].x - after[i - 1].x, dz = after[i].z - after[i - 1].z, l = Math.hypot(dx, dz);
      expect((dx * after[i].ux + dz * after[i].uz) / l).toBeGreaterThan(0.3);
    }
    expect(after[after.length - 1].size).toBeLessThan(0.8);
  });

  it('are gone without a way, and in photos', () => {
    const g = start('fort', 'station'), arrows = make();
    arrows.update(g, 1e9);
    expect(arrows.mesh.visible).toBe(true);
    arrows.hidden = true;
    arrows.update(g, 1e9);
    expect(arrows.mesh.visible).toBe(false);
    arrows.hidden = false;
    arrows.update(null, 1e9);
    expect(arrows.mesh.visible).toBe(false);
  });

  it('getting in or out of a vehicle finds a new way once', () => {
    const from = spot('fort'), g = start('fort', 'station');
    const turn = g.turn;
    g.update(from, true);
    expect(g.turn).toBe(turn + 1);
    expect(g.roadLeft).toBeCloseTo(finder.find(from, spot('station'), true)!.length, 0);
    g.update(from, true);
    expect(g.turn).toBe(turn + 1);
  });
});
