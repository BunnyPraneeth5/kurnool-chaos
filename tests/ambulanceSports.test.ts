import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { CollisionWorld } from '../src/map/collision';
import { VEHICLES, VEHICLE_TYPES, vehicleColour } from '../src/vehicles/params';
import { Vehicle } from '../src/vehicles/vehicle';
import { MIX } from '../src/ai/traffic';
import { AMBU_HEAL_PER_S, AMBU_RATES, AMBU_SIREN_M, YIELD_BEHIND_M, ambuLevel, ambuNote, healInAmbulance, shouldYield, sirenActive } from '../src/vehicles/ambulance';
import { ENGINES, HORNS } from '../src/audio/clips';
import { buildVehicleMesh, AMBULANCE_BAR } from '../src/vehicles/models';
import { setAmbulanceLights } from '../src/modes/visuals';
import { SHOP } from '../src/economy/shop';
import { GARAGE_SIZE } from '../src/assets/garageVehicles';

const flat = {
  heightAt: () => 0,
  collide: (x: number, z: number) => ({ x, z, hit: false, broke: [] }),
  broken: [],
} as unknown as CollisionWorld;

describe('the two new vehicle types', () => {
  it('are appended after the old eight, so the network indices stay', () => {
    expect(VEHICLE_TYPES.slice(0, 8)).toEqual(['car', 'auto', 'bike', 'bus', 'lorry', 'suv', 'bicycle', 'bullockCart']);
    expect(VEHICLE_TYPES[8]).toBe('sports');
    expect(VEHICLE_TYPES[9]).toBe('ambulance');
  });

  it('have the numbers of the design note, and the garage model widths', () => {
    const s = VEHICLES.sports, a = VEHICLES.ambulance;
    expect([s.seats, s.top, s.acc, s.grip, s.slideGrip, s.mass]).toEqual([2, 39, 17, 5.2, 1.4, 0.9]);
    expect([a.seats, a.top, a.acc, a.grip, a.mass]).toEqual([3, 28, 12, 6, 2.2]);
    // len equals the model length, w the model width: the collision box matches the body.
    expect(s.len).toBe(GARAGE_SIZE.driftCoupe.len);
    expect(s.w).toBe(GARAGE_SIZE.driftCoupe.w);
    expect(a.len).toBe(GARAGE_SIZE.ambulance.len);
    expect(a.w).toBe(GARAGE_SIZE.ambulance.w);
    expect(s.top).toBeGreaterThan(VEHICLES.car.top);
    expect(s.grip).toBeLessThan(VEHICLES.car.grip);
  });

  it('have colours that repeat safely and an engine and a horn', () => {
    expect(vehicleColour('sports', 3)).not.toBe(vehicleColour('sports', 4));
    expect(vehicleColour('ambulance', 0)).toBe(vehicleColour('ambulance', 5));
    for (const t of ['sports', 'ambulance'] as const) {
      expect(ENGINES[t]).not.toBeNull();
      expect(HORNS[t].honk).toBeGreaterThan(0);
    }
    // The sports car has one more gear and changes quicker.
    expect(ENGINES.sports!.gears.length).toBeGreaterThan(ENGINES.car!.gears.length);
    expect(ENGINES.sports!.shift).toBeLessThan(ENGINES.car!.shift);
  });

  it('the sports car is in the shop at 450, the ambulance is not', () => {
    expect(SHOP.find((i) => i.vehicle === 'sports')?.price).toBe(450);
    expect(SHOP.some((i) => i.vehicle === 'ambulance')).toBe(false);
  });
});

describe('traffic mix', () => {
  it('adds up to 1 and holds every type once', () => {
    expect(MIX.reduce((s, [, p]) => s + p, 0)).toBeCloseTo(1, 10);
    expect(new Set(MIX.map(([t]) => t)).size).toBe(MIX.length);
    expect(MIX.find(([t]) => t === 'sports')![1]).toBe(0.015);
    expect(MIX.find(([t]) => t === 'ambulance')![1]).toBe(0.01);
  });
});

describe('sports car drift', () => {
  const drift = (type: 'car' | 'sports'): number => {
    const v = new Vehicle(type, 0xffffff, 0, 0, 0);
    for (let t = 0; t < 4; t += 1 / 60) v.drive(1 / 60, { thr: 1, steer: 0, hand: false }, flat, []);
    for (let t = 0; t < 1.2; t += 1 / 60) v.drive(1 / 60, { thr: 1, steer: 1, hand: true }, flat, []);
    let d = (v.a - v.va) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  };

  it('uses its own slideGrip: it slides further than the car under the handbrake', () => {
    expect(drift('sports')).toBeGreaterThan(drift('car'));
  });

  it('keeps the 1.9 default for a type without slideGrip', () => {
    expect(VEHICLES.car.slideGrip).toBeUndefined();
    expect(VEHICLES.sports.slideGrip).toBeLessThan(1.9);
  });
});

