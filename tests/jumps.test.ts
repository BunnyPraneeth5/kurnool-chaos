import { describe, expect, it } from 'vitest';
import type { CollisionWorld } from '../src/map/collision';
import { Vehicle } from '../src/vehicles/vehicle';

// F.13 jumps: a car going up a ramp keeps its upward speed off the lip and flies; it lands
// further on. Kerbs and gentle slopes never launch.

/** Flat ground with an 8 m ramp up to 1.1 m from z = 20 to z = 28 (heading 0 is +z). */
function rampWorld(top = 1.1): CollisionWorld {
  return {
    heightAt: (_x: number, z: number, near = 1e9) => {
      if (z < 20 || z > 28) return 0;
      const y = ((z - 20) / 8) * top;
      return y <= near + 1.5 ? y : 0;
    },
    collide: (x: number, z: number) => ({ x, z, hit: false, broke: [] }),
    broken: [],
  } as unknown as CollisionWorld;
}

function drive(v: Vehicle, world: CollisionWorld, s: number, watch: (v: Vehicle) => void): void {
  for (let t = 0; t < s; t += 1 / 60) {
    v.drive(1 / 60, { thr: 1, steer: 0, hand: false }, world, []);
    watch(v);
  }
}

describe('Ramps (F.13)', () => {
  it('a fast car flies off the lip, well above the ground, and lands', () => {
    const v = new Vehicle('car', 0xffffff, 0, -60, 0);
    v.kind = 'player';
    v.speed = 25;
    const world = rampWorld();
    let peak = 0;
    let flewFrom = 0;
    let landedAt = 0;
    drive(v, world, 7, (c) => {
      if (c.air && !flewFrom) flewFrom = c.z;
      if (c.air) peak = Math.max(peak, c.y);
      if (flewFrom && !c.air && !landedAt) landedAt = c.z;
    });
    expect(flewFrom).toBeGreaterThan(27);
    expect(peak).toBeGreaterThan(1.3);
    expect(landedAt - flewFrom).toBeGreaterThan(8);
    expect(v.air).toBe(false);
  });

  it('a low step or a slow car does not launch', () => {
    const slow = new Vehicle('car', 0xffffff, 0, 10, 0);
    slow.kind = 'player';
    let flew = false;
    for (let t = 0; t < 3; t += 1 / 60) {
      slow.drive(1 / 60, { thr: 0.15, steer: 0, hand: false }, rampWorld(), []);
      slow.speed = Math.min(slow.speed, 3);
      flew ||= slow.air;
    }
    expect(flew).toBe(false);
    const kerb = new Vehicle('car', 0xffffff, 0, -60, 0);
    kerb.kind = 'player';
    kerb.speed = 25;
    drive(kerb, rampWorld(0.2), 4, (c) => (flew ||= c.air));
    expect(flew).toBe(false);
  });
});
