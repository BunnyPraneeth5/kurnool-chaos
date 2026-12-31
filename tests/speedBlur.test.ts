import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { blurAt } from '../src/world/speedBlur';
import { nextStep } from '../src/world/autoQuality';
import { tagLook } from '../src/net/remotePlayers';
import { buildVehicleMesh, isOpen, setRider } from '../src/vehicles/models';
import { VEHICLES, type VehicleType } from '../src/vehicles/params';

// Bunny's list of 2026-12-31: people in open vehicles, smaller names, motion blur at speed.

describe('motion blur', () => {
  it('is off in slow traffic, grows with speed and is full on a fast road, backwards too', () => {
    expect(blurAt(0)).toBe(0);
    expect(blurAt(10)).toBe(0);
    expect(blurAt(16)).toBeGreaterThan(0);
    expect(blurAt(22)).toBeGreaterThan(blurAt(16));
    expect(blurAt(30)).toBe(1);
    expect(blurAt(-22)).toBe(blurAt(22));
  });

  it('is given up early on a slow device, after the sun shadows', () => {
    expect(nextStep({ shadow: true, blur: true, pixelRatio: 2, glow: true, fewer: false })).toBe('noShadow');
    expect(nextStep({ blur: true, pixelRatio: 2, glow: true, fewer: false })).toBe('noBlur');
    expect(nextStep({ blur: true, pixelRatio: 0.75, glow: false, fewer: true })).toBe('noBlur');
  });
});

describe('people in vehicles', () => {
  it('show their driver in open vehicles only', () => {
    const open = (Object.keys(VEHICLES) as VehicleType[]).filter((t) => isOpen(t)).sort();
    expect(open).toEqual(['auto', 'bicycle', 'bike', 'bullockCart']);
    for (const t of Object.keys(VEHICLES) as VehicleType[]) {
      const mesh: THREE.Object3D = buildVehicleMesh(t, 0xf2c230);
      setRider(mesh, 0xffd21f);
      expect(!!mesh.getObjectByName('rider'), t).toBe(isOpen(t));
      setRider(mesh, null);
      expect(mesh.getObjectByName('rider')).toBeUndefined();
    }
  });
});

describe('name over a friend', () => {
  it('gets smaller and fainter with distance, but stays readable', () => {
    expect(tagLook(5).scale).toBe(1);
    expect(tagLook(60).scale).toBeLessThan(1);
    expect(tagLook(300).scale).toBeGreaterThan(0.7);
    expect(tagLook(300).alpha).toBeGreaterThan(0.5);
  });
});
