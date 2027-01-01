import { VEHICLE_TYPES, type VehicleType } from '../vehicles/params';

// The shared world on the state message `s` (Phase S, ARCHITECTURE: Shared world). Pure:
// packs what a phone runs into small number arrays and checks what arrives. Positions in
// decimetres, angles in hundredths of a radian, speeds in decimetres per second.
// Layout of a vehicle row: [id, code, x, z, y, h, v, hp, fl]
//   code: type index bits 0-3 (up to 16 types) | colour ci bits 4-6 | cop 128 | roadblock 256
//   fl:   wreck 1 | blown 2 | people bits 2-3 | dents bits 4-7 (1 front, 2 back, 4 left, 8 right)
// An old client cannot read this layout (type was 3 bits). Fine: everyone loads the same deploy.

/** A vehicle someone runs: traffic or a cop (task S.3, S.5). */
export interface WireCar {
  id: number;
  type: VehicleType;
  /** colour index (vehicleColour) */
  ci: number;
  cop: boolean;
  /** part of a roadblock */
  block: boolean;
  x: number;
  z: number;
  y: number;
  h: number;
  v: number;
  hp: number;
  wreck: boolean;
  blown: boolean;
  /** passengers on a bike or auto (0..2) */
  people: number;
  /** dents by side, bitmask 0..15: 1 front, 2 back, 4 left, 8 right (missing on the wire = 0) */
  dents: number;
}

/** A pedestrian (task S.4). */
export interface WirePed {
  id: number;
  x: number;
  z: number;
  y: number;
  a: number;
  /** shirt colour index */
  shirt: number;
  down: boolean;
  run: boolean;
  /** in the road (crossing, dodging, lying there): traffic stops for them */
  road: boolean;
}

/** A cop on foot (task S.5), or one of the gang's men in the streets (task A.7c). */
export interface WireOfficer {
  id: number;
  x: number;
  z: number;
  y: number;
  a: number;
  v: number;
  down: boolean;
  fire: boolean;
  /** one of the gang */
  gang?: boolean;
  /** holds a gun, else a stick */
  gun?: boolean;
  /** hitting with it */
  swing?: boolean;
  /** police: which kind of officer (OFFICER_KINDS) */
  kind?: number;
}

/** One of the Old City boss's people (task A.7a): 0 to 11 are his guards, 12 is the boss. */
export interface WireGuard {
  id: number;
  x: number;
  z: number;
  y: number;
  a: number;
  v: number;
  hp: number;
  down: boolean;
  fire: boolean;
  swing: boolean;
  fight: boolean;
  gone: boolean;
  /** holding a gun (else a stick) */
  gun: boolean;
}

/** The whole gang, from the one phone that runs it. */
export interface WireGang {
  alarm: boolean;
  /** his SUV is stopped */
  beaten: boolean;
  /** the boss is on his way to his SUV */
  flee: boolean;
  /** he is on the road in it (or was stopped there); until he is stopped, his row is the SUV's place and health */
  drive: boolean;
  /** the SUV's network id (it travels with the vehicles), -1 for none */
  suv: number;
  /** seconds it has been going: if two phones run it, the longer one carries on */
  age: number;
  rows: WireGuard[];
}

/**
 * Something a friend did to a thing we run, sent to its owner: a shove (dx, dz in m),
 * vehicle damage, a person knocked over from (x, z), an officer hit; people near (x, z)
 * should run (gunfire, radius r); a friend took one of our traffic vehicles, or rammed one
 * away (F.7, m/s).
 */
export type Report =
  | { k: 'shove'; id: number; dx: number; dz: number }
  | { k: 'damage'; id: number; n: number; /** dent side mask 0..15 where the hit landed */ side?: number }
  | { k: 'knock'; id: number; x: number; z: number }
  | { k: 'officer'; id: number; n: number }
  | { k: 'scare'; x: number; z: number; r: number }
  | { k: 'take'; id: number }
  | { k: 'fling'; id: number; vx: number; vz: number }
  /** a hit on one of the boss's people, from (x, z), thrown at `f` m/s */
  | { k: 'guard'; id: number; n: number; x: number; z: number; f: number };

export const THROWN_IDS = ['balloon', 'tomato', 'cracker', 'slipper', 'coconut', 'grease', 'karam', 'grenade', 'rocket'] as const;
export type ThrownId = (typeof THROWN_IDS)[number];

