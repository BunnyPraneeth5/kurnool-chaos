import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { CollisionWorld } from '../src/map/collision';
import type { ChaseCamera as Camera } from '../src/player/chaseCamera';
import { Terrain, setTerrain } from '../src/map/terrain';
import { OnFootPlayer, legsFor } from '../src/player/onFoot';

// Plan 11: the view stays where the player put it, and the feet follow the stick.
let ChaseCamera: typeof Camera;
beforeAll(async () => {
  setTerrain(new Terrain({ file: 'terrain.bin', x0: -600, z0: -600, cell: 600, w: 3, h: 3, ref: 0 }, new Int16Array(9)));
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  ({ ChaseCamera } = await import('../src/player/chaseCamera'));
});

/** Flat open ground, with a wall behind z = `back` if given. */
const field = (back = -Infinity): CollisionWorld =>
  ({
    collide: (x: number, z: number, r: number) => ({ x, z, hit: z - r < back }),
    heightAt: () => 0,
    ceilingAt: () => null,
    closeWalls: () => false,
  }) as unknown as CollisionWorld;

const setup = (world = field()) => {
  const cam = new THREE.PerspectiveCamera(58, 16 / 9), chase = new ChaseCamera(cam), p = new OnFootPlayer(0, 0, 0);
  chase.snap(p, world);
  const dir = () => cam.getWorldDirection(new THREE.Vector3());
  const run = (s: number, each: () => void = () => undefined) => {
    for (let t = 0; t < s; t += 1 / 60) {
      each();
      chase.update(1 / 60, p, world);
    }
  };
  return { cam, chase, p, dir, run, world };
};

describe('the aiming view', () => {
  it('does not turn by itself while the body turns to shoot', () => {
    const { chase, p, dir, run } = setup();
    chase.setAim(1, p);
    chase.look(-0.7, 0, true);
    run(0.5);
    const was = dir();
    run(2, () => (p.a = chase.heading)); // a shot every step turns the body
    expect(dir().angleTo(was)).toBeLessThan(0.001);
    expect(chase.heading).toBeCloseTo(0.7, 1);
  });

  it('keeps looking the same way when a weapon comes out', () => {
    const { chase, p, dir, run } = setup();
    run(0.3);
    const was = dir();
    chase.setAim(1, p);
    run(0.02);
    expect(dir().angleTo(was)).toBeLessThan(0.02);
    run(0.5);
    expect(dir().angleTo(was)).toBeLessThan(0.02);
  });

  it('looks well up and down, and stops there', () => {
    const { chase, p, dir, run, cam } = setup();
    chase.setAim(1, p);
    chase.look(0, -9, true);
    run(0.5);
    expect(dir().y).toBeGreaterThan(0.7);
    expect(cam.position.y).toBeGreaterThan(0.2); // not under the ground
    chase.look(0, 9, true);
    run(0.5);
    expect(dir().y).toBeLessThan(-0.8);
  });

  it('the player stands beside the middle, not in it', () => {
    const { chase, p, run, cam } = setup();
    for (const v of [1, 2] as const) {
      chase.setAim(v, p);
      run(1);
      cam.updateMatrixWorld();
      const at = new THREE.Vector3(0, 1.2, 0).project(cam);
      expect(at.x).toBeLessThan(-0.08);
      expect(at.x).toBeGreaterThan(-0.7);
    }
  });

  it('stays in front of a wall behind the player', () => {
    const world = field(-1.5);
    const { chase, p, run, cam } = setup(world);
    chase.setAim(1, p);
    run(1);
    expect(cam.position.z).toBeGreaterThan(-1.5);
  });
});

describe('walking while aiming', () => {
  const walk = (thr: number, steer: number, o = {}) => {
    const p = new OnFootPlayer(0, 0, 0);
    for (let i = 0; i < 60; i++) p.update(1 / 60, { thr, steer, hand: false, face: 0, ...o }, field());
    return p;
  };

  it('steps to the side without turning', () => {
    const r = walk(0, 1);
    expect(r.x).toBeCloseTo(-5, 0); // right of +z is -x
    expect(Math.abs(r.z)).toBeLessThan(0.01);
    expect(Math.abs(r.a)).toBeLessThan(0.001);
    expect(walk(0, -1).x).toBeCloseTo(5, 0);
  });

  it('goes back slower, diagonally no faster, and slowly with the closer view', () => {
    const b = walk(-1, 0);
    expect(b.z).toBeCloseTo(-3.5, 1);
    expect(b.speed).toBeLessThan(0);
    const d = walk(1, 1);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(5, 1);
    expect(walk(1, 0, { slow: true }).z).toBeCloseTo(3, 1);
  });

  it('turns to where you aim', () => {
    expect(walk(0, 0, { face: 2 }).a).toBeCloseTo(2, 2);
  });

  it('legs turn with the way, and step back instead of twisting round', () => {
    expect(legsFor(0.5)).toEqual({ turn: 0.5, back: false });
    expect(legsFor(Math.PI).back).toBe(true);
    expect(legsFor(Math.PI).turn).toBeCloseTo(0);
    expect(Math.abs(legsFor(1.8).turn)).toBeLessThanOrEqual(1.3);
  });
});
