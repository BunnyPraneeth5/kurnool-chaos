import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { garageGeometry } from '../src/assets/garageVehicles';
import { bodyGeometry, bodyId, buildVehicleMesh, setDamageLook, setPoliceBody, vehicleWarmup } from '../src/vehicles/models';
import { setPoliceLook } from '../src/modes/visuals';
import { VEHICLES, VEHICLE_TYPES, vehicleColour } from '../src/vehicles/params';

// Garage bodies at every distance and in every state (Bunny 2026-12-14).

const body = (type: Parameters<typeof buildVehicleMesh>[0], ci = 0): THREE.Mesh =>
  buildVehicleMesh(type, vehicleColour(type, ci), false) as THREE.Mesh;
const dent = (mesh: THREE.Mesh): number => ((mesh.material as THREE.Material).userData.uDent as { value: number }).value;

describe('garage bodies', () => {
  it('fit the game length of every type that has one, wheels on the road', () => {
    for (const t of VEHICLE_TYPES) {
      const id = bodyId(t);
      if (!id) continue;
      const geo = bodyGeometry(t, id);
      geo.computeBoundingBox();
      expect(geo.boundingBox!.max.z - geo.boundingBox!.min.z).toBeCloseTo(VEHICLES[t].len, 1);
      expect(geo.boundingBox!.min.y).toBeCloseTo(0, 2);
    }
  });

  it('are one model per type, whatever the colour', () => {
    const a = body('car', 0), b = body('car', 3);
    expect(a.geometry).toBe(b.geometry);
    expect(a.material).not.toBe(b.material); // each car holds its own paint
  });

  it('mark the paint, which the material tints to the vehicle colour', () => {
    const geo = bodyGeometry('car', 'driftCoupe');
    const paint = geo.attributes.paint;
    const col = geo.attributes.color;
    const red = garageGeometry('driftCoupe', 0xe4573d).attributes.color;
    let painted = 0;
    const c = new THREE.Color(0xe4573d);
    for (let i = 0; i < paint.count; i++) {
      // What the chip draws (white paint times the vehicle colour) is what the garage builds in that colour.
      const k = paint.getX(i) ? c : new THREE.Color(1, 1, 1);
      expect(col.getX(i) * k.r).toBeCloseTo(red.getX(i), 5);
      expect(col.getY(i) * k.g).toBeCloseTo(red.getY(i), 5);
      expect(col.getZ(i) * k.b).toBeCloseTo(red.getZ(i), 5);
      painted += paint.getX(i);
    }
    expect(painted).toBeGreaterThan(100);
    expect(painted).toBeLessThan(paint.count);
  });

  it('leave fixed liveries unpainted', () => {
    const paint = bodyGeometry('bullockCart', 'bullockCart').attributes.paint;
    for (let i = 0; i < paint.count; i++) expect(paint.getX(i)).toBe(0);
  });

  it('keep the light body only for the bus (no 9.6 m garage bus yet)', () => {
    expect(bodyId('bus')).toBeNull();
    for (const t of VEHICLE_TYPES) if (t !== 'bus') expect(bodyId(t)).not.toBeNull();
  });
});

describe('damage on the garage body', () => {
  it('dents and darkens the same model, never swaps it', () => {
    const mesh = body('auto');
    const geo = mesh.geometry;
    const mat = mesh.material as THREE.MeshLambertMaterial;
    expect(dent(mesh)).toBe(0);
    setDamageLook(mesh, 40);
    expect(mesh.geometry).toBe(geo);
    expect(mesh.material).toBe(mat);
    expect(dent(mesh)).toBeGreaterThan(0);
    expect(mat.color.getHex()).not.toBe(0xffffff);
    setDamageLook(mesh, 0, true);
    expect(mesh.geometry).toBe(geo);
    expect(mat.color.getHex()).toBe(new THREE.Color(0x2e2a2a).getHex());
    setDamageLook(mesh, 100);
    expect(dent(mesh)).toBe(0);
    expect(mat.color.getHex()).toBe(0xffffff);
  });
});

describe('cop car', () => {
  it('wears the police car with flashing roof pods, and goes back to a car', () => {
    const mesh = body('car');
    const car = mesh.geometry;
    setPoliceLook(mesh, true);
    expect(mesh.geometry).toBe(bodyGeometry('car', 'police'));
    expect(mesh.getObjectByName('policebar')).toBeTruthy();
    setPoliceLook(mesh, false);
    expect(mesh.geometry).toBe(car);
    expect(mesh.getObjectByName('policebar')).toBeUndefined();
  });

  it('keeps other vehicles on their own body under the light bar', () => {
    const mesh = body('bike');
    const geo = mesh.geometry;
    setPoliceBody(mesh, true); // the bar itself needs a canvas, so only the body is checked here
    expect(mesh.geometry).toBe(geo);
  });
});

describe('warm-up', () => {
  it('holds every body once and leaves after two frames', () => {
    const scene = new THREE.Scene();
    const group = vehicleWarmup();
    scene.add(group);
    expect(group.children.length).toBe(VEHICLE_TYPES.length + 1);
    const first = group.children[0];
    const after = (): void => first.onAfterRender(null as never, scene, null as never, null as never, null as never, null as never);
    after();
    expect(group.parent).toBe(scene);
    after();
    expect(group.parent).toBeNull();
  });
});
