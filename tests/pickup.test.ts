import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  PICKUP_FROM_M, PICKUP_POOL, chooseLane, clearPickups, initPickups, leaveSpeed, newFrame, pickupActive, pickupFrame,
  projectOnLane, sampleLane, startPickup, stopPickup, updatePickups,
} from '../src/combat/pickup';
import type { Pt } from '../src/map/types';

const f = (t: number, lane = true, amb = true) => ({ ...pickupFrame(t, lane, amb, PICKUP_FROM_M, newFrame()) });

describe('pick-up timeline', () => {
  it('t=1.0: ambulance appears 40 m back, siren starts', () => {
    const r = f(1.0);
    expect(r.ambulance).toBe(true);
    expect(r.along).toBeCloseTo(-40);
    expect(r.bodyHidden).toBe(false);
    expect(r.siren).toBeCloseTo(0);
    expect(f(2.0).siren).toBeCloseTo(1 * 0.75 + 0.25, 0); // in full by 2 s (fading out only after 6 s)
  });
  it('t=3.2: stopped beside the body, body about to slide', () => {
    const r = f(3.2);
    expect(r.along).toBeCloseTo(0);
    expect(r.slide).toBe(0);
    expect(r.bodyHidden).toBe(false);
    expect(f(2.1).along).toBeLessThan(0); // still arriving
  });
  it('t=3.8: body lifted 0.6 m and hidden', () => {
    const r = f(3.8);
    expect(r.slide).toBeCloseTo(1);
    expect(r.lift).toBeCloseTo(0.6);
    expect(r.bodyHidden).toBe(true);
    expect(f(3.5).bodyHidden).toBe(false);
  });
  it('t=5.0: driving off at 6 m/s^2, body still hidden (getUp shows the figure)', () => {
    const r = f(5.0);
    expect(r.along).toBeCloseTo(0.5 * 6 * 1.2 * 1.2);
    expect(r.ambulance).toBe(true);
  });
  it('t=8.0: done, back to the pool', () => {
    const r = f(8.0);
    expect(r.done).toBe(true);
    expect(r.ambulance).toBe(false);
    expect(r.siren).toBe(0);
  });
  it('no lane or no mesh: siren only, body still hidden at 3.8', () => {
    for (const r of [f(2.0, false, false), f(2.0, true, false)]) expect(r.ambulance).toBe(false);
    expect(f(2.0, false, false).siren).toBeCloseTo(0.5);
    expect(f(3.9, false, false).bodyHidden).toBe(true);
  });
  it('the approach never moves backwards and eases out', () => {
    let prev = -Infinity;
    for (let t = 1; t <= 3.2; t += 0.05) {
      const a = f(t).along;
      expect(a).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = a;
    }
    expect(leaveSpeed(1.0, 40)).toBeGreaterThan(leaveSpeed(3.0, 40));
    expect(leaveSpeed(3.5, 40)).toBe(0);
  });
});

describe('lane helpers', () => {
  const lane: Pt[] = [[0, 0], [0, 50], [30, 50]];
  it('projects a point on the lane and samples it with a heading', () => {
    const p = projectOnLane(lane, 3, 20);
    expect(p.s).toBeCloseTo(20);
    expect(p.dist).toBeCloseTo(3);
    const o = { x: 0, z: 0, a: 0 };
    sampleLane(lane, 20, o);
    expect(o.z).toBeCloseTo(20);
    expect(o.a).toBeCloseTo(0);
    sampleLane(lane, 65, o);
    expect(o.x).toBeCloseTo(15);
    expect(o.a).toBeCloseTo(Math.PI / 2);
    sampleLane(lane, -10, o); // before the start: straight back
    expect(o.z).toBeCloseTo(-10);
    sampleLane(lane, 100, o); // past the end: straight on
    expect(o.x).toBeCloseTo(50);
  });
  it('picks the lane on the body side, none when 15 m away', () => {
    const left: Pt[] = [[-2, 0], [-2, 50]];
    const right: Pt[] = [[2, 0], [2, 50]];
    expect(chooseLane([left, right], 3, 10)!.pts).toBe(right);
    expect(chooseLane([left, right], 40, 10)).toBeNull();
  });
});

