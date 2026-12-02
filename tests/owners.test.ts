import { describe, expect, it } from 'vitest';
import {
  HANDOVER_MARGIN_M, IdSource, anyFriendNear, bubbles, copOwner, keeper, nearest, ownerFor, planOwned, shouldAdopt, spawnRoom, type Member,
} from '../src/net/owners';

const m = (id: string, joinedAt: number, x: number, z = 0): Member => ({ id, joinedAt, x, z });

describe('who runs what (task S.2)', () => {
  it('the nearest player runs a thing', () => {
    const list = [m('a', 1, 0), m('b', 2, 100), m('c', 3, 500)];
    expect(nearest(list, 90, 0)?.id).toBe('b');
    expect(ownerFor(list, 480, 0, null)).toBe('c');
    expect(ownerFor([], 0, 0, null)).toBeNull();
  });

  it('the earlier joiner wins ties, whatever the list order', () => {
    const a = m('a', 10, -50), b = m('b', 5, 50);
    expect(nearest([a, b], 0, 0)?.id).toBe('b');
    expect(nearest([b, a], 0, 0)?.id).toBe('b');
    // Same join time: the smaller id, so every phone picks the same one.
    expect(nearest([m('y', 1, -5), m('x', 1, 5)], 0, 0)?.id).toBe('x');
    expect(keeper(m('a', 10, 0), m('b', 5, 0))).toBe('b');
    expect(keeper(m('b', 5, 0), m('a', 10, 0))).toBe('b');
  });

  it('hands over only when someone else is clearly nearer', () => {
    const list = [m('a', 1, 0), m('b', 2, 200)];
    // b is nearer to x = 110, but by less than the margin: a keeps it.
    expect(ownerFor(list, 110, 0, 'a')).toBe('a');
    expect(ownerFor(list, 100 + HANDOVER_MARGIN_M / 2 + 1, 0, 'a')).toBe('b');
    // And b keeps it on the way back too (no flipping).
    expect(ownerFor(list, 90, 0, 'b')).toBe('b');
    expect(planOwned(list, 'a', 180, 0, 360)).toEqual({ k: 'hand', to: 'b' });
    expect(planOwned(list, 'a', 30, 0, 360)).toEqual({ k: 'keep' });
  });

  it('someone leaving: the nearest player left takes their things', () => {
    const before = [m('a', 1, 0), m('b', 2, 300), m('c', 3, 1000)];
    const after = before.filter((p) => p.id !== 'b');
    // b's car at 350 m: c is nearer than a? a is 350 away, c 650: a takes it.
    expect(shouldAdopt(after, 'a', 350, 0, 'b', null)).toBe(true);
    expect(shouldAdopt(after, 'c', 350, 0, 'b', null)).toBe(false);
    // While b is still here, nobody adopts unless b offers it.
    expect(shouldAdopt(before, 'a', 350, 0, 'b', null)).toBe(false);
    expect(shouldAdopt(before, 'a', 350, 0, 'b', 'a')).toBe(true);
  });

  it('the host leaving changes nothing special: their things go to the nearest, the chased keep their cops', () => {
    const host = m('h', 1, 0), b = m('b', 2, 120), c = m('c', 3, -400);
    const after = [b, c];
    expect(ownerFor(after, 20, 0, 'h')).toBe('b');
    expect(ownerFor(after, -250, 0, 'h')).toBe('c');
    expect(shouldAdopt(after, 'b', 20, 0, host.id, null)).toBe(true);
    expect(copOwner('b')).toBe('b');
  });

  it('removes things outside every bubble, not just ours', () => {
    const list = [m('a', 1, 0), m('b', 2, 600)];
    expect(planOwned(list, 'a', 380, 0, 360)).toEqual({ k: 'hand', to: 'b' });
    expect(planOwned(list, 'a', -380, 0, 360)).toEqual({ k: 'remove' });
  });

  it('two bubbles meeting become one group, and nobody spawns while it is full', () => {
    const far = [m('a', 1, 0), m('b', 2, 1000)];
    expect(bubbles(far)).toHaveLength(2);
    const close = [m('a', 1, 0), m('b', 2, 500), m('c', 3, 1050)];
    const g = bubbles(close);
    expect(g).toHaveLength(1); // a-b and b-c chain together
    expect(g[0].map((p) => p.id)).toEqual(['a', 'b', 'c']);
    // Each phone wants 20 around it; with both crowds in range there are 40: no spawning.
    expect(spawnRoom(20, 40)).toBe(0);
    expect(spawnRoom(20, 15)).toBe(5);
    // A car halfway between them stays with whoever ran it.
    const pair = [m('a', 1, 0), m('b', 2, 500)];
    expect(ownerFor(pair, 250, 0, 'a')).toBe('a');
    expect(ownerFor(pair, 250, 0, 'b')).toBe('b');
  });

  it('sends the world only with a friend within range', () => {
    expect(anyFriendNear([m('a', 1, 0), m('b', 2, 400)], 'a')).toBe(true);
    expect(anyFriendNear([m('a', 1, 0), m('b', 2, 900)], 'a')).toBe(false);
    expect(anyFriendNear([m('a', 1, 0)], 'a')).toBe(false);
  });

  it('ids stay unique per slot and survive a wrap', () => {
    const a = new IdSource(0, () => 0.999999);
    const b = new IdSource(5, () => 0.999999);
    const ia = [a.next(), a.next(), a.next()];
    expect(new Set(ia).size).toBe(3);
    expect(ia.every((i) => i < 0x100000)).toBe(true);
    expect(b.next()).toBeGreaterThanOrEqual(5 * 0x100000);
  });
});
