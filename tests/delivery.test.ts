import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RoadGraph } from '../src/ai/graph';
import { startInventory } from '../src/combat/weapons';
import { Deliveries, type Parcel } from '../src/economy/delivery';
import { Economy } from '../src/economy/economy';
import type { Game } from '../src/game';
import { parseEconomy } from '../src/net/interp';
import type { CollisionWorld } from '../src/map/collision';
import type { MapData } from '../src/map/types';

// One long straight road; the player stands on it.
const road = { id: 1, name: 'Test', class: 'primary', width: 10, oneway: false, bridge: false, pts: [[-600, 0], [-300, 0], [0, 0], [300, 0], [600, 0]] };
const graph = {
  nodes: [[-600, 0], [0, 0], [600, 0]],
  edges: [{ a: 0, b: 1, road: 0, i0: 0, i1: 2, len: 600 }, { a: 1, b: 2, road: 0, i0: 2, i1: 4, len: 600 }],
};
const map = { roads: [road], graph } as unknown as MapData;
const world = { heightAt: () => 0, collide: () => ({ hit: false }) } as unknown as CollisionWorld;
const bag = (): Parcel => ({ label: 'bag (2 things)', things: [{ weapon: 'lathi', count: 0, label: 'Lathi' }, { food: 'ragi', count: 0, label: 'Ragi sangati' }] });
const make = (): Deliveries => new Deliveries(new THREE.Scene(), new RoadGraph(map), world);
const east = (): number => 0.25; // the rider starts to the east, 102 m away

/** Seconds until the ride ends. */
function ride(d: Deliveries, fast: boolean): number {
  const r = d.order(bag(), 0, 0, fast, east)!;
  expect(r).not.toBeNull();
  let t = 0;
  while (!r.end && t < 60) {
    d.update(1 / 60, 0, 0, 0, false, 0);
    t += 1 / 60;
  }
  expect(r.end).toBe('given');
  return t;
}

describe('Delivery rider (F.5, A.15d)', () => {
  it('brings the whole bag at once, and a tip makes it twice as fast', () => {
    const d = make();
    const got: Parcel[] = [];
    d.onDelivered = (p) => got.push(p);
    const slow = ride(d, false);
    const fast = ride(d, true);
    expect(got.map((p) => p.things.length)).toEqual([2, 2]);
    expect(slow).toBeGreaterThan(6);
    expect(slow).toBeLessThan(16);
    expect(fast / slow).toBeCloseTo(0.5, 1);
  });

  it('counts the seconds down', () => {
    const d = make();
    const r = d.order(bag(), 0, 0, false, east)!;
    const first = d.secondsLeft(r, 0, 0);
    for (let i = 0; i < 180; i++) d.update(1 / 60, 0, 0, 0, false, 0);
    expect(d.secondsLeft(r, 0, 0)).toBeLessThan(first);
    expect(r.trail.length).toBeGreaterThan(2);
  });

  it('knocked off by a friend: the whole bag is theirs; by anyone here: it lies on the road', () => {
    const d = make();
    const a = d.order(bag(), 0, 0, false, east)!;
    expect(d.knockId(a.id, 0, 0, 8, true)?.things).toHaveLength(2);
    expect(a.end).toBe('friend');
    const b = d.order(bag(), 0, 0, false, east)!;
    expect(d.knockId(b.id, 0, 0, 8)).toBeNull();
    expect(b.end).toBe('road');
    const got: string[] = [];
    d.onDelivered = (p, how) => got.push(`${how} ${p.things.length}`);
    d.update(1 / 60, b.x, b.z - 1.2, 0, true, 0);
    d.update(1 / 60, b.x, b.z + 1.2, 0, true, 0);
    expect(got).toEqual(['picked 2']);
  });
});

describe('Robbing in a room (A.15d)', () => {
  const player = (id: string): { econ: Economy; game: { said: string[]; combat: { inv: ReturnType<typeof startInventory>; eaten: string[] } } } => {
    const said: string[] = [];
    const eaten: string[] = [];
    const inv = startInventory();
    const game = { scene: new THREE.Scene(), life: { graph: new RoadGraph(map) }, world, player: { x: 0, y: 0, z: 0 }, car: null, vehicles: [], toast: (t: string) => said.push(t), said, combat: { inv, own: inv, eaten, eat: (f: string) => eaten.push(f) } };
    const econ = new Economy(game as unknown as Game);
    econ.myId = id;
    return { econ, game };
  };
  /** What a friend's phone gets: through JSON and the checks. */
  const sent = (e: Economy): ReturnType<typeof parseEconomy> => parseEconomy(JSON.parse(JSON.stringify(e.pack())) as Record<string, unknown>);

  it('the robber gets the whole bag, once; the owner is told', () => {
    const a = player('a');
    const b = player('b');
    const rider = a.econ.order(new Map([['lathi', 1], ['balloon', 2], ['ragi', 1]]), false);
    expect(typeof rider).toBe('object');
    b.econ.receive('a', sent(a.econ), { x: 0, z: 0 });
    expect(b.econ.targets()).toHaveLength(1);
    b.econ.targets()[0].hit({ x: 0, z: 0 } as never, 8);
    a.econ.receive('b', sent(b.econ), { x: 0, z: 0 });
    expect(a.game.said.join()).toMatch(/robbed your bag \(3 things\)/);
    for (let i = 0; i < 3; i++) b.econ.receive('a', sent(a.econ), { x: 0, z: 0 });
    expect(b.game.combat.inv.have).toContain('lathi');
    expect(b.game.combat.inv.ammo.balloon).toBe(10);
    expect(b.game.combat.eaten).toEqual(['ragi']);
    expect(a.game.combat.inv.have).not.toContain('lathi');
  });
});
