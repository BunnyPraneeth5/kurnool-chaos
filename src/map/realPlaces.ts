import type { MapData, Pt } from './types';
import { groundY } from './terrain';
import { Kit, outline, type Part, type Plate } from './villaKit';
import type { VehicleType } from '../vehicles/params';

// Real places round the fort (task A.7e, Bunny 2026-12-31), as what they are, with made-up names:
// the police training centre, Police Grounds, Police Quarters, Kids World, the Exhibition Grounds,
// two colleges and the school, plus two parking lots. The houses there come from the map; this adds
// gates, walls, courts, rides and bays on the open land between them. Outlines are OpenStreetMap's;
// the training centre's border is a guess from the satellite picture. What stands inside each place
// is made up. Like the villas, one list of parts is drawn (realPlacesMesh.ts) and is solid.

export type PlaceId = 'training' | 'grounds' | 'quarters' | 'kids' | 'exhibition' | 'coles' | 'junior' | 'school' | 'parking';

export interface RealPlace {
  id: PlaceId;
  name: string;
  note: string;
  /** its middle, how far "you are here" reaches, and the way in */
  x: number;
  z: number;
  r: number;
  gate: Pt;
}

export const REAL_PLACES: readonly RealPlace[] = [
  { id: 'training', name: 'Kurnool Police Training Centre', note: 'Parade ground and obstacle course.', x: 2945, z: -3040, r: 58, gate: [2936.8, -3098.6] },
  { id: 'grounds', name: 'Kurnool Police Grounds', note: 'Football ground beside the fort.', x: 2980, z: -2800, r: 60, gate: [2966, -2752] },
  { id: 'quarters', name: 'Kurnool Police Quarters', note: 'Where police families live.', x: 2701, z: -2823.3, r: 0, gate: [2700.2, -2820.4] },
  { id: 'kids', name: 'Kurnool Children’s Park', note: 'Children’s park with rides.', x: 2530, z: -2200, r: 62, gate: [2553, -2251] },
  { id: 'exhibition', name: 'Kurnool Exhibition Grounds', note: 'Giant wheel, stalls and a parking lot.', x: 2545, z: -2455, r: 75, gate: [2637, -2466] },
  { id: 'coles', name: 'Kurnool Degree College', note: 'College with a basketball court.', x: 2850, z: -2715, r: 55, gate: [2835, -2778] },
  { id: 'junior', name: 'Kurnool Junior College', note: 'College with a volleyball court.', x: 2745, z: -2620, r: 50, gate: [2693, -2638] },
  { id: 'school', name: 'Kurnool High School', note: 'School with a playground.', x: 2755, z: -2470, r: 50, gate: [2803, -2428] },
  { id: 'parking', name: 'Kurnool Parking', note: 'Open parking lot north of the fort.', x: 2802, z: -3314, r: 0, gate: [2770, -3314] },
];

/** The boards' texts; a plate's `text` is the place in this list. */
export const SIGNS: readonly string[] = [...REAL_PLACES.map((p) => p.name)];
const sign = (id: PlaceId): number => REAL_PLACES.findIndex((p) => p.id === id);
const PARKING = sign('parking');

/** Coloured ground: a ring in the world, `lift` over the ground (higher ones on top). */
export interface Patch {
  ring: Pt[];
  c: number;
  lift: number;
  /** grass under the rest; the map's houses may stand on it */
  lawn?: true;
}

/** Everything of one place, in the world: `u` is x and `v` is z. */
export interface PlacePlan {
  id: PlaceId;
  parts: Part[];
  plates: Plate[];
  patches: Patch[];
}

const WALL = 0xd9c7a2, CAP = 0xb0714a, POLICE = 0x27408b, KHAKI = 0xb99a66, WHITE = 0xf0ece0, RED = 0xc8402f, BLUE = 0x2f78b7, YELLOW = 0xf2b93b, GREEN = 0x3f9a58, PINK = 0xd9608f;
const METAL = 0x5a5f68, WOOD = 0x8a5a34, STONE = 0xb7ad9c, TYRE = 0x2c2c30;
const TAR = 0x57555a, LINE = 0xe9e6dc, SAND = 0xa98a5e, CLAY = 0x93603f, PAVE = 0xb3a283, COURT = 0x3b7f63, PITCH = 0x5f9a48, LAWN = 0x6f9c55;
const FUN = [RED, YELLOW, BLUE, GREEN, PINK] as const;

/** A spot to build from: its own axes, `a` across and `b` forward (the way it faces), as in the palace. */
class Site {
  constructor(private readonly plan: PlacePlan) {}

