import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadGraph } from '../src/ai/graph';
import { NAV_LINES, PalaceNav } from '../src/map/palaceNav';
import type { MapData } from '../src/map/types';
import { BACK_GATE, F0, F1, palaceAt, palacePlanAt, yardY } from '../src/map/palace';
import { BOSS, BOSS_HP, GUARD_BACK_S, GUARD_HP, Gang, MAX_WITH_BOSS, WON_S, type Foe, type GangEvent } from '../src/combat/gang';
import { packWorld, parseWorld, type WireGang } from '../src/net/worldWire';

// The boss's guards (task A.7a part 2) on the real map.
let map: MapData, world: CollisionWorld, nav: PalaceNav, graph: RoadGraph;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  nav = new PalaceNav(map);
  graph = new RoadGraph(map);
}, 60000);

describe('ways through the palace', () => {
  it('a guard can walk every line, both ways', () => {
    const bad: string[] = [];
    for (const line of NAV_LINES) for (let k = 1; k < line.length; k++) for (const [from, to] of [[line[k - 1], line[k]], [line[k], line[k - 1]]] as const) {
      const p = nav.at(from), q = nav.at(to), n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.1);
      let y = world.heightAt(p.x, p.z, p.y, true);
      for (let i = 0; i <= n; i++) {
        const x = p.x + ((q.x - p.x) * i) / n, z = p.z + ((q.z - p.z) * i) / n, h = world.heightAt(x, z, y, true);
        const hit = world.collide(x, z, 0.5, h + 0.3).hit;
        if (hit || h > y + 0.75) {
          bad.push(`${from} to ${to}: ${hit ? 'stopped' : 'a step too high'} after ${((Math.hypot(q.x - p.x, q.z - p.z) * i) / n).toFixed(1)} m`);
          break;
        }
        y = h;
      }
    }
    expect(bad).toEqual([]);
  });

  it('there is a way from every point to every other', () => {
    for (let i = 0; i < nav.points.length; i++) for (let j = 0; j < nav.points.length; j++) {
      let at = i, steps = 0;
      while (at !== j && steps++ < 60) at = nav.step(at, j);
      expect(at, `${nav.names[i]} to ${nav.names[j]}`).toBe(j);
    }
  });
});

/** A room without a screen: the gang only adds figures to it and takes them away. */
const scene = { add() {}, remove() {} } as never;
const DT = 1 / 30;
let seed = 1;
const dice = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const newGang = (): Gang => {
  seed = 7;
  return new Gang(scene, world, map, graph, dice);
};
/** Somebody at a point of the plan (a, b) on a floor. */
const foeAt = (a: number, b: number, up = 0, over: Partial<Foe> = {}): Foe => {
  const [x, z] = palaceAt(map, a, b);
  return { id: '', x, z, y: world.heightAt(x, z, yardY(map) + up, true), crouched: false, rolling: false, driving: false, loud: false, ...over };
};
/** Run them for `s` seconds with these people about; everything they did. */
const run = (g: Gang, s: number, foes: Foe[], each: (t: number) => void = () => {}): GangEvent[] => {
  const out: GangEvent[] = [];
  for (let t = 0; t < s; t += DT) {
    g.decide(DT, foes.length ? g.away(foes[0].x, foes[0].z) : 0, false, 0);
    out.push(...g.update(DT, foes));
    each(t);
  }
  return out;
};
const fighting = (g: Gang): number => g.list.filter((q) => q.mood === 'fight').length;

