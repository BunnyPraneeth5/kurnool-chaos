import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearPickups, initPickups, pickupActive, setBodyHook, startPickup, stopPickup, updatePickups, T_HIDE } from '../src/combat/pickup';
import { parseState } from '../src/net/interp';
import { pickupEdge } from '../src/net/pickupLink';
import { NetSync } from '../src/net/sync';

describe('friend knock-out edges', () => {
  it('start on down, stop on up, nothing otherwise', () => {
    expect(pickupEdge(false, true)).toBe('start');
    expect(pickupEdge(true, false)).toBe('stop');
    expect(pickupEdge(true, true)).toBeNull();
    expect(pickupEdge(false, false)).toBeNull();
  });
});

describe('pick-up body hook for a friend', () => {
  const calls: [string, boolean][] = [];
  beforeEach(() => {
    calls.length = 0;
    const graph = { nearest: () => null } as never; // no road: siren only, body still hidden
    initPickups({ scene: new THREE.Group(), graph, heightAt: () => 0, hideMe: () => {} }, []);
    setBodyHook((k, h) => calls.push([k, h]));
  });
  afterEach(() => clearPickups());

  it('hides the friend at 3.8 s and shows them again when down clears', () => {
    startPickup('f1', 0, 0, { x: 0, z: 0 });
    expect(pickupActive('f1')).toBe(true);
    updatePickups(T_HIDE + 0.1, { x: 0, z: 0 });
    expect(calls).toEqual([['f1', true]]);
    stopPickup('f1');
    expect(calls).toEqual([['f1', true], ['f1', false]]);
  });
  it('a stop before the hide leaves the entry cleaned and the figure shown', () => {
    startPickup('f1', 0, 0, { x: 0, z: 0 });
    updatePickups(1, { x: 0, z: 0 });
    stopPickup('f1');
    expect(pickupActive('f1')).toBe(false);
    expect(calls.every(([, h]) => !h)).toBe(true);
  });
});

describe('siren key sn', () => {
  const base = { id: 'a', t: 1, x: 0, z: 0, y: 0, h: 0, v: 0, mode: 'ambulance', car: -2 };
  it('accepts only the number 1', () => {
    expect(parseState({ ...base, sn: 1 })?.sn).toBe(1);
    for (const bad of [0, 2, true, '1', null, -1]) expect(parseState({ ...base, sn: bad })?.sn).toBeUndefined();
    expect(parseState(base)?.sn).toBeUndefined();
  });
  it('is sent only while on, and a change triggers a send', () => {
    vi.stubGlobal('window', { setInterval: () => 0 });
    const sent: Record<string, unknown>[] = [];
    let sn = 0;
    const game = {
      netState: () => ({ x: 0, z: 0, y: 0, h: 0, v: 0, mode: 'ambulance', car: -2, vd: 100, ...(sn ? { sn: 1 } : {}) }),
      car: null,
      combat: { pendingHits: [], pendingThrows: [] },
      econ: { busy: false, wallet: { money: 0 }, pack: () => ({ m: 0 }) },
      freeRound: { sig: '', busy: false, pack: () => ({}) },
      events: { sig: '', busy: false, pack: () => ({}) },
    };
    const room = { players: [1, 2], myId: 'me', send: (p: Record<string, unknown>) => (sent.push(p), true), onNeedState: () => {} };
    const sync = new NetSync(room as never, game as never, null);
    sync.update(0);
    expect(sent[0].sn).toBeUndefined();
    sn = 1;
    sync.update(600);
    expect(sent.length).toBe(2);
    expect(sent[1].sn).toBe(1);
    sn = 0;
    sync.update(1200);
    expect(sent[2].sn).toBeUndefined();
    vi.unstubAllGlobals();
  });
});