  /** Build something standing at (x, z) and facing `deg` (forward = (sin, cos)). */
  put(x: number, z: number, deg: number, build: (k: Kit, lay: (c: number, lift: number, a0: number, a1: number, b0: number, b1: number) => void) => void): void {
    const h = (deg * Math.PI) / 180, s = Math.sin(h), c = Math.cos(h);
    const at = (a: number, b: number): Pt => [x + a * c + b * s, z - a * s + b * c];
    const parts: Part[] = [], plates: Plate[] = [];
    build(new Kit((a, b) => groundY(...at(a, b)), parts, [], plates, 0, 0, 1, 1, groundY(x, z)), (col, lift, a0, a1, b0, b1) => {
      this.plan.patches.push({ c: col, lift, ring: [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)] });
    });
    for (const p of parts) {
      const [u, v] = at(p.u, p.v);
      this.plan.parts.push({ ...p, u, v, rot: p.rot + h, out: p.out && [p.out[0] * c + p.out[1] * s, -p.out[0] * s + p.out[1] * c] });
    }
    for (const p of plates) {
      const [u, v] = at(p.u, p.v);
      this.plan.plates.push({ ...p, u, v, rot: p.rot + h });
    }
  }

  /** Grass laid closer to the ground than the map's own, which lets the earth show through on a slope. */
  lawn(ring: Pt[]): void {
    this.plan.patches.push({ ring, c: LAWN, lift: 0.045, lawn: true });
  }

  /** A wall along these points, in pieces that follow the ground. */
  wall(pts: readonly Pt[], h: number, colours: readonly number[], cap?: number, piece = 6): void {
    let n = 0;
    for (let i = 1; i < pts.length; i++) {
      const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], len = Math.hypot(x1 - x0, z1 - z0), k = Math.max(1, Math.round(len / piece));
      const deg = (Math.atan2(-(z1 - z0), x1 - x0) * 180) / Math.PI;
      for (let j = 0; j < k; j++) {
        const t = (j + 0.5) / k;
        this.put(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, deg, (w) => {
          w.box(0, 0, len / k + 0.02, 0.24, -0.8, h, colours[n++ % colours.length]);
          if (cap !== undefined) {
            w.box(0, 0, len / k + 0.02, 0.38, h, h + 0.12, cap, { solid: false });
            w.box(-len / k / 2, 0, 0.42, 0.42, -0.8, h + 0.3, cap, { solid: false });
          }
        });
      }
    }
  }
}

/* ---------- pieces used in several places; `k` stands where they go ---------- */

/** The same name on the front and the back of a beam. */
function both(k: Kit, out: number, y: number, w: number, h: number, text: number): void {
  k.plate(0, out, y, w, h, text);
  k.plate(0, -out, y, w, h, text);
  k.plates[k.plates.length - 1].rot += Math.PI;
}

/** Two pillars and a beam with the place's name on both sides; `half`: half the way through. */
function gate(k: Kit, half: number, text: number, pillar: number, beam: number, high = 5): void {
  for (const s of [-1, 1]) {
    const p = k.at(s * (half + 0.4), 0);
    p.box(0, 0, 0.8, 0.8, -0.8, high, pillar);
    p.box(0, 0, 1, 1, high, high + 0.2, beam, { solid: false });
    p.lantern(0, 0, high + 0.2, 0.36);
  }
  k.box(0, 0, half * 2, 0.4, high - 1.35, high, beam, { solid: false });
  both(k, 0.215, high - 0.68, half * 1.84, 1.1, text);
}

/** A name board on two posts. */
function board(k: Kit, w: number, text: number, c: number, under = 2): void {
  for (const s of [-1, 1]) k.at(s * (w / 2 - 0.2), 0).box(0, 0, 0.16, 0.16, -0.6, under + 1, METAL);
  k.box(0, 0, w, 0.14, under - 0.06, under + w / 8 + 0.06, c, { solid: false });
  both(k, 0.085, under + w / 16, w - 0.12, w / 8, text);
}

function flag(k: Kit, colours: readonly number[]): void {
  k.box(0, 0, 1.2, 1.2, -0.4, 0.35, STONE, { solid: false });
  k.cyl(0, 0, 0.07, 0.05, 0.3, 7.6, WHITE, { seg: 6 });
  const h = 1.3 / colours.length;
  colours.forEach((c, i) => k.box(1.05, 0, 2, 0.04, 7.5 - (i + 1) * h, 7.5 - i * h, c, { solid: false }));
}

function bench(k: Kit): void {
  k.box(0, 0, 1.8, 0.5, 0.38, 0.48, WOOD);
  k.box(0, -0.24, 1.8, 0.07, 0.6, 0.95, WOOD, { solid: false });
  for (const s of [-0.7, 0.7]) k.box(s, 0, 0.12, 0.45, -0.3, 0.38, METAL, { solid: false });
}

function lampPost(k: Kit): void {
  k.cyl(0, 0, 0.09, 0.06, -0.3, 5, METAL, { seg: 6 });
  k.box(0, 0.35, 0.3, 0.9, 5, 5.12, METAL, { solid: false });
  k.box(0, 0.55, 0.26, 0.42, 4.92, 5, 0xfff0c0, { mat: 'lamp' });
}

/** Goal posts, open towards +b. */
function goal(k: Kit, w: number, h: number): void {
  for (const s of [-1, 1]) k.at((s * w) / 2, 0).cyl(0, 0, 0.07, 0.07, -0.3, h, WHITE, { seg: 6 });
  k.box(0, 0, w, 0.12, h - 0.1, h + 0.02, WHITE, { solid: false });
}

function hoop(k: Kit): void {
  k.box(0, -0.5, 0.2, 0.2, -0.3, 3.4, METAL);
  k.box(0, -0.1, 1.8, 0.1, 2.75, 3.85, WHITE, { solid: false });
  k.box(0, -0.04, 0.6, 0.04, 2.95, 3.4, RED, { fine: true });
  k.cyl(0, 0.25, 0.26, 0.28, 2.95, 3.01, 0xf2683c, { solid: false });
}

function net(k: Kit, w: number): void {
  for (const s of [-1, 1]) k.at((s * w) / 2, 0).cyl(0, 0, 0.06, 0.06, -0.3, 2.45, METAL, { seg: 6 });
  k.box(0, 0, w, 0.03, 1.5, 2.4, WHITE, { solid: false });
}

type Lay = (c: number, lift: number, a0: number, a1: number, b0: number, b1: number) => void;

