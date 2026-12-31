import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DESIGNS, type Who } from '../src/people/designs';
import { Person, playerLook, seated, shapesOf } from '../src/people/figure';
import { officerLook, STREET } from '../src/people/cast';
import { Crowd } from '../src/people/crowd';
import type { Doing } from '../src/people/motion';
import { addUnderfoot, setRoadsUnderfoot, shoeLift } from '../src/map/standing';
import { roadY } from '../src/map/roads';
import { Terrain, setTerrain } from '../src/map/terrain';

const all = Object.keys(DESIGNS) as Who[];
const lowest = (p: Person): number => {
  p.mesh.updateMatrixWorld(true);
  return Math.min(...[p.rig.left, p.rig.right].map((s) => s.foot.getWorldPosition(new THREE.Vector3()).y));
};

describe('people (src/people)', () => {
  it('builds everyone once, with a much lighter shape for far away', () => {
    for (const who of all) {
      const a = shapesOf({ who });
      expect(shapesOf({ who }).design).toBe(a.design);
      expect(a.simple.index!.count).toBeLessThan(a.design.geometry.index!.count * 0.5);
      expect(a.simple.index!.count).toBeGreaterThan(1500);
    }
  });

  it('never bends anyone into nonsense, whatever they do', () => {
    const doings: Doing[] = [{ speed: 0 }, { speed: 5 }, { speed: 9 }, { speed: -2.5 }, { speed: 2, crouched: true }, { speed: 5, air: true }, { speed: 10, limp: 'roll' }, { speed: 0, limp: 'fly' }, { speed: 0, limp: 'lie' }, { speed: 0, emote: 'dance' }, { speed: 0, emote: 'namaste' }, { speed: 9, hold: 'pistol', kick: 1 }, { speed: 0, hold: 'long' }, { speed: 0, hold: 'rocket' }, { speed: 5, hold: 'stick' }];
    for (const who of all) {
      const p = new Person({ who, dress: { armed: true } });
      for (const d of doings) {
        p.motion.hit();
        for (let i = 0; i < 20; i++) p.motion.update(1 / 30, d);
        for (const b of p.rig.all) expect(Math.abs(b.quaternion.length() - 1)).toBeLessThan(1e-3);
        expect(p.rig.hips.position.y).toBeGreaterThan(0.3);
        expect(p.rig.hips.position.y).toBeLessThan(1.2);
      }
    }
  });

  it('keeps a foot on the ground while walking and crouching', () => {
    const p = new Person(playerLook(0x357e84));
    for (const d of [{ speed: 1.35 }, { speed: 0, crouched: true }]) {
      for (let i = 0; i < 90; i++) {
        p.motion.update(1 / 60, d);
        if (i > 30) expect(Math.abs(lowest(p) - 0.1)).toBeLessThan(0.09); // the ankle is 10 cm up
      }
    }
  });

  it('holds a pistol level and pointing ahead, also on the run', () => {
    const p = new Person(playerLook(0x357e84)), ahead = new THREE.Vector3();
    for (let i = 0; i < 90; i++) {
      p.motion.update(1 / 60, { speed: 9, hold: 'pistol' });
      if (i < 40) continue;
      p.mesh.updateMatrixWorld(true);
      p.rig.right.item.getWorldDirection(ahead);
      expect(ahead.z).toBeGreaterThan(0.97);
    }
  });

  it('sits people with the seat at the origin', () => {
    for (const pose of ['driver', 'cycle', 'pillion', 'cabin', 'low cabin'] as const) {
      const g = seated(playerLook(0xffffff), pose).geometry;
      g.computeBoundingBox();
      expect(g.boundingBox!.max.y).toBeLessThan(1.25);
      expect(g.boundingBox!.min.y).toBeLessThan(-0.2);
      expect(seated(playerLook(0xffffff), pose).geometry).toBe(g);
    }
  });

  it('shows the same officer and the same street people on every screen, and no child', () => {
    expect(officerLook(5)).toEqual(officerLook(5));
    expect(new Set([0, 1, 2].map((n) => officerLook(n).who))).toEqual(new Set(['constable', 'inspector']));
    expect(STREET).toHaveLength(10);
    expect(STREET.some((l) => l.who === 'kid')).toBe(false);
  });

  it('draws a crowd: near ones in full, far ones simple, steps as long as real ones', () => {
    const c = new Crowd([{ who: 'aunty' }, { who: 'uncle' }], 4), at = new THREE.Matrix4();
    c.begin();
    c.put(1, at, 'walk', 0.5, 5);
    c.put(1, at, 'run', 7.25, 80);
    for (let i = 0; i < 6; i++) c.put(0, at, 'stand', 0, 80);
    c.end();
    expect(c.meshes.map((m) => m.count)).toEqual([0, 4, 1, 1]); // never more than fit
    for (const look of [0, 1]) {
      expect(c.stride(look, 'walk')).toBeGreaterThan(0.6);
      expect(c.stride(look, 'walk')).toBeLessThan(1.8);
      expect(c.stride(look, 'run')).toBeGreaterThan(c.stride(look, 'walk'));
    }
  });

  it('puts shoes on what is drawn: the road, the bare ground beside it, or a raised floor', () => {
    setTerrain(new Terrain({ file: 'terrain.bin', x0: -600, z0: -600, cell: 600, w: 3, h: 3, ref: 0 }, new Int16Array(9)));
    setRoadsUnderfoot((x) => (Math.abs(x) < 5 ? roadY('primary', false) : null));
    expect(shoeLift(0, 0, 0)).toBe(roadY('primary', false));
    expect(shoeLift(20, 0, 0)).toBeLessThan(0.02);
    expect(shoeLift(0, 0.2, 0)).toBeLessThan(0.02);
    addUnderfoot([[0, 30], [60, 30], [60, 80], [0, 80]], () => 0.22); // a courtyard
    expect(shoeLift(55, 0, 70)).toBeCloseTo(0.22);
    expect(shoeLift(2, 0, 40)).toBeCloseTo(0.22);
    expect(shoeLift(55, 0, 20)).toBeLessThan(0.02);
    setRoadsUnderfoot(() => null);
  });
});
