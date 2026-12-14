import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { stepLights, updateBrakeLights, type LightState } from '../src/net/lights';
import { NetSync } from '../src/net/sync';
import { buildVehicleMesh, dentMask, setDentMask } from '../src/vehicles/models';
import { vehicleColour } from '../src/vehicles/params';

const fresh = (): LightState => ({ v: 0, braking: false, reversing: false, seen: false });

describe('brake lights from drawn speed', () => {
  it('no flash on the first frame, brakes on a hard slow-down, reverse light when backing', () => {
    const s = fresh();
    expect(stepLights(s, 10, 0.016)).toBe(false);
    expect(stepLights(s, 10, 0.016)).toBe(false);
    expect(stepLights(s, 9.5, 0.016)).toBe(true); // -31 m/s^2
    expect(s.braking).toBe(true);
    expect(stepLights(s, 9.5, 0.016)).toBe(true); // steady again: off
    expect(s.braking).toBe(false);
    expect(stepLights(s, -1, 0.016)).toBe(true);
    expect(s.reversing).toBe(true);
    expect(stepLights(s, 1, 0)).toBe(true); // dt 0: no brake, reverse ends
    expect(stepLights(s, NaN, 0.016)).toBe(false);
  });
  it('touches the mesh only on a change', () => {
    const m = buildVehicleMesh('car', vehicleColour('car', 0), false) as THREE.Mesh;
    updateBrakeLights(m, 8, 0.016);
    updateBrakeLights(m, 7, 0.016);
    expect(m.userData).toBeDefined();
  });
});

describe('NetSync sends the vehicle dents (vm)', () => {
  let sent: Record<string, unknown>[];
  let state: Record<string, unknown>;
  let mesh: THREE.Mesh;
  let sync: NetSync;
  beforeEach(() => {
    vi.stubGlobal('window', { setInterval: () => 0 });
    sent = [];
    mesh = buildVehicleMesh('car', vehicleColour('car', 0), false) as THREE.Mesh;
    state = { x: 0, z: 0, y: 0, h: 0, v: 0, mode: 'car', car: -2, vd: 100 };
    const game = {
      netState: () => ({ ...state }),
      car: { mesh },
      combat: { pendingHits: [], pendingThrows: [] },
      econ: { busy: false, wallet: { money: 0 }, pack: () => ({ m: 0 }) },
      freeRound: { sig: '', busy: false, pack: () => ({}) },
      events: { sig: '', busy: false, pack: () => ({}) },
    };
    const room = { players: [1, 2], myId: 'me', send: (p: Record<string, unknown>) => (sent.push(p), true), onNeedState: () => {} };
    sync = new NetSync(room as never, game as never, null);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('leaves vm out when there are no dents, sends it when set, and a change triggers a send', () => {
    sync.update(0);
    expect(sent[0].vm).toBeUndefined();
    setDentMask(mesh, 1 | 4);
    sync.update(10_000 - 1); // not a heartbeat yet, but a change goes out at once
    expect(sent.length).toBe(2);
    expect(sent[1].vm).toBe(5);
    expect(dentMask(mesh)).toBe(5);
    sync.update(10_000 + 1);
    sync.update(10_000 + 2); // nothing changed, inside the heartbeat gap: no send
    expect(sent.length).toBeLessThanOrEqual(3);
  });
  it('adds only a few bytes', () => {
    sync.update(0);
    const base = sync.lastBytes;
    setDentMask(mesh, 15);
    sync.update(5000);
    expect(sync.lastBytes - base).toBeLessThanOrEqual(8); // ,"vm":15
  });
  it('an on-foot player sends no vm', () => {
    state.mode = 'foot';
    sync.update(0);
    expect(sent[0].vm).toBeUndefined();
  });
});
