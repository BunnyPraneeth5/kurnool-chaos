import { plate, text, type Kit, type Neon, type Tint, type V } from '../../police/kit';
import { both, CHAR, GLASS, limb, line, mirrors, nose, over, RUBBER, seam, shell, STEEL, wheels, type Arch, type Line, type Rim, type Wide } from './body';

// The small car, family car, SUV, sports car and ambulance (A.15f), light versions of docs/design/vehicles.

type P = readonly (readonly [number, number])[];
interface Car {
  z: readonly [number, number];
  half: number;
  /** lower edge, and the line under the windows */
  base: number;
  belt: P;
  soft?: number;
  corner: readonly [back: number, front: number];
  tuck?: number;
  round?: number;
  /** the roof's line with both screens; painted between `from` and `to`, glass beyond */
  roof: P;
  from: number;
  to: number;
  roofTint?: Tint;
  glassHalf: number;
  lean: number;
  glassLow: number;
  posts: readonly number[];
  doors: readonly number[];
  r: number;
  wheel: readonly [back: number, front: number];
  tyre: number;
  gap?: number;
  rim: Rim;
  trim?: number;
  /** a broad edge round the wheels in the trim's colour */
  lips?: boolean;
  /** a thin light ring in the wheels */
  glow?: Neon;
}

/** What the cars share: a skin with wheel openings, dark windows with posts, a roof, door lines, wheels, mirrors. */
function car(k: Kit, c: Car): { at: Wide; top: Line } {
  const [z0, z1] = c.z, trim = c.trim ?? CHAR, arches: Arch[] = c.wheel.map((z) => ({ z, y: c.r, r: c.r + (c.gap ?? 0.07) })), top = line(c.belt, c.soft ?? 0.1), yb = c.glassLow;
  const at: Wide = (z, y) => c.half - nose(z, z0, z1, c.corner[0], c.corner[1]) - 0.05 * Math.max(0, z - z1 + 1) ** 2 - (c.tuck ?? 0.12) * Math.max(0, (0.62 - y) / 0.4) ** 2 - 0.05 * Math.max(0, y - 0.72);
  shell(k, { z0, z1, low: over(c.base, arches), top, wide: at, side: [[c.base + 0.11, trim], [(c.base + 0.11 + yb) / 2, 'paint'], [9, 'paint']], corner: 'paint', over: 'paint', arches, round: c.round ?? 0.13, crown: 0.035, step: 0.42, soft: 0.3 });
  // Windows, posts and roof are one skin: the corner of the roof runs down as the post beside each screen.
  const roof = line(c.roof, 0.07), a = c.roof[0][0], b = c.roof[c.roof.length - 1][0], P = 0.03, painted: Tint = c.roofTint ?? 'paint';
  const wide: Wide = (z, y) => c.glassHalf - c.lean * Math.max(0, y - yb) - nose(z, a, b, 0.14) * 0.6;
  shell(k, { z0: a, z1: b, low: () => yb - 0.07, top: roof, wide, round: 0.1, crown: 0.03, side: [[9, (z) => (z < c.from + 0.02 ? 'paint' : c.posts.some((p) => Math.abs(z - p) < P) ? 0x15171b : GLASS)]], corner: (z) => (z > c.from && z < c.to ? painted : 'paint'), over: (z) => (z > c.from && z < c.to ? painted : GLASS), step: 0.3, soft: 0.1, cuts: [c.from, c.from + 0.02, c.to, ...c.posts.flatMap((p) => [p - P, p + P]), ...c.roof.map((q) => q[0])] });
  for (const z of c.doors) seam(k, z, over(c.base + 0.11, arches)(z) + 0.02, top(z) - 0.08, at);
  for (const z of c.doors.slice(0, -1)) { const y = Math.min(top(z), yb) - 0.13; both((s) => k.box(0.03, 0.03, 0.15, STEEL, [s * (at(z + 0.14, y) + 0.008), y, z + 0.14])); }
  if (c.lips) both((s) => { for (const q of arches) limb(k, Array.from({ length: 7 }, (_, i): [number, number, number, number, number] => { const t = 0.12 + (i / 6) * (Math.PI - 0.24), y = q.y + Math.sin(t) * (q.r + 0.012), z = q.z + Math.cos(t) * (q.r + 0.012); return [s * (at(z, y) - 0.004), y, z, 0.06, 0.05]; }), trim, 5, 9); });
  const x = c.half - c.tyre / 2 - 0.005;
  wheels(k, c.wheel.flatMap((z): [number, number][] => [[x, z], [-x, z]]), c.r, c.tyre, c.rim, c.glow);
  const mz = b - 0.32, mx = wide(mz, yb) + 0.1;
  mirrors(k, [mx - 0.12, yb + 0.02, mz], [mx + 0.05, yb + 0.1, mz], [0.18, 0.13, 0.1], 'paint', true);
  for (const s of [0.12, -0.42]) k.bar([s, roof(b - 0.09) + 0.035, b - 0.09], [s + 0.36, roof(b - 0.19) + 0.045, b - 0.19], 0.007, RUBBER);
  return { at, top };
}
const plates = (k: Kit, s: string, y: number, z1: number, z0: number, yb = y): void => { k.sign(0.46, 0.12, [0, y, z1], [0, 0, 0], 0x1e2228, plate(s)).sign(0.46, 0.12, [0, yb, z0], [0, Math.PI, 0], 0x1e2228, plate(s)); };
const lamp = (k: Kit, kind: 'head' | 'tail' | 'amber', size: V, at: V, turn: V): void => { k.ball(size, kind, at, turn, kind === 'amber' ? 7 : 11); };

