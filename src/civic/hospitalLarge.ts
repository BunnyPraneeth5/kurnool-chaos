import * as THREE from 'three';
import { block, mast, post, pot, tree } from '../police/stations';
import { park } from './level';
import { band, bay, bed, bench, drop, fence, many, mark, nameBoard, parapet, plate, platform, prism, rail, round, solar, stairs, star, tanks, tiles, Wall, walls, type Box } from './hospitalParts';
import { cross, hull, SIDES, WHITE } from './parts';
import type { Builder, CivicPlan } from './plans';

// Four hospitals with more room round them: the police bungalow, the tower of stars, the jasmine
// garden and the lightning on the highway.

/** Kurnool Police Hospital: low and tidy, a deep veranda under red tiles, cream with a red and blue band. */
export const policeHospital: Builder = (p, s) => {
  const k = p.house, C = 0xf3e6c4, BLUE = 0x1f4694, RED = 0xb92b30, X0 = -7, X1 = 14.4, Z0 = -24, Z1 = -14.6, H = 3.9, w = walls(k, X0, X1, Z0, Z1), mid = 3.2, z1 = -11.6, RT = [0xb5492c, 0xa84026] as const;
  const stripes = (x0: number, x1: number, z0: number, z2: number): void => { band(k, x0, x1, z0, z2, p.deep, 0.75, 0.06, BLUE); band(k, x0, x1, z0, z2, 0.75, 0.87, 0.07, WHITE); band(k, x0, x1, z0, z2, 0.87, 1.03, 0.08, RED); };
  hull(p, X0, X1, Z0, Z1, 0, H, C);
  stripes(X0, X1, Z0, Z1);
  tiles(k, (X0 + X1) / 2, (Z0 + Z1) / 2, H, X1 - X0 + 1.5, Z1 - Z0 + 1.5, 12, 0.1, 2.9, RT, 0x8f3320);
  w.front.row(X0, 0, 3, 1.35, 1.2, 1.5, WHITE, { shade: false }).row(6.4, X1, 3, 1.35, 1.2, 1.5, WHITE, { shade: false }).door(mid, 2.6, 2.5, BLUE, 0.02);
  w.left.row(Z0, Z1, 3, 1.35, 1.3, 1.5, WHITE, { shade: BLUE });
  w.back.row(X0, X1, 7, 1.35, 1.3, 1.5, WHITE, { shade: BLUE });
  // The veranda with its white pillars and benches for waiting.
  platform(p, X0 - 0.06, X1 + 0.06, Z1, z1 + 0.3, 0.14, 0xa8543c);
  many(k, WHITE, [[X0 - 0.2, X1 + 0.2, 3.05, 3.25, Z1, z1 + 0.35]]);
  many(k, BLUE, [[X0 - 0.26, X1 + 0.26, 3.02, 3.38, z1 + 0.3, z1 + 0.42]]);
  many(k, RED, [[X0 - 0.26, X1 + 0.26, 2.9, 3.02, z1 + 0.3, z1 + 0.42]]);
  const cols = [X0 + 0.25, -4.3, -1.8, 8.2, 11.2, X1 - 0.25];
  for (const x of cols) { k.drum(0.17, 2.6, WHITE, [x, 1.6, z1], 'y', undefined, 12); many(k, WHITE, [[x - 0.26, x + 0.26, p.deep, 0.42, z1 - 0.26, z1 + 0.26], [x - 0.24, x + 0.24, 2.85, 3.05, z1 - 0.24, z1 + 0.24]], 'fklrt'); post(p, x, z1, 0.4, 3); }
  for (const [a, b] of [[-6.6, -4.5], [-4.1, -2], [8.4, 11], [11.4, 14]]) { rail(k, [a, z1], [b, z1], 0.14, 0.8, BLUE, 0.3); block(p, a, b, z1 - 0.06, z1 + 0.06, 1); }
  for (const x of [-5.6, -3.2, 9.6, 12.4]) bench(p, x, -13.9, 0, 0x7a4a2e);
  // The porch in the middle, with its own small gable, the cross and the name.
  const a = 3.7, zp = -8.4;
  tiles(k, mid, (zp - 18) / 2, 3.75, a * 2 + 0.9, 10.2, 0.1, 10.2, 2.35, RT, 0x8f3320);
  plate(k, C, [[mid - a, 3.7], [mid + a, 3.7], [mid, 5.75]], zp + 0.24, zp + 0.42);
  many(k, WHITE, [[mid - a - 0.1, mid + a + 0.1, 2.75, 3.75, zp - 0.2, zp + 0.24]]);
  nameBoard(p, mid, 3.24, zp + 0.42, a * 2 + 0.3, 0.95, s.name, '#ffffff', BLUE);
  cross(p, mid, 4.6, zp + 0.42, 1.15, 'red', WHITE);
  for (const q of SIDES) {
    const x = mid + q * (a - 0.4);
    many(k, WHITE, [[x - 0.26, x + 0.26, p.deep, 2.75, zp - 0.45, zp + 0.07]], 'fklr');
    many(k, BLUE, [[x - 0.32, x + 0.32, p.deep, 0.8, zp - 0.51, zp + 0.13]], 'fklrt');
    many(k, RED, [[x - 0.33, x + 0.33, 0.8, 0.94, zp - 0.52, zp + 0.14]], 'fklrt');
    post(p, x, zp - 0.2, 0.6, 3);
    pot(p.yard, mid + q * 2.3, zp + 0.9, 0xe24a5a);
  }
  platform(p, mid - 2.6, mid + 2.6, z1 + 0.3, zp, 0.14, 0xa8543c);
  // Emergency in a wing of its own.
  hull(p, -15, X0, Z0, -14, 0, 5.4, C);
  stripes(-15, X0, Z0, -14);
  band(k, -15, X0, Z0, -14, 4.7, 4.85, 0.1, RED);
  band(k, -15, X0, Z0, -14, 4.85, 5.1, 0.12, BLUE);
  parapet(k, -15, X0, Z0, -14, 5.4, 0.5, C, WHITE);
  const e = new Wall(k, 'front', -14);
  e.door(-11, 2.8, 2.5, RED, 0.02).glass(-14.4, -13, 1.2, 2.6, 1, 1, WHITE).glass(-9, -7.6, 1.2, 2.6, 1, 1, WHITE);
  new Wall(k, 'right', -15).row(Z0, -14, 3, 1.35, 1.3, 1.5, WHITE, { shade: BLUE });
  bay(p, -14.8, -7.2, -14, -6.4, 3.3, { roof: C });
  park(p, 'ambulance', -11, -10);
  mast(k, -13.6, 5.4, -22, 5.4);
  tanks(k, [[-8.6, -22], [-10.4, -22]], 5.4);
  fence(p, s.plot, [[1.2, 6], [-11, 5.4]], { wall: C, trim: WHITE, pier: BLUE, lamp: 'gold' });
  tree(p, 12.6, -4.6, 6.4);
  tree(p, -5.6, -4.2, 5.4);
  bench(p, 9, -3);
  for (const [x0, x1, c] of [[7.6, 10.6, 0xd83a3f], [-6.4, -1.4, 0xffffff]] as const) bed(p, x0, x1, -9.4, -8.2, 0.55, c);
};

