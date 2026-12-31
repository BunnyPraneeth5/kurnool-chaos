import { describe, expect, it } from 'vitest';
import type { CollisionWorld } from '../src/map/collision';
import { standAt } from '../src/net/remotePlayers';
import { vehicleColour } from '../src/vehicles/params';
import { Vehicle } from '../src/vehicles/vehicle';

// A friend gets out of a shared vehicle: our copy stands where they left it, at that height
// (found 2026-12-31: on a hill it stayed at the height it was parked at before).

/** A slope up along +z from 150 m, with a bridge 8 m over it for x > 50. */
const world = {
  heightAt: (x: number, z: number, near = Infinity): number => {
    const g = 150 + z * 0.1;
    return x > 50 && Math.abs(near - (g + 8)) < Math.abs(near - g) ? g + 8 : g;
  },
} as unknown as CollisionWorld;
const car = (): Vehicle => new Vehicle('car', vehicleColour('car', 0), 0, 0, 0);

describe('a vehicle a friend leaves', () => {
  it('stands on the hill, tilted with it', () => {
    const c = car();
    standAt(c, { x: 5, y: 151.1, z: 10, h: 0 }, world);
    expect(c.mesh.position.y).toBeCloseTo(151, 0);
    expect(c.mesh.position.y).toBeGreaterThanOrEqual(151);
    expect(c.mesh.rotation.x).toBeCloseTo(-Math.atan(0.1), 2);
  });
  it('comes down to the ground when they jump out in the air', () => {
    const c = car();
    standAt(c, { x: 5, y: 154, z: 0, h: 0 }, world);
    expect(c.y).toBeCloseTo(150, 0);
  });
  it('stays on a bridge, or under it', () => {
    const c = car();
    standAt(c, { x: 60, y: 158.1, z: 0, h: 0 }, world);
    expect(c.y).toBeCloseTo(158, 0);
    standAt(c, { x: 60, y: 150.1, z: 0, h: 0 }, world);
    expect(c.y).toBeCloseTo(150, 0);
  });
});
