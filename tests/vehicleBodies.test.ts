import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GARAGE_PART } from '../src/assets/garageVehicles';
import { PART_NEON, PART_WORDS } from '../src/police/kit';
import { isLook, LOOKS, lookShape } from '../src/vehicles/looks';
import { AUTO_LINES } from '../src/vehicles/looks/small';
import {
  bodyGeometry, bodyId, buildVehicleMesh, seatPoint, seatedFigure, sameWords, setDamageLook, setPoliceBody,
  setRider, setVehicleLamps, underGlow, vehicleWarmup,
} from '../src/vehicles/models';
import { setPoliceLook } from '../src/modes/visuals';
import { VEHICLES, VEHICLE_TYPES, vehicleColour, type VehicleType } from '../src/vehicles/params';

// The smooth looks (A.15f, Bunny 2026-12-31) at every distance and in every state.

const body = (type: VehicleType, ci = 0): THREE.Mesh => buildVehicleMesh(type, vehicleColour(type, ci), false) as THREE.Mesh;
const dent = (mesh: THREE.Mesh): number => ((mesh.material as THREE.Material).userData.uDent as { value: number }).value;

describe('vehicle bodies', () => {
  it('every type wears a look at its game length, wheels on the road', () => {
    for (const t of VEHICLE_TYPES) {
      const geo = bodyGeometry(bodyId(t));
      geo.computeBoundingBox();
      expect(geo.boundingBox!.max.z - geo.boundingBox!.min.z).toBeCloseTo(VEHICLES[t].len, 1);
      expect(geo.boundingBox!.min.y).toBeCloseTo(0, 2);
    }
  });

  it('the colour picks the small car, the express bus and the boss', () => {
    expect(bodyId('car')).toBe('familyCar');
    expect(bodyId('bus')).toBe('cityBus');
    expect(bodyId('car', true, undefined, vehicleColour('car', 0))).toBe('police');
    expect(bodyId('bike', false, 'scooter')).toBe('scooter');
    const cars = Array.from({ length: 8 }, (_, i) => bodyId('car', false, undefined, vehicleColour('car', i)));
    expect(cars.filter((c) => c === 'smallCar').length).toBe(4);
    expect(Array.from({ length: 3 }, (_, i) => bodyId('bus', false, undefined, vehicleColour('bus', i)))).toEqual(['cityBus', 'expressBus', 'cityBus']);
    // White is the gang's: no ordinary SUV says BOSS.
    for (let i = 0; i < 10; i++) expect(bodyId('suv', false, undefined, vehicleColour('suv', i))).toBe('suv');
    expect(bodyId('suv', false, undefined, 0xffffff)).toBe('bossSuv');
  });

  it('are light enough for a street full of them, with lamps in front and behind', () => {
    for (const id of LOOKS) {
      const g = lookShape(id).body, part = g.attributes.part, pos = g.attributes.position;
      expect(pos.count / 3, id).toBeLessThan(4600);
      let head = -Infinity, tail = Infinity;
      for (let i = 0; i < part.count; i++) {
        for (const v of [pos.getX(i), pos.getY(i), pos.getZ(i)]) if (!Number.isFinite(v)) throw new Error(`${id}: a broken corner`);
        if (part.getX(i) === GARAGE_PART.headlight) head = Math.max(head, pos.getZ(i));
        if (part.getX(i) === GARAGE_PART.tail) tail = Math.min(tail, pos.getZ(i));
      }
      if (id === 'bullockCart') continue; // it has none
      expect(head, id).toBeGreaterThan(g.boundingBox!.max.z * 0.4);
      expect(tail, id).toBeLessThan(g.boundingBox!.min.z * 0.5);
    }
  });

  it('are one model per type, whatever the colour', () => {
    const a = body('car', 2), b = body('car', 3);
    expect(a.geometry).toBe(b.geometry);
    expect(a.material).not.toBe(b.material); // each car holds its own paint
  });

  it('carry white paint and the part tags the shader reads', () => {
    const geo = bodyGeometry('familyCar');
    const part = geo.attributes.part, col = geo.attributes.color;
    const seen = new Set<number>();
    for (let i = 0; i < part.count; i++) {
      seen.add(part.getX(i));
      if (part.getX(i) === GARAGE_PART.paint) expect(col.getX(i) + col.getY(i) + col.getZ(i)).toBeGreaterThan(0.5);
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3, PART_NEON]);
  });

  it('autos show one of their funny lines behind, and keep it when somebody takes them', () => {
    const { count, step } = lookShape('auto').words, part = lookShape('auto').body.attributes.part;
    expect(count).toBe(AUTO_LINES.length);
    expect(step).toBeGreaterThan(0);
    expect(Array.from(part.array).filter((p) => p === PART_WORDS).length).toBe(6);
    const shift = (m: THREE.Mesh): number => ((m.material as THREE.Material).userData.uWords as { value: number }).value;
    const autos = Array.from({ length: 60 }, () => body('auto'));
    for (const a of autos) expect(Math.round(shift(a) / step)).toBeLessThan(count);
    expect(new Set(autos.map(shift)).size).toBeGreaterThan(1);
    const other = autos.find((a) => shift(a) !== shift(autos[0]))!;
    sameWords(autos[0], other);
    expect(shift(other)).toBe(shift(autos[0]));
    expect(shift(body('car'))).toBe(0);
  });

  it('some light the road under them; ordinary cars, carts and the police do not', () => {
    for (const t of ['auto', 'bike', 'suv', 'sports', 'lorry'] satisfies VehicleType[]) expect(underGlow(body(t)), t).toBeTruthy();
    for (const t of ['car', 'bullockCart', 'ambulance'] satisfies VehicleType[]) expect(underGlow(body(t)), t).toBeNull();
    const cop = body('car');
    setPoliceBody(cop, true);
    expect(underGlow(cop)).toBeNull();
  });

  it('the delivery scooter goes on a bike', () => {
    const mesh = buildVehicleMesh('bike', 0x1e8f4e, false, 'scooter') as THREE.Mesh;
    expect(mesh.geometry).toBe(bodyGeometry('scooter'));
  });
});