/** Chukkala Veedhi: an eight-sided tower of glass with a sky full of stars on it, a landing place on top. */
export const glass: Builder = (p, s) => {
  const k = p.house, NAVY = 0x14284f, PALE = 0xe9edf2, X0 = -19.4, X1 = 19.4, Z0 = -37.5, Z1 = -17, H = 7.8, w = walls(k, X0, X1, Z0, Z1), cx = 3, cz = -27, R = 10.8, T = 24.6;
  hull(p, X0, X1, Z0, Z1, 0, H, PALE);
  band(k, X0, X1, Z0, Z1, p.deep, 0.5, 0.08, NAVY);
  band(k, X0, X1, Z0, Z1, 3.75, 4.1, 0.35, WHITE);
  parapet(k, X0, X1, Z0, Z1, H, 0.9, PALE, NAVY);
  w.front.glass(-9, X1 - 0.6, 0.6, 3.6, 16, 1, WHITE).glass(X0 + 0.6, X1 - 0.6, 4.6, 7, 22, 1, WHITE);
  for (const q of [w.left, w.right]) q.glass(Z0 + 1, Z1 - 1, 4.6, 7, 10, 1, WHITE).glass(Z0 + 1, Z1 - 1, 1, 3.2, 10, 1, WHITE);
  w.back.row(X0, X1, 9, 1, 2.2, 1.9, WHITE, { split: 3, shade: false }).row(X0, X1, 9, 4.7, 2.2, 1.9, WHITE, { split: 3, shade: false });
  // The tower.
  const eight = (r: number): [number, number][] => round(cx, cz, r, r, 8, Math.PI / 8, Math.PI / 8 + Math.PI * 2);
  prism(k, NAVY, eight(R - 0.3), H, T, false);
  prism(k, 'pane', eight(R), H + 0.4, T - 0.6, false);
  for (let y = H + 0.6; y < T; y += 3.3) prism(k, WHITE, eight(R + 0.42), y - 0.2, y + 0.24);
  prism(k, PALE, eight(R + 0.5), T - 0.9, T + 0.5);
  prism(k, NAVY, eight(R + 0.56), T + 0.1, T + 0.3);
  p.solids.push({ pts: [...eight(R + 0.3), eight(R + 0.3)[0]], h: T + p.rise });
  const at = R * Math.cos(Math.PI / 8), face = R * Math.sin(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, c = Math.cos(a), n = Math.sin(a);
    for (const u of [-face * 0.5, 0, face * 0.5]) k.add(new THREE.BoxGeometry(0.1, T - H - 1, 0.16), WHITE, [cx + n * (at + 0.06) + c * u, (T + H) / 2, cz + c * (at + 0.06) - n * u], [0, a, 0]);
    const b = a + Math.PI / 8;
    // They start over the name board.
    k.add(new THREE.BoxGeometry(0.3, T - H - 0.1, 1.1), WHITE, [cx + Math.sin(b) * (R + 0.3), (T + H) / 2 + 1.45, cz + Math.cos(b) * (R + 0.3)], [0, b, 0]);
  }
  // A big star, and small ones joined by thin lines like in the night sky.
  const z = cz + at + 0.45, by = 17.4;
  k.drum(3.25, 0.2, NAVY, [cx, by, z + 0.02], 'z', undefined, 32);
  k.add(new THREE.TorusGeometry(3.2, 0.09, 5, 32).translate(cx, by, z + 0.12), 'ice');
  plate(k, 'gold', star(cx, by, 2.75, 0.45), z + 0.12, z + 0.36);
  const sky: [number, number, number][] = [[-3.4, 11, 0.42], [-1.6, 12.6, 0.3], [0.6, 11.4, 0.5], [2.6, 12.9, 0.3], [3.5, 10.6, 0.4], [-3.5, 21.8, 0.4], [-1.5, 22.7, 0.3], [1.2, 21.9, 0.45], [3.3, 22.8, 0.32]];
  for (const [x, y, r] of sky) plate(k, 'ice', star(cx + x, y, r * 1.35), z, z + 0.14);
  for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8]]) k.bar([cx + sky[i][0], sky[i][1], z + 0.04], [cx + sky[j][0], sky[j][1], z + 0.04], 0.035, 'ice', 5);
  // The landing place for the helicopter.
  k.drum(4.6, 1.6, NAVY, [cx, T + 1.2, cz], 'y', 6.4, 24).drum(8.9, 0.4, 0x59616b, [cx, T + 2.1, cz], 'y', 8.2, 32).drum(8.6, 0.08, 0x2f6d62, [cx, T + 2.34, cz], 'y', undefined, 32);
  k.add(new THREE.RingGeometry(6.2, 6.7, k.fine ? 36 : 22).rotateX(-Math.PI / 2).translate(cx, T + 2.44, cz), WHITE);
  many(k, WHITE, [[cx - 2.4, cx - 1.5, T + 2.4, T + 2.45, cz - 2.8, cz + 2.8], [cx + 1.5, cx + 2.4, T + 2.4, T + 2.45, cz - 2.8, cz + 2.8], [cx - 1.5, cx + 1.5, T + 2.4, T + 2.45, cz - 0.45, cz + 0.45]], 't');
  many(k, 'amber', round(cx, cz, 8.65, 8.65, 12).map(([x, q]): Box => [x - 0.12, x + 0.12, T + 2.3, T + 2.6, q - 0.12, q + 0.12]), 'fklrt');
  hull(p, cx - 2, cx + 2, cz - 11.6, cz - 8.6, H, T + 4.4, PALE);
  new Wall(k, 'back', cz - 11.6).glass(cx - 1, cx + 1, H + 1.6, T + 3.4, 2, 12, WHITE);
  many(k, NAVY, [[cx - 2.2, cx + 2.2, T + 4.4, T + 4.6, cz - 11.8, cz - 8.4]]);
  // The way in, under a star.
  const sx = 3, sz = -12.2;
  const flat = star(0, 0, 6.6, 0.5).map(([x, y]): [number, number] => [sx + x, sz + y * 0.92]);
  prism(k, WHITE, flat, 4.15, 4.5);
  prism(k, 'gold', star(0, 0, 6.72, 0.5).map(([x, y]): [number, number] => [sx + x, sz + y * 0.92]), 4.26, 4.36);
  for (const [x, q] of [[-3.3, -8.4], [3.3, -8.4]]) { k.bar([sx + x * 0.55, p.deep, q - 0.8], [sx + x * 0.3, 4.2, q - 2.2], 0.16, NAVY, 8); post(p, sx + x * 0.5, q - 1, 0.5, 4); }
  w.front.door(sx, 3.4, 2.9, NAVY, 0.02, 0.16);
  platform(p, sx - 3, sx + 3, Z1, Z1 + 2.2, 0.14, 0xbfc6cf);
  nameBoard(p, 5.2, 8.35, Z1 + 0.62, 21, 1.5, s.name, '#ffd36a', NAVY);
  // Emergency on the right, with the cross over it.
  many(k, NAVY, [[X0 - 0.3, -10.14, p.deep, H + 3.4, Z1 - 1.2, Z1 + 0.3]]);
  block(p, X0 - 0.3, -10.2, Z1 - 1.2, Z1 + 0.3, H);
  cross(p, -14.8, 8.1, Z1 + 0.3, 3.6, 'red', WHITE);
  const e = new Wall(k, 'front', Z1 + 0.3);
  e.door(-14.8, 3, 2.7, 0xc62f2c, 0.02).glass(-19, -17, 0.9, 2.8, 2, 1, WHITE).glass(-12.6, -10.6, 0.9, 2.8, 2, 1, WHITE);
  bay(p, -19.4, -10.2, Z1 + 0.3, -7.4, 4, { roof: PALE });
  park(p, 'ambulance', -14.8, -12);
  tanks(k, [[-16.4, -35.6], [-14.6, -35.6]], H);
  solar(k, -17.6, -9.6, -25, H, 2);
  // The garden in front.
  fence(p, s.plot, [[1.6, 9], [-14.8, 6.6]], { wall: PALE, trim: WHITE, pier: NAVY, rail: 0x8fa3b0, lamp: WHITE });
  mark(p, 0xd9dee6, [[-0.4, 6.4, -14.8, -0.8]], 0.08);
  for (const [x, q] of [[13.4, -11], [18.8, -5]]) tree(p, x, q, 6.8);
  bed(p, 8.8, 12.8, -5.4, -3.4, 0.7, 0xf2b632);
  bed(p, 14.4, 18.4, -14.6, -13, 0.7, 0xffffff);
  bed(p, -9.6, -4.4, -4.6, -3, 0.7, 0xf2b632);
  for (const x of [10.6, 15.2]) bench(p, x, -8, 0, 0x59708f);
  for (const x of [-1.2, 7.2]) pot(p.yard, x, -14.6, 0xf2b632);
};

