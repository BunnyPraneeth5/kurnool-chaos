import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Cops, type Cop, type Target } from '../src/ai/cops';
import { RoadGraph } from '../src/ai/graph';
import { LADDER } from '../src/ai/ladder';
import { Officers, type OfficerShot, type OfficerTarget } from '../src/combat/officers';
import { CollisionWorld } from '../src/map/collision';
import type { MapData } from '../src/map/types';
import { loadRealMapWithTerrain } from './realMap';

// The police by stars (A.15b): who comes, and that the black team is smarter, not stronger.
vi.mock('../src/audio/sound', () => ({ sound: { cue: () => {} } }));

const DT = 1 / 30;
let map: MapData, world: CollisionWorld, graph: RoadGraph, at: { x: number; z: number; y: number; a: number };
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  graph = new RoadGraph(map);
  // A wide road in the middle of town.
  const road = map.roads.filter((r) => r.width >= 9 && r.id !== -1 && !r.lift && !r.bridge && r.pts.length > 3).sort((a, b) => b.pts.length - a.pts.length)[0];
  const k = Math.floor(road.pts.length / 2), [x, z] = road.pts[k], [x2, z2] = road.pts[k + 1];
  at = { x, z, y: world.heightAt(x, z), a: Math.atan2(x2 - x, z2 - z) };
}, 60000);

const police = (): { cops: Cops; officers: Officers } => {
  const scene = new THREE.Scene();
  let id = 1;
  return { cops: new Cops(scene, graph, world, () => id++), officers: new Officers(scene, world, () => id++) };
};
const kinds = (c: Cops): string[] => c.cops.filter((q) => !q.block && !q.leaving).map((q) => q.type).sort();
const still = (): Target => ({ x: at.x, z: at.z, a: at.a, speed: 0 });
const onFoot = (speed = 4): OfficerTarget => ({ x: at.x, y: at.y, z: at.z, speed, onFoot: true, crouched: false, rolling: false });
/** Put a cop near the player, stopped. */
const near = (c: Cop, ahead: number): void => {
  c.x = c.px = at.x + Math.sin(at.a) * ahead;
  c.z = c.pz = at.z + Math.cos(at.a) * ahead;
};