/** The small car on every Kurnool street. */
export function hatch(k: Kit): void {
  k.box(0.72, 0.018, 0.03, 'ice', [0, 0.7, 1.8]);
  car(k, { z: [-1.82, 1.86], half: 0.83, base: 0.25, corner: [0.26, 0.42], belt: [[-1.82, 0.9], [-1.65, 0.97], [0.7, 0.95], [1.05, 0.93], [1.62, 0.8], [1.86, 0.62]], roof: [[-1.76, 0.9], [-1.5, 1.38], [-1.2, 1.49], [-0.2, 1.54], [0.3, 1.48], [1.1, 0.92]], from: -1.5, to: 0.32, glassHalf: 0.76, lean: 0.24, glassLow: 0.94, posts: [-0.95, -0.12], doors: [-0.98, -0.1, 0.78], r: 0.3, wheel: [-1.18, 1.16], tyre: 0.18, rim: 'alloy' });
  both((s) => {
    lamp(k, 'head', [0.34, 0.2, 0.24], [s * 0.53, 0.68, 1.68], [-0.35, s * 0.55, 0]);
    lamp(k, 'amber', [0.12, 0.08, 0.1], [s * 0.67, 0.6, 1.62], [0, 0, 0]);
    lamp(k, 'tail', [0.24, 0.32, 0.1], [s * 0.62, 0.8, -1.775], [0, -s * 0.5, 0]);
    k.drum(0.05, 0.03, 0xf0ead8, [s * 0.52, 0.37, 1.83], 'z', undefined, 8);
  });
  k.box(0.7, 0.13, 0.05, 0x16181c, [0, 0.42, 1.865]).box(0.5, 0.05, 0.03, STEEL, [0, 0.64, 1.862]).bar([0.62, 1.47, -1.15], [0.66, 1.72, -1.4], 0.007, CHAR);
  k.box(1.0, 0.05, 0.16, 'paint', [0, 1.475, -1.53], [0.2, 0, 0], 0.02);
  plates(k, 'AP 21 CITY', 0.535, 1.875, -1.83, 0.62);
}

