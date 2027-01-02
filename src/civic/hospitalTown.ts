import * as THREE from 'three';
import { block, post, pot, tree } from '../police/stations';
import { park } from './level';
import { arc, band, bay, bed, bench, fence, many, mark, nameBoard, parapet, plate, platform, prism, rail, ramp, round, solar, tanks, Wall, walls, type Box } from './hospitalParts';
import { cross, hull, SIDES, slab, WHITE } from './parts';
import type { Builder } from './plans';

// Five smaller hospitals on narrow plots in the streets: the tiled town house, the health centre,
// the eye, the shifted floors and the half moon. Each is known from far by its outline.

/** Tolakari Veedhi: tall and narrow in the old streets, balconies in coloured tiles, a pharmacy below. */
export const southTown: Builder = (p, s) => {
  const k = p.house, X0 = -7.4, X1 = 6.6, Z0 = -22, Z1 = -8.4, G = 4.4, F = 3.3, H = G + F * 4, WALL = 0xf6dfc0, w = walls(k, X0, X1, Z0, Z1);
  const TILE: [number, number][] = [[0x1f9a94, 0xf5d36b], [0xe5892f, 0xfbf1dc], [0xc8453f, 0xf5d36b], [0x3a5bb0, 0xbfe3e6]];
  hull(p, X0, X1, Z0, Z1, 0, H, WALL);
  parapet(k, X0, X1, Z0, Z1, H, 1, WALL, 0xc8453f);
  for (let i = 0; i < 4; i++) {
    const y = G + i * F, [a, b] = TILE[i], z1 = Z1 + 1.7;
    band(k, X0, X1, Z0, Z1, y - 0.16, y + 0.16, 0.08, a);
    for (const [x0, x1] of [[X0 + 0.2, -0.8], [0, X1 - 0.2]]) {
      many(k, WHITE, [[x0 - 0.08, x1 + 0.08, y - 0.12, y + 0.08, Z1, z1 + 0.08]]);
      many(k, a, [[x0, x1, y + 0.08, y + 1, z1 - 0.16, z1], [x0, x0 + 0.14, y + 0.08, y + 1, Z1, z1 - 0.16], [x1 - 0.14, x1, y + 0.08, y + 1, Z1, z1 - 0.16]], 'fklr');
      many(k, WHITE, [[x0 - 0.05, x1 + 0.05, y + 1, y + 1.09, z1 - 0.21, z1 + 0.05], [x0 - 0.05, x0 + 0.19, y + 1, y + 1.09, Z1, z1 - 0.21], [x1 - 0.19, x1 + 0.05, y + 1, y + 1.09, Z1, z1 - 0.21]]);
      // The tiles: small squares set by turns in two rows.
      const n = 14, t = (x1 - x0) / n, squares: Box[] = [];
      for (let q = 0; q < n; q++) for (const j of [0, 1]) if ((q + j) % 2) squares.push([x0 + t * q + 0.03, x0 + t * (q + 1) - 0.03, y + 0.12 + j * 0.44, y + 0.52 + j * 0.44, z1, z1 + 0.05]);
      many(k, b, squares, 'f');
      w.front.glass((x0 + x1) / 2 - 1.9, (x0 + x1) / 2 + 1.9, y + 0.1, y + 2.4, 4, 1, WHITE);
      many(k, 0x4f8a3c, [[x0 + 0.5, x0 + 1.5, y + 0.9, y + 1.45, z1 - 0.6, z1 - 0.2], [x1 - 1.4, x1 - 0.5, y + 0.9, y + 1.35, z1 - 0.6, z1 - 0.2]]);
    }
    w.right.row(Z0, Z1, 4, y + 1, 1.3, 1.5, WHITE, { shade: a });
    w.left.row(Z0, -19.4, 1, y + 1, 1.2, 1.5, WHITE, { shade: a });
    w.back.row(X0, X1, 4, y + 1, 1.4, 1.5, WHITE, { shade: false });
  }
  w.back.row(X0, X1, 4, 1.5, 1.4, 1.5, WHITE, { shade: 0x1f9a94 });
  w.right.ac([[-10.2, 7.6], [-13.6, 10.9], [-17, 14.2], [-20.4, 7.6]]);
  // The stair tower, higher than the rest.
  const T = 21.4, st = new Wall(k, 'front', -7.6);
  hull(p, X1, 10.2, -19.4, -7.6, 0, T, 0x1f9a94);
  parapet(k, X1, 10.2, -19.4, -7.6, T, 0.5, 0x1f9a94, WHITE);
  st.screen(X1 + 0.5, X1 + 1.5, 5.2, 16.8, 0xf5d36b, 0x176f6b, 0.14, 0.5);
  many(k, WHITE, [[8.36, 9.84, 6.1, 15.9, -7.6, -7.42]]);
  k.sign(9.5, 1.2, [9.1, 11, -7.38], [0, 0, Math.PI / 2], 0xc8453f, (g, a, b) => { g.fillStyle = '#ffffff'; g.font = `900 ${b * 0.8}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOSPITAL', a / 2, b * 0.54, a * 0.95); });
  cross(p, 8.4, 19.3, -7.6, 2.5, 'red', WHITE);
  new Wall(k, 'left', 10.2).row(-19.4, -7.6, 3, 1.4, 1.2, 1.4, WHITE).row(-19.4, -7.6, 3, 8.6, 1.2, 1.5, WHITE).row(-19.4, -7.6, 3, 15.2, 1.2, 1.5, WHITE).screen(-18.6, -8.4, 5.4, 6.4, 0xf5d36b, 0x176f6b, 0.14, 0.5).screen(-18.6, -8.4, 12.2, 13.2, 0xf5d36b, 0x176f6b, 0.14, 0.5);
  st.door(8.4, 1.6, 2.3, WHITE, 0.02);
  // The pharmacy and the way in, under the name.
  nameBoard(p, -0.4, 4.3, Z1 + 2, 13.8, 1.05, s.name, '#ffffff', 0xb23a34);
  many(k, WHITE, [[X0, X1, 3.62, 3.78, Z1, Z1 + 1.8]]);
  w.front.glass(1, 6.1, 0.5, 2.6, 5, 2, 0x2f8a4c);
  w.front.door(-3.6, 2.8, 2.6, 0xc8453f, 0.02);
  for (const x of [-6.3, -1.1]) w.front.glass(x - 0.6, x + 0.6, 0.6, 2.6, 1, 2, WHITE);
  platform(p, -6, 0.4, Z1, Z1 + 1.6, 0.14, 0xb98d6a);
  k.sign(4.6, 0.6, [3.55, 3.26, Z1 + 0.16], [0, 0, 0], 0x2f8a4c, (g, a, b) => { g.fillStyle = '#ffffff'; g.font = `900 ${b * 0.78}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+ PHARMACY', a / 2, b * 0.54, a * 0.95); });
  const strip = (from: number): Box[] => Array.from({ length: 6 }, (_, i) => [1 + (from + i * 2) * 0.43, 1.43 + (from + i * 2) * 0.43, 2.45, 2.9, Z1 + 1.5, Z1 + 1.58]);
  many(k, 0x2f8a4c, [[1, 6.16, 2.84, 2.94, Z1, Z1 + 1.5], ...strip(0)]);
  many(k, WHITE, strip(1));
  // Emergency in the lane beside the house.
  bay(p, -13.4, X0, -17.6, -7.8, 3.3, { roof: WALL, legs: [[-13, -8.4], [-13, -17]] });
  w.right.door(-12.6, 2.6, 2.4, 0xc62f2c, 0.02);
  park(p, 'ambulance', -10.8, -11.6);
  tanks(k, [[-5.6, -20], [-3.8, -20], [4.6, -20]], H);
  solar(k, -5.6, 3.6, -12.5, H, 2);
  many(k, 'orange', [[X0 - 0.06, X1, H + 1.13, H + 1.2, Z1 + 0.02, Z1 + 0.14]]);
  fence(p, s.plot, [[0, 8], [-10.8, 5]], { wall: 0xe9c9a0, trim: WHITE, pier: 0x1f9a94, lamp: 'gold' });
  tree(p, 11.9, -4, 5.4);
  bench(p, 7, -2.2);
  bed(p, 4.6, 9.4, -6.6, -5.4, 0.6, 0xf2b632);
  for (const x of [-6.6, 0.8]) pot(p.yard, x, -6.2, 0xe2558c);
};

/** Kurnool Urban Health Centre 2: one floor, a veranda with waiting benches, everything in its place. */
export const urbanClinic: Builder = (p, s) => {
  const k = p.house, X0 = -3.6, X1 = 9.3, Z0 = -17, Z1 = -8.8, H = 3.9, C = 0xf5eac6, GREEN = 0x3f8f5a, DARK = 0x2c6b43, w = walls(k, X0, X1, Z0, Z1), mid = 2.85, z1 = -5.9;
  hull(p, X0, X1, Z0, Z1, 0, H, C);
  band(k, X0, X1, Z0, Z1, p.deep, 0.95, 0.06, GREEN);
  band(k, X0, X1, Z0, Z1, 0.95, 1.05, 0.09, WHITE);
  parapet(k, X0, X1, Z0, Z1, H, 0.7, C, GREEN);
  w.front.door(mid, 2.4, 2.4, DARK, 0.02).row(X0, 1, 2, 1.25, 1.3, 1.3, WHITE, { shade: false }).row(4.7, X1, 2, 1.25, 1.3, 1.3, WHITE, { shade: false });
  w.left.row(Z0, Z1, 3, 1.35, 1.3, 1.3, WHITE, { shade: GREEN });
  w.back.row(X0, X1, 5, 1.35, 1.3, 1.3, WHITE, { shade: GREEN });
  // The veranda.
  platform(p, X0 - 0.07, X1 + 0.07, Z1, z1 + 0.06, 0.14, 0xc0a98a);
  many(k, WHITE, [[X0 - 0.2, X1 + 0.2, 3, 3.2, Z1, z1 + 0.2]]);
  many(k, GREEN, [[X0 - 0.25, X1 + 0.25, 2.94, 3.42, z1 + 0.14, z1 + 0.28], [X1 + 0.12, X1 + 0.25, 2.94, 3.42, Z1, z1 + 0.14], [X0 - 0.25, X0 - 0.12, 2.94, 3.42, Z1, z1 + 0.14]]);
  const cols = [X0 + 0.2, 0.95, 4.75, X1 - 0.2];
  many(k, WHITE, cols.map((x): Box => [x - 0.17, x + 0.17, p.deep, 3, z1 - 0.4, z1 - 0.06]), 'fklr');
  many(k, GREEN, cols.map((x): Box => [x - 0.21, x + 0.21, p.deep, 1.05, z1 - 0.44, z1 - 0.02]), 'fklrt');
  for (const x of cols) post(p, x, z1 - 0.23, 0.4, 3);
  for (const x of [-2.5, -0.5, 5.9, 7.9]) bench(p, x, -8.1, 0, 0x4d9a68);
  for (const [a, b] of [[X0 + 0.4, 0.75], [4.95, X1 - 0.4]]) { rail(k, [a, z1 - 0.23], [b, z1 - 0.23], 0.14, 0.85, GREEN, 0.3); block(p, a, b, z1 - 0.28, z1 - 0.18, 1); }
  // A raised middle with the cross, the name under it.
  many(k, C, [[mid - 2.5, mid + 2.5, H + 0.4, H + 2.7, Z1 - 0.7, Z1 + 0.05]]);
  many(k, GREEN, [[mid - 2.65, mid + 2.65, H + 2.7, H + 2.88, Z1 - 0.8, Z1 + 0.16]]);
  cross(p, mid, H + 1.75, Z1 + 0.05, 1.45, 'red', WHITE);
  nameBoard(p, mid, 3.86, z1 + 0.1, 11.6, 0.86, s.name, '#ffffff', DARK);
  // Emergency at the side.
  bay(p, -9.4, X0 - 0.3, -13.6, -6.2, 3.2, { roof: C, legs: [[-9, -6.8], [-9, -13.1]] });
  many(k, C, [[-9.4, X0, p.deep, 3.2, -14.1, -13.6]]);
  block(p, -9.4, X0, -14.1, -13.6, 3.2);
  new Wall(k, 'front', -13.6).door(-6.5, 2.4, 2.4, 0xc62f2c, 0.02);
  park(p, 'ambulance', -6.6, -9.6);
  tanks(k, [[7.6, -15.4], [5.8, -15.4]], H);
  solar(k, -2.4, 3.6, -13.2, H, 1);
  // The queue rail and the board with the vaccination day.
  for (const z of [-4.7, -3.6]) { rail(p.yard, [4.4, z], [8.4, z], 0, 0.95, 0xd9b23c, 0.8); block(p, 4.4, 8.4, z - 0.05, z + 0.05, 1); }
  p.yard.box(2.7, 1.5, 0.1, WHITE, [7, 2.45, -1.6], undefined, 0).sign(2.5, 1.3, [7, 2.45, -1.51], [0, 0, 0], 0xfdfcf4, (g, a, b) => {
    g.fillStyle = '#2c6b43'; g.fillRect(0, 0, a, b * 0.36);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.font = `900 ${b * 0.2}px Arial, sans-serif`; g.fillText('VACCINATION', a / 2, b * 0.19, a * 0.92);
    g.fillStyle = '#22303b'; g.font = `800 ${b * 0.17}px Arial, sans-serif`; g.fillText('EVERY WEDNESDAY', a / 2, b * 0.56, a * 0.92); g.fillText('9 AM TO 1 PM', a / 2, b * 0.8, a * 0.92);
  });
  many(p.yard, 0x59616b, [5.8, 8.2].map((x): Box => [x - 0.05, x + 0.05, -0.3, 3.2, -1.75, -1.65]), 'fklr');
  block(p, 5.7, 8.3, -1.8, -1.5, 3);
  fence(p, s.plot, [[0.6, 4.4], [-6.6, 4.8]], { wall: C, trim: WHITE, pier: GREEN, rail: DARK, lamp: 'gold' });
  for (const x of [-0.9, 3.9]) pot(p.yard, x, -5, 0xf2b632);
  bed(p, -3.6, -2, -4.6, -1.2, 0.6, 0xffffff);
};

/** Velugu Chavadi: a round white house that looks at you. Velugu is light: rays stand over its eye. */
export const eye: Builder = (p, s) => {
  const k = p.house, cx = 1.6, cz = -13.6, R = 7.9, F = 3.8, H = 11.6, SKY = 0x5bb8e8, DEEP = 0x1d5f9e, ICE = 0xe9f5fb, N = k.fine ? 32 : 20, X0 = -8.4, X1 = 11.6;
  hull(p, X0, X1, -23.2, -14.6, 0, 9.4, ICE);
  parapet(k, X0, X1, -23.2, -14.6, 9.4, 0.8, WHITE, SKY);
  const w = walls(k, X0, X1, -23.2, -14.6);
  for (let i = 0; i < 3; i++) {
    const y = [1.1, 4.3, 7][i];
    w.back.row(X0, X1, 7, y, 1.5, 1.5, WHITE, { shade: SKY });
    w.left.row(-23.2, -14.6, 3, y, 1.4, 1.5, WHITE, { shade: SKY });
    w.right.row(-23.2, -14.6, 3, y, 1.4, 1.5, WHITE, { shade: SKY, skip: () => i === 0 });
  }
  // The drum, with a ring of windows on each floor.
  prism(k, WHITE, round(cx, cz, R, R, N), p.deep, H);
  p.solids.push({ pts: [...round(cx, cz, R, R, 12), round(cx, cz, R, R, 12)[0]], h: H + p.rise });
  for (let i = 0; i < 3; i++) {
    const y = i * F;
    prism(k, 'pane', round(cx, cz, R + 0.06, R + 0.06, N), y + 1.1, y + 2.9, false);
    prism(k, SKY, round(cx, cz, R + 0.28, R + 0.28, N), y + 2.95, y + 3.15);
    prism(k, i ? WHITE : DEEP, round(cx, cz, R + 0.16, R + 0.16, N), i ? y + 0.86 : p.deep, i ? y + 1.06 : 0.7);
  }
  for (const [x, z] of round(cx, cz, R + 0.1, R + 0.1, 16, Math.PI * 0.0625, Math.PI * 2.0625)) many(k, WHITE, [[x - 0.12, x + 0.12, 0.6, H, z - 0.12, z + 0.12]], 'fklr');
  prism(k, SKY, round(cx, cz, R + 0.22, R + 0.22, N), H, H + 0.5);
  prism(k, 0xa39c90, round(cx, cz, R - 0.1, R - 0.1, N), H + 0.4, H + 0.56);
  // The eye: a deep white lid, the iris as a window in it.
  const ey = 7.3, z = cz + R, lid = (rx: number, up: number, down: number): [number, number][] => {
    const n = 14, top = Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = -1 + (2 * i) / n; return [cx - t * rx, ey + up * (1 - t * t)]; });
    return [...top, ...Array.from({ length: n - 1 }, (_, i): [number, number] => { const t = 1 - (2 * (i + 1)) / n; return [cx - t * rx, ey - down * (1 - t * t)]; })];
  };
  plate(k, DEEP, lid(7.3, 4, 3.25), z - 3.4, z + 0.7);
  plate(k, WHITE, lid(6.9, 3.7, 3), z - 3.4, z + 1.5, lid(5.9, 2.95, 2.3));
  plate(k, 0xfafdff, lid(6.2, 3.2, 2.5), z + 0.6, z + 0.8);
  k.drum(2.35, 0.3, DEEP, [cx, ey + 0.3, z + 0.95], 'z', undefined, 36).drum(2.12, 0.16, 'pane', [cx, ey + 0.3, z + 1.08], 'z', undefined, 36);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; k.bar([cx + Math.cos(a) * 0.9, ey + 0.3 + Math.sin(a) * 0.9, z + 1.18], [cx + Math.cos(a) * 2.2, ey + 0.3 + Math.sin(a) * 2.2, z + 1.18], 0.055, SKY, 5); }
  k.drum(0.95, 0.16, 0x10222f, [cx, ey + 0.3, z + 1.2], 'z', undefined, 24).drum(0.36, 0.06, 'ice', [cx - 0.75, ey + 1.1, z + 1.3], 'z', undefined, 14);
  k.add(ringShape(2.35, 0.09, cx, ey + 0.3, z + 1.14), 'cyan');
  // Rays of light over the lid, like lashes.
  for (let i = -4; i <= 4; i++) { const t = i / 5.2, a = cx + t * 6.9, b = ey + 3.7 * (1 - t * t), long = 1.9 - Math.abs(i) * 0.16; k.bar([a, b - 0.1, z + 0.9], [a + t * 1.5 * long, b + long, z + 0.9], 0.11, i % 2 ? WHITE : 'gold', 6); }
  // The lamp on the roof, with the cross.
  k.drum(2.5, 2.7, 'pane', [cx, H + 1.85, cz], 'y', undefined, 20).drum(3, 0.3, WHITE, [cx, H + 3.3, cz], 'y', undefined, 20).drum(2.7, 0.3, SKY, [cx, H + 0.6, cz], 'y', undefined, 20);
  for (const [x, q] of round(cx, cz, 2.52, 2.52, 10)) many(k, WHITE, [[x - 0.07, x + 0.07, H + 0.6, H + 3.2, q - 0.07, q + 0.07]], 'fklr');
  many(k, WHITE, [[cx - 1.5, cx + 1.5, H + 3.4, H + 6.4, cz - 0.25, cz + 0.25]]);
  cross(p, cx, H + 4.9, cz + 0.25, 2.3);
  // The door under the eye.
  hull(p, cx - 3, cx + 3, z - 1.6, z + 1.2, 0, 3.3, WHITE);
  new Wall(k, 'front', z + 1.2).door(cx, 2.6, 2.5, DEEP, 0.02).glass(cx - 2.8, cx - 1.7, 0.4, 2.6, 1, 2, DEEP).glass(cx + 1.7, cx + 2.8, 0.4, 2.6, 1, 2, DEEP);
  many(k, WHITE, [[cx - 5.4, cx + 5.4, 3.02, 3.2, z - 1, z + 3]]);
  nameBoard(p, cx, 3.62, z + 3.1, 10.8, 0.86, s.name, '#ffffff', DEEP);
  for (const q of SIDES) { k.bar([cx + q * 4.7, p.deep, z + 2.5], [cx + q * 4.7, 3.1, z + 2.5], 0.12, WHITE, 8); post(p, cx + q * 4.7, z + 2.5, 0.3, 3); }
  platform(p, cx - 3.4, cx + 3.4, z + 1.2, z + 2.5, 0.12, 0xb9c6cd);
  bay(p, -13.5, -7.4, -14.6, -5.8, 3.3, { roof: ICE, legs: [[-13.1, -6.4], [-13.1, -14]] });
  many(k, ICE, [[-13.5, X0, p.deep, 4.1, -15.2, -14.6]]);
  block(p, -13.5, X0, -15.2, -14.6, 4);
  new Wall(k, 'front', -14.6).door(-10.6, 2.6, 2.5, 0xc62f2c, 0.02);
  park(p, 'ambulance', -10.6, -10);
  tanks(k, [[9.6, -21.4], [7.8, -21.4], [-6.4, -21.4]], 9.4);
  fence(p, s.plot, [[1, 6], [-10.6, 5]], { wall: WHITE, trim: SKY, pier: DEEP, rail: 0x8fa3b0, lamp: WHITE });
  tree(p, 11.4, -4.6, 6);
  bench(p, 8.6, -2.4);
  bed(p, 7, 10, -6.2, -5, 0.6, 0x5bb8e8);
  bed(p, -6.6, -4.4, -4.6, -1.4, 0.6, 0xffffff);
};