describe('the guards', () => {
  it('are there only while someone is near', () => {
    const g = newGang();
    g.decide(DT, 200, false, 0);
    expect(g.mode).toBe('off');
    g.decide(DT, 100, false, 0);
    expect(g.mode).toBe('run');
    expect(g.list.length).toBe(13);
    g.decide(DT, 150, false, 0);
    expect(g.mode).toBe('run');
    g.decide(DT, 180, false, 0);
    expect(g.mode).toBe('off');
  });

  it('patrol for two minutes without getting stuck, leaving their floor or raising an alarm', () => {
    const g = newGang();
    const far = foeAt(0, 100);
    const bad = new Set<string>();
    const patrols = g.list.filter((q) => [2, 3, 4, 7, 10].includes(q.id));
    const gone = new Map(patrols.map((q) => [q.id, 0]));
    const was = new Map(patrols.map((q) => [q.id, { x: q.fig.x, z: q.fig.z }]));
    const floors = g.list.map((q) => g.level(q.fig.y));
    run(g, 120, [far], () => {
      for (const q of g.list) {
        if (world.collide(q.fig.x, q.fig.z, 0.4, q.fig.y + 0.3).hit) bad.add(`${q.id} in a wall`);
        if (q.id !== 2 && q.id !== 3 && g.level(q.fig.y) !== floors[q.id]) bad.add(`${q.id} left his floor`);
      }
      for (const q of patrols) {
        const p = was.get(q.id)!;
        gone.set(q.id, gone.get(q.id)! + Math.hypot(q.fig.x - p.x, q.fig.z - p.z));
        was.set(q.id, { x: q.fig.x, z: q.fig.z });
      }
    });
    expect([...bad]).toEqual([]);
    expect(g.alarmed).toBe(false);
    for (const [id, m] of gone) expect(m, `guard ${id} walked`).toBeGreaterThan(25);
  }, 60000);

  it('the front gate is loud: walking up to it raises the alarm and they shoot', () => {
    const g = newGang();
    const ev = run(g, 8, [foeAt(0, 30)]);
    expect(ev.some((e) => e.k === 'seen')).toBe(true);
    expect(ev.some((e) => e.k === 'shot')).toBe(true);
  }, 60000);

  it('the back gate is quiet: crouching inside it, nobody notices', () => {
    const g = newGang();
    const ev = run(g, 25, [foeAt(-24.5, -15, 0, { crouched: true })]);
    expect(ev).toEqual([]);
    expect(g.alarmed).toBe(false);
  }, 60000);

  it('see nobody through walls and floors', () => {
    const g = newGang();
    const y = yardY(map);
    const at = (a: number, b: number, up: number): { x: number; y: number; z: number } => {
      const [x, z] = palaceAt(map, a, b);
      return { x, y: y + up + 1.3, z };
    };
    expect(g.open(at(0, 1.8, F0), at(0, 1, F1))).toBe(false); // hall and the boss's room over it
    expect(g.open(at(-10, -3.6, F0), at(0, -3.8, F0))).toBe(false); // kitchen wall
    expect(g.open(at(0, 13, 0), at(0, 1.8, F0))).toBe(true); // in at the front door
    expect(g.open(at(2, -13.8, F0), at(2.2, -3.8, F0))).toBe(true); // durbar hall, past the fountain, to the courtyard's front
  });

  it('come from the yard up the stairs to someone in the boss room, and only two help him at a time', () => {
    const g = newGang();
    const me = foeAt(2.4, 2.9, F1); // in front of him
    run(g, 1.5, [me]);
    expect(g.bossFight).toBe(true);
    const all = g as unknown as { turnOn(o: unknown, id: string): void };
    for (const q of g.list) all.turnOn(q, '');
    let most = 0;
    let t0 = 0;
    let near = 0;
    run(g, 45, [me], (t) => {
      if (!g.bossFight) t0 = t;
      if (t - t0 < 1) return; // who holds is worked out every half second
      const act = g.list.filter((q) => !q.boss && q.mood === 'fight');
      most = Math.max(most, act.filter((q) => !q.holds).length);
      near = Math.max(near, act.filter((q) => g.level(q.fig.y) === 2 && Math.hypot(q.fig.x - me.x, q.fig.z - me.z) < 14).length);
    });
    expect(most).toBe(MAX_WITH_BOSS);
    expect(near).toBeGreaterThanOrEqual(2);
  }, 60000);

  it('from the yard, one can walk to any floor point', () => {
    const g = newGang();
    run(g, 0.1, [foeAt(0, 100)]);
    const q = g.list[2];
    const go = g as unknown as { goTo(o: unknown, x: number, y: number, z: number, s: number, dt: number): boolean };
    const missed: string[] = [];
    for (const name of ['boss', 'lane', 'balcony', 'throne', 'cash', 'gate', 'roof', 'guard', 'kitchen', 'bed', 'courtL', 'ramp'] as const) {
      const p = g.nav.at(name);
      let there = false;
      for (let t = 0; t < 40 && !there; t += DT) there = go.goTo(q, p.x, p.y, p.z, 5.4, DT);
      if (!there) missed.push(`${name}: stopped at ${palacePlanAt(map, q.fig.x, q.fig.z).map((n) => n.toFixed(1))}, floor ${g.level(q.fig.y)}`);
    }
    expect(missed).toEqual([]);
  }, 60000);

  it('go back to their posts when they lose you', () => {
    const g = newGang();
    run(g, 6, [foeAt(0, 14)]);
    expect(fighting(g)).toBeGreaterThan(1);
    run(g, 60, []);
    expect(fighting(g)).toBe(0);
    expect(g.alarmed).toBe(false);
    for (const q of g.list) expect(q.mood).toBe('post');
  }, 60000);

  it('one goes down after 42 damage and is back three minutes later, not before', () => {
    const g = newGang();
    run(g, 0.1, [foeAt(0, 100)]);
    expect(g.hit(5, 24, null, 0)).toBe(false);
    expect(g.hit(5, 24, null, 0)).toBe(true);
    expect(g.hit(5, 24, null, 0)).toBe(false); // already down
    const away = (s: number): void => {
      g.decide(DT, 500, false, 0);
      g.decide(s, 500, false, 0);
      g.decide(DT, 100, false, 0);
    };
    away(60);
    expect(g.list[5].down).toBe(true);
    away(GUARD_BACK_S);
    expect(g.list[5].down).toBe(false);
    expect(g.list[5].hp).toBe(GUARD_HP);
  });
});