/** A throw (task S.6): every screen flies the same arc from the same start. */
export interface WireThrow {
  w: ThrownId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/** The shared-world fields of a state message, unpacked. */
export interface WorldFields {
  cars?: WireCar[];
  peds?: WirePed[];
  offs?: WireOfficer[];
  gang?: WireGang;
  /** the sender's police stars */
  heat?: number;
  rep?: Report[];
  th?: WireThrow[];
  /** hand-overs: [id, new owner's player id] (task S.7) */
  ho?: [number, string][];
  /** only some of the sender's vehicles and people are here (those due now); the others carry on */
  part?: boolean;
  /** with `part`: vehicles and people the sender no longer has for us */
  off?: number[];
}

export const MAX_OFF = 200;
export const MAX_CARS = 48;
export const MAX_PEDS = 64;
export const MAX_OFFICERS = 6;
export const MAX_GANG = 13;
export const MAX_REPORTS = 16;
export const MAX_THROWS = 4;
export const MAX_HANDOVERS = 48;
const LIMIT = 1e5; // m: nothing in the map is farther out
const ID_MAX = 6 * 0x100000;

const dm = (n: number): number => Math.round(n * 10);
const cr = (n: number): number => Math.round(n * 100);

/** Packed form, as sent: the keys a state message carries. */
export interface WorldWire {
  wc?: number[][];
  wp?: number[][];
  wo?: number[][];
  /** the gang: [alarm 1 | beaten 2 | flee 4 | drive 8, age, the SUV's id], and its people */
  gs?: number[];
  wg?: number[][];
  ht?: number;
  rep?: number[][];
  th?: number[][];
  ho?: [number, string][];
  /** there are more of them than this message names; and the ids that are no more */
  wk?: 1;
  wd?: number[];
}

export function packWorld(f: WorldFields): WorldWire {
  const out: WorldWire = {};
  if (f.cars?.length) {
    out.wc = f.cars.slice(0, MAX_CARS).map((c) => [
      c.id,
      VEHICLE_TYPES.indexOf(c.type) | ((c.ci & 7) << 4) | (c.cop ? 128 : 0) | (c.block ? 256 : 0),
      dm(c.x), dm(c.z), dm(c.y), cr(c.h), dm(c.v),
      Math.round(Math.max(0, Math.min(100, c.hp))),
      (c.wreck ? 1 : 0) | (c.blown ? 2 : 0) | ((Math.min(2, c.people) & 3) << 2) | (((c.dents | 0) & 15) << 4),
    ]);
  }
  if (f.peds?.length) {
    out.wp = f.peds.slice(0, MAX_PEDS).map((p) => [p.id, dm(p.x), dm(p.z), dm(p.y), cr(p.a), (p.shirt & 15) | (p.down ? 16 : 0) | (p.run ? 32 : 0) | (p.road ? 64 : 0)]);
  }
  if (f.offs?.length) {
    out.wo = f.offs.slice(0, MAX_OFFICERS).map((o) => [o.id, dm(o.x), dm(o.z), dm(o.y), cr(o.a), dm(o.v), (o.down ? 1 : 0) | (o.fire ? 2 : 0) | (o.gang ? 4 : 0) | (o.gun ? 8 : 0) | (((o.kind ?? 0) & 3) << 4) | (o.swing ? 64 : 0)]);
  }
  if (f.gang) {
    out.gs = [(f.gang.alarm ? 1 : 0) | (f.gang.beaten ? 2 : 0) | (f.gang.flee ? 4 : 0) | (f.gang.drive ? 8 : 0), Math.min(1e6, Math.round(f.gang.age)), f.gang.suv];
    out.wg = f.gang.rows.slice(0, MAX_GANG).map((g) => [
      g.id, dm(g.x), dm(g.z), dm(g.y), cr(g.a), dm(g.v), Math.max(0, Math.ceil(g.hp)),
      (g.down ? 1 : 0) | (g.fire ? 2 : 0) | (g.swing ? 4 : 0) | (g.fight ? 8 : 0) | (g.gone ? 16 : 0) | (g.gun ? 32 : 0),
    ]);
  }
  if (f.heat) out.ht = Math.max(0, Math.min(5, Math.round(f.heat)));
  if (f.rep?.length) {
    out.rep = f.rep.slice(0, MAX_REPORTS).map((r) => {
      switch (r.k) {
        case 'shove': return [0, r.id, dm(r.dx), dm(r.dz)];
        case 'damage': return r.side === undefined ? [1, r.id, Math.round(r.n * 10)] : [1, r.id, Math.round(r.n * 10), r.side & 15];
        case 'knock': return [2, r.id, dm(r.x), dm(r.z)];
        case 'officer': return [3, r.id, Math.round(r.n * 10)];
        case 'scare': return [4, Math.round(r.r), dm(r.x), dm(r.z)];
        case 'take': return [5, r.id, 0];
        case 'fling': return [6, r.id, dm(r.vx), dm(r.vz)];
        case 'guard': return [7, r.id, Math.round(r.n * 10), dm(r.x), dm(r.z), dm(r.f)];
      }
    });
  }
  if (f.th?.length) out.th = f.th.slice(0, MAX_THROWS).map((t) => [THROWN_IDS.indexOf(t.w), cr(t.x), cr(t.y), cr(t.z), cr(t.vx), cr(t.vy), cr(t.vz)]);
  if (f.ho?.length) out.ho = f.ho.slice(0, MAX_HANDOVERS);
  if (f.part) out.wk = 1;
  if (f.part && f.off?.length) out.wd = f.off.slice(0, MAX_OFF);
  return out;
}

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);
const okId = (n: unknown): n is number => isInt(n) && n >= 0 && n < ID_MAX;
const okPos = (n: unknown): n is number => isInt(n) && Math.abs(n) <= LIMIT * 10;
/** Rows of integers with at least `len` entries, at most `max` rows. */
function rows(v: unknown, len: number, max: number): number[][] {
  if (!Array.isArray(v)) return [];
  const out: number[][] = [];
  for (const r of v.slice(0, max)) if (Array.isArray(r) && r.length >= len && r.slice(0, len).every(isInt)) out.push(r as number[]);
  return out;
}

