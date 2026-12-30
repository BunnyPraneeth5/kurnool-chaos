import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadGraph } from '../src/ai/graph';
import { B4, DRIVE_END, F1, HALF_B, palaceAt, palaceParking, palacePlanAt, yardY } from '../src/map/palace';
import type { MapData } from '../src/map/types';
import { AWAY_S, BOSS, BOSS_HP, CHASE_M, Gang, LOST_S, type Foe, type GangEvent } from '../src/combat/gang';
import { Getaway, SUV_SPOT, nextRoad, roadPast } from '../src/combat/getaway';
import { packWorld, parseWorld, type WireGang } from '../src/net/worldWire';
import { VEHICLES } from '../src/vehicles/params';
import { Vehicle } from '../src/vehicles/vehicle';
import type { Bumper } from '../src/vehicles/hull';

// Sultan Bhai's escape (task A.7a part 3) on the real map.
let map: MapData, world: CollisionWorld, graph: RoadGraph;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  graph = new RoadGraph(map);
}, 60000);

const scene = { add() {}, remove() {} } as never;
const DT = 1 / 30;
const dice = (seed: number) => (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
let ids = 100;
const newGang = (): Gang => new Gang(scene, world, map, graph, dice(7), () => ids++);
const foe = (x: number, y: number, z: number, over: Partial<Foe> = {}): Foe => ({ id: '', x, y, z, crouched: false, rolling: false, driving: false, loud: false, ...over });
const foeAt = (a: number, b: number, up = 0): Foe => {
  const [x, z] = palaceAt(map, a, b);
  return foe(x, world.heightAt(x, z, yardY(map) + up, true), z);
};
/** `who` is asked every frame: the first is our player. */
const run = (g: Gang, s: number, who: () => Foe[], each: (t: number) => void = () => {}): GangEvent[] => {
  const out: GangEvent[] = [];
  for (let t = 0; t < s; t += DT) {
    const f = who();
    out.push(...g.decide(DT, g.away(f[0].x, f[0].z), f.slice(1).some((q) => g.away(q.x, q.z) < g.reach), 0));
    out.push(...g.update(DT, f));
    each(t);
  }
  return out;
};
/** Somebody right behind his SUV. */
const behind = (g: Gang) => (): Foe[] => {
  const c = g.suv!.car;
  return [foe(c.x - Math.sin(c.a) * 15, c.y, c.z - Math.cos(c.a) * 15, { driving: true })];
};
/** Beaten in his room and driven off. */
const fled = (g: Gang): GangEvent[] => {
  const me = foeAt(6.9, 1.5, F1);
  run(g, 0.2, () => [me]);
  g.hit(BOSS, 9999, me, 3);
  const ev: GangEvent[] = [];
  for (let k = 0; k < 40 && !g.chase; k++) ev.push(...run(g, 0.5, () => [me]));
  return ev;
};
const kinds = (ev: GangEvent[]): string[] => ev.map((e) => e.k).filter((k) => ['flee', 'drive', 'losing', 'escaped', 'beaten'].includes(k));

describe('his run to the SUV', () => {
  it('beaten, he gets up, jumps off the balcony and drives out of the gate', () => {
    const g = newGang(), me = foeAt(6.9, 1.5, F1);
    run(g, 0.2, () => [me]);
    expect(g.hit(BOSS, 9999, me, 3)).toBe(true);
    let top = 0, t0 = 0, over = Infinity;
    const ys: number[] = [];
    const ev = run(g, 14, () => [me], (t) => {
      top = Math.max(top, g.boss.fig.y - yardY(map));
      if (!g.chase) t0 = t;
      if (!g.chase) ys.push(g.boss.fig.y);
      // Over the railing at the balcony's edge, not through it.
      const [, b] = palacePlanAt(map, g.boss.fig.x, g.boss.fig.z);
      if (!g.chase && Math.abs(b - (B4 - 0.2)) < 0.25) over = Math.min(over, g.boss.fig.y - yardY(map) - F1);
    });
    expect(kinds(ev)).toEqual(['flee', 'drive']);
    expect(t0).toBeLessThan(8);
    expect(top).toBeGreaterThan(F1 + 0.8);
    expect(over, 'railing, 1 m high').toBeGreaterThan(1);
    expect(over).toBeLessThan(3);
    expect(ys[ys.length - 1]).toBeCloseTo(yardY(map), 0);
    const [, b] = palacePlanAt(map, g.suv!.car.x, g.suv!.car.z);
    expect(b).toBeGreaterThan(HALF_B);
  }, 60000);

  it('nothing hurts him on the way, and his SUV can be spoiled in the yard but not finished', () => {
    const g = newGang(), me = foeAt(6.9, 1.5, F1);
    run(g, 0.2, () => [me]);
    expect(g.hitSuv(500)).toBe(false);
    expect(g.suv!.car.hp).toBe(60);
    g.hit(BOSS, 9999, me, 3);
    expect(g.boss.up).toBe(false);
    expect(g.hit(BOSS, 9999, me, 3)).toBe(false);
    expect(g.beaten).toBe(false);
  });

  it('there is a way out for him and for the two vehicles standing there', () => {
    const clear = (x: number, z: number, y: number, a: number, type: 'suv' | 'bike' | 'car'): boolean =>
      VEHICLES[type].circles.every((o) => !world.collide(x + Math.sin(a) * o, z + Math.cos(a) * o, VEHICLES[type].radius, y).hit);
    const g = new Getaway(graph, world, map, 1, dice(3));
    const c = g.car;
    expect(clear(c.x, c.z, c.y, c.a, 'suv')).toBe(true);
    expect(palacePlanAt(map, c.x, c.z)[0]).toBeCloseTo(SUV_SPOT.a, 1);
    const spots = palaceParking(map);
    expect(spots.map((s) => s.type)).toEqual(['bike', 'car']);
    for (const s of spots) {
      const v = new Vehicle(s.type, 0, s.x, s.z, s.a);
      expect(v.pushOut(world), s.type).toBe(false);
      v.settle(world);
      // Straight ahead with the gas on: on the road by the river, not against a wall.
      for (let t = 0; t < 4; t += 1 / 60) {
        v.drive(1 / 60, { thr: palacePlanAt(map, v.x, v.z)[1] < DRIVE_END ? 1 : -1, steer: 0, hand: false }, world, [c]);
        if (palacePlanAt(map, v.x, v.z)[1] > DRIVE_END) break;
      }
      expect(palacePlanAt(map, v.x, v.z)[1], s.type).toBeGreaterThan(DRIVE_END);
    }
  });
});

describe('the chase', () => {
  it('he keeps driving on real roads: no walls, no dead ends, no standing still', () => {
    for (const seed of [3, 11, 29, 71]) {
      const g = new Getaway(graph, world, map, 1, dice(seed)), c = g.car;
      g.go();
      let far = 0, slow = 0, walls = 0, x = c.x, z = c.z, jump = 0;
      const trail: { x: number; z: number }[] = [];
      for (let t = 0; t < 120; t += DT) {
        trail.push({ x: c.x, z: c.z });
        g.update(DT, trail[Math.max(0, trail.length - 60)], []);
        const d = Math.hypot(c.x - x, c.z - z);
        far += d;
        jump = Math.max(jump, d);
        x = c.x;
        z = c.z;
        if (t > 4 && c.speed < 5) slow++;
        if (VEHICLES.suv.circles.some((o) => world.collide(c.x + Math.sin(c.a) * o, c.z + Math.cos(c.a) * o, 0.9, c.y).hit)) walls++;
      }
      expect(far, `seed ${seed}`).toBeGreaterThan(1700);
      expect([slow, walls], `seed ${seed}`).toEqual([0, 0]);
      expect(jump).toBeLessThan(1);
    }
  }, 60000);

  it('never picks a road that goes nowhere while there is another', () => {
    let checked = 0;
    for (let n = 0; n < graph.out.length; n += 7) for (const into of graph.out[n].slice(0, 1)) {
      const on = graph.out[into.to].filter((a) => a.edge !== into.edge && a.legal);
      const good = on.filter((a) => roadPast(graph, a, 900) >= 900);
      if (!good.length || good.length === on.length) continue;
      checked++;
      expect(good).toContain(nextRoad(graph, into, null, [], dice(n + 1)));
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('waits a little for someone far behind, and hurries from someone close', () => {
    const speed = (d: number): number => {
      const g = new Getaway(graph, world, map, 1, dice(5)), c = g.car;
      g.go();
      let sum = 0, n = 0;
      for (let t = 0; t < 40; t += DT) {
        g.update(DT, { x: c.x - Math.sin(c.a) * d, z: c.z - Math.cos(c.a) * d }, []);
        if (t > 5) (sum += c.speed), n++;
      }
      return sum / n;
    };
    expect(speed(10)).toBeGreaterThan(speed(150) + 4);
    expect(speed(10)).toBeLessThan(VEHICLES.auto.top); // every ordinary vehicle can catch him
  });

  it('knocks what is in his way aside and carries on', () => {
    const g = new Getaway(graph, world, map, 1, dice(5)), c = g.car;
    g.go();
    for (let t = 0; t < 8; t += DT) g.update(DT, null, []);
    let flung = 0;
    const o: Bumper = { x: c.x + Math.sin(c.a) * 6, z: c.z + Math.cos(c.a) * 6, a: c.a, type: 'car', shove() {}, fling: () => flung++ };
    const hit: Bumper[] = [];
    for (let t = 0; t < 1; t += DT) hit.push(...g.update(DT, null, [o]));
    expect(hit).toEqual([o]);
    expect(flung).toBe(1);
    expect(c.speed).toBeGreaterThan(8);
  });

  it('leaning on him does not hold him, a ram slows him for a moment', () => {
    const g = new Getaway(graph, world, map, 1, dice(5)), c = g.car;
    g.go();
    for (let t = 0; t < 12; t += DT) g.update(DT, null, []);
    const x = c.x, z = c.z;
    for (let t = 0; t < 4; t += DT) {
      c.shove(-Math.sin(c.a) * 0.1, -Math.cos(c.a) * 0.1); // somebody in front of him, pushing back
      g.update(DT, null, []);
    }
    expect(Math.hypot(c.x - x, c.z - z)).toBeGreaterThan(25);
    const v = c.speed;
    g.rammed(12);
    expect(c.speed).toBeCloseTo(v * 0.7, 5);
    for (let t = 0; t < 4; t += DT) g.update(DT, null, []);
    expect(c.speed).toBeGreaterThan(v * 0.7);
  });

  it('stopped, he falls out beside it and is beaten; the wreck stays while you are there', () => {
    const g = newGang();
    fled(g);
    run(g, 15, behind(g));
    expect(g.hitSuv(40)).toBe(false);
    expect(g.suvHp).toBeCloseTo(0.6, 5);
    expect(g.hitSuv(70)).toBe(true);
    const c = g.suv!.car;
    const ev = run(g, 5, () => [foe(c.x + 5, c.y, c.z)]);
    expect(kinds(ev)).toEqual(['beaten']);
    expect(c.speed).toBe(0);
    expect([g.boss.down, g.boss.mood, g.suvHp]).toEqual([true, 'post', null]);
    expect(Math.hypot(g.boss.fig.x - c.x, g.boss.fig.z - c.z)).toBeLessThan(25);
    expect(g.mode).toBe('run');
    g.decide(DT, 200, false, 0);
    expect([g.mode, g.suv]).toEqual(['off', null]);
  }, 60000);

  it('left alone he gets away; the palace is empty for a while and then he is back with full health', () => {
    const g = newGang();
    fled(g);
    const c = g.suv!.car, here = { x: c.x, z: c.z };
    let t0 = 0;
    const ev = run(g, 90, () => [foe(here.x, 0, here.z)], (t) => {
      if (g.mode === 'run') t0 = t;
      else if (t > t0 + 1) expect(g.suv).toBeNull();
    });
    expect(kinds(ev)).toEqual(['losing', 'escaped']);
    // Not while you stand in his yard, but as soon as the wait is over and you come up to it.
    expect(g.mode).toBe('off');
    for (let t = 0; t < AWAY_S; t += 1) g.decide(1, 80, false, 0);
    expect(g.mode).toBe('run');
    expect([g.beaten, g.chase, g.boss.up, g.boss.hp]).toEqual([false, false, true, BOSS_HP]);
    expect(g.suv!.car.hp).toBe(100);
  }, 60000);
});

describe('the chase in a room', () => {
  const send = (g: Gang): WireGang | undefined => {
    const w = g.wire();
    return w ? parseWorld(JSON.parse(JSON.stringify(packWorld({ gang: w })))).gang : undefined;
  };

  it('friends see where the SUV is and what it can take, and all hear of the win', () => {
    const a = newGang(), b = newGang();
    run(a, 0.2, () => [foeAt(6.9, 1.5, F1)]);
    b.receive('a', send(a), 0, 0, true, true);
    expect(b.suvId).toBe(a.suvId);
    expect(b.suv).toBeNull(); // drawn from the vehicles they send
    const got: GangEvent[] = [];
    a.hit(BOSS, 9999, null, 0);
    for (let k = 1; k < 200 && !a.chase; k++) {
      run(a, 0.1, () => [foeAt(6.9, 1.5, F1)]);
      got.push(...b.receive('a', send(a), k * 100, k * 100, true, true));
    }
    run(a, 10, behind(a));
    a.hitSuv(30);
    got.push(...b.receive('a', send(a), 90000, 90000, true, true));
    const c = a.suv!.car;
    expect(kinds(got)).toEqual(['flee', 'drive']);
    expect(b.away(c.x, c.z)).toBeLessThan(1);
    expect(b.suvHp).toBeCloseTo(0.7, 1);
    a.hitSuv(100);
    got.push(...b.receive('a', send(a), 91000, 91000, true, true));
    expect(kinds(got)).toEqual(['flee', 'drive', 'beaten']);
    expect(b.boss.down).toBe(true);
    expect(b.away(c.x, c.z)).toBeLessThan(10);
  }, 60000);

  it('when that phone goes, a friend drives him on from the same place', () => {
    const a = newGang(), b = newGang();
    fled(a);
    run(a, 12, behind(a));
    a.hitSuv(25);
    b.receive('a', send(a), 0, 0, true, true);
    const c = a.suv!.car;
    b.receive('a', undefined, 100, 100, true, true); // page hidden, or left
    b.decide(DT, 40, false, 200);
    expect([b.mode, b.chase]).toEqual(['run', true]);
    const d = b.suv!.car;
    expect(Math.hypot(d.x - c.x, d.z - c.z)).toBeLessThan(0.2);
    expect([Math.round(d.hp), d.nid]).toEqual([75, a.suvId]);
    const from = { x: d.x, z: d.z };
    run(b, 10, behind(b));
    expect(Math.hypot(d.x - from.x, d.z - from.z)).toBeGreaterThan(60);
    expect(b.hitSuv(80)).toBe(true);
  }, 60000);

  it('a phone that fell behind hands him to the friend who is with him, and nobody loses him', () => {
    const g = newGang();
    fled(g);
    const c = g.suv!.car, here = foe(c.x, c.y, c.z);
    const ev = run(g, 60, () => [here, ...(g.suv ? behind(g)() : []).map((f) => ({ ...f, id: 'b' }))]);
    expect(kinds(ev)).toEqual([]);
    expect(g.mode).toBe('off');
    expect(Math.hypot(c.x - here.x, c.z - here.z)).toBeGreaterThan(CHASE_M);
    expect(LOST_S).toBeGreaterThan(5);
  }, 60000);

  it('someone else\'s gang at the palace does not take over a chase far away', () => {
    const a = newGang(), b = newGang();
    fled(a);
    run(a, 60, behind(a));
    run(b, 1, () => [foeAt(0, 60)]);
    const c = a.suv!.car, w = send(b)!;
    expect(a.awayIn(w, c.x, c.z)).toBeGreaterThan(100);
    a.receive('b', w, 0, 0, true, false);
    expect([a.mode, a.chase]).toEqual(['run', true]);
  }, 60000);
});
