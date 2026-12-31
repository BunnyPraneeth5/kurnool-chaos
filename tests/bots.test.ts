import { beforeAll, describe, expect, it } from 'vitest';
import { RoadGraph } from '../src/ai/graph';
import { Bots, type BotEvent, type BotView, type Rival } from '../src/combat/bots';
import { MAX_HP } from '../src/combat/health';
import { CollisionWorld } from '../src/map/collision';
import { LEVELS, botId } from '../src/modes/fight';
import { fightCity } from '../src/modes/fightPlaces';
import { MAX_BOTS, packBots, parseBots } from '../src/net/botWire';
import { makeRng } from '../src/util/rng';
import { loadRealMapWithTerrain } from './realMap';

// The bots of Brawl and Team Deathmatch on the real map, and their rows on the wire.
let world: CollisionWorld, graph: RoadGraph, city: ReturnType<typeof fightCity>;
beforeAll(async () => {
  const map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  graph = new RoadGraph(map);
  city = fightCity(graph, world);
}, 60000);

const scene = { add() {}, remove() {} } as never;
const DT = 1 / 30;
const make = (n: number, seed = 5): Bots => {
  const b = new Bots(scene, world, graph, makeRng(seed)), spots = city.spots('oldcity');
  b.start(Array.from({ length: n }, (_, i) => ({ id: botId(i), name: `B${i}`, look: i })), (id) => spots[Number(id.slice(4))]);
  return b;
};
const view = (over: Partial<BotView> = {}): BotView => ({
  level: 'normal', rivals: [], weapons: [], ammoTimes: 1, enemies: (a, b) => a !== b, teams: false, comebackS: 3, safeS: 3,
  comeback: () => city.spots('oldcity')[12], cars: [], visible: () => true, ...over,
});
/** Runs them, with their hits on each other applied. */
const fight = (b: Bots, s: number, v: BotView): { outs: number; events: BotEvent[] } => {
  let outs = 0;
  const events: BotEvent[] = [];
  for (let t = 0; t < s; t += DT) for (const e of b.update(DT, v)) {
    events.push(e);
    const n = e.to.startsWith('bot:') ? Number(e.to.slice(4)) : -1;
    if (e.hit && n >= 0 && b.hit(n, e.damage, e.bot.fig, 0, e.bot.id, v.level)) outs++;
  }
  return { outs, events };
};
const player = (x: number, z: number): Rival => ({ id: 'a', x, y: world.heightAt(x, z), z, speed: 0, crouched: false, rolling: false, driving: false });

