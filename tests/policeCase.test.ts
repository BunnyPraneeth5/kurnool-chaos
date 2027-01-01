import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CALL_S, FAR_M, HOLD_OUT_S, PoliceCase, REACT_S, STAR_GAP_S, starsAfter, type CaseEvent } from '../src/ai/policeCase';
import { Life } from '../src/ai/life';
import { civicGuards } from '../src/civic/vehicles';
import { CollisionWorld } from '../src/map/collision';
import type { MapData } from '../src/map/types';
import { loadRealMapWithTerrain } from './realMap';

// No page here: the sounds and the light bars need one.
vi.mock('../src/audio/sound', () => ({ sound: { cue: () => {} } }));
vi.mock('../src/modes/visuals', () => ({ setPoliceLook: () => {}, flashLightBars: () => {} }));

const here = { x: 0, z: 0 };
const DT = 0.1;
/** Run a case for `s` seconds; every event with the time it came. */
function run(c: PoliceCase, s: number, heat: number, me = here, chased = false): { e: CaseEvent; at: number }[] {
  const out: { e: CaseEvent; at: number }[] = [];
  for (let t = DT; t <= s + 1e-6; t += DT) {
    const e = c.update(DT, heat, chased, me);
    if (e) out.push({ e, at: t });
  }
  return out;
}

describe('Police stars need a witness and a call (Bunny, 2026-12-31)', () => {
  it('a call takes about 10 seconds, then one star', () => {
    const c = new PoliceCase();
    c.ring(7, 'hit', 0, 0);
    const got = run(c, 15, 0);
    expect(got).toHaveLength(1);
    expect(got[0].e).toEqual({ k: 'star', to: 1 });
    expect(got[0].at).toBeCloseTo(CALL_S, 0);
  });

  it('gone when the call ends: they only search the place', () => {
    const c = new PoliceCase();
    c.ring(7, 'hit', 5, 6);
    expect(run(c, 12, 0, { x: FAR_M + 20, z: 0 }).map((g) => g.e)).toEqual([{ k: 'search', x: 5, z: 6 }]);
  });

  it('stopping the caller cuts the call', () => {
    const c = new PoliceCase();
    c.ring(7, 'hit', 0, 0);
    run(c, 5, 0);
    expect(c.cut()).toEqual({ k: 'cut' });
    expect(run(c, 20, 0)).toEqual([]);
  });

  it('police who see it react after a moment, once, and drop the call', () => {
    const c = new PoliceCase();
    c.ring(7, 'hit', 0, 0);
    expect(c.spotted('hit', 0)).toBe(true);
    expect(c.spotted('hit', 0)).toBe(false);
    const got = run(c, 20, 0);
    expect(got.map((g) => g.e)).toEqual([{ k: 'star', to: 1 }]);
    expect(got[0].at).toBeCloseTo(REACT_S, 0);
    // The next one waits for the gap.
    c.spotted('officer', 1);
    c.clear();
    c.spotted('officer', 0);
    run(c, REACT_S + DT, 0);
    c.spotted('officer', 1);
    expect(run(c, 10, 1)[0].at).toBeGreaterThan(STAR_GAP_S - 0.5);
  });

  it('goes up one star at a time, and the last ones are earned', () => {
    expect([0, 1, 2, 3, 4].map((h) => starsAfter('hit', h))).toEqual([1, 2, 2, 3, 4]);
    expect([0, 1, 2, 3, 4].map((h) => starsAfter('officer', h))).toEqual([1, 2, 2, 3, 5]);
    expect([0, 1, 2, 3, 4].map((h) => starsAfter('shootPolice', h))).toEqual([1, 2, 3, 3, 5]);
    expect([0, 1, 2, 3, 4, 5].map((h) => starsAfter('wreckPolice', h))).toEqual([1, 2, 3, 4, 5, 5]);
  });

  it('being chased long enough at 3 stars brings the fourth; hiding does not', () => {
    const c = new PoliceCase();
    expect(run(c, 60, 3, here, false)).toEqual([]);
    const got = run(c, HOLD_OUT_S + 1, 3, here, true);
    expect(got.map((g) => g.e)).toEqual([{ k: 'star', to: 4 }]);
  });
});

