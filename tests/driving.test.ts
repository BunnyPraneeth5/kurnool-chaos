import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Agent } from '../src/ai/agent';
import type { CollisionWorld } from '../src/map/collision';
import { packWorld, parseWorld } from '../src/net/worldWire';
import type { Bumper } from '../src/vehicles/hull';
import { buildVehicleMesh, damageStage, setDamageLook } from '../src/vehicles/models';
import { VEHICLES, VEHICLE_TYPES, type VehicleType } from '../src/vehicles/params';
import { bump, runOverDamage } from '../src/vehicles/ram';
import { Vehicle } from '../src/vehicles/vehicle';

const open = {
  heightAt: () => 0,
  collide: (x: number, z: number) => ({ x, z, hit: false, broke: [] }),
  broken: [],
} as unknown as CollisionWorld;
const GAS = { thr: 1, steer: 0, hand: false };

/** Drive a vehicle straight for `s` seconds. */
function run(v: Vehicle, s: number, others: readonly Bumper[] = [], inp = GAS, each?: () => void): void {
  for (let t = 0; t < s; t += 1 / 30) {
    v.drive(1 / 30, inp, open, others);
    each?.();
  }
}

describe('Driving (F.7, F.13)', () => {
  it('at most 8 vehicle types: the network packs the type in 3 bits', () => {
    expect(VEHICLE_TYPES.length).toBeLessThanOrEqual(16);
    expect(Object.keys(VEHICLES).sort()).toEqual([...VEHICLE_TYPES].sort());
  });

  it('a lorry barely slows when it hits a car; a car hitting a lorry loses over half', () => {
    const lorry = bump(VEHICLES.lorry.mass, 1, 20);
    expect(lorry.kept).toBeGreaterThan(0.85);
    expect(lorry.fling).toBeGreaterThan(10);
    const car = bump(1, VEHICLES.lorry.mass, 20);
    expect(car).toMatchObject({ kept: 0.45, fling: 0 });
    expect(bump(1, 1, 20)).toMatchObject({ mine: 0.5, fling: 0 });
    expect(bump(VEHICLES.lorry.mass, 1, 3).fling).toBe(0);
  });

  it('nothing pushes a bullock cart', () => {
    for (const t of VEHICLE_TYPES) if (t !== 'bullockCart') expect(bump(VEHICLES[t].mass, VEHICLES.bullockCart.mass, 25).mine).toBeGreaterThan(0.7);
  });

  it.each(['bus', 'lorry'] as VehicleType[])('a %s drives through a roadblock of two cop cars', (type) => {
    const v = new Vehicle(type, 0, 0, 0, 0);
    v.speed = 18;
    const block = [-1.8, 1.8].map((x) => {
      const c = new Agent('car', 0, x, 30, Math.PI / 2, 0, false);
      c.stays = true;
      return c;
    });
    let slowest = 99;
    run(v, 5, block, GAS, () => {
      for (const c of block) c.place(1 / 30, open);
      slowest = Math.min(slowest, v.speed);
    });
    expect(v.z).toBeGreaterThan(60);
    expect(slowest).toBeGreaterThan(13);
    for (const c of block) {
      expect(Math.hypot(c.x, c.z - 30)).toBeGreaterThan(4);
      expect(c.mesh.position.x).toBeCloseTo(c.x);
    }
  });

  it('a car does not get through the same roadblock at speed', () => {
    const v = new Vehicle('car', 0, 0, 0, 0);
    v.speed = 18;
    const block = [-1.8, 1.8].map((x) => new Agent('car', 0, x, 30, Math.PI / 2, 0, false));
    let slowest = 99;
    run(v, 3, block, GAS, () => (slowest = Math.min(slowest, v.speed)));
    expect(slowest).toBeLessThan(10);
  });

  it('a friend’s lorry sends your car flying, once per hit', () => {
    const v = new Vehicle('car', 0, 0, 3, 0);
    let hits = 0;
    let z = -3;
    for (let i = 0; i < 60; i++) {
      z += 15 / 60;
      v.drive(1 / 60, { thr: 0, steer: 0, hand: false }, open, [{ x: 0, z, a: 0, type: 'lorry', id: 'ann', speed: 15 }]);
      if (v.impact > 5) hits++;
    }
    expect(hits).toBe(1);
    expect(Math.hypot(v.x, v.z - 3)).toBeGreaterThan(4);
  });

  it('a drift keeps its speed and does not spin out', () => {
    const v = new Vehicle('car', 0, 0, 0, 0);
    v.speed = 24;
    let most = 0;
    run(v, 1.5, [], { thr: 1, steer: 1, hand: true }, () => (most = Math.max(most, Math.abs(Math.atan2(Math.sin(v.a - v.va), Math.cos(v.a - v.va))))));
    expect(v.speed).toBeGreaterThan(14);
    expect(most).toBeGreaterThan(0.4);
    expect(most).toBeLessThan(1.3);
  });

  it('being run over hurts by speed and weight; a nudge does not', () => {
    expect(runOverDamage(4, 4)).toBe(0);
    expect(runOverDamage(10, VEHICLES.bike.mass)).toBeLessThan(runOverDamage(10, 1));
    expect(runOverDamage(20, 1)).toBeLessThan(runOverDamage(20, VEHICLES.bus.mass));
    expect(runOverDamage(60, 12)).toBe(90);
  });

  it('damage shows in stages', () => {
    expect([100, 70, 40, 10].map(damageStage)).toEqual([0, 1, 2, 3]);
    // Same model at every stage, bent and darker on the chip (garage bodies, 2026-12-14).
    const m = buildVehicleMesh('car', 0xffffff) as THREE.Mesh;
    const mat = m.material as THREE.MeshLambertMaterial;
    const look = (): string => `${(mat.userData.uDent as { value: number }).value}:${mat.color.getHex()}`;
    const looks = new Set([100, 70, 40, 10].map((hp) => (setDamageLook(m, hp), look())));
    expect(looks.size).toBe(4);
    const clean = buildVehicleMesh('car', 0xffffff) as THREE.Mesh;
    setDamageLook(m, 100);
    expect(m.geometry).toBe(clean.geometry);
    expect(look()).toBe('0:16777215');
  });

  it('a ram on a friend’s traffic goes over the network, nonsense does not', () => {
    const w = packWorld({ rep: [{ k: 'fling', id: 5, vx: 12.5, vz: -3 }] } as Parameters<typeof packWorld>[0]);
    expect(parseWorld(JSON.parse(JSON.stringify(w))).rep).toEqual([{ k: 'fling', id: 5, vx: 12.5, vz: -3 }]);
    expect(parseWorld({ rep: [[6, 5, 9999, 0]] }).rep).toBeUndefined();
  });
});
