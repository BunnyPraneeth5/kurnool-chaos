import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { BEAM_MAX, Headlights, headlightSpot, tailSpot } from '../src/vehicles/headlights';
import { buildVehicleMesh, setLightsOn } from '../src/vehicles/models';
import { vehicleColour, type VehicleType } from '../src/vehicles/params';
import { hdrUniform, lampBoost, setHdr, whenHdr } from '../src/world/hdr';

// Headlight beams and lamps brighter than white (Bunny, 2026-12-30).

const flat = (): number => 0;
const body = (type: VehicleType = 'car', ci = 0): THREE.Mesh => buildVehicleMesh(type, vehicleColour(type, ci), false) as THREE.Mesh;
const part = (h: Headlights, name: string): THREE.Object3D => h.group.children.find((c) => c.name === name)!;
/** A camera away from the vehicles other tests made. */
const cameraAt = (x: number): THREE.PerspectiveCamera => {
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(x, 2, 0);
  cam.updateMatrixWorld();
  return cam;
};

describe('headlight beams', () => {
  it('are off by day, and light a fixed number of the nearest vehicles at night', () => {
    const scene = new THREE.Scene(), cam = cameraAt(10000), h = new Headlights();
    for (let i = 0; i < BEAM_MAX.high + 10; i++) {
      const m = body('car', i);
      m.position.set(10000 + i, 0, 5);
      scene.add(m);
    }
    h.update(cam, true, flat, 0);
    expect(h.count).toBe(0);
    expect(h.busy).toBe(false);
    expect(h.glows.visible).toBe(false);
    for (let k = 0; k < 2; k++) { // no growth over frames
      h.update(cam, true, flat, 1);
      expect(h.count).toBe(BEAM_MAX.high);
    }
    expect(h.glows.visible).toBe(true);
    h.update(cam, false, flat, 1);
    expect(h.count).toBe(BEAM_MAX.low);
  });

  it('are drawn in the scene on phones only', () => {
    const scene = new THREE.Scene(), cam = cameraAt(20000), h = new Headlights(), m = body();
    m.position.set(20003, 0, 0);
    scene.add(m);
    h.update(cam, true, flat, 1);
    expect([h.busy, part(h, 'headlight beams').visible, part(h, 'lit road').visible]).toEqual([true, false, false]);
    h.update(cam, false, flat, 1);
    expect([part(h, 'headlight beams').visible, part(h, 'lit road').visible]).toEqual([true, true]);
  });

  it('skip vehicles that are parked, removed, far away, burnt out or have no lamps', () => {
    const scene = new THREE.Scene(), cam = cameraAt(50000), h = new Headlights();
    const at = (x: number, type: VehicleType = 'car'): THREE.Mesh => {
      const m = body(type);
      m.position.set(50000 + x, 0, 0);
      scene.add(m);
      return m;
    };
    at(5);
    at(500);
    at(6).userData.blown = true;
    scene.remove(at(7));
    at(8, 'bicycle');
    at(9, 'bullockCart');
    const parked = at(10);
    setLightsOn(parked, false);
    h.update(cam, true, flat, 1);
    expect(h.count).toBe(1);
    setLightsOn(parked, true); // someone got in
    h.update(cam, true, flat, 1);
    expect(h.count).toBe(2);
  });

  it('start at the lamps: in front, off the ground, one in the middle for a bike', () => {
    for (const t of ['car', 'auto', 'bike', 'bus', 'lorry', 'suv', 'ambulance'] satisfies VehicleType[]) {
      const s = headlightSpot(body(t).geometry);
      expect(s.z, t).toBeGreaterThan(0.4);
      expect(s.y, t).toBeGreaterThan(0.3);
      expect(s.y, t).toBeLessThan(1.8);
    }
    expect(headlightSpot(body('car').geometry).side).toBeGreaterThan(0.4);
    expect(headlightSpot(body('bike').geometry).side).toBe(0);
  });

  it('the red glow behind sits on the tail lamps', () => {
    for (const t of ['car', 'auto', 'bus', 'lorry', 'suv', 'ambulance'] satisfies VehicleType[]) {
      const g = body(t).geometry, s = tailSpot(g);
      expect(s.z, t).toBeLessThan(-1);
      expect(s.side, t).toBeGreaterThan(0.3);
    }
    expect(tailSpot(body('bus').geometry).side).toBeGreaterThan(headlightSpot(body('bus').geometry).side);
    expect(tailSpot(body('bike').geometry).side).toBe(0);
  });

  it('light the road under an auto, not in the air and not by day', () => {
    const m = body('auto'), h = new Headlights(), scene = new THREE.Scene(), cam = cameraAt(80000);
    scene.add(m);
    m.position.set(80000, 0, 0);
    const under = part(h, 'light under vehicles') as THREE.InstancedMesh, c = new THREE.Color();
    h.update(cam, false, flat, 1);
    expect([under.visible, under.count]).toEqual([true, 1]);
    under.getColorAt(0, c);
    expect(c.b).toBeGreaterThan(0.1);
    m.position.y = 3;
    h.update(cam, false, flat, 1);
    under.getColorAt(0, c);
    expect(c.b).toBeCloseTo(0, 5);
    h.update(cam, false, flat, 0);
    expect(under.visible).toBe(false);
    m.removeFromParent();
  });

  it('the nearest street lamps get a cone with high graphics', () => {
    const h = new Headlights();
    h.setStreetLamps([{ x: 70010, y: 8, z: 0 }, { x: 70400, y: 8, z: 0 }]);
    h.update(cameraAt(70000), true, flat, 1);
    expect([h.count, h.busy]).toEqual([0, true]);
    h.update(cameraAt(70000), false, flat, 1);
    expect(h.busy).toBe(false);
  });
});

describe('lamps brighter than white', () => {
  afterEach(() => setHdr(false));

  it('only with the glow, and whoever asked is told when it changes', () => {
    const told: boolean[] = [];
    whenHdr((on) => told.push(on));
    expect(lampBoost(4)).toBe(1);
    setHdr(true);
    expect([lampBoost(4), hdrUniform.value]).toEqual([4, 1]);
    setHdr(false);
    expect([lampBoost(4), hdrUniform.value]).toEqual([1, 0]);
    expect(told).toEqual([false, true, false]);
  });
});