// A fake road: one edge from (0,0) to (0,200), one lane per direction at x = -2 / +2.
function fakeEnv(hidden: boolean[] = []) {
  const scene = new THREE.Group();
  const graph = {
    map: { roads: [{ lift: false, bridge: false }], graph: { edges: [{ a: 0, b: 1, road: 0 }] } },
    out: [[{ edge: 0, legal: true, k: 0 }], [{ edge: 0, legal: true, k: 1 }]],
    nearest: (x: number, z: number, max: number) => (Math.abs(x) <= max ? { edge: 0, along: z, x: 0, z, dist: Math.abs(x) } : null),
    lane: (arc: { k: number }): Pt[] => (arc.k === 0 ? [[-2, 0], [-2, 200]] : [[2, 200], [2, 0]]),
  };
  const meshes = Array.from({ length: PICKUP_POOL }, () => new THREE.Group());
  initPickups(
    { scene, graph: graph as never, heightAt: () => 0, hideMe: (h) => hidden.push(h), onBody: (k, h) => hidden.push(h && k === 'x') },
    meshes,
  );
  return { meshes, hidden };
}
const here = { x: 0, z: 100 };

describe('pick-up pool and keys', () => {
  it('two at once, the third gets the siren only; meshes come back', () => {
    const { meshes } = fakeEnv();
    startPickup('me', 3, 100, here);
    startPickup('a', -3, 100, here);
    startPickup('b', 3, 110, here);
    updatePickups(2, here);
    expect(meshes.filter((m) => m.visible).length).toBe(2);
    updatePickups(7, here);
    expect(meshes.some((m) => m.visible)).toBe(false);
    expect(pickupActive('me')).toBe(false);
    startPickup('c', 3, 100, here); // pool is free again
    updatePickups(2, here);
    expect(meshes.filter((m) => m.visible).length).toBe(1);
    clearPickups();
  });
  it('lane picked on the body side, ambulance stops beside the body, heading with the lane', () => {
    const { meshes } = fakeEnv();
    startPickup('me', 3, 100, here);
    updatePickups(3.3, here);
    const m = meshes.find((v) => v.visible)!;
    expect(m.position.x).toBeCloseTo(2);
    expect(m.position.z).toBeCloseTo(100, 0);
    expect(Math.cos(m.rotation.y)).toBeLessThan(0); // heading -z on the right-hand lane
    clearPickups();
  });
  it('no lane within 15 m, or farther than 150 m: no ambulance', () => {
    const { meshes } = fakeEnv();
    startPickup('p', 40, 100, { x: 40, z: 100 });
    startPickup('q', 3, 100, { x: 3, z: 500 });
    updatePickups(2, here);
    expect(meshes.some((m) => m.visible)).toBe(false);
    clearPickups();
  });
  it('own body hidden at 3.8, shown again by stop; early stop drives off at once and never hides', () => {
    const hidden: boolean[] = [];
    const { meshes } = fakeEnv(hidden);
    startPickup('me', 3, 100, here);
    updatePickups(3.7, here);
    expect(hidden).toEqual([]);
    updatePickups(0.2, here);
    expect(hidden).toEqual([true]);
    stopPickup('me');
    expect(hidden).toEqual([true, false]);
    updatePickups(1, here);
    expect(meshes.some((m) => m.visible)).toBe(true); // driving off
    clearPickups();

    const h2: boolean[] = [];
    const e2 = fakeEnv(h2);
    startPickup('x', 3, 100, here);
    updatePickups(2.0, here);
    stopPickup('x'); // their down bit cleared early
    updatePickups(5, here);
    expect(h2.includes(true)).toBe(false);
    expect(e2.meshes.some((m) => m.visible)).toBe(false);
    expect(pickupActive('x')).toBe(false);
    clearPickups();
  });
  it('gone once 80 m from the camera', () => {
    const { meshes } = fakeEnv();
    startPickup('me', 3, 100, here);
    updatePickups(5.5, here);
    expect(meshes.some((m) => m.visible)).toBe(true);
    updatePickups(0.1, { x: 0, z: 400 });
    expect(meshes.some((m) => m.visible)).toBe(false);
    clearPickups();
  });
});