describe('the police by stars', () => {
  it('sends a bike, then a jeep too, then jeeps, then only the black team, then its van', () => {
    const { cops } = police();
    const seen: string[][] = [];
    for (let stars = 1; stars <= 5; stars++) {
      cops.add(1, still());
      seen.push(kinds(cops));
      expect(seen[stars - 1]).toHaveLength(LADDER[stars].chasers);
    }
    expect(seen[0]).toEqual(['bike']);
    expect(seen[1]).toContain('bike');
    expect(seen[3]).toEqual(['suv', 'suv']);
    expect(seen[4]).toEqual(['lorry', 'suv', 'suv']);
    // The usual police drive away and are soon gone.
    const before = cops.cops.filter((c) => c.leaving).length;
    expect(before).toBeGreaterThan(0);
    for (let t = 0; t < 40; t += DT) cops.update(DT, { ...still(), speed: 9 });
    expect(cops.cops.filter((c) => c.leaving)).toHaveLength(0);
    expect(cops.cops.every((c) => c.type === 'suv' || c.type === 'lorry')).toBe(true);
  });

  it('gives you lathis at 2 stars, pistols at 3 and rifles from 4, and shoots no more than two officers did', () => {
    const rate: number[] = [];
    for (const [stars, men, weapon] of [[2, 2, 'lathi'], [3, 2, 'pistol'], [4, 3, 'rifle'], [5, 6, 'rifle']] as const) {
      const { cops, officers } = police();
      cops.add(stars, still());
      cops.cops.forEach((c, i) => near(c, 12 + i * 7));
      const shots: OfficerShot[] = [];
      let most = 0;
      for (let t = 0; t < 20; t += DT) {
        shots.push(...officers.update(DT, cops, { ...onFoot(), rolling: false }).shots);
        most = Math.max(most, officers.list.length);
      }
      expect(most).toBe(men);
      expect(officers.list.every((o) => o.fig.acts().weapon === weapon || (stars === 3 && o.kind === 'inspector'))).toBe(true);
      expect(shots.every((s) => !!s.lathi === (stars === 2))).toBe(true);
      if (stars === 5) expect(officers.list.filter((o) => o.car.type === 'lorry')).toHaveLength(4);
      if (stars >= 4) expect(officers.list.every((o) => o.kind === 'black' && o.hp.hp > 45)).toBe(true);
      rate[stars] = shots.length;
      officers.clear();
      expect(cops.cops.some((c) => c.hold)).toBe(false);
    }
    expect(rate[4]).toBeLessThanOrEqual(20 / 1.1 + 1);
    expect(rate[5]).toBeLessThanOrEqual(20 / 1.1 + 1);
  });

  it('comes at you from two sides at 4 stars', () => {
    const { cops, officers } = police();
    cops.add(4, still());
    cops.cops.forEach((c, i) => near(c, 22 + i * 7));
    let widest = 0;
    for (let t = 0; t < 5; t += DT) {
      officers.update(DT, cops, onFoot());
      const way = officers.list.map((o) => Math.atan2(o.fig.x - at.x, o.fig.z - at.z));
      for (const a of way) for (const b of way) widest = Math.max(widest, Math.acos(Math.cos(a - b)));
    }
    expect(widest).toBeGreaterThan(0.7);
  });

  it('cuts in from ahead while the other SUV stays behind you', () => {
    const from = graph.nearest(at.x, at.z, 60)!, to = graph.nearest(at.x + 1500, at.z + 900, 600)!;
    const way = graph.path(from, to)!;
    let cutRuns = 0, tailRuns = 0;
    for (let seed = 1; seed <= 10; seed++) {
      // The same "random" every time.
      let r = seed * 7919;
      const dice = vi.spyOn(Math, 'random').mockImplementation(() => (r = (r * 16807) % 2147483647) / 2147483647);
      const { cops } = police();
      const me: Target = { x: way[0][0], z: way[0][1], a: 0, speed: 17 };
      let k = 1, ahead = 0, behind = 0;
      cops.add(4, me);
      for (let t = 0; t < 75 && k < way.length; t += DT) {
        let step = me.speed * DT;
        while (step > 0 && k < way.length) {
          const dx = way[k][0] - me.x, dz = way[k][1] - me.z, d = Math.hypot(dx, dz);
          if (d <= step) k++;
          else me.a = Math.atan2(dx, dz);
          const go = Math.min(1, step / Math.max(d, 1e-6));
          me.x += dx * go;
          me.z += dz * go;
          step -= d;
        }
        cops.update(DT, me);
        cops.heat = 4;
        for (const c of cops.cops) {
          const d = Math.hypot(c.x - me.x, c.z - me.z);
          if (c.block || c.leaving || d > 25) continue;
          const front = (c.x - me.x) * Math.sin(me.a) + (c.z - me.z) * Math.cos(me.a) > 0.3 * d;
          if (c.cut && front && d > 2) ahead += DT;
          if (!c.cut) behind += DT;
        }
      }
      dice.mockRestore();
      if (ahead > 0.5) cutRuns++;
      if (behind > 5) tailRuns++;
    }
    expect(cutRuns).toBeGreaterThanOrEqual(7);
    expect(tailRuns).toBeGreaterThanOrEqual(7);
  });

  it('does not lose the stars in a stolen black SUV', () => {
    const { cops } = police();
    cops.add(4, still());
    cops.floor = 4;
    const far = { x: at.x, z: at.z, a: 0, speed: 0, home: true };
    for (let t = 0; t < 40; t += DT) cops.update(DT, far);
    expect(cops.heat).toBe(4);
    cops.floor = 0;
    for (let t = 0; t < 60; t += DT) cops.update(DT, far);
    expect(cops.heat).toBe(0);
  });
});