describe('damage on the body', () => {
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
    expect(mesh.geometry).toBe(bodyGeometry('police'));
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

describe('seats', () => {
  it('every seat of every type comes from its own body, inside it', () => {
    for (const t of VEHICLE_TYPES) {
      const id = bodyId(t);
      if (!isLook(id)) throw new Error(`${t} has no look`);
      expect(lookShape(id).seats.length).toBeGreaterThanOrEqual(VEHICLES[t].seats);
      const box = lookShape(id).body.boundingBox!;
      for (let s = 0; s < VEHICLES[t].seats; s++) {
        const [x, , z] = seatPoint(t, s);
        expect(Math.abs(x)).toBeLessThan(box.max.x);
        expect(z).toBeGreaterThan(box.min.z);
        expect(z).toBeLessThan(box.max.z);
      }
    }
  });

  it('the driver sits on the right (-x) in a car, the rider on the scooter in the middle', () => {
    expect(seatPoint('car', 0)[0]).toBeLessThan(0);
    expect(seatPoint('car', 1)[0]).toBeGreaterThan(0);
    expect(seatPoint('bike', 0, 'scooter')[0]).toBe(0);
  });

  it('places passengers and riders at their seat points', () => {
    const fig = seatedFigure('bus', 5, 0xffffff);
    expect(fig.position.toArray()).toEqual(seatPoint('bus', 5));
    const scooter = buildVehicleMesh('bike', 0x1e8f4e, false, 'scooter');
    setRider(scooter, 0xffd21f);
    expect(scooter.getObjectByName('rider')!.position.toArray()).toEqual(seatPoint('bike', 0, 'scooter'));
  });
});

describe('lamps', () => {
  it('glow with the street lamps, one shared value for every vehicle', () => {
    const a = body('car'), b = body('lorry');
    const uniforms: Record<string, { value: unknown }>[] = [];
    for (const m of [a, b]) {
      const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '#include <common>', fragmentShader: '#include <common>' };
      (m.material as THREE.Material).onBeforeCompile(shader as never, null as never);
      uniforms.push(shader.uniforms);
    }
    expect(uniforms[0].uLamps).toBe(uniforms[1].uLamps);
    setVehicleLamps(0.8);
    expect(uniforms[0].uLamps.value).toBe(0.8);
    setVehicleLamps(0);
  });
});

describe('warm-up', () => {
  it('holds every body once and leaves after two frames', () => {
    const scene = new THREE.Scene();
    const group = vehicleWarmup();
    scene.add(group);
    expect(group.children.length).toBe(LOOKS.length + 6); // + the police car and the five police bodies (A.15b)
    const first = group.children[0];
    const after = (): void => first.onAfterRender(null as never, scene, null as never, null as never, null as never, null as never);
    after();
    expect(group.parent).toBe(scene);
    after();
    expect(group.parent).toBeNull();
  });
});