/** The family car with a boot. */
export function sedan(k: Kit): void {
  k.box(0.74, 0.018, 0.03, 'ice', [0, 0.7, 2.085]);
  car(k, { z: [-2.15, 2.15], half: 0.9, base: 0.25, corner: [0.3, 0.45], belt: [[-2.15, 0.84], [-2.0, 0.98], [-1.3, 0.98], [0.7, 0.93], [1.05, 0.9], [1.9, 0.76], [2.15, 0.6]], roof: [[-1.72, 0.93], [-0.98, 1.4], [-0.6, 1.46], [0, 1.46], [0.32, 1.41], [1.18, 0.88]], from: -1.02, to: 0.34, glassHalf: 0.82, lean: 0.28, glassLow: 0.93, posts: [-0.86, -0.12], doors: [-0.94, -0.08, 0.84], r: 0.32, wheel: [-1.36, 1.36], tyre: 0.2, rim: 'alloy' });
  both((s) => {
    lamp(k, 'head', [0.44, 0.15, 0.3], [s * 0.56, 0.65, 1.93], [-0.3, s * 0.6, 0]);
    lamp(k, 'amber', [0.1, 0.07, 0.12], [s * 0.75, 0.62, 1.82], [0, 0, 0]);
    lamp(k, 'tail', [0.42, 0.16, 0.1], [s * 0.6, 0.8, -2.12], [0, -s * 0.45, 0]);
    k.box(0.02, 0.025, 1.9, STEEL, [s * 0.888, 0.62, -0.05]);
  });
  for (let i = 0; i < 4; i++) k.box(0.62 - i * 0.03, 0.022, 0.03, STEEL, [0, 0.64 - i * 0.045, 2.152 + i * 0.004]);
  k.box(0.66, 0.2, 0.04, 0x16181c, [0, 0.575, 2.135]).box(0.8, 0.035, 0.03, STEEL, [0, 0.92, -2.12]);
  plates(k, 'AP 21 CITY', 0.4, 2.165, -2.16, 0.66);
}