/** A jasmine flower, looking at the road. */
function jasmine(p: CivicPlan, x: number, y: number, z: number, r: number): void {
  const k = p.house;
  k.drum(r * 1.12, 0.12, 0x3f7f4a, [x, y, z + 0.06], 'z', undefined, 30);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 5, c = Math.cos(a), n = Math.sin(a);
    plate(k, 'head', [[0.12, -0.05], [0.42, -0.27], [0.76, -0.24], [1, 0], [0.76, 0.24], [0.42, 0.27], [0.12, 0.05]].map(([u, v]): [number, number] => [x + r * (u * c - v * n), y + r * (u * n + v * c)]), z + 0.12, z + 0.26);
  }
  k.drum(r * 0.2, 0.2, 'gold', [x, y, z + 0.22], 'z', undefined, 12);
}

/** Malle Veedhi: two wings with green roofs round a jasmine garden where children play. */
export const family: Builder = (p, s) => {
  const k = p.house, C = 0xfbf8ee, G = 0x6fae5c, D = 0x3f7f4a, F = 3.6, Z0 = -28.4, RT = [0x5f9f57, 0x548f4d] as const;
  // The middle, three floors, joins the wings.
  const m = walls(k, -11, 11, Z0, -19.5);
  hull(p, -11, 11, Z0, -19.5, 0, F * 3, C);
  tiles(k, 0, (Z0 - 19.5) / 2, F * 3, 23.4, 10.2, 14, 0.1, 3.2, RT, D);
  band(k, -11, 11, Z0, -19.5, p.deep, 0.8, 0.07, G);
  const balcony = (w: Wall, a: number, y: number): void => { w.put(D, [[a - 1, a + 1, y - 0.42, y - 0.2, 0.08, 0.5]]).put(0x5f9c48, [[a - 0.95, a + 0.95, y - 0.2, y + 0.08, 0.12, 0.46]]).put(0xffffff, [-0.7, -0.25, 0.2, 0.65].map((q) => [a + q - 0.09, a + q + 0.09, y + 0.02, y + 0.18, 0.16, 0.46] as const)); };
  for (let i = 0; i < 3; i++) {
    const y = i * F + 1.15;
    for (const [a, b] of [[-11, -4.2], [4.2, 11]]) { m.front.row(a, b, 2, y, 1.7, 1.6, D, { shade: G }); if (i) for (const q of [0.25, 0.75]) balcony(m.front, a + (b - a) * q, y); }
    m.back.row(-11, 11, 7, y, 1.6, 1.6, D, { shade: G });
  }
  // A gable over the door with the big flower.
  hull(p, -4.2, 4.2, -21, -17.4, 0, F * 3 + 0.6, C);
  plate(k, C, [[-4.2, F * 3 + 0.5], [4.2, F * 3 + 0.5], [0, F * 3 + 3.9]], -17.9, -17.4);
  tiles(k, 0, -20.4, F * 3 + 0.6, 9.4, 7, 0.1, 7, 3.7, RT, D);
  const f = new Wall(k, 'front', -17.4);
  jasmine(p, 0, 9.4, -17.4, 2.3);
  f.glass(-3, 3, 4.5, 6.4, 5, 1, D).door(0, 3, 2.7, D, 0.02).glass(-3.8, -2.1, 0.5, 2.7, 1, 2, D).glass(2.1, 3.8, 0.5, 2.7, 1, 2, D);
  platform(p, -4.4, 4.4, -17.4, -15.4, 0.14, 0xcdb79a);
  many(k, G, [[-5, 5, 3.3, 3.5, -17.4, -14.4]]);
  many(k, WHITE, [[-5.1, 5.1, 3.2, 3.32, -17.4, -14.3]]);
  for (const x of [-4.6, 4.6]) { k.bar([x, p.deep, -14.8], [x, 3.3, -14.8], 0.13, C, 8); post(p, x, -14.8, 0.3, 3.3); }
  // The wings, their gables to the road.
  for (const [x0, x1, z1] of [[11, 21.6, -9], [-21.6, -11, -14]]) {
    const w = walls(k, x0, x1, Z0, z1), mid = (x0 + x1) / 2, long = z1 - Z0, half = (x1 - x0) / 2;
    hull(p, x0, x1, Z0, z1, 0, F * 2, C);
    band(k, x0, x1, Z0, z1, p.deep, 0.8, 0.07, G);
    band(k, x0, x1, Z0, z1, F - 0.12, F + 0.08, 0.07, G);
    tiles(k, mid, (Z0 + z1) / 2, F * 2, half * 2 + 1.4, long + 1.3, 0.1, long + 1.3, 3.9, RT, D);
    plate(k, C, [[mid - half, F * 2], [mid + half, F * 2], [mid, F * 2 + 3.5]], z1 + 0.5, z1 + 0.72);
    plate(k, G, [[mid - half - 0.8, F * 2 - 0.12], [mid - half - 0.4, F * 2 - 0.12], [mid, F * 2 + 3.45], [mid + half + 0.4, F * 2 - 0.12], [mid + half + 0.8, F * 2 - 0.12], [mid, F * 2 + 3.98]], z1 + 0.62, z1 + 0.86);
    const inner = x0 > 0 ? w.right : w.left, outer = x0 > 0 ? w.left : w.right, n = Math.round((z1 + 19.5) / 3.2);
    for (let i = 0; i < 2; i++) {
      const y = i * F + 1.15;
      if (i || x0 > 0) w.front.row(x0, x1, 3, y, 1.7, 1.6, D, { shade: G });
      if (i) for (let q = 0; q < 3; q++) balcony(w.front, x0 + ((x1 - x0) * (q + 0.5)) / 3, y);
      inner.row(-19.5, z1, n, y, 1.6, 1.6, D, { shade: G });
      outer.row(Z0, z1, 5, y, 1.6, 1.6, D, { shade: G });
      w.back.row(x0, x1, 3, y, 1.6, 1.6, D, { shade: G });
    }
  }
  cross(p, -16.3, 8.6, -13.28, 1.9, 'red', WHITE);
  jasmine(p, 16.3, 8.6, -8.28, 0.95);
  // Emergency before the shorter wing.
  new Wall(k, 'front', -14).door(-16.3, 3, 2.6, 0xc62f2c, 0.02).glass(-20.8, -18.6, 1, 2.7, 2, 1, D).glass(-14, -11.8, 1, 2.7, 2, 1, D);
  bay(p, -21, -11.6, -14, -5.6, 3.4, { roof: C });
  park(p, 'ambulance', -16.3, -9.6);
  // The gate: a green arch with the name and jasmine growing over it.
  const y = p.yard, GX = 4.6;
  fence(p, s.plot, [[0, 8], [-16.3, 6.4]], { wall: C, trim: WHITE, pier: G, rail: D, lamp: WHITE });
  many(y, D, SIDES.map((q): Box => [q * GX - 0.22, q * GX + 0.22, -0.5, 4.4, -1.4, -1.0]), 'fklr');
  many(y, D, [[-GX - 0.4, GX + 0.4, 3.5, 4.75, -1.24, -0.92]]);
  y.sign(9.8, 1.1, [0, 4.12, -0.88], [0, 0, 0], D, (g, a, b) => { g.fillStyle = '#ffffff'; g.font = `900 ${b * 0.72}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.name.toUpperCase(), a / 2, b * 0.54, a * 0.95); });
  for (const q of SIDES) post(p, q * GX, -1.08, 0.5, 4);
  const vine: Box[] = [], bloom: Box[] = [];
  for (let i = 0; i < 11; i++) { const x = -4.7 + i * 0.94, h = 4.7 + 0.5 * Math.cos((x / 5) * 1.4); vine.push([x - 0.5, x + 0.5, 4.7, h + 0.25, -1.45, -0.75]); bloom.push([x - 0.3, x - 0.1, h + 0.2, h + 0.38, -1.1, -0.9], [x + 0.15, x + 0.33, h - 0.05, h + 0.13, -0.8, -0.66]); }
  many(y, 0x5f9c48, vine, 'fklrtb');
  many(y, 0xffffff, bloom, 'fklrt');
  // The garden: a path, jasmine beds, and the play corner.
  mark(p, 0xdcc7a4, [[-2, 2, -15.4, -1.6]], 0.08);
  mark(p, 0xe9cf8e, [[3.6, 10, -13.6, -4.4]], 0.08);
  bed(p, -9.8, -3.4, -13.2, -11.8, 0.7, 0xffffff);
  bed(p, -9.8, -3.4, -5, -3.6, 0.7, 0xffffff);
  tree(p, -6.6, -8.4, 6);
  for (const x of [-9, -4]) bench(p, x, -8.4, x < -6 ? 1 : -1);
  bench(p, 6.8, -14.6, 0, 0xd9793a);
  // A slide.
  plate(y, 0xf2b632, [[4.6, 0.1], [7.2, 1.75], [7.2, 1.62], [4.6, -0.05]], -6.6, -5.8);
  for (const z of [-6.64, -5.8]) y.bar([4.5, 0.3, z], [7.2, 1.98, z], 0.05, 0xd83a3f, 5);
  many(y, 0x3a7fc0, [[7.2, 8, 1.62, 1.75, -6.7, -5.7], ...[7.25, 7.95].flatMap((x) => [-6.65, -5.75].map((z): Box => [x - 0.05, x + 0.05, -0.2, 2.6, z - 0.05, z + 0.05])), ...[0.4, 0.8, 1.2].map((h): Box => [7.95, 8.05, h, h + 0.06, -6.65, -5.75])]);
  tiles(y, 7.6, -6.2, 2.6, 1.4, 1.5, 0.1, 0.1, 0.7, [0xd83a3f, 0xc63238], 0xc63238);
  block(p, 4.5, 8.1, -6.75, -5.65, 2);
  // Swings.
  for (const z of [-12.6, -9.2]) for (const q of SIDES) y.bar([6.8 + q * 0.9, -0.2, z], [6.8, 2.5, z], 0.06, 0x3a7fc0, 6);
  y.bar([6.8, 2.5, -12.6], [6.8, 2.5, -9.2], 0.06, 0x3a7fc0, 6);
  for (const [z, c] of [[-11.8, 0xd83a3f], [-10, 0xf2b632]]) { many(y, c, [[6.6, 7, 0.55, 0.62, z - 0.28, z + 0.28]]); for (const q of SIDES) y.bar([6.8, 0.6, z + q * 0.24], [6.8, 2.5, z + q * 0.24], 0.018, 0x59616b, 4); }
  block(p, 5.9, 7.7, -12.7, -9.1, 2.4);
  for (const x of [-3.4, 3.4]) pot(y, x, -15.8, 0xffffff);
};

/** Merupu Chavadi: the accident hospital on the highway. Dark grey and orange, a bolt of lightning on its tower. */
export const highway: Builder = (p, s) => {
  const k = p.house, DARK = 0x363b43, GREY = 0x565d67, ORANGE = 0xf07a1f, PALE = 0xe3e0d8, Z0 = -26.8, Z1 = -15, T0 = -4.4, T1 = 0.6;
  // Left: two floors over the wide emergency roof. Right: three floors with the way in.
  const l = walls(k, T1, 18.2, Z0, Z1), r = walls(k, -18.2, T0, Z0, Z1), HL = 8.6, HR = 11.4;
  hull(p, T0, 18.2, Z0, Z1, 0, HL, GREY);
  hull(p, -18.2, T0, Z0, Z1, 0, HR, PALE);
  parapet(k, T1, 18.2, Z0, Z1, HL, 0.6, GREY, ORANGE);
  parapet(k, -18.2, T0, Z0, Z1, HR, 0.6, PALE, DARK);
  band(k, -18.2, T0, Z0, Z1, p.deep, 0.7, 0.06, DARK);
  l.front.glass(T1 + 0.8, 17.4, 5.9, 7.9, 12, 1, ORANGE);
  l.front.glass(2, 17, 0.7, 3.4, 10, 1, DARK).door(9.4, 4.2, 3, ORANGE, 0.02, 0.16);
  for (let i = 0; i < 3; i++) {
    const y = i * 3.8 + 1.1;
    if (i) r.front.glass(-17.4, T0 - 0.8, y, y + 1.9, 9, 1, DARK);
    r.right.row(Z0, Z1, 4, y, 1.7, 1.8, DARK, { shade: ORANGE });
    r.back.row(-18.2, T0, 5, y, 1.7, 1.8, DARK, { shade: false });
    if (i < 2) { l.back.row(T0, 18.2, 8, y + (i ? 0.6 : 0), 1.7, 1.8, PALE, { shade: false }); l.left.row(Z0, Z1, 4, y + (i ? 0.6 : 0), 1.7, 1.8, PALE, { shade: ORANGE }); }
  }
  // Slanting orange blades across the right side.
  for (let i = 0; i < 6; i++) { const x = -17.3 + i * 2.3; plate(k, i % 2 ? DARK : ORANGE, [[x, 4.4], [x + 0.3, 4.4], [x + 1.2, HR + 0.9], [x + 0.9, HR + 0.9]], Z1 + 0.25, Z1 + 0.7); }
  // The tower with the lightning.
  const TH = 20.5, zt = Z1 + 1.4;
  hull(p, T0, T1, -20, zt, 0, TH, DARK);
  plate(k, DARK, [[T0, TH - 0.02], [T1, TH - 0.02], [T0, TH + 2.6]], -20, zt);
  k.bar([T0 - 0.05, TH + 2.7, zt + 0.02], [T1 + 0.05, TH + 0.05, zt + 0.02], 0.1, 'orange', 6);
  const mid = (T0 + T1) / 2, bolt = (g: number): [number, number][] => ([[0.9, 14.4], [-1.55, 9.2], [-0.2, 9.2], [-1.15, 4.7], [1.7, 10.6], [0.25, 10.6], [1.9, 14.4]] as const).map(([x, y]) => [mid - 0.1 + x * g, 9.7 + (y - 9.7) * g]);
  plate(k, WHITE, bolt(1.12), zt, zt + 0.16);
  plate(k, 'orange', bolt(1), zt + 0.16, zt + 0.32);
  cross(p, mid, 17.8, zt, 2.9, 'red', WHITE);
  for (const [side, x] of [['left', T1], ['right', T0]] as const) new Wall(k, side, x).put('pane', [[-19, -17.6, 12.4, TH - 1, 0, 0.1]], 'f').put(PALE, [13.6, 15.2, 16.8, 18.4].map((q) => [-19.1, -17.5, q, q + 0.12, 0, 0.16] as const));
  // The big roof for the ambulances, its edge a zigzag like the lightning.
  const x0 = 1.4, x1 = 18.2, z1 = -4.4, y = 4.7;
  bay(p, x0, x1, Z1, z1, y, { roof: PALE, face: DARK, back: '#363b43', ink: '#ff9a3c', post: DARK, legs: [[x0 + 0.5, z1 - 0.6], [(x0 + x1) / 2, z1 - 0.6], [x1 - 0.5, z1 - 0.6]] });
  const zig: [number, number][] = [[x0 - 0.1, y - 0.12]];
  for (let i = 0; i < 12; i++) { const a = x0 - 0.1 + ((x1 - x0 + 0.2) * i) / 12, q = (x1 - x0 + 0.2) / 12; zig.push([a + q / 2, y - 0.62], [a + q, y - 0.12]); }
  plate(k, ORANGE, zig.reverse(), z1 - 0.1, z1 + 0.1);
  many(k, 'orange', [[x0 - 0.08, x1 + 0.08, y + 0.85, y + 0.95, z1 - 0.05, z1 + 0.14]]);
  mark(p, 0xf2f0e8, [[9.7, 9.86, -14, -5.4], [2.6, 2.76, -4, -0.8], [16.8, 16.96, -4, -0.8]]);
  mark(p, 0xd83a3f, [[4.6, 7, -4, -2.6], [12.6, 15, -4, -2.6]]);
  park(p, 'ambulance', 5.8, -9.6);
  park(p, 'ambulance', 13.8, -9.6);
  // The way in for everybody else: up the steps, because the ground falls away here.
  const dx = -10.6;
  r.front.door(dx, 3, 2.7, ORANGE, 0.02).glass(-17.2, -13, 0.8, 2.9, 4, 1, DARK).glass(-8.2, T0 - 0.8, 0.8, 2.9, 3, 1, DARK);
  platform(p, dx - 3.4, dx + 3.4, Z1, Z1 + 2, 0, 0x9d978b);
  stairs(p, s, dx, Z1 + 2, 6.8, 0);
  if (drop(p, s, dx, Z1 + 3) > 0.3) for (const q of [-3.3, 0, 3.3]) k.bar([dx + q, 0.95, Z1 + 1.9], [dx + q, 0.95 - drop(p, s, dx, Z1 + 3), Z1 + 3.9], 0.05, ORANGE, 6);
  many(k, DARK, [[dx - 4, dx + 4, 3.25, 3.6, Z1, Z1 + 3]]);
  many(k, 'orange', [[dx - 4.02, dx + 4.02, 3.36, 3.46, Z1 + 2.9, Z1 + 3.04]]);
  for (const q of SIDES) { k.bar([dx + q * 3.7, p.deep, Z1 + 1.7], [dx + q * 3.7, 3.3, Z1 + 2.6], 0.14, DARK, 8); post(p, dx + q * 3.7, Z1 + 2, 0.5, 3); }
  nameBoard(p, -11.3, HR + 1.1, Z1 + 0.95, 13.4, 1.45, s.name, '#ffffff', ORANGE);
  // Roof: a mast with a light, tanks, sun panels.
  mast(k, 15.6, HL, -24.6, 6);
  tanks(k, [[11.8, -24.6], [10, -24.6]], HL);
  tanks(k, [[-16, -24.8]], HR);
  solar(k, 3, 9, -18.4, HL, 2);
  solar(k, -15.6, -7.4, -19.5, HR, 1);
  fence(p, s.plot, [[-1.2, 6.4], [9.8, 13]], { wall: PALE, trim: DARK, pier: ORANGE, rail: GREY, lamp: WHITE });
  tree(p, -16.4, -4.4, 6.4);
  bed(p, -13.6, -6.4, -3.6, -2.2, 0.7, 0xf07a1f);
  bench(p, -10, -5.4, 0, GREY);
};
