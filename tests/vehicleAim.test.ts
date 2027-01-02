import { describe, expect, it, vi } from 'vitest';
import { DRIVER_SHOT, driverShot, type Body } from '../src/combat/aim';
import { Combat } from '../src/combat/combat';
import { WEAPONS, type Weapon } from '../src/combat/weapons';
import { GAS_HOLD_S, GasHold } from '../src/player/gasHold';
import { VEHICLES, type VehicleType } from '../src/vehicles/params';
import { CONTROL_IDS, ANCHOR, clampSlot, defaultLayout, layoutKey, mergeLayout, visibleControls } from '../src/ui/layout';

// Plan 12: aiming from vehicles.

// No page in tests: the loading box, the sounds and the buzz stay quiet.
vi.mock('../src/ui/status', () => ({ showLoading() {}, showError() {}, showNotice: () => () => {}, hideStatus() {} }));
vi.mock('../src/audio/sound', () => ({ sound: { thud() {}, cue() {}, splash() {} } }));
vi.mock('../src/ui/haptics', () => ({ buzz() {} }));

const flat = () => 0;
const open = () => false;
const HEADINGS = [0, 0.7, Math.PI / 2, Math.PI, -2.1];
/** `ahead` m along heading a, `side` m beside it. */
const at = (a: number, ahead: number, side = 0) => ({
  x: Math.sin(a) * ahead + Math.cos(a) * side,
  z: Math.cos(a) * ahead - Math.sin(a) * side,
});
const person = (p: { x: number; z: number }, y = 0): Body => ({ ...p, y, r: 0.45, h: 1.8 });
const car = { x: 0, y: 0, z: 0 };

describe('the driver shot', () => {
  it('goes straight ahead at any heading and hits what is there', () => {
    for (const a of HEADINGS) {
      const none = driverShot(car, a, 2, 40, [], flat, open);
      expect(none.hit).toBe(-1);
      expect(none.at.x).toBeCloseTo(at(a, 42).x);
      expect(none.at.z).toBeCloseTo(at(a, 42).z);
      expect(driverShot(car, a, 2, 40, [person(at(a, 15))], flat, open).hit).toBe(0);
    }
  });

  it('counts bodies half a metre wider, misses one 2 m beside the line, never hits behind', () => {
    for (const a of HEADINGS) {
      expect(driverShot(car, a, 2, 40, [person(at(a, 15, 0.9))], flat, open).hit).toBe(0);
      expect(driverShot(car, a, 2, 40, [person(at(a, 15, 2))], flat, open).hit).toBe(-1);
      expect(driverShot(car, a, 2, 40, [person(at(a, 15, -2))], flat, open).hit).toBe(-1);
      expect(driverShot(car, a, 2, 40, [person(at(a, -6))], flat, open).hit).toBe(-1);
    }
  });

  it('hits the first of two, and walls stop it', () => {
    const two = [person(at(0, 25)), person(at(0, 12))];
    expect(driverShot(car, 0, 2, 40, two, flat, open).hit).toBe(1);
    const wall = (_x: number, z: number) => z >= 8 && z < 8.4;
    const r = driverShot(car, 0, 2, 40, two, flat, wall);
    expect(r.hit).toBe(-1);
    expect(r.blocked).toBe(true);
    expect(r.at.z).toBeLessThan(8.5);
    // A nose through a wall does not shoot from the far side of it.
    expect(driverShot(car, 0, 3, 40, two, flat, (_x, z) => z >= 1 && z < 1.4).hit).toBe(-1);
  });

  it('follows a climbing road, and moves up or down to meet a body', () => {
    const hill = (_x: number, z: number) => Math.max(0, z) * 0.1;
    const from = { x: 0, y: 0, z: 0 };
    const r = driverShot(from, 0, 2, 40, [], hill, open);
    expect(r.blocked).toBe(false);
    expect(r.at.y).toBeCloseTo(hill(0, 42) + DRIVER_SHOT.gunY, 1);
    expect(driverShot(from, 0, 2, 40, [person(at(0, 30), 3)], hill, open).hit).toBe(0);
    // Low (crouched on a dip) and high: met. Far over the line (a flyover): not.
    expect(driverShot(from, 0, 2, 40, [{ ...person(at(0, 15)), h: 0.6 }], flat, open).hit).toBe(0);
    expect(driverShot(from, 0, 2, 40, [person(at(0, 15), 2.5)], flat, open).hit).toBe(0);
    expect(driverShot(from, 0, 2, 40, [person(at(0, 15), 8)], flat, open).hit).toBe(-1);
  });
});

/** Just enough of a game to fire from `type` heading a; the camera must never be asked. */
function rig(type: VehicleType, a: number, people: { x: number; z: number }[]) {
  const t = VEHICLES[type];
  const hits: unknown[] = [];
  const tracers: number[][] = [];
  const things: { vx: number; vy: number; vz: number; x: number; z: number }[] = [];
  const camera = () => {
    throw new Error('the driver shot looked at the camera');
  };
  const vehicle = { x: 0, y: 0, z: 0, a, pitch: 0, type, t };
  const targets = people.map((p) => ({ kind: 'ped', x: p.x, y: 1.1, z: p.z, r: 0.45 }));
  const c = Object.create(Combat.prototype) as any;
  Object.assign(c, {
    game: { car: vehicle, ride: null, world: { heightAt: flat, collide: () => ({ hit: false }) }, life: { peds: { scare() {} } }, aimRay: camera, aimYaw: camera, shake() {} },
    targets: () => targets,
    effects: { flash() {}, tracer: (...n: number[]) => tracers.push(n) },
    friends: () => [],
    canHitFriend: () => true,
    ground: flat,
    wall: open,
    scareFriends: () => {},
    gang: null,
    hit: (target: unknown) => hits.push(target),
    launchThing: (_w: Weapon, l: (typeof things)[number]) => things.push(l),
  });
  return { fire: (w: Weapon) => c.shootAhead(w), hits, tracers, things, targets };
}