/** A thin ring that looks at the road. */
function ringShape(r: number, thick: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.TorusGeometry(r, thick, 5, 30).translate(x, y, z);
}

/** Tolakari Thodu: five floors pushed to and fro, with plants on every ledge that is left free. */
export const multi: Builder = (p, s) => {
  const k = p.house, G = 4.1, F = 3.4, DARK = 0x1f5f66;
  const FLOORS: [number, number, number, number, number][] = [[-5.6, 8, -18, -8.6, 0x2f7f86], [-7.2, 6.6, -18.6, -7.2, 0xbfe3d8], [-5, 9.6, -17.8, -5.6, 0x4fa79b], [-8, 5.6, -18.6, -7.8, 0xd9efe8], [-5.4, 8.4, -17.6, -6.4, 0x63b8aa]];
  const y0 = (i: number): number => (i ? G + (i - 1) * F : 0);
  FLOORS.forEach(([x0, x1, z0, z1, tint], i) => {
    const y = y0(i), top = y0(i + 1), w = walls(k, x0, x1, z0, z1);
    hull(p, x0, x1, z0, z1, y, top - 0.02, tint);
    if (i) {
      many(k, WHITE, [[x0 - 0.18, x1 + 0.18, y - 0.14, y + 0.2, z0 - 0.18, z1 + 0.18]]);
      w.front.glass(x0 + 0.6, x1 - 0.6, y + 0.85, y + 2.65, 8, 1, WHITE);
      w.front.put(DARK, Array.from({ length: 5 }, (_, q) => { const a = x0 + 0.6 + ((x1 - x0 - 1.2) * (q * 2 + (i % 2))) / 9; return [a - 0.08, a + 0.08, y + 0.5, y + 3, 0, 0.5] as const; }));
      for (const q of [w.left, w.right]) q.row(z0, z1, 3, y + 1, 2, 1.6, WHITE, { split: 3, shade: false });
      w.back.row(x0, x1, 5, y + 1, 1.6, 1.6, WHITE, { shade: false });
    }
    many(k, 0xcfd8d4, [[x0 + 0.05, x1 - 0.05, top - 0.1, top + 0.04, z0 + 0.05, z1 - 0.05]], 't');
    // Where this floor sticks out under the next one there is room for plants.
    const up = FLOORS[i + 1], free: Box[] = [], leaf: Box[] = [];
    if (up && z1 - up[3] > 0.7) free.push([x0 + 0.1, x1 - 0.1, top, top + 0.42, z1 - 0.62, z1 - 0.08]);
    if (up && x1 - up[1] > 0.7) free.push([x1 - 0.62, x1 - 0.08, top, top + 0.42, z0 + 0.3, z1 - 0.7]);
    if (up && up[0] - x0 > 0.7) free.push([x0 + 0.08, x0 + 0.62, top, top + 0.42, z0 + 0.3, z1 - 0.7]);
    if (!up) free.push([x0 + 0.1, x1 - 0.1, top, top + 0.5, z1 - 0.7, z1 - 0.05]);
    many(k, WHITE, free, 'fklrt');
    for (const [a, b, , c, d, e] of free) {
      const alongX = b - a > e - d, long = alongX ? b - a : e - d, n = Math.round(long / 0.75);
      for (let q = 0; q < n; q++) { const u = (long * q) / n + 0.03, v = (long * (q + 1)) / n - 0.03, h = c + 0.42 + 0.1 * Math.sin(q * 2.1 + i), drop = q % 4 === 1 ? 0.5 : 0.12; leaf.push(alongX ? [a + u, a + v, c - drop, h, d + 0.06, e + 0.12] : [a - (a < 0 ? 0.12 : -0.06), b + (a < 0 ? -0.06 : 0.12), c - drop, h, d + u, d + v]); }
    }
    many(k, 0x4f8a3c, leaf.filter((_, q) => q % 2), 'fklrt');
    many(k, 0x5a9745, leaf.filter((_, q) => !(q % 2)), 'fklrt');
  });
  const H = y0(5);
  // The white stair shaft that holds the floors together.
  hull(p, 7.2, 10.8, -19.2, -13.4, 0, H + 4.2, WHITE);
  many(k, 'pane', [[7.7, 10.3, 1, H + 0.6, -13.4, -13.28]], 'f');
  many(k, DARK, Array.from({ length: 13 }, (_, i): Box => [7.6, 10.4, 1 + i * 1.45, 1.1 + i * 1.45, -13.4, -13.2]), 'flrt');
  for (let i = 1; i < 6; i++) many(k, DARK, [[7.1, 10.9, y0(i) - 0.08, y0(i) + 0.08, -19.3, -13.3]]);
  slab(p, 7, 11, -19.4, -13.2, H + 4.2, 0.2, DARK);
  cross(p, 9, H + 2.4, -13.4, 2.4);
  new Wall(k, 'left', 10.8).row(-19.2, -13.4, 2, 3, 1, 1.4, DARK, { shade: false }).row(-19.2, -13.4, 2, 9.4, 1, 1.4, DARK, { shade: false }).row(-19.2, -13.4, 2, 16, 1, 1.4, DARK, { shade: false });
  // The way in, under the first floor that comes forward.
  const f = new Wall(k, 'front', -8.6);
  f.door(1.2, 2.8, 2.7, WHITE, 0.02).glass(-5.2, -0.7, 0.4, 3, 4, 2, WHITE).glass(3.1, 7.6, 0.4, 3, 4, 2, WHITE);
  platform(p, -2, 4.6, -8.6, -6.4, 0.14, 0xaebfba);
  many(k, WHITE, [[-3.4, 5.8, 3.3, 3.5, -8.6, -4]]);
  many(k, 'cyan', [[-3.42, 5.82, 3.24, 3.3, -4.06, -3.96]]);
  nameBoard(p, 1.2, 4.42, -4, 9.2, 1.7, ['Tolakari Thodu', 'Multispecialty Hospital'], '#ffffff', DARK);
  for (const x of [-3, 5.4]) { k.bar([x, p.deep, -4.6], [x, 3.4, -4.6], 0.13, WHITE, 8); post(p, x, -4.6, 0.3, 3.3); }
  bay(p, -11.6, -5.7, -15.4, -6.6, 3.05, { roof: 0xd9efe8, legs: [[-11.2, -7.2], [-11.2, -14.9]] });
  new Wall(k, 'right', -5.6).door(-11.4, 2.6, 2.4, 0xc62f2c, 0.02);
  park(p, 'ambulance', -8.7, -10.2);
  tanks(k, [[-3.6, -16], [-1.8, -16]], H);
  solar(k, 0, 5.6, -11, H, 2);
  fence(p, s.plot, [[0.6, 6], [-8.8, 4.8]], { wall: 0xbfe3d8, trim: WHITE, pier: DARK, lamp: WHITE });
  tree(p, 9.4, -4.4, 5.6);
  bed(p, 4.8, 8, -2.6, -1.2, 0.7, 0xffffff);
  bench(p, 7.6, -6.8);
  for (const x of [-2.6, 5]) pot(p.yard, x, -3.2, 0x63b8aa);
};