/** White lines round a rectangle. */
function lines(lay: Lay, a: number, b: number, lift = 0.17, w = 0.06): void {
  for (const s of [-1, 1]) {
    lay(LINE, lift, s * a - w, s * a + w, -b - w, b + w);
    lay(LINE, lift, -a, a, s * b - w, s * b + w);
  }
  lay(LINE, lift, -a, a, -w, w);
}

function swings(k: Kit): void {
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.at(s * 2.6, t * 1.1).cyl(0, 0, 0.07, 0.07, -0.3, 2.7, s < 0 ? RED : BLUE, { seg: 6 });
  for (const s of [-1, 1]) k.box(s * 2.6, 0, 0.12, 2.3, 2.6, 2.72, YELLOW, { solid: false });
  k.box(0, 0, 5.3, 0.14, 2.7, 2.84, YELLOW, { solid: false });
  for (const a of [-1.4, 0, 1.4]) {
    k.box(a, 0, 0.6, 0.3, 0.5, 0.58, GREEN, { solid: false });
    for (const s of [-0.26, 0.26]) k.box(a + s, 0, 0.04, 0.04, 0.55, 2.7, METAL, { fine: true });
  }
}

/** A tower with a little roof and a slide coming down forward. */
function slide(k: Kit): void {
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(s * 0.75, t * 0.75 - 1.6, 0.14, 0.14, -0.3, 3.7, BLUE);
  k.box(0, -1.6, 1.7, 1.7, 1.75, 1.9, YELLOW);
  k.roof(-1.1, 1.1, -2.7, -0.5, 3.7, 4.6, 1.05, 1.05, RED);
  for (let i = 0; i < 6; i++) k.box(0, -0.6 + i * 0.6, 0.9, 0.64, -0.3, 1.66 - i * 0.28, i % 2 ? PINK : RED);
  for (let i = 0; i < 4; i++) k.box(0, -2.7 - i * 0.3, 1, 0.3, -0.3, 1.5 - i * 0.4, GREEN, { solid: i === 0 });
}

function seesaw(k: Kit): void {
  k.box(0, 0, 0.4, 0.5, -0.3, 0.55, METAL);
  for (const s of [-1, 1]) {
    k.box(0, s * 1, 0.3, 1.9, 0.55 + s * 0.16, 0.66 + s * 0.16, s < 0 ? YELLOW : RED, { solid: false });
    k.box(0, s * 1.6, 0.4, 0.06, 0.66 + s * 0.16, 1 + s * 0.16, BLUE, { fine: true });
  }
}

/** A stall with a striped cloth roof, open to the front. */
function stall(k: Kit, c: number): void {
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.at(s * 1.6, t * 1.2).cyl(0, 0, 0.06, 0.06, -0.3, 2.4, METAL, { seg: 5 });
  k.box(0, 0.9, 3, 0.6, -0.3, 0.95, WOOD);
  k.box(0, -1.2, 3.2, 0.06, 0, 2.3, WHITE, { solid: false });
  for (let i = 0; i < 4; i++) k.roof(-2 + i, -1 + i, -1.6, 1.7, 2.35, 3.2, 0, 1.5, i % 2 ? WHITE : c);
}

/* ---------- rides that turn: the solid part here, the turning part in realPlacesMesh.ts ---------- */

export const WHEEL = { x: 2514, z: -2456, deg: 20, r: 9.5, hub: 11.4, cabins: 10 } as const;
export const CAROUSEL = { x: 2545, z: -2222, r: 4.4 } as const;

/* ---------- parking lots ---------- */

export interface ParkedAt {
  type: VehicleType;
  x: number;
  z: number;
  a: number;
}

const BAY_W = 2.9, BAY_D = 5.2;

interface Row {
  /** where the bays' closed end is, the way their open end faces, and from where to where along b (or a) */
  a: number;
  way: 1 | -1;
  b0: number;
  b1: number;
}

interface Lot {
  x: number;
  z: number;
  deg: number;
  half: readonly [number, number];
  rows: readonly Row[];
  /** row, bay and what stands there for anybody to take */
  vehicles: readonly (readonly [number, number, VehicleType])[];
}

/** Bays go along `b`, vehicles stand across. The first belongs to the Exhibition Grounds. */
export const LOTS: readonly Lot[] = [
  {
    x: 2596, z: -2451, deg: 160, half: [16.3, 33.6],
    rows: [{ a: -16, way: 1, b0: -33, b1: 22.2 }, { a: 0, way: -1, b0: -27, b1: 25 }, { a: 0, way: 1, b0: -27, b1: 25 }, { a: 16, way: -1, b0: -33, b1: 33 }],
    vehicles: [[0, 17, 'car'], [0, 15, 'bike'], [1, 14, 'suv'], [2, 15, 'auto'], [3, 20, 'car']],
  },
  {
    x: 2802, z: -3314, deg: 90, half: [11, 24],
    rows: [{ a: -11, way: 1, b0: -23.5, b1: 23.5 }, { a: 11, way: -1, b0: -17.5, b1: 23.5 }],
    vehicles: [[0, 3, 'suv'], [0, 8, 'bike'], [1, 5, 'lorry']],
  },
];

/** Where a driveway crosses a kerb: the kerb and its footpath are left out this far round it. */
export function driveways(map: MapData): readonly { x: number; z: number; r: number }[] {
  return hasPlaces(map) ? [{ x: 2638, z: -2465.7, r: 5 }] : [];
}

const lotAt = (l: Lot, a: number, b: number): Pt => {
  const h = (l.deg * Math.PI) / 180;
  return [l.x + a * Math.cos(h) + b * Math.sin(h), l.z - a * Math.sin(h) + b * Math.cos(h)];
};

