import { expect, it } from 'vitest';
import { roadProfile, riverApproaches } from '../src/map/roads';
import { loadRealMapWithTerrain } from './realMap';
import { Scene } from 'three';
import { RoadGraph } from '../src/ai/graph';
import { Traffic, TrafficCar } from '../src/ai/traffic';
import { CollisionWorld } from '../src/map/collision';
import { Vehicle } from '../src/vehicles/vehicle';
import type { Pt } from '../src/map/types';

it('keeps the wider Tungabhadra decks flush at the banks without abrupt end rises', async () => {
  const map = await loadRealMapWithTerrain();
  for (const id of [240045243, 293501825]) {
    const road = map.roads.find(r => r.id === id)!;
    expect(road.width).toBe(7.4);
    expect(road.lanes).toBe(2);
    const { pts, y } = roadProfile(road);
    for (const i of [0, y.length - 1]) {
      const [x, z] = pts[i];
      const approach = map.roads.find(r => riverApproaches.has(r.id) && r.pts.some(p => p[0] === x && p[1] === z))!;
      expect(approach.width).toBe(7.4);
      expect(approach.lanes).toBe(2);
      const ramp = roadProfile(approach);
      expect(y[i]).toBeCloseTo(ramp.y[ramp.pts.findIndex(p => p[0] === x && p[1] === z)], 5);
    }
    for (let i = 1; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      expect(Math.abs(y[i] - y[i - 1]) / d).toBeLessThan(0.03);
    }
  }
});

it('joins both NH44 decks near Bus Stand to their approach profiles at the same height', async () => {
  const map = await loadRealMapWithTerrain();
  for (const id of [240045214, 240045227]) {
    const deck = roadProfile(map.roads.find(r => r.id === id)!);
    for (const i of [0, deck.y.length - 1]) {
      const [x, z] = deck.pts[i];
      const ramp = map.roads.find(r => !r.bridge && r.lift &&
        r.pts.some(p => p[0] === x && p[1] === z))!;
      const profile = roadProfile(ramp);
      const at = profile.pts.findIndex(p => p[0] === x && p[1] === z);
      expect(profile.y[at]).toBeCloseTo(deck.y[i], 5);
    }
  }
});

it('drives both vehicles and a traffic agent across each river and Bus Stand deck', async () => {
  const map = await loadRealMapWithTerrain();
  const graph = new RoadGraph(map);
  const world = new CollisionWorld(map);
  for (const id of [240045243, 293501825, 240045214, 240045227]) {
    const road = map.roads.find(r => r.id === id)!;
    const edge = map.graph.edges.find(e => map.roads[e.road] === road)!;
    const approach = map.graph.edges.find(e => e.b === edge.a)!;
    const incoming = graph.out[approach.a].find(a => a.to === edge.a && a.legal)!;
    const outgoing = graph.out[edge.b].find(a => a.legal)!;
    const before = graph.points(incoming).at(-2)!;
    const after = graph.points(outgoing)[1];
    const start = road.pts[0], end = road.pts.at(-1)!;
    const heading = (p: Pt, q: Pt) => Math.atan2(q[0] - p[0], q[1] - p[1]);
    const h = heading(before, start), exit = heading(end, after);
    const x = start[0] - 38 * Math.sin(h), z = start[1] - 38 * Math.cos(h);
    const height = world.heightAt(x, z);
    const dist = (p: { x: number; z: number }, q: Pt) => Math.hypot(p.x - q[0], p.z - q[1]);
    for (const type of ['car', 'bike'] as const) {
      const v = new Vehicle(type, 0, x, z, h);
      v.y = height;
      v.settle(world);
      v.speed = v.t.top;
      const targets: Pt[] = [...road.pts, [end[0] + 50 * Math.sin(exit), end[1] + 50 * Math.cos(exit)]];
      let step = 0, pitchDelta = 0, peak = 0, min = v.speed, air = 0, hit = 0;
      for (let frame = 0; frame < 2400; frame++) {
        if (targets.length > 1 && dist(v, targets[0]) < 12) targets.shift();
        const delta = heading([v.x, v.z], targets[0]) - v.a;
        const steer = Math.max(-1, Math.min(1, -5 * Math.sin(delta)));
        const y = v.y, floor = world.heightAt(v.x, v.z, v.y), pitch = v.pitch;
        hit += v.drive(1 / 60, { thr: 1, steer, hand: false }, world, []);
        if (v.air) air++;
        step = Math.max(step, Math.abs(floor - world.heightAt(v.x, v.z, v.y)));
        pitchDelta = Math.max(pitchDelta, Math.abs(v.pitch - pitch));
        min = Math.min(min, v.speed);
        peak = Math.max(peak, Math.abs(v.y - y));
        if (targets.length === 1 && dist(v, targets[0]) < 12) break;
      }
      expect(air).toBe(0);
      expect(hit).toBe(0);
      // Full throttle converges to the drag-limited cruising speed (4% drag per second).
      expect(min).toBeGreaterThan(v.t.top / (1 + 0.04 * v.t.top / v.t.acc) - 0.05);
      expect(step).toBeLessThan(0.04);
      expect(peak).toBeLessThan(0.04);
      expect(pitchDelta).toBeLessThan(0.01);
      expect(dist(v, targets.at(-1)!)).toBeLessThan(12);
    }
    const traffic = new Traffic(new Scene(), graph, world, 1, false, () => 1);
    const lane = graph.lane(incoming);
    const car = new TrafficCar('car', 0, x + Math.cos(h), z - Math.sin(h), h, height, false);
    car.arc = incoming;
    car.path = [lane.at(-1)!];
    car.speed = 12;
    traffic.cars.push(car);
    for (let frame = 0; frame < 3600 && !(car.arc.road === outgoing.road && dist(car, end) > 12); frame++) {
      traffic.update(1 / 30, car, []);
    }
    expect(traffic.cars).toContain(car);
    expect(car.arc.road).toBe(outgoing.road);
    expect(dist(car, end)).toBeGreaterThan(12);
  }
}, 90000);