/** Vennela Veedhi: moonlight. A white half moon stands over the house, a long ramp climbs up to it. */
export const bones: Builder = (p, s) => {
  const k = p.house, MOON = 0xf4f3ee, GREY = 0xc4cfde, NIGHT = 0x2b3a5e, cx = 2, X0 = -6.54, X1 = 10.54, Z0 = -17.2, Z1 = -8, F = 3.5, z1 = Z1 + 0.5, w = walls(k, X0, X1, Z0, Z1);
  hull(p, X0, X1, Z0, Z1, 0, F * 3, GREY);
  parapet(k, X0, X1, Z0, Z1, F * 3, 0.5, GREY, MOON);
  for (let i = 0; i < 3; i++) {
    w.back.row(X0, X1, 6, i * F + 1, 1.4, 1.5, MOON, { shade: NIGHT });
    w.left.row(Z0, Z1, 3, i * F + 1, 1.4, 1.5, MOON, { shade: NIGHT });
    if (i === 2) w.right.row(Z0, Z1, 3, i * F + 1, 1.4, 1.5, MOON, { shade: NIGHT });
  }
  // The half moon: a white front, and a thicker arch round it with a line of light.
  const moon = (rx: number, ry: number): [number, number][] => [...arc(cx, 0, rx, ry, k.fine ? 32 : 20)];
  plate(k, MOON, [[cx + 8.6, p.deep], ...moon(8.6, 13.4), [cx - 8.6, p.deep]], Z1 - 0.4, z1);
  const arch = (tint: number | 'ice', rx: number, ry: number, thick: number, a: number, b: number): void => plate(k, tint, [...moon(rx, ry), ...moon(rx - thick, ry - thick).reverse()], a, b);
  arch(NIGHT, 8.75, 13.55, 0.32, z1, z1 + 0.5);
  arch(MOON, 8.43, 13.23, 0.75, z1, z1 + 1.15);
  arch('ice', 7.68, 12.48, 0.1, z1, z1 + 0.7);
  many(k, MOON, SIDES.map((q): Box => [Math.min(cx + q * 7.7, cx + q * 8.75), Math.max(cx + q * 7.7, cx + q * 8.75), p.deep, 0.02, z1, z1 + 1.15]), 'fklrt');
  block(p, cx - 8.8, cx + 8.8, Z1, z1 + 0.5, 12);
  const f = new Wall(k, 'front', z1);
  f.glass(-3.9, 6.9, F + 1.9, F + 3.4, 7, 1, NIGHT).glass(-2.2, 6.2, F * 2 + 1.1, F * 2 + 2.4, 6, 1, NIGHT);
  f.put(NIGHT, [[-4.3, 7.2, F + 3.55, F + 3.68, 0, 0.7], [-2.6, 6.6, F * 2 + 2.55, F * 2 + 2.68, 0, 0.7]]);
  // A bone in front of the moon.
  const by = 11.1;
  k.drum(1.35, 0.14, NIGHT, [cx, by, z1 + 0.08], 'z', undefined, 28);
  for (const q of SIDES) for (const r of SIDES) k.drum(0.29, 0.1, 'ice', [cx + q * 0.72 + r * 0.12, by + q * 0.34 - r * 0.22, z1 + 0.2], 'z', undefined, 14);
  k.box(1.5, 0.3, 0.1, 'ice', [cx, by, z1 + 0.2], [0, 0, 0.44], 0);
  f.door(-0.6, 2.8, 2.5, NIGHT, 0.02).glass(-4.6, -2.7, 0.4, 2.5, 2, 2, NIGHT).glass(1.6, 3, 0.4, 2.5, 1, 2, NIGHT);
  platform(p, -3.4, 2.4, z1, z1 + 1.6, 0.12, 0xb7bdc8);
  many(k, MOON, [[-5.2, 3, 2.96, 3.14, z1, z1 + 2.6]]);
  nameBoard(p, -1.1, 3.95, z1 + 2.7, 8.4, 1.66, ['Vennela Veedhi', 'Orthopaedic Hospital'], '#ffffff', NIGHT);
  for (const x of [-4.8, 2.7]) { k.bar([x, p.deep, z1 + 2.2], [x, 3, z1 + 2.2], 0.12, MOON, 8); post(p, x, z1 + 2.2, 0.3, 3); }
  // The ramp: three long ways up to the door on the first floor.
  const RAIL = 0x3f7fc0, a = 4.4, b = 10, low = p.deep;
  ramp(p, a, b, -2.5, -1.1, 0.05, 1.1, MOON, RAIL);
  ramp(p, a, b, -4.1, -2.7, 2.2, 1.1, MOON, RAIL);
  ramp(p, a, b, -5.7, -4.3, 2.2, 3.3, MOON, RAIL);
  many(k, GREY, [[b, b + 1.5, low, 1.1, -4.1, -1.1], [a - 1.1, a, low, 2.2, -5.7, -2.7], [b, b + 1.5, low, 3.3, -5.7, -4.3], [6.8, b + 1.5, 3.06, 3.3, z1, -5.7]]);
  rail(k, [b + 1.44, -4.1], [b + 1.44, -1.1], 1.1, 1, RAIL, 0.7);
  rail(k, [b, -1.16], [b + 1.44, -1.16], 1.1, 1, RAIL, 0.7);
  rail(k, [a - 1.04, -5.7], [a - 1.04, -2.7], 2.2, 1, RAIL, 0.7);
  rail(k, [a - 1.04, -2.76], [a, -2.76], 2.2, 1, RAIL, 0.7);
  rail(k, [b + 1.44, z1], [b + 1.44, -4.36], 3.3, 1, RAIL, 0.7);
  f.door(8, 1.3, 2, NIGHT, 3.32);
  block(p, a - 1.1, b + 1.5, -5.7, -1.1, 4);
  // Emergency in a small house beside it.
  hull(p, -11.7, X0, Z0, -10, 0, 8.2, NIGHT);
  parapet(k, -11.7, X0, Z0, -10, 8.2, 0.5, NIGHT, MOON);
  const e = new Wall(k, 'front', -10);
  e.door(-9.1, 2.6, 2.5, 0xc62f2c, 0.02);
  cross(p, -9.1, 6.4, -10, 2.4, 'red', WHITE);
  new Wall(k, 'right', -11.7).row(Z0, -10, 3, 4.6, 1.2, 1.5, MOON).row(Z0, -10, 3, 1.1, 1.2, 1.5, MOON);
  bay(p, -11.7, X0 + 0.1, -10, -3.2, 3.2, { roof: MOON });
  park(p, 'ambulance', -9.1, -6.6);
  tanks(k, [[-10.4, -15.8], [-8.4, -15.8]], 8.2);
  mark(p, 0xf3f1e8, [[-1.6, -1.4, -3.4, -0.6], [0.6, 0.8, -3.4, -0.6]]);
  fence(p, s.plot, [[0, 6.4], [-9.1, 4.7]], { wall: MOON, trim: GREY, pier: NIGHT, rail: 0x8fa3b0, lamp: WHITE });
  bench(p, -5, -2.4, 0, 0x5a6f96);
  for (const x of [-5.2, 2.6]) pot(p.yard, x, -3.9, 0xffffff);
};