/** Vehicles that wait in the lots, nose out. */
export function lotVehicles(map: MapData): ParkedAt[] {
  if (!hasPlaces(map)) return [];
  return LOTS.flatMap((l) => l.vehicles.map(([r, i, type]): ParkedAt => {
    const row = l.rows[r], out = type === 'lorry' ? 3.9 : BAY_D / 2;
    const [x, z] = lotAt(l, row.a + row.way * out, row.b0 + (i + 0.5) * BAY_W);
    return { type, x, z, a: (l.deg * Math.PI) / 180 + (row.way * Math.PI) / 2 };
  }));
}

function lot(s: Site, l: Lot): void {
  s.put(l.x, l.z, l.deg, (k, lay) => {
    const [ha, hb] = l.half;
    lay(TAR, 0.1, -ha - 0.4, ha + 0.4, -hb - 0.4, hb + 0.4);
    for (const r of l.rows) {
      const n = Math.floor((r.b1 - r.b0) / BAY_W);
      const a0 = Math.min(r.a, r.a + r.way * BAY_D), a1 = a0 + BAY_D;
      for (let i = 0; i <= n; i++) lay(LINE, 0.12, a0, a1, r.b0 + i * BAY_W - 0.06, r.b0 + i * BAY_W + 0.06);
      lay(LINE, 0.12, r.a - 0.06, r.a + 0.06, r.b0, r.b0 + n * BAY_W);
    }
    for (const b of [-hb * 0.72, 0, hb * 0.72]) k.at(-ha - 0.9, b).box(0, 0, 0.5, 0.5, -0.3, 0.5, YELLOW, { solid: false });
  });
}

/* ---------- the places ---------- */

/**
 * On the police land west and south of the District Court, which stands in the middle of it with
 * its entrance to the east. `a` goes west along the road, inside is behind (minus b).
 */
function training(s: Site): void {
  const X = 2941, Z = -3095.2, D = 174.3;
  const p = (a: number, b: number): Pt => from(X, Z, D, a, b);
  s.put(...p(4.5, 0), D, (k, lay) => {
    gate(k, 3.6, sign('training'), KHAKI, POLICE);
    lay(TAR, 0.1, -3, 3, -90, 6);
    // sentry box and flags
    const g = k.at(-5.8, -1.8);
    g.box(0, 0, 1.3, 1.3, -0.4, 2.5, POLICE);
    g.box(0, 0.66, 0.8, 0.03, 0.1, 2, 0x20242c, { solid: false });
    g.roof(-0.85, 0.85, -0.85, 0.85, 2.5, 3.1, 0.8, 0.8, RED);
    flag(k.at(-9, -3), [POLICE, RED]);
    k.at(-8, -11).flowerBed(-3.4, 3.4, -1.5, 1.5, [YELLOW, RED, WHITE]);
  });
  // Obstacle course: two lanes side by side.
  s.put(...p(-5.6, -46), D, (k, lay) => {
    lay(CLAY, 0.1, -5.8, 5.8, -25, 25);
    for (const a of [-5.8, 0, 5.8]) lay(LINE, 0.12, a - 0.06, a + 0.06, -25, 25);
    for (const a of [-2.9, 2.9]) {
      const at = (b: number): Kit => k.at(a, b);
      for (const b of [21, 18.2, 15.4]) {
        for (const t of [-2.2, 2.2]) at(b).box(t, 0, 0.12, 0.12, -0.3, 0.8, WHITE, { solid: false });
        at(b).box(0, 0, 4.5, 0.1, 0.7, 0.82, RED);
      }
      at(10.5).box(0, 0, 4.6, 0.35, -0.5, 1.5, WOOD);
      for (let i = 0; i < 10; i++) at(4.6 - Math.floor(i / 2) * 1.1).cyl(i % 2 ? 0.75 : -0.75, 0, 0.55, 0.55, -0.1, 0.24, TYRE, { solid: false, seg: 8 });
      const beam = at(-6);
      beam.box(0, 0, 0.35, 5, 0.6, 0.75, WOOD);
      for (const t of [-2, 2]) beam.box(0, t, 0.5, 0.25, -0.4, 0.6, METAL);
      const net = at(-14);
      for (const t of [-2.3, 2.3]) net.box(t, 0, 0.24, 0.24, -0.5, 4.8, WOOD);
      net.box(0, 0, 5, 0.24, 4.6, 4.85, WOOD, { solid: false });
      for (let i = -3; i <= 3; i++) net.box(i * 0.6, 0, 0.05, 0.05, 0.2, 4.6, 0xd8c49a, { solid: false });
      for (let i = 0; i < 6; i++) net.box(0, 0, 4.4, 0.05, 0.6 + i * 0.7, 0.65 + i * 0.7, 0xd8c49a, { fine: true });
      const bags = at(-21);
      for (let i = 0; i < 6; i++) bags.box(-1.7 + (i % 3) * 1.4 + (i > 2 ? 0.5 : 0), 0, 1.35, 0.7, i > 2 ? 0.42 : -0.3, i > 2 ? 0.86 : 0.42, i % 2 ? 0xb9a37a : 0xa8926a, { solid: i < 3 });
    }
  });
  // The office at the end of the drive.
  s.put(...p(4.4, -102), D, (k) => {
    k.box(0, 0, 10, 8, -0.8, 3.5, WALL);
    k.box(0, 0, 10.6, 8.6, 3.5, 3.8, POLICE, { solid: false });
    k.door(4, 0, 1.6, 2.3, WOOD, WHITE);
    for (const c of [-3.2, 3.2]) k.window('front', 4, c, 1.6, 1, 1.3, WHITE);
    for (const f of ['left', 'right'] as const) k.windows(f, f === 'left' ? -5 : 5, -3.6, 3.6, 2, 1.5, 1, 1.3, WHITE);
  });
  // Parade ground, with the stand for the salute at its end.
  s.put(...p(-29, -99), D, (_k, lay) => {
    lay(SAND, 0.1, -20, 20, -10.6, 10.6);
    lines(lay, 19.4, 10, 0.12, 0.09);
  });
  s.put(...p(-5.6, -99), D - 90, (k) => {
    k.box(0, 0, 7, 3, -0.6, 0.7, STONE);
    for (const t of [-1, 1]) for (const q of [-1, 1]) k.box(t * 3.2, q * 1.2, 0.18, 0.18, 0.7, 3.4, WHITE);
    k.roof(-3.9, 3.9, -1.8, 1.8, 3.4, 4.2, 0.5, 1.6, POLICE);
    k.box(0, 0.9, 1, 0.5, 0.7, 1.8, WOOD);
    flag(k.at(5.6, 0), [POLICE, RED]);
  });
  s.put(...p(-47, -88.5), D, watchTower);
  s.wall([p(0.1, 0), p(-12, 0), p(-12, -85), p(-51, -85), p(-51, -112)], 2.4, [WALL], POLICE);
  s.wall([p(8.9, 0), p(10.7, 0), p(10.7, -112), p(-28, -112)], 2.4, [WALL], POLICE);
  s.wall([p(-34, -112), p(-51, -112)], 2.4, [WALL], POLICE); // a way out at the back between the two
}