describe('firing from the driver seat', () => {
  it('pistol and rocket go the way the vehicle points', () => {
    for (const a of HEADINGS) {
      const r = rig('car', a, [at(a, 20), at(a + Math.PI / 2, 10)]);
      r.fire(WEAPONS.pistol);
      expect(r.hits).toEqual([r.targets[0]]);
      const [, , , x, , z] = r.tracers[0];
      expect(Math.atan2(x, z)).toBeCloseTo(Math.atan2(Math.sin(a), Math.cos(a)));
      r.fire(WEAPONS.rocket);
      const m = r.things[0];
      expect(Math.sin(Math.atan2(m.vx, m.vz) - a)).toBeCloseTo(0);
      expect(m.vy).toBeCloseTo(0);
      expect(Math.hypot(m.x, m.z)).toBeGreaterThan(VEHICLES.car.len / 2);
    }
  });

  it('a lorry hits a person right ahead', () => {
    const r = rig('lorry', 0.4, [at(0.4, VEHICLES.lorry.len / 2 + 2)]);
    r.fire(WEAPONS.pistol);
    expect(r.hits).toHaveLength(1);
  });
});

describe('gas stays on from Gas to Shoot', () => {
  const step = 1 / 60;
  const run = (gapS: number) => {
    const g = new GasHold();
    g.update(step, true, false);
    for (let s = step; s < gapS; s += step) g.update(step, false, false);
    return g;
  };

  it('within 0.3 s the gas is kept while Shoot is held', () => {
    const g = run(GAS_HOLD_S - 0.05);
    expect(g.update(step, false, true)).toBe(true);
    for (let i = 0; i < 300; i++) expect(g.update(step, false, true)).toBe(true);
    expect(g.update(step, false, false)).toBe(false);
    expect(g.update(step, false, true)).toBe(false); // long after Gas now
  });

  it('later than that, or never on the gas, it is not', () => {
    expect(run(GAS_HOLD_S + 0.1).update(step, false, true)).toBe(false);
    expect(new GasHold().update(step, false, true)).toBe(false);
  });
});

describe('the weapon button in vehicles', () => {
  it('shows for the driver and the passenger and overlaps nothing', () => {
    for (const steer of ['stick', 'arrows', 'tilt'] as const) for (const mode of ['drive', 'ride'] as const) {
      const on = [...visibleControls({ mode, near: true, boosts: 2, steer, gun: true, more: true })];
      expect(on).toContain('weapon');
      const l = defaultLayout(layoutKey(steer, 'drive'));
      for (const [w, h] of [[640, 360], [800, 360], [844, 390], [932, 430]]) {
        const centre = (id: (typeof CONTROL_IDS)[number]) => {
          const s = clampSlot(l[id], w, h);
          const left = ANCHOR[id] === 'leftBottom';
          return { x: left ? s.x : w - s.x, y: ANCHOR[id] === 'rightTop' ? s.y : h - s.y, r: s.d / 2 };
        };
        for (const id of on) {
          if (id === 'weapon') continue;
          const p = centre(id), q = centre('weapon');
          expect(Math.hypot(p.x - q.x, p.y - q.y), `${steer} ${mode} ${w}: ${id}`).toBeGreaterThanOrEqual(p.r + q.r);
        }
      }
    }
  });

  it('a layout saved before it existed still gets the button in its place', () => {
    const old = { ...defaultLayout('landscape-pedals'), weapon: { x: 60, y: 400, d: 50 } };
    expect(mergeLayout('landscape-pedals', old).weapon).toEqual(defaultLayout('landscape-pedals').weapon);
  });
});

describe('riding along', () => {
  it('shoots where the view looks, never our own ride, and a rocket starts outside it', () => {
    const friend = { id: 'f', x: 0, y: 0, z: 0, a: 0, type: 'car' };
    for (const way of [0, Math.PI / 2, Math.PI]) {
      const things: { x: number; z: number; vx: number; vz: number }[] = [];
      const c = Object.create(Combat.prototype) as any;
      Object.assign(c, {
        game: {
          car: null, ride: { driver: 'f' }, player: { x: 0, y: 0, z: 0, a: 0, fired() {} }, shake() {},
          aimRay: () => ({ o: { x: -Math.sin(way) * 6, y: 1.35, z: -Math.cos(way) * 6 }, d: { x: Math.sin(way), y: 0, z: Math.cos(way) } }),
        },
        targets: () => [{ kind: 'friend', x: 0, y: 1, z: 0, r: 1.15, friend }],
        friends: () => [friend],
        canHitFriend: () => true,
        ground: flat,
        wall: open,
        effects: { flash() {} },
        launchThing: (_w: Weapon, l: (typeof things)[number]) => things.push(l),
      });
      c.shootAimed(WEAPONS.rocket);
      const m = things[0];
      expect(Math.sin(Math.atan2(m.vx, m.vz) - way)).toBeCloseTo(0);
      expect(c.aim.lock).toBeNull();
      const out = Math.abs(way - Math.PI / 2) < 0.1 ? VEHICLES.car.w / 2 : VEHICLES.car.len / 2;
      expect(Math.hypot(m.x, m.z)).toBeGreaterThan(out + 0.6);
    }
  });
});
