import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  BEAM_MAX, DENT_BACK, DENT_FRONT, DENT_LEFT, DENT_RIGHT, addDent, brakingFromSpeed, buildVehicleMesh, createBeamPool,
  dentMask, hitSide, reversingFromSpeed, setBrakeLight, setDamageLook, setDentMask, setVehicleLamps,
} from '../src/vehicles/models';
import { vehicleColour, type VehicleType } from '../src/vehicles/params';

const body = (type: VehicleType = 'car', ci = 0): THREE.Mesh => buildVehicleMesh(type, vehicleColour(type, ci), false) as THREE.Mesh;
const uniforms = (m: THREE.Mesh): Record<string, { value: unknown }> => {
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '#include <common>', fragmentShader: '#include <common>' };
  (m.material as THREE.Material).onBeforeCompile(shader as never, null as never);
  return shader.uniforms;
};
const brake = (m: THREE.Mesh): number[] => (uniforms(m).uBrake.value as THREE.Vector2).toArray();

describe('brake lights', () => {
  it('change only that vehicle, and the lamps stay shared', () => {
    const a = body('car', 0), b = body('car', 1);
    expect(brake(a)).toEqual([0, 0]);
    setBrakeLight(a, true);
    expect(brake(a)).toEqual([1, 0]);
    expect(brake(b)).toEqual([0, 0]);
    expect(uniforms(a).uLamps).toBe(uniforms(b).uLamps);
    expect(uniforms(a).uBrake).not.toBe(uniforms(b).uBrake);
    setBrakeLight(a, false, true);
    expect(brake(a)).toEqual([0, 1]);
    setBrakeLight(a, false);
    expect(brake(a)).toEqual([0, 0]);
  });

  it('use one shader program for every vehicle', () => {
    const a = body('car'), b = body('lorry');
    expect((a.material as THREE.Material).customProgramCacheKey()).toBe((b.material as THREE.Material).customProgramCacheKey());
  });

  it('are worked out from a change of speed', () => {
    expect(brakingFromSpeed(15, 12, 0.5)).toBe(true);
    expect(brakingFromSpeed(15, 15, 0.5)).toBe(false);
    expect(brakingFromSpeed(15, 18, 0.5)).toBe(false);
    expect(brakingFromSpeed(0, 0, 0.5)).toBe(false);
    expect(brakingFromSpeed(15, 0, 0)).toBe(false);
    expect(reversingFromSpeed(-2)).toBe(true);
    expect(reversingFromSpeed(2)).toBe(false);
  });
});

describe('dents by side', () => {
  it('hitSide finds the side nearest a point', () => {
    const m = body();
    m.position.set(10, 0, 20);
    expect(hitSide(m, 10, 30)).toBe(DENT_FRONT);
    expect(hitSide(m, 10, 10)).toBe(DENT_BACK);
    expect(hitSide(m, 14, 20)).toBe(DENT_LEFT);
    expect(hitSide(m, 6, 20)).toBe(DENT_RIGHT);
  });

  it('hitSide follows the heading', () => {
    const m = body();
    m.rotation.y = Math.PI / 2; // nose along +x
    expect(hitSide(m, 5, 0)).toBe(DENT_FRONT);
    expect(hitSide(m, -5, 0)).toBe(DENT_BACK);
    expect(hitSide(m, 0, -3)).toBe(DENT_LEFT);
    expect(hitSide(m, 0, 3)).toBe(DENT_RIGHT);
  });

  it('addDent accumulates, setDentMask sets, repair clears', () => {
    const m = body();
    setDamageLook(m, 40);
    expect(dentMask(m)).toBe(0);
    addDent(m, DENT_FRONT);
    addDent(m, DENT_LEFT);
    expect(dentMask(m)).toBe(DENT_FRONT | DENT_LEFT);
    const side = uniforms(m).uDentSide.value as THREE.Vector4;
    expect(side.toArray()).toEqual([1, 0, 1, 0]);
    setDentMask(m, DENT_BACK);
    expect(side.toArray()).toEqual([0, 1, 0, 0]);
    setDamageLook(m, 30); // more damage keeps the sides
    expect(dentMask(m)).toBe(DENT_BACK);
    setDamageLook(m, 100);
    expect(dentMask(m)).toBe(0);
    expect(side.toArray()).toEqual([0, 0, 0, 0]);
  });

  it('are per vehicle', () => {
    const a = body('car', 0), b = body('car', 1);
    addDent(a, DENT_RIGHT);
    expect(dentMask(b)).toBe(0);
  });
});

describe('headlight beams', () => {
  const camera = new THREE.PerspectiveCamera();

  it('are one mesh with a fixed number of instances', () => {
    const pool = createBeamPool();
    expect(pool.mesh.count).toBe(0);
    expect(pool.mesh.instanceMatrix.count).toBe(BEAM_MAX);
    const scene = new THREE.Scene();
    for (let i = 0; i < BEAM_MAX + 10; i++) {
      const m = body('car', i);
      m.position.set(i * 3, 0, 5);
      scene.add(m);
    }
    expect(pool.update(camera, 0)).toBe(0); // day: nothing drawn
    expect(pool.mesh.visible).toBe(false);
    expect(pool.update(camera, 1)).toBe(BEAM_MAX);
    expect(pool.mesh.count).toBe(BEAM_MAX);
    expect(pool.mesh.visible).toBe(true);
    expect(pool.mesh.instanceMatrix.count).toBe(BEAM_MAX);
    expect(pool.update(camera, 1)).toBe(BEAM_MAX); // no growth over frames
    setVehicleLamps(0);
  });

  it('skip vehicles that were removed, far away or burnt out', () => {
    const pool = createBeamPool();
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(50000, 0, 0); // away from the vehicles other tests made
    cam.updateMatrixWorld();
    const near = body(), far = body(), burnt = body(), off = body();
    near.position.set(50005, 0, 0);
    far.position.set(50500, 0, 0);
    burnt.position.set(50006, 0, 0);
    burnt.userData.blown = true;
    off.position.set(50007, 0, 0); // never added to the scene
    scene.add(near, far, burnt);
    expect(pool.update(cam, 1)).toBe(1);
  });
});