function watchTower(t: Kit): void {
  for (const p of [-1, 1]) for (const q of [-1, 1]) t.box(p * 1.1, q * 1.1, 0.2, 0.2, -0.5, 6, KHAKI);
  t.box(0, 0, 2.9, 2.9, 5, 5.2, WOOD, { solid: false });
  for (const p of [-1, 1]) {
    t.box(p * 1.35, 0, 0.1, 2.8, 5.2, 6.1, POLICE, { solid: false });
    t.box(0, p * 1.35, 2.8, 0.1, 5.2, 6.1, POLICE, { solid: false });
  }
  t.roof(-1.8, 1.8, -1.8, 1.8, 7.4, 8.5, 1.7, 1.7, RED);
  for (const p of [-1, 1]) for (const q of [-1, 1]) t.box(p * 1.3, q * 1.3, 0.12, 0.12, 6, 7.4, WOOD, { solid: false });
  t.box(0, 0, 0.4, 0.4, 7, 7.3, 0xfff0c0, { mat: 'lamp' });
}

function policeGrounds(s: Site): void {
  const X = 2982, Z = -2802, D = -16.4;
  s.lawn([[2939, -2864], [3037, -2842], [3049, -2830], [3050, -2825], [3031.5, -2737], [2911.5, -2771.5]]);
  s.put(X, Z, D, (k, lay) => {
    gate(k.at(-4, 48.6), 3.6, sign('grounds'), KHAKI, POLICE);
    lay(TAR, 0.1, -7.4, -0.6, 34, 54);
    for (const t of [-1, 1]) flag(k.at(-4 + t * 9, 44), [POLICE, RED]);
    // small stand on the west side
    for (let i = 0; i < 4; i++) k.at(-53.5 - i * 0.9, 0).box(0, 0, 0.9, 30, -0.6, 0.45 + i * 0.42, i % 2 ? POLICE : STONE);
  });
  s.put(...from(X, Z, D, -5, 2), D, (_k, lay) => {
    lay(PITCH, 0.06, -44, 44, -29, 29);
    for (let a = -42; a < 42; a += 14) lay(0x6aa650, 0.08, a, a + 7, -27, 27);
    for (const t of [-1, 1]) {
      lay(LINE, 0.1, t * 42 - 0.08, t * 42 + 0.08, -27, 27);
      lay(LINE, 0.1, -42, 42, t * 27 - 0.08, t * 27 + 0.08);
      for (const q of [-1, 1]) lay(LINE, 0.1, Math.min(t * 42, t * 31), Math.max(t * 42, t * 31), q * 13 - 0.08, q * 13 + 0.08);
      lay(LINE, 0.1, t * 31 - 0.08, t * 31 + 0.08, -13, 13);
    }
    lay(LINE, 0.1, -0.08, 0.08, -27, 27);
  });
  for (const t of [-1, 1]) s.put(...from(X, Z, D, -5 + t * 42, 2), D - t * 90, (k) => goal(k, 7.3, 2.44));
  const p = (a: number, b: number): Pt => from(X, Z, D, a, b);
  s.wall([p(-8.4, 48.6), p(-59, 48.6), p(-59, -40)], 1.7, [WALL], POLICE);
  s.wall([p(0.4, 48.6), p(41, 48.6)], 1.7, [WALL], POLICE);
}

