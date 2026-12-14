import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CollisionWorld } from '../src/map/collision';
import type { MapData, Pt } from '../src/map/types';
import { RoadGraph, type Arc } from '../src/ai/graph';
import { Traffic, TrafficCar, busyOf, type Obstacle } from '../src/ai/traffic';
import { overlap, type Bumper } from '../src/vehicles/hull';
import type { VehicleType } from '../src/vehicles/params';
import { vehicleWarmup } from '../src/vehicles/models';
import { loadRealMapWithTerrain } from './realMap';

// Stuck traffic (Bunny 2026-12-15): honk, go round, nudge the player's vehicle, and squeeze
// through only as a last resort where nobody can see it. Never drive through each other.

const DT = 0.05;

describe('stuck traffic on the real map', () => {
  let map: MapData, graph: RoadGraph, world: CollisionWorld;
  beforeAll(async () => {
    map = await loadRealMapWithTerrain();
    vehicleWarmup();
    graph = new RoadGraph(map);
    world = new CollisionWorld(map);
  }, 60000);

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function sameRun(seed: number): void {
    vi.spyOn(Math, 'random').mockImplementation(() => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    });
    vi.useFakeTimers({ toFake: ['Date'] });
  }

  /** A long, straight, ground-level arc without traffic lights whose road `ok` likes. */
  function straightArc(traffic: Traffic, ok: (w: number, oneway: boolean, divided: boolean) => boolean, legal = true): { arc: Arc; lane: Pt[] } {
    for (const list of graph.out) {
      for (const arc of list) {
        if (arc.legal !== legal || arc.len < 130) continue;
        const road = map.roads[arc.road];
        if (road.lift || road.bridge || busyOf(road) === 'none' || !ok(road.width, road.oneway, (traffic as unknown as { divided: Set<number> }).divided.has(arc.road))) continue;
        if (traffic.junctions.approachOf(arc)) continue;
        const lane = graph.lane(arc);
        let bent = false;
        for (let i = 2; i < lane.length && !bent; i++) {
          const a = Math.atan2(lane[i - 1][0] - lane[i - 2][0], lane[i - 1][1] - lane[i - 2][1]);
          const b = Math.atan2(lane[i][0] - lane[i - 1][0], lane[i][1] - lane[i - 1][1]);
          bent = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) > 0.03;
        }
        if (!bent) return { arc, lane };
      }
    }
    throw new Error('no suitable road on the map');
  }

  /** The spot `d` metres along a lane, its heading, and the index of the next point. */
  function along(lane: Pt[], d: number): { x: number; z: number; a: number; next: number } {
    for (let i = 1; i < lane.length; i++) {
      const l = Math.hypot(lane[i][0] - lane[i - 1][0], lane[i][1] - lane[i - 1][1]);
      if (d <= l || i === lane.length - 1) {
        const f = Math.min(1, d / l);
        return {
          x: lane[i - 1][0] + (lane[i][0] - lane[i - 1][0]) * f,
          z: lane[i - 1][1] + (lane[i][1] - lane[i - 1][1]) * f,
          a: Math.atan2(lane[i][0] - lane[i - 1][0], lane[i][1] - lane[i - 1][1]),
          next: i,
        };
      }
      d -= l;
    }
    throw new Error('lane too short');
  }

  let nid = 0;
  function put(traffic: Traffic, type: VehicleType, arc: Arc, lane: Pt[], d: number, wrecked = false): TrafficCar {
    const p = along(lane, d);
    const y = world.heightAt(p.x, p.z, world.heightAt(p.x, p.z, -1e9) + 0.5);
    const car = new TrafficCar(type, 0xffffff, p.x, p.z, p.a, y, false);
    car.arc = arc;
    car.path = lane.slice(p.next);
    car.speed = wrecked ? 0 : 6;
    car.nid = ++nid;
    if (wrecked) car.wreck = 0.001;
    car.settle(world);
    traffic.cars.push(car);
    traffic.count = traffic.cars.length;
    return car;
  }

  /** How far along the lane's direction a vehicle is from a spot. */
  const ahead = (b: Bumper, x: number, z: number, a: number): number => (b.x - x) * Math.sin(a) + (b.z - z) * Math.cos(a);

  it('goes round a broken-down lorry on a wide road instead of squeezing through it', () => {
    sameRun(3);
    const traffic = new Traffic(new THREE.Scene(), graph, world, 0, false, () => ++nid);
    const { arc, lane } = straightArc(traffic, (w, oneway, divided) => w >= 9 && !oneway && !divided);
    const lorry = put(traffic, 'lorry', arc, lane, 60, true);
    const car = put(traffic, 'car', arc, lane, 25);
    const others: Obstacle[] = [];
    traffic.visible = () => true;
    let honks = 0;
    traffic.onHonk = (c) => c === car && honks++;
    let maxSide = 0;
    let passedAt = -1;
    for (let f = 0; f < 30 / DT; f++) {
      vi.setSystemTime(f * 50);
      traffic.update(DT, { x: car.x, z: car.z, a: car.a, speed: 0 }, others);
      expect(car.ghost).toBe(0);
      expect(overlap(car, lorry)).toBeNull();
      maxSide = Math.max(maxSide, car.side);
      if (passedAt < 0 && ahead(car, lorry.x, lorry.z, lorry.a) > 10) passedAt = f * DT;
    }
    expect(passedAt).toBeGreaterThan(0);
    expect(passedAt).toBeLessThan(15);
    expect(maxSide).toBeGreaterThan(1.5); // out to the right
    expect(car.side).toBeLessThan(0.5); // and back in its lane
  }, 60000);

  it('stuck behind the player’s car on a wide road: honks, then goes round on the right, no push', () => {
    sameRun(4);
    const traffic = new Traffic(new THREE.Scene(), graph, world, 0, false, () => ++nid);
    const { arc, lane } = straightArc(traffic, (w, oneway, divided) => w >= 9 && !oneway && !divided);
    const p = along(lane, 60);
    const mine: Bumper & { speed: number } = { x: p.x, z: p.z, a: p.a, type: 'car', speed: 0 };
    const car = put(traffic, 'car', arc, lane, 25);
    const others: Obstacle[] = [{ body: mine, nudge: true }];
    traffic.visible = () => true;
    const honks: number[] = [];
    let nudges = 0;
    traffic.onHonk = (c) => c === car && honks.push(t);
    traffic.onNudge = () => nudges++;
    let t = 0;
    let slowAt = -1, roundAt = -1, passedAt = -1;
    for (let f = 0; f < 30 / DT; f++) {
      t += DT;
      vi.setSystemTime(Math.round(t * 1000));
      traffic.update(DT, { x: car.x, z: car.z, a: car.a, speed: 0 }, others);
      expect(car.ghost).toBe(0);
      expect(overlap(car, mine)).toBeNull();
      if (slowAt < 0 && car.speed < 0.5) slowAt = t;
      if (roundAt < 0 && car.side > 0.5) roundAt = t;
      if (passedAt < 0 && ahead(car, mine.x, mine.z, mine.a) > 10) passedAt = t;
    }
    expect(honks.length).toBeGreaterThanOrEqual(1);
    expect(honks[0]).toBeLessThan(roundAt);
    expect(roundAt - slowAt).toBeGreaterThan(2);
    expect(roundAt - slowAt).toBeLessThan(4);
    expect(passedAt).toBeGreaterThan(roundAt);
    expect(passedAt).toBeLessThan(20);
    expect(nudges).toBe(0);
    expect(Math.abs(car.side)).toBeLessThan(0.5);
  }, 60000);

  it('a queue behind a stopped bus works its way round, no one through anyone', () => {
    sameRun(5);
    const traffic = new Traffic(new THREE.Scene(), graph, world, 0, false, () => ++nid);
    const { arc, lane } = straightArc(traffic, (w, oneway, divided) => w >= 9 && !oneway && !divided);
    const bus = put(traffic, 'bus', arc, lane, 75, true);
    const queue = [put(traffic, 'car', arc, lane, 55), put(traffic, 'auto', arc, lane, 42), put(traffic, 'bike', arc, lane, 32), put(traffic, 'car', arc, lane, 20)];
    traffic.visible = () => true;
    const all = [bus, ...queue];
    const passed = new Set<TrafficCar>();
    for (let f = 0; f < 60 / DT; f++) {
      vi.setSystemTime(f * 50);
      traffic.update(DT, { x: bus.x, z: bus.z, a: bus.a, speed: 0 }, []);
      for (const c of all) expect(c.ghost).toBe(0);
      // (Those that drove on 360 m are taken out of traffic: compare the ones still there.)
      const live = all.filter((c) => traffic.cars.includes(c));
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) expect(overlap(live[i], live[j]), `${live[i].type} ${live[j].type} at ${(f * DT).toFixed(2)} s`).toBeNull();
      for (const c of queue) if (!passed.has(c) && ahead(c, bus.x, bus.z, bus.a) > 8) passed.add(c);
    }
    expect(passed.size).toBe(queue.length);
  }, 60000);

  /** A narrow two-way road with the player's car parked across it, and a car coming up behind. */
  function blockedLane(seed: number) {
    sameRun(seed);
    const traffic = new Traffic(new THREE.Scene(), graph, world, 0, false, () => ++nid);
    const { arc, lane } = straightArc(traffic, (w, oneway) => w <= 5 && !oneway);
    const road = map.roads[arc.road];
    const p = along(lane, 60);
    // Right of the lane's forward is (-cos a, sin a): the road's middle is a quarter width that way.
    const mine: Bumper & { speed: number } = { x: p.x - Math.cos(p.a) * road.width * 0.25, z: p.z + Math.sin(p.a) * road.width * 0.25, a: p.a + Math.PI / 2, type: 'car', speed: 0 };
    const car = put(traffic, 'car', arc, lane, 30);
    const others: Obstacle[] = [{ body: mine, nudge: true }];
    const honks: number[] = [];
    traffic.onHonk = (c) => c === car && honks.push(t);
    let t = 0;
    const step = (): void => {
      t += DT;
      vi.setSystemTime(Math.round(t * 1000));
      traffic.update(DT, { x: car.x, z: car.z, a: car.a, speed: 0 }, others);
      expect(overlap(car, mine)).toBeNull();
    };
    return { traffic, car, mine, honks, step, time: () => t, start: { ...mine } };
  }

  it('behind the player’s car on a narrow road it honks, then nudges it, and never squeezes through while seen', () => {
    const { traffic, car, mine, honks, step, time, start } = blockedLane(7);
    traffic.visible = () => true;
    const nudges: number[] = [];
    traffic.onNudge = (c, b, push) => {
      expect(c).toBe(car);
      expect(b).toBe(mine);
      nudges.push(time());
      // The game moves it (and dents it); here just the move.
      b.x += push.x;
      b.z += push.z;
    };
    // Held up from when it is down to a crawl.
    let slowAt = -1;
    for (let f = 0; f < 30 / DT; f++) {
      step();
      expect(car.ghost).toBe(0);
      if (slowAt < 0 && car.speed < 1) slowAt = time();
    }
    expect(slowAt).toBeGreaterThan(0);
    expect(honks.length).toBeGreaterThanOrEqual(2);
    expect(honks[0] - slowAt).toBeGreaterThan(1.2);
    expect(honks[0] - slowAt).toBeLessThan(2.5);
    expect(nudges.length).toBeGreaterThanOrEqual(5);
    expect(nudges[0]).toBeGreaterThan(honks[0]);
    for (let i = 1; i < nudges.length; i++) expect(nudges[i] - nudges[i - 1]).toBeGreaterThan(0.95);
    expect(Math.hypot(mine.x - start.x, mine.z - start.z)).toBeGreaterThan(2);
    expect(Math.abs(car.side)).toBeLessThan(0.5); // no room to go round: it never tried to
  }, 60000);

  it('squeezes through only after a long wait and only where the player cannot see it', () => {
    // Nothing wired to push with: it can only wait.
    const a = blockedLane(9);
    let seen = true;
    a.traffic.visible = () => seen;
    for (let f = 0; f < 25 / DT; f++) {
      a.step();
      expect(a.car.ghost).toBe(0);
    }
    expect(a.car.stuck).toBeGreaterThan(12);
    seen = false;
    a.traffic.update(DT, { x: a.car.x, z: a.car.z, a: a.car.a, speed: 0 }, [{ body: a.mine, nudge: true }]);
    expect(a.car.ghost).toBeGreaterThan(0);

    // Out of sight from the start: still not before 12 s stuck.
    const b = blockedLane(9);
    b.traffic.visible = () => false;
    let ghostAt = -1;
    let stoppedAt = -1;
    for (let f = 0; f < 25 / DT && ghostAt < 0; f++) {
      b.traffic.update(DT, { x: b.car.x, z: b.car.z, a: b.car.a, speed: 0 }, [{ body: b.mine, nudge: true }]);
      const t = (f + 1) * DT;
      if (stoppedAt < 0 && b.car.speed < 0.5) stoppedAt = t;
      if (b.car.ghost > 0) ghostAt = t;
    }
    expect(ghostAt - stoppedAt).toBeGreaterThan(11.5);
    expect(ghostAt).toBeLessThan(20);
  }, 60000);

  it('two vehicles nose to nose on a one-way road both keep left and get past', () => {
    sameRun(11);
    const traffic = new Traffic(new THREE.Scene(), graph, world, 0, false, () => ++nid);
    const fwd = straightArc(traffic, (w, oneway) => oneway && w >= 5.5 && w < 7);
    const back = graph.out[fwd.arc.to].find((a) => a.edge === fwd.arc.edge && !a.legal)!;
    const backLane = graph.lane(back);
    const a = put(traffic, 'car', fwd.arc, fwd.lane, 40);
    // Facing it, the wrong way down the same road (a lost driver), 30 m ahead.
    const b = put(traffic, 'car', back, backLane, fwd.arc.len - 40 - 30);
    traffic.visible = () => true;
    const a0 = { x: a.x, z: a.z, a: a.a };
    for (let f = 0; f < 40 / DT; f++) {
      vi.setSystemTime(f * 50);
      traffic.update(DT, { x: a.x, z: a.z, a: a.a, speed: 0 }, []);
      expect(a.ghost + b.ghost).toBe(0);
      expect(overlap(a, b)).toBeNull();
    }
    // Each is well past where the other one was.
    expect(ahead(a, a0.x, a0.z, a0.a)).toBeGreaterThan(40);
    expect(ahead(b, a0.x, a0.z, a0.a)).toBeLessThan(-5);
  }, 60000);
});