/** Checks and unpacks the shared-world keys of a state message; junk is dropped row by row. */
export function parseWorld(o: Record<string, unknown>): WorldFields {
  const f: WorldFields = {};
  const cars: WireCar[] = [];
  for (const r of rows(o.wc, 9, MAX_CARS)) {
    const [id, code, x, z, y, h, v, hp, fl] = r;
    const type = VEHICLE_TYPES[code & 15];
    if (!okId(id) || !type || !okPos(x) || !okPos(z) || Math.abs(y) > 1e4 || Math.abs(v) > 2000 || hp < 0 || hp > 100) continue;
    cars.push({ id, type, ci: (code >> 4) & 7, cop: !!(code & 128), block: !!(code & 256), x: x / 10, z: z / 10, y: y / 10, h: h / 100, v: v / 10, hp, wreck: !!(fl & 1), blown: !!(fl & 2), people: (fl >> 2) & 3, dents: (fl >> 4) & 15 });
  }
  if (cars.length) f.cars = cars;
  const peds: WirePed[] = [];
  for (const r of rows(o.wp, 6, MAX_PEDS)) {
    const [id, x, z, y, a, fl] = r;
    if (!okId(id) || !okPos(x) || !okPos(z) || Math.abs(y) > 1e4) continue;
    peds.push({ id, x: x / 10, z: z / 10, y: y / 10, a: a / 100, shirt: fl & 15, down: !!(fl & 16), run: !!(fl & 32), road: !!(fl & 64) });
  }
  if (peds.length) f.peds = peds;
  const offs: WireOfficer[] = [];
  for (const r of rows(o.wo, 7, MAX_OFFICERS)) {
    const [id, x, z, y, a, v, fl] = r;
    if (!okId(id) || !okPos(x) || !okPos(z) || Math.abs(y) > 1e4 || Math.abs(v) > 500) continue;
    offs.push({ id, x: x / 10, z: z / 10, y: y / 10, a: a / 100, v: v / 10, down: !!(fl & 1), fire: !!(fl & 2), gun: !!(fl & 8), swing: !!(fl & 64), ...(fl & 4 ? { gang: true } : { kind: (fl >> 4) & 3 }) });
  }
  if (offs.length) f.offs = offs;
  if (Array.isArray(o.gs) && isInt(o.gs[0]) && isInt(o.gs[1]) && o.gs[1] >= 0 && o.gs[1] <= 1e6 && (o.gs[2] === -1 || okId(o.gs[2]))) {
    const gang: WireGang = { alarm: !!(o.gs[0] & 1), beaten: !!(o.gs[0] & 2), flee: !!(o.gs[0] & 4), drive: !!(o.gs[0] & 8), suv: o.gs[2], age: o.gs[1], rows: [] };
    for (const r of rows(o.wg, 8, MAX_GANG)) {
      const [id, x, z, y, a, v, hp, fl] = r;
      if (id < 0 || id >= MAX_GANG || !okPos(x) || !okPos(z) || Math.abs(y) > 1e4 || Math.abs(v) > 500 || hp < 0 || hp > 1000) continue;
      gang.rows.push({ id, x: x / 10, z: z / 10, y: y / 10, a: a / 100, v: v / 10, hp, down: !!(fl & 1), fire: !!(fl & 2), swing: !!(fl & 4), fight: !!(fl & 8), gone: !!(fl & 16), gun: !!(fl & 32) });
    }
    if (gang.rows.length) f.gang = gang;
  }
  if (isInt(o.ht) && o.ht >= 1 && o.ht <= 5) f.heat = o.ht;
  const rep: Report[] = [];
  for (const r of rows(o.rep, 3, MAX_REPORTS)) {
    const [k, id, a, b] = r;
    if (!okId(id)) continue;
    if (k === 0 && isInt(b) && Math.abs(a) <= 50 && Math.abs(b) <= 50) rep.push({ k: 'shove', id, dx: a / 10, dz: b / 10 });
    else if (k === 1 && a >= 0 && a <= 1000) rep.push(isInt(b) && b >= 0 && b <= 15 ? { k: 'damage', id, n: a / 10, side: b } : { k: 'damage', id, n: a / 10 });
    else if (k === 2 && isInt(b) && okPos(a) && okPos(b)) rep.push({ k: 'knock', id, x: a / 10, z: b / 10 });
    else if (k === 3 && a >= 0 && a <= 1000) rep.push({ k: 'officer', id, n: a / 10 });
    else if (k === 4 && id >= 1 && id <= 100 && isInt(b) && okPos(a) && okPos(b)) rep.push({ k: 'scare', r: id, x: a / 10, z: b / 10 });
    else if (k === 5) rep.push({ k: 'take', id });
    else if (k === 6 && isInt(b) && Math.abs(a) <= 200 && Math.abs(b) <= 200) rep.push({ k: 'fling', id, vx: a / 10, vz: b / 10 });
    else if (k === 7 && id < MAX_GANG && a >= 0 && a <= 1000 && isInt(b) && isInt(r[4]) && okPos(b) && okPos(r[4]) && isInt(r[5]) && r[5] >= 0 && r[5] <= 200) rep.push({ k: 'guard', id, n: a / 10, x: b / 10, z: r[4] / 10, f: r[5] / 10 });
  }
  if (rep.length) f.rep = rep;
  const th: WireThrow[] = [];
  for (const r of rows(o.th, 7, MAX_THROWS)) {
    const [w, x, y, z, vx, vy, vz] = r;
    const id = THROWN_IDS[w];
    if (!id || Math.abs(x) > LIMIT * 100 || Math.abs(z) > LIMIT * 100 || Math.abs(y) > 1e6 || Math.abs(vx) > 10000 || Math.abs(vy) > 10000 || Math.abs(vz) > 10000) continue;
    th.push({ w: id, x: x / 100, y: y / 100, z: z / 100, vx: vx / 100, vy: vy / 100, vz: vz / 100 });
  }
  if (th.length) f.th = th;
  if (Array.isArray(o.ho)) {
    const ho: [number, string][] = [];
    for (const h of o.ho.slice(0, MAX_HANDOVERS)) if (Array.isArray(h) && okId(h[0]) && typeof h[1] === 'string') ho.push([h[0], h[1].slice(0, 32)]);
    if (ho.length) f.ho = ho;
  }
  if (o.wk === 1) {
    f.part = true;
    if (Array.isArray(o.wd)) f.off = o.wd.slice(0, MAX_OFF).filter(okId);
  }
  return f;
}