function kids(s: Site): void {
  s.lawn([[2498, -2261], [2518, -2258], [2569, -2245.5], [2547.5, -2115], [2479, -2115.5], [2490.5, -2227.5], [2503, -2232.5], [2502.5, -2243]]);
  s.put(2553, -2248.4, 166, (k, lay) => {
    gate(k, 3.4, sign('kids'), YELLOW, RED, 5.4);
    for (const t of [-1, 1]) {
      const p = k.at(t * 3.8, 0);
      for (let i = 0; i < 3; i++) p.box(0, 0, 0.84, 0.84, 0.7 + i * 1.6, 1.4 + i * 1.6, [BLUE, PINK, GREEN][i], { solid: false });
      for (let i = 0; i < 3; i++) p.ball(-0.35 + i * 0.35, 0.1, 0.34, 6.7 + (i % 2) * 0.45, FUN[(i + (t > 0 ? 2 : 0)) % 5]);
    }
    for (let i = 0; i < 7; i++) k.ball(-2.7 + i * 0.9, 0, 0.3, 5.75, FUN[i % 5], { fine: true });
    lay(PAVE, 0.08, -2.6, 2.6, -14, 3.5);
  });
  s.put(2549, -2235, 0, (_k, lay) => lay(PAVE, 0.075, -11, 6, -1, 5));
  s.put(2539.5, -2239, 120, (k) => k.elephant(0, 0, 0x8f8a94, RED, STONE));
  s.put(2561.5, -2238.5, -150, (k) => k.lion(0, 0, 0xd9a441, 0x8a4f22, STONE));
  s.put(CAROUSEL.x, CAROUSEL.z, 0, (k) => {
    k.cyl(0, 0, CAROUSEL.r + 0.4, CAROUSEL.r + 0.4, -0.8, 0.45, BLUE, { seg: 16 });
    k.cyl(0, 0, 0.5, 0.4, 0.4, 4, YELLOW, { seg: 8 });
  });
  s.put(2550, -2202, 100, slide);
  s.put(2538, -2196, 8, swings);
  s.put(2541, -2183, 8, swings);
  s.put(2549, -2184, 30, seesaw);
  s.put(2551.5, -2180, 30, seesaw);
  // splash fountain
  s.put(2503, -2212, 0, (k) => {
    k.cyl(0, 0, 4, 4, -0.8, 0.5, 0x8fc6d8, { seg: 16 });
    k.cyl(0, 0, 3.6, 3.6, 0.4, 0.55, 0x4cd0ee, { solid: false, seg: 16 });
    k.cyl(0, 0, 0.4, 0.3, 0.5, 1.7, WHITE, { solid: false });
    k.cyl(0, 0, 0.3, 1.3, 1.7, 2, PINK, { solid: false });
    k.cyl(0, 0, 0.25, 0.03, 2, 3.2, 0xcfeaf5, { solid: false, seg: 6 });
  });
  // toy train on its ring of rails
  s.put(2533, -2137, 8, (k, lay) => {
    for (const t of [-1, 1]) {
      lay(METAL, 0.1, t * 8 - 0.12, t * 8 + 0.12, -12, 12);
      lay(METAL, 0.1, t * 6.9 - 0.12, t * 6.9 + 0.12, -10.9, 10.9);
      lay(METAL, 0.1, -8, 8, t * 12 - 0.12, t * 12 + 0.12);
      lay(METAL, 0.1, -6.9, 6.9, t * 10.9 - 0.12, t * 10.9 + 0.12);
    }
    FUN.slice(0, 4).forEach((c, i) => {
      const w = k.at(7.45, 6 - i * 2.7);
      w.box(0, 0, 1.4, 2.3, 0.25, i ? 1.15 : 1.3, c);
      for (const q of [-0.7, 0.7]) for (const p of [-1, 1]) w.box(p * 0.62, q, 0.14, 0.5, 0.05, 0.5, TYRE, { fine: true });
      if (i) {
        for (const q of [-1, 1]) w.box(0, q, 1.2, 0.08, 1.15, 2.1, METAL, { solid: false });
        w.box(0, 0, 1.6, 2.4, 2.1, 2.22, WHITE, { solid: false });
      } else {
        w.box(0, -0.7, 1.4, 0.9, 1.3, 2.3, YELLOW);
        w.cyl(0, 0.6, 0.18, 0.28, 1.3, 2.2, TYRE, { solid: false, seg: 8 });
      }
    });
    k.at(0, 0).flowerBed(-3, 3, -1, 1, FUN);
  });
  for (const [x, z, d] of [[2557.5, -2222, -80], [2531, -2204, 90], [2511, -2205, -70], [2531, -2183, 90], [2518, -2140, 90]] as const) s.put(x, z, d, bench);
  for (const [x, z] of [[2558, -2232], [2536, -2212], [2512, -2219], [2545, -2174], [2520, -2150]] as const) s.put(x, z, 0, lampPost);
  s.wall([[2557.1, -2247.4], [2566.3, -2245], [2566.2, -2236], [2556, -2172], [2548, -2117]], 1.15, FUN, undefined, 3);
  s.wall([[2548.9, -2249.4], [2544.6, -2250.5]], 1.15, FUN, undefined, 3);
}