describe('giving way to a siren', () => {
  const siren = { x: 0, z: 0, a: 0, speed: 15 }; // heading +z
  it('yes: ahead of the siren in its lane, same way', () => {
    expect(shouldYield(0, 20, 0, siren)).toBe(true);
    expect(shouldYield(2, 34, 0.5, siren)).toBe(true);
  });
  it('no: behind it, too far, other lane, other way, or the siren is slow', () => {
    expect(shouldYield(0, -10, 0, siren)).toBe(false);
    expect(shouldYield(0, YIELD_BEHIND_M + 1, 0, siren)).toBe(false);
    expect(shouldYield(5, 20, 0, siren)).toBe(false);
    expect(shouldYield(0, 20, Math.PI, siren)).toBe(false);
    expect(shouldYield(0, 20, 1.0, siren)).toBe(false); // more than 45 degrees
    expect(shouldYield(0, 20, 0, { ...siren, speed: 2 })).toBe(false);
  });
  it('works when the siren points another way', () => {
    const east = { x: 100, z: 50, a: Math.PI / 2, speed: 12 }; // heading +x
    expect(shouldYield(120, 50, Math.PI / 2, east)).toBe(true);
    expect(shouldYield(100, 70, Math.PI / 2, east)).toBe(false);
  });
});

describe('siren and healing', () => {
  it('a siren sounds only on an unwrecked ambulance with it switched on', () => {
    expect(sirenActive('ambulance', true, 0, false)).toBe(true);
    expect(sirenActive('ambulance', false, 0, false)).toBe(false);
    expect(sirenActive('ambulance', true, 1, false)).toBe(false);
    expect(sirenActive('ambulance', true, 0, true)).toBe(false);
    expect(sirenActive('car', true, 0, false)).toBe(false);
  });

  it('an ambulance starts with the siren on, and the flag can be toggled', () => {
    const v = new Vehicle('ambulance', 0xf5f7fa, 0, 0, 0);
    expect(v.siren).toBe(true);
    v.siren = !v.siren;
    expect(sirenActive(v.type, v.siren, v.wreck, v.blown)).toBe(false);
  });

  it('heals 15 hp per second and stops at the maximum', () => {
    expect(AMBU_HEAL_PER_S).toBe(15);
    expect(healInAmbulance(50, 1)).toBe(65);
    expect(healInAmbulance(95, 1)).toBe(100);
    expect(healInAmbulance(100, 1)).toBe(100);
  });

  it('the hi-lo siren switches between two speeds every half second, heard to 120 m', () => {
    expect(AMBU_RATES[ambuNote(0.1)]).toBe(1.25);
    expect(AMBU_RATES[ambuNote(0.6)]).toBe(1.5);
    expect(ambuNote(1.1)).toBe(0);
    expect(ambuLevel(0)).toBe(1);
    expect(ambuLevel(AMBU_SIREN_M)).toBe(0);
    expect(ambuLevel(Infinity)).toBe(0);
    expect(ambuLevel(30)).toBeGreaterThan(ambuLevel(90));
  });
});

describe('ambulance roof lights', () => {
  const bar = (m: THREE.Object3D): THREE.Mesh => m.getObjectByName(AMBULANCE_BAR) as THREE.Mesh;

  it('only the ambulance has the pods, off at first, and every one shares two materials', () => {
    expect(bar(buildVehicleMesh('car', 0xffffff, false))).toBeUndefined();
    const a = buildVehicleMesh('ambulance', 0xf5f7fa, false), b = buildVehicleMesh('ambulance', 0xf5f7fa, false);
    expect(bar(a)).toBeDefined();
    setAmbulanceLights(a, true);
    setAmbulanceLights(b, true);
    expect(bar(a).material).toBe(bar(b).material);
    const on = bar(a).material;
    setAmbulanceLights(b, false);
    expect(bar(b).material).not.toBe(on);
    expect(bar(a).material).toBe(on);
  });

  it('switching lights on a vehicle without pods does nothing', () => {
    expect(() => setAmbulanceLights(buildVehicleMesh('car', 0xffffff, false), true)).not.toThrow();
    expect(() => setAmbulanceLights(null, true)).not.toThrow();
  });
});