/** The big car. The white one is the boss's own, with his name on the spare wheel. */
export function suv(k: Kit, boss = false): void {
  const TRIM = 0x33373f, GOLD = 0xc8a24a;
  const { at } = car(k, { glow: boss ? 'gold' : 'cyan', z: [-2.2, 2.2], half: 1.03, base: 0.44, corner: [0.16, 0.24], tuck: 0.02, round: 0.12, belt: [[-2.2, 1.18], [-2.1, 1.26], [0.8, 1.26], [1.05, 1.25], [2.05, 1.16], [2.2, 1.06]], soft: 0.07, roof: [[-2.16, 1.24], [-2.06, 1.9], [-1.9, 1.98], [0.45, 2.0], [0.66, 1.94], [1.08, 1.22]], from: -2.08, to: 0.66, glassHalf: 0.96, lean: 0.16, glassLow: 1.24, posts: [-1.18, -0.28], doors: [-1.2, -0.26, 0.72], r: 0.44, gap: 0.09, wheel: [-1.32, 1.36], tyre: 0.28, rim: 'dark', trim: TRIM, lips: true });
  both((s) => {
    k.box(0.02, 0.022, 1.7, boss ? 'gold' : 'cyan', [s * 1.163, 0.42, 0.02]).box(0.2, 0.05, 1.75, TRIM, [s * 1.06, 0.42, 0.02], undefined, 0).bar([s * 0.72, 2.07, 0.4], [s * 0.72, 2.07, -1.8], 0.024, TRIM, 6);
    k.box(0.36, 0.3, 0.06, 0x16181c, [s * 0.71, 0.96, 2.19], undefined, 0.05).round('head', 0.12, 0.05, [s * 0.7, 0.97, 2.215]);
    k.lamp('amber', 0.3, 0.05, 0.04, [s * 0.71, 0.77, 2.21]).lamp('tail', 0.13, 0.36, 0.05, [s * 0.88, 1.02, -2.2]).lamp('amber', 0.13, 0.08, 0.05, [s * 0.88, 0.78, -2.2]);
    k.box(0.02, 0.05, 2.3, GOLD, [s * (at(0, 0.84) + 0.004), 0.84, -0.1]);
  });
  // Grille, bull bar, roof lamps, spare wheel.
  k.box(0.98, 0.3, 0.05, 0x16181c, [0, 0.98, 2.195], undefined, 0);
  for (let i = 0; i < 6; i++) k.box(0.08, 0.25, 0.03, 0xc3c8ce, [-0.4 + i * 0.16, 0.98, 2.222]);
  k.box(2.0, 0.2, 0.2, TRIM, [0, 0.56, 2.2], undefined, 0.07).box(1.98, 0.2, 0.18, TRIM, [0, 0.56, -2.2], undefined, 0.07);
  limb(k, [[-0.66, 0.6, 2.3, 0.06], [-0.64, 1.1, 2.34, 0.06], [-0.46, 1.23, 2.34, 0.06], [0.46, 1.23, 2.34, 0.06], [0.64, 1.1, 2.34, 0.06], [0.66, 0.6, 2.3, 0.06]], STEEL, 6, 13, [0, 0, 1]);
  k.bar([-0.64, 0.86, 2.33], [0.64, 0.86, 2.33], 0.022, STEEL, 6).box(1.3, 0.05, 0.08, TRIM, [0, 2.06, 0.42], undefined, 0);
  for (const x of [-0.48, -0.16, 0.16, 0.48]) k.drum(0.085, 0.09, TRIM, [x, 2.14, 0.42], 'z', 0.07, 10).drum(0.07, 0.02, 0xfdf6dc, [x, 2.14, 0.47], 'z', undefined, 10);
  for (const z of [-0.4, -1.0, -1.6]) k.bar([-0.72, 2.065, z], [0.72, 2.065, z], 0.015, TRIM);
  k.box(0.6, 0.05, 0.5, 'paint', [0, 1.23, 1.55], [0.09, 0, 0], 0.024).box(0.5, 0.03, 0.03, 0x16181c, [0, 1.23, 1.79]);
  k.drum(0.37, 0.18, RUBBER, [0.05, 1.12, -2.29], 'z', undefined, 22).drum(0.33, 0.04, 'paint', [0.05, 1.12, -2.385], 'z', undefined, 22).drum(0.27, 0.02, GOLD, [0.05, 1.12, -2.4], 'z', undefined, 20).drum(0.25, 0.022, 'paint', [0.05, 1.12, -2.403], 'z', undefined, 20);
  if (boss) k.sign(0.44, 0.22, [0.05, 1.12, -2.415], [0, Math.PI, 0], 0xffffff, text('BOSS', '#8a1f28'));
  const no = boss ? 'AP 21 BOSS' : 'AP 21 PEDDA';
  k.sign(0.46, 0.13, [0, 0.62, 2.36], [0, 0, 0], 0x1e2228, plate(no)).sign(0.46, 0.13, [-0.55, 0.74, -2.205], [0, Math.PI, 0], 0x1e2228, plate(no));
}

