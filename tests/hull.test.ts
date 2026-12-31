import { describe, expect, it } from 'vitest';
import { crash, hullDistance, type Bumper } from '../src/vehicles/hull';
import { VEHICLES, type VehicleType } from '../src/vehicles/params';

const at = (type: VehicleType, x: number, z: number, a = 0): Bumper => ({ type, x, z, a });
const TYPES = Object.keys(VEHICLES) as VehicleType[];

describe('vehicle bodies', () => {
  it('touch where they are drawn to touch: nose, side and corner', () => {
    const { len, w } = VEHICLES.car;
    expect(crash(at('car', 0, len + 0.02), at('car', 0, 0))).toBeNull();
    expect(crash(at('car', 0, len - 0.1), at('car', 0, 0))!.z).toBeCloseTo(0.1);
    expect(crash(at('car', w + 0.02, 0), at('car', 0, 0))).toBeNull();
    expect(crash(at('car', w - 0.1, 0), at('car', 0, 0))!.x).toBeCloseTo(0.1);
    // A nose into the middle of a door used to go in deep: between two circles.
    const door = crash(at('car', (len + w) / 2 - 0.1, 0, Math.PI / 2), at('car', 0, 0))!;
    expect(door.x).toBeCloseTo(0.1);
  });

  it('the push always takes them clear of each other', () => {
    let hits = 0;
    for (const p of TYPES) for (const q of TYPES) for (let k = 0; k < 40; k++) {
      const a = at(p, Math.sin(k * 7.3) * 3, Math.cos(k * 3.1) * 4, k * 0.77), b = at(q, 0, 0, k * 1.9);
      const push = crash(a, b);
      if (!push) continue;
      hits++;
      expect(crash({ ...a, x: a.x + push.x * 1.001, z: a.z + push.z * 1.001 }, b)).toBeNull();
    }
    expect(hits).toBeGreaterThan(500);
  });

  it('distance to a body: from its side, its nose, its roof, and the push point is inside it', () => {
    for (const type of TYPES) {
      const { len, w } = VEHICLES[type], a = 0.6, s = Math.sin(a), c = Math.cos(a), v = at(type, 5, -3, a);
      const spot = (along: number, across: number) => hullDistance(v, 5 + s * along + c * across, -3 + c * along - s * across);
      expect(spot(0, w / 2 + 1).d).toBeCloseTo(1);
      expect(spot(len / 2 + 1, 0).d).toBeCloseTo(1);
      expect(spot(0, 0).d).toBeCloseTo(-w / 2);
      const near = spot(len / 2 + 1, w / 2 + 1);
      expect(hullDistance(v, near.cx, near.cz).d).toBeLessThan(0);
    }
  });
});
