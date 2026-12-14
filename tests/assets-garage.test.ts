import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  GARAGE_COLOURS,
  GARAGE_IDS,
  GARAGE_PART,
  GARAGE_SEATS,
  GARAGE_SIZE,
  garageBaseGeometry,
  garageBeacon,
  garageGeometry,
  garageMaterial,
  setBeacon,
  type GarageId,
} from '../src/assets/garageVehicles';

function triCount(geo: THREE.BufferGeometry): number {
  return geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
}

const FIXED_IDS = new Set<GarageId>(['police', 'ambulance', 'expressBus', 'bullockCart']);

const EXPECTED_SEAT_COUNTS: Record<GarageId, number> = {
  familyCar: 4,
  driftCoupe: 2,
  bossSuv: 4,
  police: 4,
  ambulance: 3,
  auto: 3,
  streetfighter: 2,
  scooter: 2,
  bicycle: 1,
  lorry: 3,
  cityBus: 8,
  expressBus: 8,
  bullockCart: 3,
};

describe('Garage vehicles (budget, bounds, caching, colours, beacons, parts, seats)', () => {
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
    expect(geo.attributes.part).toBeDefined();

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

    const tris = triCount(geo);
    expect(tris).toBeGreaterThan(100);
    console.info(`[garage] ${id}: ${tris} tris | ${len.toFixed(2)}m x ${w.toFixed(2)}m x ${h.toFixed(2)}m`);
  });

  it('meets strict size (within 3%) and triangle budgets for the 3 new vehicles', () => {
    const check3 = (id: GarageId, target: { len: number; w: number; h?: number }, maxTris?: number): void => {
      const geo = garageGeometry(id);
      geo.computeBoundingBox();
      const box = geo.boundingBox!;
      const len = box.max.z - box.min.z;
      const w = box.max.x - box.min.x;
      const h = box.max.y - box.min.y;
      expect(Math.abs(len - target.len) / target.len).toBeLessThanOrEqual(0.03);
      expect(Math.abs(w - target.w) / target.w).toBeLessThanOrEqual(0.03);
      if (target.h !== undefined) {
        expect(Math.abs(h - target.h) / target.h).toBeLessThanOrEqual(0.03);
      }
      if (maxTris !== undefined) {
        expect(triCount(geo)).toBeLessThanOrEqual(maxTris);
      }
    };

    check3('familyCar', { len: 4.3, w: 1.9, h: 1.5 }, 4000);
    check3('cityBus', { len: 9.6, w: 2.6, h: 3.2 }, 7000);
    check3('scooter', { len: 1.85, w: 0.7 });
  });

  it.each(GARAGE_IDS)('%s has valid part tags (0..3) and lamp vertices', (id: GarageId) => {
    const geo = garageGeometry(id);
    const partAttr = geo.attributes.part as THREE.BufferAttribute;
    expect(partAttr.itemSize).toBe(1);
    expect(partAttr.array).toBeInstanceOf(Float32Array);
    expect(partAttr.count).toBe(geo.attributes.position.count);

    const counts = [0, 0, 0, 0];
    for (let i = 0; i < partAttr.count; i++) {
      const v = partAttr.getX(i);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(GARAGE_PART.fixed);
      expect(v).toBeLessThanOrEqual(GARAGE_PART.tail);
      counts[v]++;
    }

    if (FIXED_IDS.has(id)) {
      expect(counts[GARAGE_PART.paint]).toBe(0);
    } else {
      expect(counts[GARAGE_PART.paint]).toBeGreaterThan(0);
    }

    if (id !== 'bullockCart') {
      expect(counts[GARAGE_PART.headlight]).toBeGreaterThan(0);
      expect(counts[GARAGE_PART.tail]).toBeGreaterThan(0);
    }
  });

  it.each(GARAGE_IDS)('%s garageBaseGeometry has white paint vertices and matching vertex count', (id: GarageId) => {
    const base = garageBaseGeometry(id);
    const sample = garageGeometry(id);
    expect(garageBaseGeometry(id)).toBe(base);
    expect(base.attributes.position.count).toBe(sample.attributes.position.count);

    const part = base.attributes.part as THREE.BufferAttribute;
    const col = base.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < part.count; i++) {
      if (part.getX(i) === GARAGE_PART.paint) {
        expect(col.getX(i)).toBeCloseTo(1, 5);
        expect(col.getY(i)).toBeCloseTo(1, 5);
        expect(col.getZ(i)).toBeCloseTo(1, 5);
      }
    }
  });

  it.each(GARAGE_IDS)('%s GARAGE_SEATS has exact seat count and every seat inside bounding box', (id: GarageId) => {
    const seats = GARAGE_SEATS[id];
    expect(seats).toHaveLength(EXPECTED_SEAT_COUNTS[id]);

    const geo = garageGeometry(id);
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    for (const [x, y, z] of seats) {
      expect(x).toBeGreaterThanOrEqual(box.min.x);
      expect(x).toBeLessThanOrEqual(box.max.x);
      expect(y).toBeGreaterThanOrEqual(box.min.y);
      expect(y).toBeLessThanOrEqual(box.max.y);
      expect(z).toBeGreaterThanOrEqual(box.min.z);
      expect(z).toBeLessThanOrEqual(box.max.z);
    }
  });

  it('caches geometry per id and colour', () => {
    for (const id of GARAGE_IDS) {
      const col = GARAGE_COLOURS[id][0];
      expect(garageGeometry(id, col)).toBe(garageGeometry(id, col));
      expect(garageGeometry(id)).toBe(garageGeometry(id));
    }
  });

  it.each(['auto', 'bossSuv', 'driftCoupe', 'streetfighter', 'lorry', 'bicycle', 'familyCar', 'cityBus', 'scooter'] as const)(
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