/** Low, wide and loud. */
export function sports(k: Kit): void {
  const TRIM = 0x1c1d22;
  const { at } = car(k, { glow: 'pink', z: [-2.2, 2.25], half: 1.04, base: 0.2, corner: [0.3, 0.62], tuck: 0.12, round: 0.17, belt: [[-2.2, 0.8], [-2.02, 0.94], [-1.4, 0.93], [-0.6, 0.8], [0.6, 0.79], [1.3, 0.8], [1.8, 0.66], [2.25, 0.42]], soft: 0.2, roof: [[-1.75, 0.86], [-0.85, 1.17], [-0.45, 1.22], [-0.1, 1.2], [1.0, 0.76]], from: -0.95, to: -0.06, roofTint: TRIM, glassHalf: 0.82, lean: 0.36, glassLow: 0.82, posts: [-0.5], doors: [-0.52, 0.66], r: 0.34, gap: 0.05, wheel: [-1.36, 1.38], tyre: 0.28, rim: 'sport' });
  both((s) => {
    lamp(k, 'head', [0.44, 0.085, 0.3], [s * 0.64, 0.6, 1.84], [0.3, s * 0.7, 0]);
    k.box(0.36, 0.14, 0.1, TRIM, [s * 0.62, 0.35, 2.1], [0, s * 0.5, 0], 0.04).drum(0.05, 0.12, STEEL, [s * 0.32, 0.31, -2.2], 'z', undefined, 10).drum(0.038, 0.13, 0x0e0f11, [s * 0.32, 0.31, -2.2], 'z', undefined, 8);
    // Air scoop behind the door, side skirt, wing posts.
    limb(k, [[s * at(-0.5, 0.6), 0.62, -0.55, 0.03, 0.05], [s * at(-0.75, 0.6), 0.62, -0.78, 0.05, 0.2], [s * at(-0.95, 0.6), 0.63, -0.95, 0.03, 0.24]], TRIM, 6, 5);
    k.box(0.02, 0.022, 1.7, 'cyan', [s * 1.028, 0.235, 0]).box(0.09, 0.07, 1.8, TRIM, [s * 0.98, 0.22, 0], undefined, 0).box(0.05, 0.3, 0.18, TRIM, [s * 0.6, 1.06, -1.9], [0.25, 0, 0], 0).box(0.05, 0.16, 0.36, TRIM, [s * 0.95, 1.24, -1.98], undefined, 0);
    k.lamp('tail', 0.6, 0.06, 0.05, [s * 0.4, 0.76, -2.19]).lamp('amber', 0.09, 0.05, 0.05, [s * 0.76, 0.76, -2.15]);
  });
  k.box(1.8, 0.018, 0.02, 'pink', [0, 1.262, -2.152]).box(1.92, 0.05, 0.34, TRIM, [0, 1.24, -1.98], [0.12, 0, 0], 0.02).box(1.3, 0.16, 0.06, TRIM, [0, 0.34, -2.19], undefined, 0).box(1.5, 0.035, 0.24, TRIM, [0, 0.19, 2.14]).box(0.7, 0.11, 0.1, TRIM, [0, 0.31, 2.21], undefined, 0.03);
  // Two broad stripes over the bonnet, following it.
  for (const x of [-0.17, 0.17]) limb(k, [[x, 0.845, 1.06, 0.2, 0.014], [x, 0.83, 1.35, 0.2, 0.014], [x, 0.74, 1.72, 0.19, 0.014], [x, 0.585, 2.03, 0.17, 0.014]], TRIM, 6, 7);
  plates(k, 'AP 21 DRFT', 0.44, 2.255, -2.2, 0.56);
}