describe('bots', () => {
  it('fight each other on their own, come back in the place, and stay out of walls', () => {
    const b = make(9), v = view({ weapons: ['pistol', 'rifle'] });
    for (const x of b.list) b.arm(x, v);
    const { outs } = fight(b, 40, v);
    expect(outs).toBeGreaterThan(4);
    for (const x of b.list) expect(world.collide(x.fig.x, x.fig.z, 0.3, x.fig.y + 0.3).hit).toBe(false);
  });

  it('only use what the starter picked, and are never tougher on a harder level', () => {
    const b = make(6), v = view({ weapons: ['lathi'], level: 'brutal' });
    for (const x of b.list) b.arm(x, v);
    const { events } = fight(b, 25, v);
    expect(events.length).toBeGreaterThan(5);
    expect(new Set(events.map((e) => e.weapon)).size).toBeLessThanOrEqual(2);
    for (const e of events) expect(['bat', 'lathi']).toContain(e.weapon);
    for (const level of LEVELS) {
      const c = make(1);
      expect(c.hit(0, MAX_HP - 1, null, 0, 'a', level)).toBe(false);
      expect(c.list[0].hp).toBe(1);
    }
  });

  it('a harder level hurts a player standing still sooner', () => {
    const damage = (level: BotView['level']): number => {
      let sum = 0;
      for (let seed = 1; seed <= 6; seed++) {
        const b = make(1, seed), f = b.list[0].fig, v = view({ level, weapons: ['pistol'], rivals: [player(f.x + 6, f.z)], ammoTimes: 9 });
        b.list[0].weapon = 'pistol';
        b.list[0].ammo = 99;
        for (const e of fight(b, 12, v).events) if (e.hit) sum += e.damage;
      }
      return sum;
    };
    const [normal, high, brutal] = LEVELS.map(damage);
    expect(normal).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(normal);
    expect(brutal).toBeGreaterThan(high);
  });

  it('run out of ammo and take the bat', () => {
    const b = make(1), f = b.list[0].fig;
    b.list[0].weapon = 'pistol';
    b.list[0].ammo = 2;
    const { events } = fight(b, 15, view({ rivals: [player(f.x + 6, f.z)] }));
    expect(events.filter((e) => e.weapon === 'pistol')).toHaveLength(2);
    expect(b.list[0].weapon).toBe('bat');
  });

  it('knocked out: 3 s on the ground, then back, safe for a moment', () => {
    const b = make(1), v = view();
    expect(b.hit(0, 200, null, 6, 'a', 'normal')).toBe(true);
    expect(b.hit(0, 200, null, 6, 'a', 'normal')).toBe(false); // already down
    fight(b, 2.8, v);
    expect(Bots.down(b.list[0])).toBe(true);
    fight(b, 0.4, v);
    expect(Bots.down(b.list[0])).toBe(false);
    const home = city.spots('oldcity')[12];
    expect(Math.hypot(b.list[0].fig.x - home.x, b.list[0].fig.z - home.z)).toBeLessThan(3);
    expect(b.hit(0, 200, null, 6, 'a', 'normal')).toBe(false); // safe
  });

  it('a friend\'s phone shows them where the host has them, and carries on if the host leaves', () => {
    const host = make(4), guest = make(4, 8), v = view();
    let t = 1000;
    for (let i = 0; i < 40; i++, t += 200) {
      fight(host, 0.2, v);
      const f = parseBots(JSON.parse(JSON.stringify(packBots({ round: 1, rows: host.rows(), hits: [] }))))!;
      guest.follow(f.rows, t);
      guest.watch(0.2, t, 0);
    }
    host.list.forEach((h, i) => expect(Math.hypot(h.fig.x - guest.list[i].fig.x, h.fig.z - guest.list[i].fig.z)).toBeLessThan(2.5));
    guest.adopt();
    expect(() => fight(guest, 5, v)).not.toThrow();
  });
});

describe('bots on the wire', () => {
  const row = { n: 0, x: -123.4, z: 88.8, y: 3.1, a: 9, v: 6.6, hp: 40, out: false, acts: 5 };

  it('comes back as sent, in about 40 letters a bot', () => {
    const rows = Array.from({ length: 9 }, (_, n) => ({ ...row, n })), msg = packBots({ round: 3, rows, hits: [{ to: 'abc', d: 12, w: 'pistol', n: 2 }] });
    const f = parseBots(msg)!;
    expect(f.round).toBe(3);
    expect(f.rows).toHaveLength(9);
    expect(f.rows[4]).toMatchObject({ n: 4, x: -123.4, z: 88.8, hp: 40, out: false, acts: 5 });
    expect(Math.sin(f.rows[0].a)).toBeCloseTo(Math.sin(9), 1);
    expect(f.hits).toEqual([{ to: 'abc', d: 12, w: 'pistol', n: 2 }]);
    expect(JSON.stringify(msg).length).toBeLessThan(420);
  });

  it('drops what is not a bot: wrong types, doubles, too many, too strong', () => {
    const ok = [0, 1, 1, 1, 1, 1, 50, 0, 0];
    expect(parseBots({})).toBeNull();
    expect(parseBots({ bt: ['x'] })).toBeNull();
    expect(parseBots({ bt: [1, ok, ok, null, 'a', [1, 2], [2, 1e9, 1, 1, 1, 1, 50, 0, 0], [3, 1, 1, 1, 1, 1, 900, 0, 0], [77, 1, 1, 1, 1, 1, 50, 0, 0]] })!.rows).toHaveLength(1);
    expect(parseBots({ bt: [1, ...Array.from({ length: 40 }, (_, i) => [i, 1, 1, 1, 1, 1, 50, 0, 0])] })!.rows.length).toBeLessThanOrEqual(MAX_BOTS);
    expect(parseBots({ bt: [1], bh: [['a', 500, 1, 0], ['a', 5, 99, 0], ['a', 5, 1, 44], [7, 5, 1, 0], ['a', 5, 1, 0]] })!.hits).toHaveLength(1);
  });
});