describe('Sultan Bhai', () => {
  const fightHim = (g: Gang, me: Foe, damage: number, every: number, s: number): GangEvent[] => {
    let cd = every;
    return run(g, s, [me], () => {
      cd -= DT;
      if (cd > 0 || !g.boss.up) return;
      cd = every;
      g.hit(BOSS, damage, me, 3);
    });
  };

  it('stays in his room and does not join a fight downstairs', () => {
    const g = newGang();
    run(g, 20, [foeAt(0, 3, F0)]);
    expect(g.boss.mood).toBe('post');
    expect(g.level(g.boss.fig.y)).toBe(2);
  }, 60000);

  it('fights in three stages, gets one guard back when all are down, and runs at zero health', () => {
    const g = newGang();
    const me = foeAt(6.9, 1.5, F1);
    run(g, 0.1, [foeAt(0, 100)]);
    for (const q of g.list) if (!q.boss) g.hit(q.id, 99, null, 0);
    let back = 0;
    const seen = new Set<string>();
    let cd = 1;
    const ev = run(g, 60, [me], () => {
      seen.add(g.boss.fig.acts().weapon);
      back = Math.max(back, g.list.filter((q) => !q.boss && q.up).length);
      cd -= DT;
      if (cd > 0 || !g.boss.up) return;
      cd = 1;
      g.hit(BOSS, 18, me, 3);
    });
    expect(ev.filter((e) => e.k === 'say').length).toBe(4); // the last one as he runs for his SUV
    expect(back).toBe(1);
    expect([...seen].sort()).toEqual(['lathi', 'shotgun']);
    expect(ev.some((e) => e.k === 'shot' && e.boss)).toBe(true);
    expect(ev.some((e) => e.k === 'swing' && e.damage === 10)).toBe(true);
    expect(ev.some((e) => e.k === 'flee')).toBe(true);
    expect(g.beaten).toBe(false);
    expect(g.bossFight).toBe(false);
  }, 60000);

  it('when he drives off the guards run out of the gate, and the palace is full again later', () => {
    const g = newGang();
    const me = foeAt(6.9, 1.5, F1);
    run(g, 0.1, [me]);
    g.hit(BOSS, 9999, me, 0);
    run(g, 10, [me]);
    expect(g.chase).toBe(true);
    g.hitSuv(999);
    expect(g.beaten).toBe(true);
    // Whoever is with the wreck keeps the gang going till they have run off.
    for (let t = 0; t < 40; t += DT) g.update(DT, []);
    expect(g.list.filter((q) => !q.boss && q.mood !== 'gone').map((q) => q.id)).toEqual([]);
    const away = (s: number): void => {
      g.decide(DT, 500, false, 0);
      g.decide(s, 500, false, 0);
      g.decide(DT, 100, false, 0);
    };
    away(30);
    expect(g.list.some((q) => q.up)).toBe(false);
    away(WON_S);
    expect(g.list.every((q) => q.up)).toBe(true);
    expect(g.boss.hp).toBe(BOSS_HP);
  }, 60000);

  it('miss someone who creeps in the back way at the right moment, and spot someone who walks in', () => {
    const { b, end } = BACK_GATE;
    const way = [[-end - 0.4, b, 0], [-19, b, 0], [-19, -20.7, 0], [-6.4, -20.7, 0], [-6.4, -17.5, F0], [-6.4, -14.8, F0], [-11.5, -14.4, F0], [-11.5, -11, F0], [-9.2, -7, F0], [-11.5, -3.2, F0], [-11.5, -0.4, F0]];
    const goIn = (speed: number, wait: number): boolean => {
      const g = newGang(), crouched = speed <= 2;
      let k = 1, [a, bb] = way[0];
      run(g, wait, [foeAt(a, bb, 0, { crouched })]);
      while (k < way.length && !fighting(g)) {
        const [ta, tb, up] = way[k], d = Math.hypot(ta - a, tb - bb), m = Math.min(1, (speed * DT) / d);
        a += (ta - a) * m;
        bb += (tb - bb) * m;
        if (m === 1) k++;
        run(g, DT / 2, [foeAt(a, bb, up, { crouched })]);
      }
      return !fighting(g);
    };
    expect(goIn(2, 28)).toBe(true);
    expect(goIn(2, 4)).toBe(false); // the man in the lane comes your way
    for (const wait of [0, 12, 28]) expect(goIn(4, wait), `walking after ${wait} s`).toBe(false);
  }, 60000);

  it('nobody hits someone who is rolling or lying on the floor', () => {
    const g = newGang();
    const ev = run(g, 12, [foeAt(2.4, 2.9, F1, { rolling: true })]);
    expect(g.bossFight).toBe(true);
    expect(ev.some((e) => e.k === 'shot' || e.k === 'swing')).toBe(false);
  }, 60000);

  it('does not wait on the balcony when a wall is between you: he keeps coming back in', () => {
    const g = newGang(), me = foeAt(7.08, 4.25, F1);
    run(g, 0.1, [foeAt(0, 100)]);
    for (const q of g.list) if (!q.boss) g.hit(q.id, 99, null, 0);
    run(g, 3, [foeAt(2.4, 2.9, F1)]);
    g.hit(BOSS, BOSS_HP * 0.8, me, 3);
    let quiet = 0, longest = 0;
    run(g, 40, [me], () => {
      quiet += DT;
      if (g.boss.sees) quiet = 0;
      longest = Math.max(longest, quiet);
    });
    expect(longest).toBeLessThan(5);
  }, 60000);

  it('gets his health back when you leave him alone', () => {
    const g = newGang();
    fightHim(g, foeAt(6.9, 1.5, F1), 18, 1, 6);
    const hurt = g.boss.hp;
    expect(hurt).toBeLessThan(BOSS_HP);
    run(g, 40, []);
    expect(g.boss.hp).toBeGreaterThan(hurt);
  }, 60000);
});

