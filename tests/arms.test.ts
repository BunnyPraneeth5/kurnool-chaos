import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ARMS, heldArm, heldMaterial, lyingPose, SHAPES, shapeOf, triangles } from '../src/combat/arms';
import { Effects } from '../src/combat/effects';
import { Pickups } from '../src/combat/pickups';
import { WEAPON_IDS } from '../src/combat/weapons';
import type { MapData } from '../src/map/types';
import { OnFootPlayer } from '../src/player/onFoot';

// The weapons' looks (A.15c): in the hand, lying around, in the air.

describe('weapon shapes', () => {
  it('every weapon but the fists has one, light enough for phones', () => {
    expect([...ARMS].sort()).toEqual(WEAPON_IDS.filter((id) => id !== 'fists').sort());
    for (const id of SHAPES) {
      expect(triangles(id), id).toBeGreaterThan(50);
      expect(triangles(id), id).toBeLessThan(700);
      expect(shapeOf(id).attributes.position.array.every(Number.isFinite), id).toBe(true);
    }
  });

  it('nothing for the fists; red with natukodi pulusu', () => {
    expect(heldArm('fists', false)).toBeNull();
    expect(heldArm('bat', true)!.material).toBe(heldMaterial(true));
    const p = new OnFootPlayer(0, 0, 0);
    const mats = (): Set<unknown> => { const s = new Set<unknown>(); p.figure.traverse((o) => s.add((o as THREE.Mesh).material)); return s; };
    p.setWeapon('coconut');
    expect(mats().has(heldMaterial(false))).toBe(true);
    p.setRed(true);
    expect(mats().has(heldMaterial(true))).toBe(true);
    p.setWeapon('fists');
    expect(mats().has(heldMaterial(true))).toBe(false);
  });

  it('floats with its middle over the spot, big enough to see', () => {
    for (const id of ARMS) {
      const box = shapeOf(id).boundingBox!.clone().applyMatrix4(lyingPose(id)), size = box.getSize(new THREE.Vector3());
      expect(box.getCenter(new THREE.Vector3()).length(), id).toBeLessThan(1e-3);
      expect(Math.max(size.x, size.y, size.z), id).toBeGreaterThan(0.5);
    }
  });
});

describe('weapons lying around', () => {
  const map = { graph: { nodes: Array.from({ length: 100 }, (_, i) => [(i % 10) * 200, Math.floor(i / 10) * 200]), edges: [] }, playArea: { minX: 0, minZ: 0, maxX: 2000, maxZ: 2000 } } as unknown as MapData;
  it('are drawn as themselves with a light under each, and go when taken', () => {
    const scene = new THREE.Scene(), all = new Pickups(map, { heightAt: (x) => x * 0.1 }, scene, 6), p = all.list[0];
    const lights = scene.getObjectByName('light under weapons') as THREE.InstancedMesh;
    const drawn = (): THREE.Mesh[] => scene.children.filter((o): o is THREE.Mesh => o !== lights && o.visible);
    all.update(0.1, p.x, p.z, p.y, false);
    const n = lights.count;
    expect(n).toBeGreaterThan(0);
    expect(drawn().length).toBe(n);
    expect(drawn()[0].geometry).toBe(shapeOf(p.weapon as 'lathi'));
    // On a slope the light leans with the road.
    const m = new THREE.Matrix4(), up = new THREE.Vector3();
    lights.getMatrixAt(0, m);
    m.extractBasis(new THREE.Vector3(), up, new THREE.Vector3());
    expect(up.x).toBeLessThan(-0.05);
    expect(all.update(0.1, p.x, p.z, p.y, true)).toBe(p.weapon);
    expect(lights.count).toBe(n - 1);
    expect(drawn().length).toBe(n - 1);
  });
});

describe('in the air', () => {
  it('a rocket points where it goes, about the place it is at', () => {
    const scene = new THREE.Scene(), e = new Effects(scene, true);
    e.thing(0, { x: 5, y: 3, z: 7, vx: 10, vy: 10, vz: 0 }, 'missile', 0.5);
    let m!: THREE.Mesh;
    scene.traverse((o) => { if ((o as THREE.Mesh).geometry === shapeOf('missile') && o.visible) m = o as THREE.Mesh; });
    const nose = new THREE.Vector3(0, 0, 1).applyEuler(m.rotation);
    expect(nose.x).toBeCloseTo(Math.SQRT1_2, 3);
    expect(nose.y).toBeCloseTo(Math.SQRT1_2, 3);
    expect(m.position.distanceTo(new THREE.Vector3(5, 3, 7))).toBeLessThan(0.5);
    e.thing(0, null);
    expect(m.visible).toBe(false);
  });
});
