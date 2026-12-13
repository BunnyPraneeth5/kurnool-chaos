import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  GARAGE_COLOURS,
  GARAGE_IDS,
  GARAGE_SIZE,
  garageBeacon,
  garageGeometry,
  garageMaterial,
  setBeacon,
  type GarageId,
} from '../src/assets/garageVehicles';

function triCount(geo: THREE.BufferGeometry): number {
  return geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
}

describe('Garage vehicles (budget, bounds, caching, colours, beacons)', () => {
  it('uses one shared MeshLambertMaterial with vertexColors and map atlas', () => {
    expect(garageMaterial).toBeInstanceOf(THREE.MeshLambertMaterial);
    const mat = garageMaterial as THREE.MeshLambertMaterial;
    expect(mat.vertexColors).toBe(true);
    expect(mat.map).toBeInstanceOf(THREE.Texture);
  });

  it.each(GARAGE_IDS)('%s has one merged BufferGeometry within 5% of GARAGE_SIZE and grounded at y = 0', (id: GarageId) => {
    const geo = garageGeometry(id);
    expect(geo).toBeInstanceOf(THREE.BufferGeometry);
    expect(geo.attributes.position).toBeDefined();
    expect(geo.attributes.normal).toBeDefined();
    expect(geo.attributes.color).toBeDefined();
    expect(geo.attributes.uv).toBeDefined();

    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    expect(box.min.y).toBeCloseTo(0, 4);

    const w = box.max.x - box.min.x;
    const h = box.max.y - box.min.y;
    const len = box.max.z - box.min.z;
    const expected = GARAGE_SIZE[id];

    expect(Math.abs(len - expected.len) / expected.len).toBeLessThanOrEqual(0.05);
    expect(Math.abs(w - expected.w) / expected.w).toBeLessThanOrEqual(0.05);
    expect(Math.abs(h - expected.h) / expected.h).toBeLessThanOrEqual(0.05);

    // Centered on X and Z footprint
    expect(Math.abs(box.min.x + box.max.x)).toBeLessThan(1e-4);
    expect(Math.abs(box.min.z + box.max.z)).toBeLessThan(1e-4);

    // Report triangle count
    const tris = triCount(geo);
    expect(tris).toBeGreaterThan(100);
    console.info(`[garage] ${id}: ${tris} tris | ${len.toFixed(2)}m x ${w.toFixed(2)}m x ${h.toFixed(2)}m`);
  });

  it('caches geometry per id and colour', () => {
    for (const id of GARAGE_IDS) {
      const col = GARAGE_COLOURS[id][0];
      expect(garageGeometry(id, col)).toBe(garageGeometry(id, col));
      expect(garageGeometry(id)).toBe(garageGeometry(id));
    }
  });

  it.each(['auto', 'bossSuv', 'driftCoupe', 'streetfighter', 'lorry', 'bicycle'] as const)(
    '%s produces distinct vertex colour data for different body colours',
    (id) => {
      const [c1, c2] = GARAGE_COLOURS[id];
      const g1 = garageGeometry(id, c1);
      const g2 = garageGeometry(id, c2);
      expect(g1).not.toBe(g2);

      const a1 = g1.attributes.color.array as Float32Array;
      const a2 = g2.attributes.color.array as Float32Array;
      expect(a1.length).toBe(a2.length);
      let diffs = 0;
      for (let i = 0; i < a1.length; i++) {
        if (Math.abs(a1[i] - a2[i]) > 1e-4) diffs++;
      }
      expect(diffs).toBeGreaterThan(0);
    },
  );

  it('provides flashing beacon meshes only for police and ambulance', () => {
    for (const id of GARAGE_IDS) {
      const beacon = garageBeacon(id);
      if (id === 'police' || id === 'ambulance') {
        expect(beacon).toBeInstanceOf(THREE.Mesh);
        const mat = beacon!.material as THREE.MeshBasicMaterial;
        const offMap = mat.map;
        setBeacon(beacon!, true, 0.1);
        const phaseAMap = mat.map;
        setBeacon(beacon!, true, 0.35);
        const phaseBMap = mat.map;
        setBeacon(beacon!, false, 0.5);
        expect(mat.map).toBe(offMap);
        expect(phaseAMap).not.toBe(offMap);
        expect(phaseBMap).not.toBe(offMap);
        expect(phaseAMap).not.toBe(phaseBMap);
      } else {
        expect(beacon).toBeNull();
      }
    }
  });
});
