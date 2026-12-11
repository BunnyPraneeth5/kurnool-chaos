import { describe, expect, it } from 'vitest';
import { COW_COUNT, cowPoses, stretchEnds } from '../src/events/cows';
import { EVENT_KINDS, EVENT_MS, EVENT_PAY, EventDirector, HELD_KINDS, SOLO_ID, parseEvents } from '../src/events/events';

// Cows on Bellary Road (F.10): the same herd on every screen from the seed, staying on the
// stretch; the event starts, and the first one through the herd is paid.

const stretch: [number, number][] = Array.from({ length: 25 }, (_, i) => [i * 25, 0]); // 600 m along +x

describe('cow herd', () => {
  it('is the same on every screen for the same seed and time, and different for another seed', () => {
    const a = cowPoses(stretch, 42, 30);
    const b = cowPoses(stretch.map((p) => [...p] as [number, number]), 42, 30);
    expect(a).toHaveLength(COW_COUNT);
    expect(b).toEqual(a);
    expect(cowPoses(stretch, 7, 30)).not.toEqual(a);
  });

  it('stays on the stretch and near the road for the whole event, moving slowly', () => {
    let prev = cowPoses(stretch, 3, 0);
    for (let t = 1; t <= EVENT_MS.cows / 1000; t++) {
      const now = cowPoses(stretch, 3, t);
      now.forEach((c, i) => {
        expect(c.x).toBeGreaterThanOrEqual(24);
        expect(c.x).toBeLessThanOrEqual(576);
        expect(Math.abs(c.z)).toBeLessThanOrEqual(5.01);
        expect(Math.hypot(c.x - prev[i].x, c.z - prev[i].z)).toBeLessThan(1.5); // under 1.5 m/s
      });
      prev = now;
    }
    expect(stretchEnds(stretch)).toEqual([{ x: 0, z: 0 }, { x: 600, z: 0 }]);
    expect(cowPoses([[0, 0]], 3, 0)).toEqual([]);
  });
});

describe('cows event', () => {
  it('is in the rotation, sent by index at the end, and pays the first one through', () => {
    expect(EVENT_KINDS.at(-1)).toBe('cows');
    expect(HELD_KINDS).not.toContain('cows');
    const d = new EventDirector();
    d.players = () => [{ id: SOLO_ID, x: 0, z: 0 }];
    const paid: number[] = [];
    d.onPaid = (p) => paid.push(p.money);
    expect(d.begin(0, 'cows')).toBe(true);
    expect(d.live?.kind).toBe('cows');
    const wire = parseEvents(JSON.parse(JSON.stringify(d.pack(0))));
    expect(wire.ev?.[1]).toBe(EVENT_KINDS.indexOf('cows'));
    d.claim('got', 0, 0, 0, 10);
    d.update(20);
    expect(paid).toEqual([EVENT_PAY.cows]);
    expect(d.live?.over).toBe(true);
  });
});
