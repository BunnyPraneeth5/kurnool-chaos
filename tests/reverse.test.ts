import { expect, it } from 'vitest';
import type { CollisionWorld } from '../src/map/collision';
import { REVERSE_TOP, VEHICLES, VEHICLE_TYPES } from '../src/vehicles/params';
import { Vehicle } from '../src/vehicles/vehicle';

// Reverse (Bunny, 2026-12-13): each vehicle backs up at a share of its own top speed,
// and still brakes first when it was rolling forwards.

const flat = {
  heightAt: () => 0,
  collide: (x: number, z: number) => ({ x, z, hit: false, broke: [] }),
  broken: [],
} as unknown as CollisionWorld;

function hold(v: Vehicle, thr: number, s: number): void {
  for (let t = 0; t < s; t += 1 / 60) v.drive(1 / 60, { thr, steer: 0, hand: false }, flat, []);
}

it('every vehicle reverses at its own share of top speed', () => {
  for (const type of VEHICLE_TYPES) {
    const v = new Vehicle(type, 0xffffff, 0, 0, 0);
    hold(v, -1, 20);
    expect(-v.speed, type).toBeGreaterThan(VEHICLES[type].top * REVERSE_TOP * 0.85);
    expect(-v.speed, type).toBeLessThanOrEqual(VEHICLES[type].top * REVERSE_TOP + 1e-6);
  }
  const bike = new Vehicle('bike', 0xffffff, 0, 0, 0);
  const cart = new Vehicle('bullockCart', 0xffffff, 0, 0, 0);
  hold(bike, -1, 20);
  hold(cart, -1, 20);
  expect(-bike.speed).toBeGreaterThan(-cart.speed * 3);
});

it('brakes first when rolling forwards, then backs up', () => {
  const v = new Vehicle('car', 0xffffff, 0, 0, 0);
  hold(v, 1, 3);
  const fwd = v.speed;
  expect(fwd).toBeGreaterThan(15);
  hold(v, -1, 0.3);
  expect(v.speed).toBeLessThan(fwd - 8); // the brake bites quickly
  hold(v, -1, 6);
  expect(v.speed).toBeLessThan(0);
});