/** Tall white van with a bright band; the name in front is written backwards for the mirrors of cars ahead. */
export function ambulance(k: Kit): void {
  const RED = 0xd4252c, BLUE = 0x1f56b8, SKY = 0x9fc4d2, WHITE = 0xffffff, r = 0.36, z0 = -2.6, z1 = 2.5, arches: Arch[] = [{ z: -1.55, y: r, r: 0.44 }, { z: 1.62, y: r, r: 0.44 }];
  const wide: Wide = (z, y) => 1.1 - nose(z, z0, z1, 0.14, 0.32) - 0.085 * Math.max(0, y - 1.1) - 0.05 * Math.max(0, (0.6 - y) / 0.3) ** 2;
  const top = line([[-2.6, 2.4], [-2.4, 2.46], [0.75, 2.46], [0.98, 2.36], [1.85, 1.28], [2.3, 1.12], [2.5, 0.92]], 0.12), front = (z: number): boolean => z > 1.0 && z < 1.82, cab = (z: number): boolean => z > 0.64 && z < 1.62;
  shell(k, { z0, z1, low: over(0.32, arches), top, wide, side: [[0.46, 0x3a3e45], [0.86, 'paint'], [1.03, (z) => (z < 2.3 ? RED : 'paint')], [1.1, (z) => (z < 1.9 ? BLUE : 'paint')], [1.24, 'paint'], [1.95, (z) => (cab(z) ? GLASS : 'paint')], [9, 'paint']], corner: 'paint', over: (z) => (front(z) ? GLASS : 'paint'), arches, round: 0.16, crown: 0.03, step: 0.6, soft: 0.2, cuts: [0.64, 1.0, 1.2, 1.4, 1.62, 1.82, 1.9, 2.3] });
  wheels(k, [[0.98, 1.62], [-0.98, 1.62], [0.98, -1.55], [-0.98, -1.55]], r, 0.22, 'steel');
  both((s) => k.box(0.02, 0.024, 2.1, 'cyan', [s * (wide(0, 0.4) + 0.01), 0.4, 0.03]));
  seam(k, 0.6, 0.5, 1.95, wide, 0x4a4f57);
  seam(k, 1.5, 0.84, 1.22, wide, 0x4a4f57);
  mirrors(k, [1.04, 1.4, 1.4], [1.22, 1.44, 1.5], [0.13, 0.28, 0.08], CHAR);
  both((s) => {
    k.box(0.03, 0.035, 0.17, CHAR, [s * (wide(0.8, 1.14) + 0.012), 1.18, 0.78]).box(0.03, 0.32, 0.8, SKY, [s * wide(-0.6, 1.75), 1.75, -0.35], [0, 0, s * 0.085]);
    k.box(0.4, 0.3, 0.1, 0x16181c, [s * 0.69, 0.79, 2.44], [-0.05, s * 0.42, 0], 0.045);
    lamp(k, 'head', [0.31, 0.23, 0.12], [s * 0.695, 0.8, 2.475], [-0.05, s * 0.42, 0]);
    k.lamp('amber', 0.1, 0.13, 0.06, [s * 0.94, 0.62, 2.28]).lamp('tail', 0.12, 0.3, 0.05, [s * 0.88, 0.72, -2.6]).lamp('amber', 0.12, 0.09, 0.05, [s * 0.88, 0.5, -2.6]);
    // Red lamp at each back corner, back door windows and handles.
    k.round('red', 0.075, 0.08, [s * 0.66, 2.5, -2.4], 'y').box(0.58, 0.5, 0.02, SKY, [s * 0.37, 1.78, -2.602]).box(0.03, 0.2, 0.03, CHAR, [s * 0.07, 1.25, -2.615]);
    // A plus on the side.
    k.box(0.02, 0.36, 0.12, RED, [s * (wide(-1.75, 1.72) + 0.004), 1.72, -1.65], [0, 0, s * 0.085]).box(0.024, 0.12, 0.36, RED, [s * (wide(-1.75, 1.72) + 0.004), 1.72, -1.65], [0, 0, s * 0.085]);
  });
  k.box(0.012, 1.8, 0.012, 0x4a4f57, [0, 1.35, -2.606]).box(1.86, 0.16, 0.24, 0x3a3e45, [0, 0.4, -2.66], undefined, 0.05).box(0.72, 0.13, 0.05, 0x16181c, [0, 0.74, 2.49], undefined, 0);
  // Lamp bar on the roof: red one side, white the other while it flashes.
  k.box(1.24, 0.05, 0.3, CHAR, [0, 2.5, 0.6], undefined, 0).lamp('red', 0.5, 0.14, 0.24, [0.34, 2.59, 0.6]).lamp('blue', 0.5, 0.14, 0.24, [-0.34, 2.59, 0.6]).box(0.18, 0.12, 0.24, WHITE, [0, 2.58, 0.6], undefined, 0);
  k.signs(1.95, 0.24, wide(-0.5, 1.4), 1.4, -0.72, WHITE, text('AMBULANCE', '#d4252c', { fill: 1.2 }), 0.085, 0, 'paint').signs(1.5, 0.11, wide(-0.3, 0.76), 0.76, -0.25, WHITE, text('KURNOOL GOVERNMENT HOSPITAL', '#1f56b8', { fill: 1.1 }), 0, 0, 'paint');
  k.sign(1.05, 0.2, [0, 1.262, 2.08], [-1.21, 0, 0], WHITE, (g, w, h) => { g.translate(w, 0); g.scale(-1, 1); text('AMBULANCE', '#d4252c', { fill: 1.2 })(g, w, h); }, 'paint');
  k.sign(1.2, 0.19, [0, 2.24, -2.602], [0, Math.PI, 0], WHITE, text('AMBULANCE', '#d4252c', { fill: 1.2 }), 'paint');
  plates(k, 'AP 21 MEDS', 0.55, 2.5, -2.605, 0.62);
}