describe('Police case in the city', () => {
  let realMap: MapData;
  beforeAll(async () => {
    realMap = await loadRealMapWithTerrain();
  }, 60000);
  // The real roads with nothing solid on them; people are put where each test needs them.
  const flat = { heightAt: () => 0, collide: (x: number, z: number) => ({ x, z, hit: false }), standingItems: () => [], solid: () => false } as unknown as CollisionWorld;
  const make = (): { life: Life; at: { x: number; z: number } } => {
    const life = new Life(realMap, new THREE.Scene(), flat, 0, 0);
    // Away from the traffic policemen.
    const e = realMap.graph.edges.find((q) => {
      const p = realMap.roads[q.road].pts[q.i0];
      return q.len > 40 && !life.junctions.near(p[0], p[1], 200).length;
    })!;
    const [x, z] = realMap.roads[e.road].pts[e.i0];
    return { life, at: { x, z } };
  };
  const put = (life: Life, id: number, x: number, z: number) => {
    life.peds.count = 40;
    return life.peds.adopt({ id, x, z, y: 0, a: 0, shirt: 0, down: false, run: false })!;
  };

  it('nobody saw it: no call, no star', () => {
    const { life, at } = make();
    const victim = put(life, 1, at.x + 2, at.z);
    victim.down = 3;
    put(life, 2, at.x + 80, at.z); // too far
    life.crime('hit', at, victim);
    expect(life.law.call).toBeNull();
    expect(life.news).toEqual([]);
  });

  it('the nearest person who saw it rings; knocked down, the next witness rings', () => {
    const { life, at } = make();
    const near = put(life, 1, at.x + 10, at.z), far = put(life, 2, at.x + 30, at.z);
    life.crime('hit', at);
    expect(life.law.call?.id).toBe(near.nid);
    expect(near.calling).toBe(true);
    expect(life.cops.heat).toBe(0);
    life.peds.knock(near, at.x, at.z);
    life.crime('hit', at, near);
    expect(life.news).toEqual(['ringing', 'cut', 'ringing']);
    expect(life.law.call?.id).toBe(far.nid);
    expect(near.calling).toBe(false);
  });

  it('a cop who sees it needs no call; in a game round nothing happens', () => {
    const { life, at } = make();
    put(life, 1, at.x + 10, at.z);
    life.moreEyes = () => [{ x: at.x + 20, z: at.z }];
    life.crime('steal', at);
    expect(life.news).toEqual(['shout']);
    expect(life.law.call).toBeNull();
    life.forget();
    life.news.length = 0;
    life.calm = true;
    life.crime('wreckPolice', at);
    expect(life.news).toEqual([]);
  });

  it('the Collector’s car is missed even if nobody saw it; the constable at gate F sees what happens there', () => {
    const { life, at } = make();
    life.crime('steal', at);
    expect(life.news).toEqual([]);
    life.crime('steal', at, null, true);
    expect(life.news).toEqual(['shout']);
    const other = make().life, [gate] = civicGuards(realMap);
    other.crime('steal', { x: gate.x + 8, z: gate.z });
    expect(other.news).toEqual(['shout']);
  });

  it('the traffic policeman at Raj Vihar sees a crime near his stand', () => {
    const life = new Life(realMap, new THREE.Scene(), new CollisionWorld(realMap), 0, 0);
    const stands = life.junctions.list.filter((j) => j.police);
    expect(stands.length).toBeGreaterThan(0);
    for (const j of stands) {
      let seen = 0;
      for (let k = 0; k < 16; k++) {
        life.forget();
        life.news.length = 0;
        life.crime('hit', { x: j.x + Math.sin((k / 8) * Math.PI) * 15, z: j.z + Math.cos((k / 8) * Math.PI) * 15 });
        if (life.news.includes('shout')) seen++;
      }
      expect(seen).toBeGreaterThan(8);
    }
  }, 30000); // building the whole city's walls takes a few seconds

  it('a search finds you only near the place', () => {
    const { life, at } = make();
    const away = { x: at.x + 600, z: at.z, a: 0, speed: 0 };
    life.cops.search(at.x, at.z);
    let ev = null;
    for (let t = 0; t < 60 && !ev; t += 1 / 20) ev = life.cops.update(1 / 20, away);
    expect(ev).toBe('gaveup');
    expect(life.cops.cops).toHaveLength(0);
    life.cops.search(at.x, at.z);
    ev = null;
    for (let t = 0; t < 60 && !ev; t += 1 / 20) ev = life.cops.update(1 / 20, { ...at, a: 0, speed: 0 });
    expect(ev).toBe('spotted');
    life.cops.add(1, at);
    expect(life.cops.heat).toBe(1);
    expect(life.cops.searching).toBe(0);
    expect(life.cops.cops[0].type).toBe('bike');
    expect(life.cops.cops[0].hold).toBe(false);
  });
});
