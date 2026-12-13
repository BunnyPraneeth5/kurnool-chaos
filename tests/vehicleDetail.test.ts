import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { garageMaterial } from '../src/assets/garageVehicles';
import { DETAIL_NEAR, buildVehicleMesh, detailGeometry, setDamageLook } from '../src/vehicles/models';
import { VEHICLES, VEHICLE_TYPES, vehicleColour } from '../src/vehicles/params';

// Detailed models up close (Antigravity's garage vehicles, Bunny 2026-12-13).

/** Runs the mesh's draw hook as if a camera stood `d` metres in front of it. */
function drawFrom(mesh: THREE.Mesh, d: number): void {
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(0, 0, d);
  cam.updateMatrixWorld();
  mesh.updateMatrixWorld();
  mesh.onBeforeRender(null as never, null as never, cam, mesh.geometry, mesh.material as THREE.Material, null as never);
}

describe('detailed bodies', () => {
  it('match the length of the light body for every type that has one', () => {
    for (const t of VEHICLE_TYPES) {
      const geo = detailGeometry(t, vehicleColour(t, 0));
      if (!geo) continue;
      geo.computeBoundingBox();
      const box = geo.boundingBox!;
      expect(box.max.z - box.min.z).toBeCloseTo(VEHICLES[t].len, 1);
      expect(box.min.y).toBeCloseTo(0, 2); // wheels on the road
    }
  });

  it('leave the bus on its light body (no detailed bus of its length yet)', () => {
    expect(detailGeometry('bus', vehicleColour('bus', 0))).toBeNull();
  });

  it('are shared between vehicles of the same type and colour', () => {
    expect(detailGeometry('car', 0xe4573d)).toBe(detailGeometry('car', 0xe4573d));
  });
});

describe('near and far', () => {
  it('swaps to the detailed body near the camera and back far away', () => {
    const mesh = buildVehicleMesh('auto', vehicleColour('auto', 0), false) as THREE.Mesh;
    const light = mesh.geometry;
    drawFrom(mesh, DETAIL_NEAR - 5);
    expect(mesh.material).toBe(garageMaterial);
    expect(mesh.geometry).toBe(detailGeometry('auto', vehicleColour('auto', 0)));
    drawFrom(mesh, DETAIL_NEAR + 3); // inside the margin: stays detailed
    expect(mesh.material).toBe(garageMaterial);
    drawFrom(mesh, DETAIL_NEAR + 20);
    expect(mesh.geometry).toBe(light);
    expect(mesh.material).not.toBe(garageMaterial);
  });

  it('shows damage on the light body even up close, and the detail again once repaired', () => {
    const mesh = buildVehicleMesh('car', vehicleColour('car', 2), false) as THREE.Mesh;
    drawFrom(mesh, 10);
    expect(mesh.material).toBe(garageMaterial);
    setDamageLook(mesh, 40);
    expect(mesh.material).not.toBe(garageMaterial);
    setDamageLook(mesh, 0, true);
    expect(mesh.material).not.toBe(garageMaterial);
    setDamageLook(mesh, 100);
    expect(mesh.material).toBe(garageMaterial);
  });

  it('keeps cop cars (with the light bar) on their own body', () => {
    const mesh = buildVehicleMesh('car', 0xf4f1ea, false) as THREE.Mesh;
    const bar = new THREE.Group();
    bar.name = 'policebar';
    mesh.add(bar);
    drawFrom(mesh, 10);
    expect(mesh.material).not.toBe(garageMaterial);
  });

  it('keeps the bus light at any distance', () => {
    const mesh = buildVehicleMesh('bus', vehicleColour('bus', 0), false) as THREE.Mesh;
    const light = mesh.geometry;
    drawFrom(mesh, 5);
    expect(mesh.geometry).toBe(light);
  });
});