function exhibition(s: Site): void {
  s.put(2633.2, -2467.6, 66.8, (k, lay) => {
    gate(k, 4.1, sign('exhibition'), CAP, RED, 5.6);
    lay(TAR, 0.09, -3.9, 3.9, -17, 9.5);
    board(k.at(6.6, -1), 2.2, PARKING, BLUE, 2.2);
  });
  lot(s, LOTS[0]);
  for (const [a, b] of [[-17, -20], [-17, 10], [17, -5], [17, 26]] as const) s.put(...lotAt(LOTS[0], a, b), LOTS[0].deg + (a < 0 ? 90 : -90), lampPost);
  // The giant wheel's stand; the wheel itself turns.
  s.put(WHEEL.x, WHEEL.z, WHEEL.deg, (k) => {
    for (const t of [-1, 1]) {
      k.box(0, t * 2.1, 9, 1, -0.8, 0.5, STONE);
      // sloping legs, as boxes stepped along the slope
      for (const p of [-1, 1]) for (let i = 0; i < 8; i++) k.box(p * (3.9 - i * 0.5), t * (2.1 - i * 0.06), 0.62, 0.34, 0.5 + i * 1.36, 1.95 + i * 1.36, i % 2 ? WHITE : BLUE, { solid: i < 2 });
    }
    k.box(0, 0, 0.5, 3.8, WHEEL.hub - 0.25, WHEEL.hub + 0.25, METAL, { solid: false });
    // ticket booth
    const b = k.at(-9, 4);
    b.box(0, 0, 2.2, 2, -0.5, 2.5, YELLOW);
    b.box(0, 1.02, 1.3, 0.04, 1, 1.9, 0x20242c, { solid: false });
    b.roof(-1.5, 1.5, -1.4, 1.4, 2.5, 3.2, 1.3, 1.2, RED);
  });
  for (let i = 0; i < 6; i++) s.put(2489 + i * 9.2, -2468.5 + i * 2.4, -14, (k) => stall(k, FUN[i % 5]));
}

function coles(s: Site): void {
  const X = 2834.6, Z = -2774.2, D = 165.6;
  s.put(X, Z, D, (k, lay) => {
    gate(k, 3.6, sign('coles'), CAP, 0x7c2d28);
    lay(PAVE, 0.08, -3, 3, -58, 4);
    for (const t of [-1, 1]) for (let i = 0; i < 4; i++) k.at(t * 4.4, -9 - i * 11).pot(0, 0, CAP, 0x4a8a3c, FUN[i]);
    bench(k.at(5.6, -20));
  });
  // basketball court
  s.put(2820, -2738, D, (_k, lay) => {
    lay(COURT, 0.1, -8.5, 8.5, -15, 15);
    lines(lay, 7.5, 14, 0.12);
    for (const t of [-1, 1]) {
      lay(CLAY, 0.115, -2.4, 2.4, t > 0 ? 8.2 : -14, t > 0 ? 14 : -8.2);
      lay(LINE, 0.13, -2.4, 2.4, t * 8.2 - 0.05, t * 8.2 + 0.05);
    }
  });
  for (const t of [-1, 1]) s.put(...from(2820, -2738, D, 0, t * 14.3), D + (t > 0 ? 180 : 0), hoop);
  // cricket strip with stumps
  s.put(2864, -2738, D, (k, lay) => {
    lay(SAND, 0.1, -1.6, 1.6, -11.5, 11.5);
    for (const t of [-1, 1]) {
      lay(LINE, 0.12, -1.3, 1.3, t * 8.9 - 0.05, t * 8.9 + 0.05);
      for (const p of [-0.13, 0, 0.13]) k.at(p, t * 10).cyl(0, 0, 0.03, 0.03, -0.1, 0.75, YELLOW, { solid: false, seg: 5 });
    }
  });
  const p = (a: number, b: number): Pt => from(X, Z, D, a, b);
  s.wall([p(4.4, 0), p(15, 0)], 1.9, [WALL], 0x7c2d28);
  s.wall([p(-4.4, 0), p(-18.5, 0)], 1.9, [WALL], 0x7c2d28);
}

function junior(s: Site): void {
  const X = 2695.6, Z = -2637.4, D = -102.7;
  s.put(X, Z, D, (k, lay) => {
    gate(k, 3, sign('junior'), WHITE, 0x1f5c56, 4.8);
    lay(PAVE, 0.08, -2.5, 2.5, -22, 3);
    // cycle stand
    const c = k.at(-7.5, -17);
    for (const a of [-3, 0, 3]) c.box(a, -0.9, 0.14, 0.14, -0.3, 2.3, METAL);
    c.box(0, 0, 7, 2.6, 2.3, 2.42, 0x7f9aa8, { solid: false });
    for (let i = 0; i < 7; i++) c.box(-2.7 + i * 0.9, 0.2, 0.06, 1, 0, 0.7, i % 2 ? RED : BLUE, { fine: true });
  });
  s.put(2717, -2606, 12, (k, lay) => {
    lay(CLAY, 0.1, -6, 6, -10.5, 10.5);
    lines(lay, 4.5, 9, 0.12);
    net(k, 9.8);
  });
  s.put(2708, -2609, 102, bench);
  const p = (a: number, b: number): Pt => from(X, Z, D, a, b);
  s.wall([p(3.8, 0), p(9.5, 0)], 1.8, [WHITE], 0x1f5c56);
  s.wall([p(-3.8, 0), p(-9, 0)], 1.8, [WHITE], 0x1f5c56);
}

