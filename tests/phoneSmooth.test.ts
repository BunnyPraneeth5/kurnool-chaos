import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FogCull } from '../src/world/fogCull';
import { MAX_STEP, frameSteps } from '../src/world/frameSteps';

describe('a slow frame keeps the game at real speed', () => {
  it('runs one step at 30 fps and faster', () => {
    for (const fps of [30, 60, 120]) expect(frameSteps(1 / fps)).toEqual({ steps: 1, dt: 1 / fps });
  });

  it('plays a full second per second down to 10 fps, in short steps', () => {
    for (const fps of [29, 25, 20, 15, 10]) {
      const { steps, dt } = frameSteps(1 / fps);
      expect(steps * dt * fps).toBeCloseTo(1, 6);
      expect(dt).toBeLessThanOrEqual(MAX_STEP + 1e-9);
    }
  });

  it('skips the lost time after a long stall', () => {
    const { steps, dt } = frameSteps(30);
    expect(steps).toBe(3);
    expect(steps * dt).toBeCloseTo(3 * MAX_STEP, 6);
    expect(frameSteps(0)).toEqual({ steps: 1, dt: 0 });
  });
});

describe('map pieces the fog hides are skipped', () => {
  const camera = new THREE.PerspectiveCamera(58, 2, 0.3, 450);
  const box = (x: number, z: number, size = 10): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size));
    m.position.set(x, 0, z);
    return m;
  };

  /** Would Three.js draw it: on a visible layer and inside the camera's view? */
  const inView = (m: THREE.Object3D): boolean => {
    camera.updateMatrixWorld();
    const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    return f.intersectsObject(m);
  };

  it('never hides a piece that is in view, whichever way the camera looks', () => {
    const root = new THREE.Group();
    for (let x = -900; x <= 900; x += 90) for (let z = -900; z <= 900; z += 90) root.add(box(x, z, 60));
    const cull = new FogCull([root]);
    let hidden = 0;
    for (let i = 0; i < 24; i++) {
      camera.position.set(Math.sin(i) * 200, 5 + i * 4, Math.cos(i * 2) * 200);
      camera.rotation.set(-0.2, (i / 24) * Math.PI * 2, 0, 'YXZ');
      cull.update(camera);
      for (const m of root.children) {
        if (m.layers.test(camera.layers)) continue;
        hidden++;
        expect(inView(m)).toBe(false);
      }
    }
    expect(hidden).toBeGreaterThan(24 * 200);
  });

  it('brings a piece back when you get near, and leaves `visible` alone', () => {
    const far = box(0, -1000);
    far.visible = false;
    const cull = new FogCull([far]);
    camera.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0);
    cull.update(camera);
    expect(far.layers.test(camera.layers)).toBe(false);
    camera.position.z = -700;
    cull.update(camera);
    expect(far.layers.test(camera.layers)).toBe(true);
    expect(far.visible).toBe(false);
    expect([cull.on, cull.total]).toEqual([1, 1]);
  });

  it('does not touch pieces that ask to be drawn always', () => {
    const always = box(0, 5000);
    always.frustumCulled = false;
    expect(new FogCull([always]).total).toBe(0);
  });
});
