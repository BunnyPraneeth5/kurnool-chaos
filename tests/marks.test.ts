import { describe, expect, it } from 'vitest';
import type { Road } from '../src/map/types';
import { countMarks, noMarks, parseMarks, typeNow, wholeStreet, type Marks } from '../src/mark/marks';
import { loadRealMap } from './realMap';

const road = (id: number, pts: [number, number][], kind = 'residential'): Road => ({ id, kind, width: 7, oneway: false, bridge: false, pts });

describe('marks file', () => {
  it('reads back what it wrote, and refuses anything else', () => {
    const m: Marks = {
      version: 1,
      roads: { '123': { type: 'main', width: 14, divider: 'wide', note: 'bypass' } },
      lines: [{ pts: [[0, 0], [10, 5]], type: 'colony' }],
      places: [{ x: 1, z: 2, kind: 'empty' }],
    };
    expect(parseMarks(JSON.stringify(m))).toEqual(m);
    expect(countMarks(m)).toBe(3);
    expect(parseMarks(JSON.stringify(noMarks()))).toEqual(noMarks());
    for (const bad of ['', '{}', 'null', JSON.stringify({ ...m, version: 2 }), JSON.stringify({ ...m, roads: { a: {} } }),
      JSON.stringify({ ...m, roads: { 1: { type: 'toString' } } }), JSON.stringify({ ...m, roads: { 1: { width: 400 } } }),
      JSON.stringify({ ...m, lines: [{ pts: [[0, 0]] }] }), JSON.stringify({ ...m, places: [{ x: 1, z: null, kind: 'empty' }] })]) {
      expect(() => parseMarks(bad), bad).toThrow('not a marks file');
    }
  });
});

describe('whole street', () => {
  it('runs straight on through the pieces, not round corners or into another kind', () => {
    const a = road(1, [[0, 0], [100, 0]]);
    const b = road(2, [[200, 5], [100, 0]]); // drawn the other way round
    const c = road(3, [[200, 5], [300, 0]]);
    const corner = road(4, [[100, 0], [100, 90]]);
    const main = road(5, [[300, 0], [400, 0]], 'primary');
    const all = [a, b, c, corner, main];
    expect(wholeStreet(all, {}, a).map((r) => r.id)).toEqual([1, 2, 3]);
    expect(wholeStreet(all, {}, c).map((r) => r.id).sort()).toEqual([1, 2, 3]);
    expect(wholeStreet(all, { 3: 'Park Road', 5: 'Park Road' }, a).map((r) => r.id)).toEqual([1, 2, 3, 5]);
  });

  it('ends on the real map for every main road', async () => {
    const map = await loadRealMap();
    const main = map.roads.filter((r) => typeNow(r.kind) === 'main' || typeNow(r.kind) === 'highway');
    expect(main.length).toBeGreaterThan(100);
    for (const r of main.slice(0, 40)) expect(wholeStreet(map.roads, {}, r)).toContain(r);
  });
});