function school(s: Site): void {
  const X = 2801.4, Z = -2430, D = 37;
  s.put(X, Z, D, (k, lay) => {
    gate(k, 3, sign('school'), YELLOW, BLUE, 4.8);
    lay(PAVE, 0.08, -2.5, 2.5, -3, 7);
  });
  const p = (a: number, b: number): Pt => from(X, Z, D, a, b);
  s.wall([p(3.8, 0), p(22, 0)], 1.6, [0xe9d9a8], BLUE);
  s.wall([p(-3.8, 0), p(-8, 0)], 1.6, [0xe9d9a8], BLUE);
  // kabaddi court, with the stage and the flag for the morning assembly
  s.put(2722, -2468, 32, (_k, lay) => {
    lay(SAND, 0.1, -8, 8, -6.5, 6.5);
    lines(lay, 6.5, 5, 0.12);
    for (const a of [-3.4, 3.4]) lay(LINE, 0.12, a - 0.05, a + 0.05, -5, 5);
  });
  s.put(2741, -2458, -65, (k) => {
    k.box(0, 0, 7, 3.4, -0.6, 0.6, STONE);
    for (const t of [-1, 1]) k.box(t * 3.2, -1.4, 0.2, 0.2, 0.6, 3.2, BLUE);
    k.box(0, -1.5, 6.6, 0.1, 0.6, 3.2, BLUE);
    k.roof(-3.8, 3.8, -2.1, 1.9, 3.2, 3.7, 0.2, 0.6, YELLOW);
    flag(k.at(-5.4, 0.5), [0x7c2d28, WHITE]);
  });
  s.put(2706, -2478, 60, slide);
  s.put(2731, -2442, 40, swings);
  s.put(2724, -2448, 40, seesaw);
}

function northLot(s: Site): void {
  const l = LOTS[1];
  lot(s, l);
  s.put(...lotAt(l, 0, -30), l.deg, (_k, lay) => lay(TAR, 0.09, -3.8, 3.8, -5, 6.2));
  s.put(...lotAt(l, -5.4, -26.2), l.deg + 180, (k) => board(k, 3.2, PARKING, BLUE, 2.3));
  s.put(...lotAt(l, 8.6, -21), l.deg, (k) => {
    k.box(0, 0, 2.2, 2.2, -0.5, 2.4, YELLOW);
    k.box(-1.12, 0, 0.04, 1.3, 1, 1.9, 0x20242c, { solid: false });
    k.roof(-1.5, 1.5, -1.5, 1.5, 2.4, 2.9, 0.6, 0.6, BLUE);
  });
  for (const [a, b] of [[-12, -8], [-12, 14], [12, 3]] as const) s.put(...lotAt(l, a, b), l.deg + (a < 0 ? 90 : -90), lampPost);
}

/** A spot given in the axes of (x, z, deg). */
function from(x: number, z: number, deg: number, a: number, b: number): Pt {
  const h = (deg * Math.PI) / 180;
  return [x + a * Math.cos(h) + b * Math.sin(h), z - a * Math.sin(h) + b * Math.cos(h)];
}

const BUILD: Record<PlaceId, (s: Site) => void> = {
  training, grounds: policeGrounds, kids, exhibition, coles, junior, school, parking: northLot,
  quarters: (s) => s.put(2701, -2823.3, -15.6, (k) => board(k, 5.2, sign('quarters'), POLICE, 2.2)),
};

/** They belong to the real city: a map without the fort (tests) has none. */
export function hasPlaces(map: MapData): boolean {
  return map.landmarks?.some((l) => l.id === 'fort') ?? false;
}

const plans = new WeakMap<MapData, PlacePlan[]>();

/** Everything that stands in the places, in the world. */
export function placePlans(map: MapData): readonly PlacePlan[] {
  let all = plans.get(map);
  if (!all) {
    all = !hasPlaces(map) ? [] : REAL_PLACES.map(({ id }) => {
      const plan: PlacePlan = { id, parts: [], plates: [], patches: [] };
      BUILD[id](new Site(plan));
      return plan;
    });
    plans.set(map, all);
  }
  return all;
}

/** Lower than this you walk over it. */
const TRIP = 0.4;

export interface PlaceWall {
  pts: Pt[];
  lo: number;
  hi: number;
  /** above the ground: people jumping higher clear it */
  top: number;
}

/** The solid parts, for the collision world. */
export function placeWalls(map: MapData): PlaceWall[] {
  return placePlans(map).flatMap((p) => p.parts).flatMap((p) => {
    const g = groundY(p.u, p.v);
    if (!p.solid || p.y1 - g <= TRIP) return [];
    return [{ pts: outline(p), lo: p.y0 - (p.y0 < g + 0.5 ? 3 : 1.7), hi: p.y1, top: p.y1 - g }];
  });
}

/** Where no random park tree may stand: the football ground and round the rides. [x, z, half across, half forward, deg] */
const CLEAR: readonly (readonly [number, number, number, number, number])[] = [
  [2977, -2799, 62, 34, -16.4], [2977, -2757, 8, 14, -16.4], [2553, -2243, 6, 12, 166], [2539.5, -2239, 4, 4, 0], [2561.5, -2238.5, 3, 3, 0],
  [CAROUSEL.x, CAROUSEL.z, 7.5, 7.5, 0], [2550, -2201, 6, 7, 0], [2540, -2189, 7, 12, 8], [2550, -2182, 5, 6, 0], [2503, -2212, 6.5, 6.5, 0], [2533, -2137, 11, 15, 8],
];

/** Is this spot kept free of park trees? (Also right behind the walls and lamps.) */
export function keepsClear(map: MapData, x: number, z: number): boolean {
  if (x < 2470 || x > 3060 || z < -2880 || z > -2100 || !hasPlaces(map)) return false;
  for (const [cx, cz, ha, hb, deg] of CLEAR) {
    const h = (deg * Math.PI) / 180, dx = x - cx, dz = z - cz;
    if (Math.abs(dx * Math.cos(h) - dz * Math.sin(h)) < ha && Math.abs(dx * Math.sin(h) + dz * Math.cos(h)) < hb) return true;
  }
  return placePlans(map).some((p) => (p.id === 'kids' || p.id === 'grounds') && p.parts.some((q) => q.solid && Math.hypot(q.u - x, q.v - z) < 1.6 + Math.min(3, Math.max(q.wu, q.wv) / 2)));
}
