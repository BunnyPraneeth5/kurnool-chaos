import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { grow, reach } from '../src/map/shade';
import { curve } from '../src/world/grade';
import { baseFov, speedFov } from '../src/player/chaseCamera';
import { DriveFx, skidding } from '../src/vehicles/driveFx';
import { buildVehicleMesh, createShadePool } from '../src/vehicles/models';
import type { Pt } from '../src/map/types';

const part = (scene: THREE.Scene, name: string): THREE.Mesh => scene.getObjectByName(name) as THREE.Mesh;

describe('soft shade', () => {
  const square: Pt[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  it('grows outwards whichever way round the outline runs', () => {
    for (const ring of [square, [...square].reverse()]) {
      const out = grow(ring, 2);
      for (const [x, z] of out) {
        expect(x < 0 || x > 10).toBe(true);
        expect(z < 0 || z > 10).toBe(true);
      }
      expect(Math.min(...out.map((p) => p[0]))).toBeCloseTo(-2);
      expect(Math.max(...out.map((p) => p[1]))).toBeCloseTo(12);
    }
  });
  it('keeps sharp corners short', () => {
    const spike: Pt[] = [[0, 0], [50, 0.5], [0, 1]];
    grow(spike, 2).forEach((p, i) => expect(Math.hypot(p[0] - spike[i][0], p[1] - spike[i][1])).toBeLessThan(4.01));
  });
  it('reaches a little further under tall buildings, never far', () => {
    expect(reach(3)).toBeLessThan(reach(12));
    expect(reach(100)).toBeLessThanOrEqual(3.4);
  });
  it('sits under each vehicle in the scene, and stays on the ground in a jump', () => {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
    const pool = createShadePool();
    const a = buildVehicleMesh('car', 0xffffff), b = buildVehicleMesh('car', 0xffffff, false), far = buildVehicleMesh('bus', 0xffffff);
    a.position.set(5, 4, 5);
    a.userData.lift = 3.5;
    far.position.set(900, 0, 0);
    scene.add(a, b, far);
    expect(pool.update(scene, cam)).toBe(1); // not the one built without shade, nor the far one
    const m = new THREE.Matrix4();
    pool.mesh.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).y).toBeCloseTo(0.64);
    scene.remove(a);
    expect(pool.update(scene, cam)).toBe(0);
  });
});

describe('colour grade', () => {
  it('only gets brighter as the light does, darks deeper and mids about the same', () => {
    for (let x = 0; x < 2; x += 0.05) expect(curve(x + 0.05)).toBeGreaterThan(curve(x));
    expect(curve(0)).toBe(0);
    expect(curve(0.05)).toBeLessThan(0.05);
    expect(Math.abs(curve(0.4) - 0.4)).toBeLessThan(0.03);
  });
});

describe('view at speed', () => {
  it('stays normal in town and opens up when fast', () => {
    expect(speedFov(10, false)).toBe(0);
    expect(speedFov(25, false)).toBeGreaterThan(3);
    expect(speedFov(-25, false)).toBe(speedFov(25, false));
    expect(speedFov(60, true)).toBeLessThanOrEqual(18);
    expect(baseFov(0.5)).toBeGreaterThan(baseFov(1.8));
  });
});

describe('skid marks and dust', () => {
  const run = (paved: boolean, slide: number, speed: number): { fx: DriveFx; scene: THREE.Scene } => {
    const scene = new THREE.Scene();
    const fx = new DriveFx(scene, () => 0, () => paved);
    for (let i = 0; i < 30; i++) {
      fx.track('me', 'car', 0, 0, (i * speed) / 30, slide, speed, false, 1 / 30);
      fx.update(1 / 30, 720, 58);
    }
    return { fx, scene };
  };
  it('marks the road only when sliding or braking hard', () => {
    expect(skidding(0, 20, 0)).toBe(0);
    expect(skidding(0.5, 20, 0)).toBeGreaterThan(0.5);
    expect(skidding(0, 20, 20)).toBeGreaterThan(0.5);
    expect(skidding(1, 3, 20)).toBe(0); // too slow
  });
  it('leaves nothing on the road when driving straight', () => {
    const { fx, scene } = run(true, 0, 15);
    expect(part(scene, 'skid marks').visible).toBe(false);
    expect(fx.flying).toBe(0);
  });
  it('leaves marks and smoke in a slide, dust off the road', () => {
    for (const { fx, scene } of [run(true, 0.6, 15), run(false, 0, 15)]) {
      expect(part(scene, 'skid marks').visible).toBe(true);
      expect(fx.flying).toBeGreaterThan(0);
    }
  });
  it('clears away, and never grows past its fixed size', () => {
    const { fx, scene } = run(false, 0, 15);
    for (let i = 0; i < 90; i++) fx.sparks(0, 1, 0, 1);
    expect(part(scene, 'dust and smoke').geometry.attributes.position.count).toBe(220);
    for (let i = 0; i < 90; i++) fx.update(1 / 30, 720, 58);
    expect(fx.flying).toBe(0);
    expect(part(scene, 'dust and smoke').visible).toBe(false);
  });
});