describe('the gang in a room', () => {
  const send = (g: Gang): WireGang => parseWorld(JSON.parse(JSON.stringify(packWorld({ gang: g.wire()! })))).gang!;

  it('comes through the message the same', () => {
    const g = newGang();
    run(g, 2, [foeAt(0, 30)]);
    g.hit(3, 99, null, 0);
    const w = send(g);
    expect(w.rows.length).toBe(13);
    expect(w.rows[3]).toMatchObject({ id: 3, down: true, hp: 0, gun: true });
    expect(w.rows[12]).toMatchObject({ id: 12, down: false, hp: BOSS_HP });
    expect(w.rows[2].x).toBeCloseTo(g.list[2].fig.x, 0);
    expect(JSON.stringify(packWorld({ gang: g.wire()! })).length).toBeLessThan(700);
    const rep = parseWorld(JSON.parse(JSON.stringify(packWorld({ rep: [{ k: 'guard', id: 12, n: 18, x: 3650.2, z: -2996.4, f: 3 }] })))).rep;
    expect(rep).toEqual([{ k: 'guard', id: 12, n: 18, x: 3650.2, z: -2996.4, f: 3 }]);
    expect(parseWorld({ gs: [1, 5], wg: [[13, 0, 0, 0, 0, 0, 10, 0], [1, 2]] }).gang).toBeUndefined();
  });

  it('a friend watches, sees who is down, and carries on when the first phone goes', () => {
    const a = newGang(), b = newGang();
    run(a, 3, [foeAt(0, 100)]);
    a.hit(5, 99, null, 0);
    b.receive('a', send(a), 1000, 1000, true, true);
    expect(b.mode).toBe('watch');
    expect(b.wire()).toBeNull();
    expect(b.list[5].down).toBe(true);
    // Our hit is counted here until their phone answers.
    expect(b.hit(6, 30, null, 0)).toBe(false);
    expect(b.hit(6, 30, null, 0)).toBe(true);
    b.decide(DT, 50, true, 2000);
    expect(b.mode).toBe('watch');
    b.decide(DT, 50, true, 5000); // quiet for too long
    expect(b.mode).toBe('run');
    expect(b.list[5].down).toBe(true);
  });

  it('carries on after a reload as the room remembered them, beaten or not', () => {
    const a = newGang(), b = newGang();
    run(a, 3, [foeAt(0, 100)]);
    a.hit(5, 99, null, 0);
    a.boss.hp = 70;
    b.carryOn(send(a), -1);
    b.decide(DT, 50, false, 1000);
    expect([b.mode, b.list[5].down, b.boss.hp]).toEqual(['run', true, 70]);
    expect(b.list[2].fig.x).toBeCloseTo(a.list[2].fig.x, 0);
    const c = newGang();
    c.carryOn(null, 30);
    run(c, 3, [foeAt(0, 30)]);
    expect([c.beaten, c.boss.mood]).toEqual([true, 'gone']);
    expect(c.beatenFor).toBeGreaterThanOrEqual(30);
  });

  it('two phones that both started agree on one', () => {
    const a = newGang(), b = newGang();
    run(a, 10, [foeAt(0, 100)]);
    run(b, 1, [foeAt(0, 100)]);
    a.receive('b', send(b), 1000, 1000, false, true);
    b.receive('a', send(a), 1000, 1000, true, true);
    expect([a.mode, b.mode]).toEqual(['run', 'watch']);
    // The same age: the one who joined the room first.
    const c = newGang(), d = newGang();
    run(c, 1, [foeAt(0, 100)]);
    run(d, 1, [foeAt(0, 100)]);
    const wc = send(c), wd = send(d);
    c.receive('d', wd, 1000, 1000, false, true);
    d.receive('c', wc, 1000, 1000, true, true);
    expect([c.mode, d.mode]).toEqual(['run', 'watch']);
  });

  it('a shot from a watched guard lands only on the one he faces, with nothing in between', () => {
    const g = newGang();
    const from = g.nav.at('front'), me = foeAt(0, 20);
    const a = Math.atan2(me.x - from.x, me.z - from.z);
    const shot = (h: number): GangEvent => ({ k: 'shot', from: { x: from.x, y: from.y + 1.35, z: from.z }, a: h, foe: '?', hit: false, damage: 5, boss: false });
    const n = (e: GangEvent, who: Foe): number => Array.from({ length: 200 }, () => g.landsOnUs(e, who)).filter(Boolean).length;
    expect(n(shot(a), me)).toBeGreaterThan(50);
    expect(n(shot(a + 1), me)).toBe(0);
    expect(n(shot(a), { ...me, rolling: true })).toBe(0);
    expect(n(shot(Math.atan2(foeAt(-10, -7).x - from.x, foeAt(-10, -7).z - from.z)), foeAt(-10, -7, F0))).toBe(0); // the kitchen's walls
  });
});
