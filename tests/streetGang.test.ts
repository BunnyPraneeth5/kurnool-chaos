import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadGraph } from '../src/ai/graph';
import { policeStations } from '../src/map/police';
import { villaAt } from '../src/map/villas';
import type { MapData } from '../src/map/types';
import type { Foe } from '../src/combat/gang';
import { GANG_LAND_M, StreetGang, WARN_S, gangLand, type StreetEvent, type StreetView } from '../src/combat/streetGang';

// The gang in the streets of the Old City (task A.7c) on the real map.
let map: MapData, world: CollisionWorld, graph: RoadGraph;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  graph = new RoadGraph(map);
}, 60000);

const scene = { add() {}, remove() {} } as never;
const DT = 1 / 30;
const dice = (seed: number) => (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const gang = (seed = 7): StreetGang => new StreetGang(scene, world, map, graph, dice(seed), () => 1);
const foe = (x: number, z: number, over: Partial<Foe> = {}): Foe => ({ id: '', x, y: world.heightAt(x, z), z, crouched: false, rolling: false, driving: false, loud: false, ...over });
const view = (me: Foe | null, over: Partial<StreetView> = {}): StreetView => ({ me, at: me ?? { x: 0, y: 0, z: 0 }, way: null, speed: 0, calm: false, visible: () => false, ...over });
const run = (g: StreetGang, s: number, v: () => StreetView): StreetEvent[] => {
  const out: StreetEvent[] = [];
  for (let t = 0; t < s; t += DT) out.push(...g.update(DT, v()));
  return out;
};
const fort = (): { x: number; z: number } => map.landmarks.find((l) => l.id === 'fort')!;
/** On a road by the fort. */
const start = (): Foe => {
  const p = graph.nearest(fort().x + 60, fort().z + 60, 200)!;
  return foe(p.x, p.z);
};
/** A group is there and we stand 8 m from its middle, in their sight. */
const met = (seed = 7): { g: StreetGang; me: Foe } => {
  const g = gang(seed);
  run(g, 30, () => view(start()));
  expect(g.list).toHaveLength(3);
  const f = g.list[0].fig;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12, x = f.x + Math.sin(a) * 8, z = f.z + Math.cos(a) * 8;
    if (Array.from({ length: 16 }, (_, k) => (k + 1) / 2).every((d) => !world.collide(f.x + Math.sin(a) * d, f.z + Math.cos(a) * d, 0.5, f.y + 1).hit)) return { g, me: foe(x, z) };
  }
  throw new Error('no open ground by the group');
};

describe('gang streets', () => {
  it('is 700 m round the fort, without police land, the villas and the palace', () => {
    const land = gangLand(map), f = fort();
    expect(land(f.x, f.z)).toBe(true);
    expect(land(f.x + GANG_LAND_M + 5, f.z)).toBe(false);
    for (const s of policeStations(map)) expect(land(s.x, s.z)).toBe(false);
    expect(land(...villaAt(map, 60, 0))).toBe(false);
    expect(land(map.palace!.x, map.palace!.z)).toBe(false);
    expect(land(2950, -3010)).toBe(false);
  });

  it('puts a group near you, off the road and not in front of your eyes', () => {
    for (let seed = 1; seed < 9; seed++) {
      const g = gang(seed), me = start();
      run(g, 30, () => view(me));
      expect(g.list).toHaveLength(3);
      for (const { fig } of g.list) {
        expect(Math.hypot(fig.x - me.x, fig.z - me.z)).toBeGreaterThan(40);
        expect(graph.roadAt(fig.x, fig.z, -0.5)).toBeNull();
        expect(world.collide(fig.x, fig.z, 0.4, fig.y + 0.3).hit).toBe(false);
      }
    }
  });

  it('nobody comes after the boss is beaten, outside their streets, or in plain sight', () => {
    const me = start();
    for (const v of [view(me, { calm: true }), view(foe(fort().x - 1500, fort().z)), view(me, { visible: () => true })]) {
      const g = gang();
      run(g, 40, () => v);
      expect(g.list).toHaveLength(0);
    }
  });

  it('warns first, lets you go, and attacks who stays', () => {
    const { g, me } = met();
    const said = run(g, 2, () => view(me));
    expect(said.map((e) => e.k)).toEqual(['say']);
    expect(g.mood).toBe('warn');
    // Walk away in time: nothing happens.
    const away = foe(me.x + (me.x - g.list[0].fig.x) * 4, me.z + (me.z - g.list[0].fig.z) * 4);
    expect(run(g, WARN_S + 3, () => view(away)).filter((e) => e.k !== 'say')).toEqual([]);
    expect(g.mood).toBe('hang');
    // Come back and stay.
    const ev = run(g, WARN_S + 12, () => view(me));
    expect(ev.filter((e) => e.k === 'say')).toHaveLength(2);
    expect(ev.some((e) => e.k === 'swing')).toBe(true);
    expect(ev.some((e) => e.k === 'shot')).toBe(true);
  });

  it('does not mind who drives past, or whoever the police are after', () => {
    const { g, me } = met();
    expect(run(g, 12, () => view({ ...me, driving: true, loud: true }, { speed: 12 }))).toEqual([]);
    expect(run(g, 3, () => view(me, { calm: true, visible: () => true }))).toEqual([]);
  });

  it('fights back when hit; three down is the end of it', () => {
    const { g, me } = met();
    g.update(DT, view(me));
    expect(g.hit(g.list[0], 10, me, 0)).toBe(false);
    expect(g.fighting).toBe(true);
    for (const o of g.list) expect(g.hit(o, 100, me, 5)).toBe(true);
    expect(g.up).toBe(0);
    expect(run(g, 5, () => view(me))).toEqual([]);
    run(g, 25, () => view(me));
    expect(g.list).toHaveLength(0);
  });

  it('gives up on who got away', () => {
    const { g, me } = met();
    g.fight(me);
    run(g, 8, () => view(foe(me.x + 400, me.z)));
    expect(g.mood).toBe('hang');
  });

  it('men you are looking at do not vanish for a mission', () => {
    const { g, me } = met();
    expect(g.stage(me.x + 60, me.z, me, () => false)).toBe(false);
    expect(g.list).toHaveLength(3);
    expect(g.stage(me.x + 60, me.z, foe(me.x + 90, me.z), () => false)).toBe(true);
  });

  it('men of a mission wait until it starts', () => {
    const g = gang(), me = start();
    expect(g.stage(me.x + 6, me.z, me, () => false)).toBe(true);
    expect(run(g, 15, () => view(me))).toEqual([]);
    expect(g.up).toBe(4);
    g.fight(me);
    expect(run(g, 6, () => view(me)).length).toBeGreaterThan(0);
  });
});
