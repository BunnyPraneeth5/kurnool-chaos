import * as THREE from 'three';
import type { Draw, Kit } from '../police/kit';
import { block, post, pot } from '../police/stations';
import { CREAM, SIDES, STONE, WHITE, board, cityFlag, cross } from './parts';
import type { Builder, CivicPlan } from './plans';
import {
  F, ST, arcade, bench, bigDoor, campus, clock, court, cycles, door, flight, flowers, hall, hedge, jali, lamp, lay, motorbikes, nameBoard, place, plant, porch, put, railing, roof, round, shed, sign, solar, solid,
  stage, stairs, strokes, tiles, walls, win, wing, type Look, type Side,
} from './schoolParts';

// The government schools and colleges. All of them are long rows of classrooms with an open veranda
// on every floor (schoolParts.ts), put together in the shape of an L, U, E or H round a yard, each
// with its own colours and something that shows what is taught there.

const GRASS = 0x6fa04a, PATH = 0xcdbfa6, SAND = 0xd9bd86, SILVER = 0xc9d1da, BRASS = 0xd0a03a, DARK = 0x33373f;
/** Pictures on a wall are not lamps: a little darker than the boards, which shine at night. */
const PAINT = 0xb9b5ad;
const flat = { x: 0, z: 0, t: 0 } as const;

/** Pictures in a row, each on its own coloured tile. */
const tilesOf = (marks: string, colours: readonly string[], ink = '#ffffff'): Draw => (g, w, h) => {
  const list = [...marks], one = w / list.length;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${h * 0.72}px "Arial Black", Arial, sans-serif`;
  list.forEach((m, i) => {
    g.fillStyle = colours[i % colours.length];
    g.fillRect(i * one, 0, one + 1, h);
    g.fillStyle = ink;
    g.fillText(m, (i + 0.5) * one, h * 0.54);
  });
};
/** Somebody made of lines: head, body, arms and legs, `s` px high with the feet at (x, y). */
function figure(g: CanvasRenderingContext2D, x: number, y: number, s: number, ink: string, limbs: readonly (readonly [number, number, number, number])[]): void {
  g.strokeStyle = g.fillStyle = ink;
  g.lineWidth = s * 0.11;
  g.lineCap = 'round';
  for (const [a, b, c, d] of limbs) { g.beginPath(); g.moveTo(x + a * s, y - b * s); g.lineTo(x + c * s, y - d * s); g.stroke(); }
  g.beginPath();
  g.arc(x + limbs[0][2] * s, y - (limbs[0][3] + 0.17) * s, s * 0.11, 0, 7);
  g.fill();
}
/** The end wall of the high school: a runner, somebody with a bat, a jump at the net. */
const sports: Draw = (g, w, h) => {
  g.fillStyle = '#dff0f4';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#e5533d';
  g.beginPath();
  g.arc(w * 0.5, h * 0.95, h * 0.62, Math.PI, 0);
  g.fill();
  g.fillStyle = '#f2b632';
  g.beginPath();
  g.arc(w * 0.5, h * 0.95, h * 0.42, Math.PI, 0);
  g.fill();
  g.fillStyle = '#2f62a8';
  g.fillRect(0, h * 0.9, w, h * 0.1);
  figure(g, w * 0.17, h * 0.9, h * 0.62, '#1f3f7a', [[0, 0.42, 0.08, 0.76], [0.06, 0.7, 0.3, 0.6], [0.06, 0.7, -0.16, 0.52], [0, 0.42, 0.24, 0.26], [0.24, 0.26, 0.2, 0.04], [0, 0.42, -0.2, 0.22], [-0.2, 0.22, -0.4, 0.26]]);
  figure(g, w * 0.5, h * 0.9, h * 0.66, '#7a2430', [[0, 0.42, 0, 0.78], [0, 0.7, 0.2, 0.56], [0, 0.66, 0.2, 0.56], [0.2, 0.56, 0.34, 0.94], [0, 0.42, 0.16, 0.02], [0, 0.42, -0.16, 0.02]]);
  figure(g, w * 0.82, h * 0.74, h * 0.6, '#1d6a52', [[0, 0.42, 0.04, 0.78], [0.03, 0.7, 0.22, 1.02], [0.03, 0.7, -0.18, 0.86], [0, 0.42, 0.14, 0.18], [0.14, 0.18, 0, 0.04], [0, 0.42, -0.14, 0.2], [-0.14, 0.2, -0.3, 0.12]]);
  for (const [x, y, r, c] of [[0.92, 0.12, 0.07, '#e58a26'], [0.63, 0.2, 0.035, '#c62f2c']] as const) { g.fillStyle = c; g.beginPath(); g.arc(w * x, h * y, h * r, 0, 7); g.fill(); }
};
/** The girls' school's end walls: kites over the hills. */
const kites = (seed: number): Draw => (g, w, h) => {
  g.fillStyle = '#bfe0ee';
  g.fillRect(0, 0, w, h);
  for (const [c, y, k] of [['#d8c4ea', 0.74, 2], ['#a98bcc', 0.86, 3]] as const) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, h);
    for (let i = 0; i <= 24; i++) g.lineTo((w * i) / 24, h * (y + 0.07 * Math.sin((i / 24) * Math.PI * k + seed)));
    g.lineTo(w, h);
    g.fill();
  }
  const paint = [['#e8447a', '#f7c33b'], ['#6a3fa0', '#f28ab2'], ['#f08a24', '#fff3d6'], ['#2a9a86', '#f7c33b'], ['#d43d3d', '#ffffff']];
  for (let i = 0; i < 5; i++) {
    const x = w * (0.13 + i * 0.185), y = h * (0.24 + 0.2 * Math.abs(Math.sin(i * 2.1 + seed))), r = h * (0.13 + 0.05 * ((i + seed) % 2)), [a, b] = paint[(i + seed) % 5];
    g.strokeStyle = '#5a4a72';
    g.lineWidth = Math.max(1, h * 0.012);
    g.beginPath();
    g.moveTo(x, y + r);
    g.quadraticCurveTo(x + r, y + r * 2.2, x - r * 0.5, h * 0.92);
    g.stroke();
    for (const [c, d] of [[a, -1], [b, 1]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + d * r * 0.8, y); g.lineTo(x, y + r); g.fill(); }
    g.fillStyle = a;
    for (const q of [0.45, 0.85]) { g.beginPath(); g.arc(x + r * q * 0.75, y + r * (1.1 + q), r * 0.13, 0, 7); g.fill(); }
  }
};
/** Papers on a notice board. */
const notices: Draw = (g, w, h) => {
  g.fillStyle = '#8a5a34';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2f6b52';
  g.fillRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
  const c = ['#f7f3e6', '#f7e39a', '#f7f3e6', '#f3c0c8', '#cfe6f2'];
  for (let i = 0; i < 5; i++) {
    const x = w * (0.07 + i * 0.18), y = h * (i % 2 ? 0.2 : 0.14), a = w * 0.14, b = h * 0.6;
    g.fillStyle = c[i];
    g.fillRect(x, y, a, b);
    g.fillStyle = '#5a6068';
    for (let j = 0; j < 5; j++) g.fillRect(x + a * 0.12, y + b * (0.16 + j * 0.15), a * (j % 2 ? 0.55 : 0.76), b * 0.05);
  }
};
/** A wall board on two legs in the yard. */
function noticeStand(p: CivicPlan, x: number, z: number, roofTint: number): void {
  const k = p.yard;
  for (const s of SIDES) k.box(0.12, 2.6, 0.12, DARK, [x + s * 1.35, 1, z], undefined, 0);
  k.box(2.6, 1.3, 0.1, 0x8a5a34, [x, 1.5, z], undefined, 0).sign(2.5, 1.2, [x, 1.5, z + 0.05], [0, 0, 0], 0x8a5a34, notices).box(3.1, 0.1, 0.7, roofTint, [x, 2.32, z], undefined, 0);
  block(p, x - 1.4, x + 1.4, z - 0.15, z + 0.15, 2.3);
}
/** A net across a court, from post to post along z. */
function netOf(p: CivicPlan, x: number, z: number, half: number): void {
  const s: Side = { x, z, t: 1 }, net: [number, number, number, number][] = [];
  for (let u = -half; u <= half; u += p.yard.fine ? 0.6 : 1.1) net.push([u, 1.5, u, 2.4]);
  for (const h of [1.65, 1.9, 2.15]) net.push([-half, h, half, h]);
  strokes(p.yard, s, net, 0, 0.025, 0xe8e8e4);
  strokes(p.yard, s, [[-half, 2.42, half, 2.42]], 0, 0.09, WHITE);
}
/** The line a heart draws, between two points on a side. */
export function pulse(k: Kit, s: Side, u0: number, u1: number, y: number, v: number, size: number, tint: 'red' | 'pink' | 'cyan', beats = 1): void {
  const one = (u1 - u0) / beats, shape = [[0, 0], [0.32, 0], [0.38, 0.22], [0.44, 0], [0.48, -0.25], [0.54, 1], [0.61, -0.55], [0.66, 0], [0.74, 0.3], [0.82, 0], [1, 0]];
  const lines: [number, number, number, number][] = [];
  for (let b = 0; b < beats; b++) for (let i = 1; i < shape.length; i++) lines.push([u0 + (b + shape[i - 1][0]) * one, y + shape[i - 1][1] * size, u0 + (b + shape[i][0]) * one, y + shape[i][1] * size]);
  strokes(k, s, lines, v, 0.09, tint);
}

// ---- 1. Kurnool High School: yellow and blue, an L beside the playground ----

const highSchool: Builder = (p, s) => {
  campus(p, s.plot, [-8.3, 6], { wall: 0xf4d67c, trim: 0xfbf6e6, band: 0x2f62a8 });
  const k = p.house, c: Look = { wall: 0xf4d67c, trim: 0xfbf6e6, band: 0x2f62a8, post: 0xfbf6e6, rail: 0x2f62a8, door: 0x24507f };
  const row: Side = { x: -22.3, z: -12.7, t: 0 }, V = 2.3, edge = row.z + V, mid = 14;
  // Four classrooms on each floor, the stairs in the corner, and one more room on the short leg.
  const H = wing(p, c, row, 32, { floors: 2, deep: 6.5, open: [[mid - 1.82, mid + 1.82]], ends: [true, false], rail: 'wall' });
  stairs(p, c, [9.7, 14.9, -19.2, -10], H, [0, 2]);
  hall(p, c, [14.9, 22.3, -19.2, -2], 2, [0, 5, 2, 0], { roof: false });
  roof(p, c, [14.9, 22.3, -19.2, -10], H);
  const leg: Side = { x: 14.9, z: -10, t: 3 };
  put(k, leg, 0, 8, p.deep, F, 0, V, STONE);
  for (const [f, y] of [F, F + ST].entries()) {
    if (f) put(k, leg, 0, 8, y - 0.16, y, 0, V + 0.1, c.trim);
    put(k, leg, 0, 8, y + ST - 0.42, y + ST - (f ? 0 : 0.16), V - 0.34, V - 0.06, c.trim);
    railing(k, leg, 0, 8, y, V - 0.2, 'wall', c);
    railing(k, { x: 14.9, z: -2, t: 0 }, -V + 0.3, 0, y, -0.16, 'wall', c);
    for (const u of [0.95, 7.05]) door(k, leg, u, y, c);
    for (const u of [2.9, 5.1]) win(k, leg, u, y + 0.98, 1.5, 1.45, c, false);
  }
  for (const u of [0.2, 4, 7.82]) put(k, leg, u - 0.17, u + 0.17, F, H, V - 0.37, V - 0.03, c.post);
  roof(p, c, [14.9 - V, 22.3, -10, -2], H);
  solid(p, leg, 0, 8, 0, V, H);
  // Sport on the wall that the playground sees, letters and numbers along the veranda.
  put(k, flat, 15.6, 21.6, F + 1.35, F + 5.35, -2.05, -1.9, c.trim);
  k.sign(5.7, 3.7, [18.6, F + 3.35, -1.9], [0, 0, 0], 0xdff0f4, sports, PAINT);
  const paint = ['#e5533d', '#2f8a5a', '#f08a24', '#7a3a94', '#2a9ab0'], strip = edge - 0.13;
  // One picture between each two columns.
  for (const [bay, marks] of [[0, 'ABCD'], [1, 'EFGH'], [2, 'IJKL'], [4, '1234'], [5, '5678'], [6, '90+−'], [7, '×÷=★']] as const) k.sign(3.4, 0.62, [row.x + bay * 4 + 2, F + 0.5, strip], [0, 0, 0], 0xe5533d, tilesOf(marks, paint));
  // The way in, with the name over it.
  const x = row.x + mid, at = porch(p, c, row, mid, 7.4, V, 2.9, { cols: 2, steps: 3.3 });
  bigDoor(k, row, mid, F, 2.6, 2.5, 0, c);
  nameBoard(k, flat, x, at.top, at.z, 9.2, 1.05, 0x24508c, board(s.name, '#ffffff', '#24508c', '#f4d67c'));
  // The bell under its own little roof, and the taps.
  const y = p.yard, bx = 2.4, bz = -6;
  for (const q of SIDES) { y.box(0.16, 3, 0.16, c.band, [bx + q * 0.75, 1.2, bz], undefined, 0); post(p, bx + q * 0.75, bz, 0.2, 2.6); }
  y.box(2.1, 0.12, 0.9, 0xb5492c, [bx, 2.75, bz], undefined, 0).drum(0.12, 0.5, BRASS, [bx, 2.2, bz], 'y', 0.36, 16).drum(0.38, 0.08, BRASS, [bx, 1.92, bz], 'y', undefined, 16).ball([0.14, 0.2, 0.14], DARK, [bx, 1.82, bz], undefined, 7).bar([bx, 2.7, bz], [bx, 2.4, bz], 0.03, DARK);
  const tx = -18.6, tz = -7.2;
  y.box(4.4, 1.9, 0.25, 0x3d8fb0, [tx, 0.55, tz - 0.35], undefined, 0).box(4.6, 0.1, 0.4, c.trim, [tx, 1.54, tz - 0.35], undefined, 0).box(4.4, 1.1, 0.1, 0xdfe6e8, [tx, 0.1, tz + 0.5], undefined, 0).box(4.4, 0.4, 0.85, 0x9fc4d0, [tx, 0.15, tz + 0.05], undefined, 0);
  for (let i = 0; i < 6; i++) y.box(0.07, 0.07, 0.24, SILVER, [tx - 1.8 + i * 0.72, 1.12, tz - 0.12], undefined, 0).box(0.05, 0.14, 0.05, SILVER, [tx - 1.8 + i * 0.72, 1.04, tz - 0.02], undefined, 0);
  y.sign(3.2, 0.34, [tx, 1.34, tz - 0.22], [0, 0, 0], 0x3d8fb0, board('Drinking water', '#ffffff', '#3d8fb0'));
  block(p, tx - 2.2, tx + 2.2, tz - 0.5, tz + 0.55, 1.6);
  cityFlag(p, 7.6, -5.4, 7.4);
  lay(p, x - 2, x + 2, at.z - 0.2, 0, PATH);
  for (const q of SIDES) pot(y, x + q * 3, at.z + 0.7, 0xe24a5a);
  solar(k, -14, H + 0.28, -17, 12, 2);
};

// ---- 2. Kurnool Junior College: white and teal, with a science wing ----

/** An atom: a ball and three rings round it. */
function atom(k: Kit, x: number, y: number, z: number, r: number, tint: number, core: number): void {
  k.ball([r * 0.42, r * 0.42, r * 0.42], core, [x, y, z], undefined, 12);
  for (const a of [0, 1, 2]) {
    k.add(new THREE.TorusGeometry(r, r * 0.05, 4, k.fine ? 24 : 14).scale(1, 0.36, 1), tint, [x, y, z], [0, 0, (a * Math.PI) / 3 + 0.3]);
    const e = a * 2.2 + 0.5, u = Math.cos(e) * r, v = Math.sin(e) * r * 0.36, t = (a * Math.PI) / 3 + 0.3;
    k.ball([r * 0.2, r * 0.2, r * 0.2], core, [x + u * Math.cos(t) - v * Math.sin(t), y + u * Math.sin(t) + v * Math.cos(t), z], undefined, 8);
  }
}

const juniorCollege: Builder = (p, s) => {
  campus(p, s.plot, [1.09, 6], { wall: 0xf5f4ee, trim: 0xffffff, band: 0x1f7f7a });
  const k = p.house, c: Look = { wall: 0xf5f4ee, trim: 0xffffff, band: 0x1f7f7a, post: 0xffffff, rail: 0x1f7f7a, door: 0x1a5f5c };
  const V = 2.3, row: Side = { x: -8.6, z: -13.7, t: 0 }, mid = 9.69;
  const H = wing(p, c, row, 31, { floors: 2, deep: 6.9, rooms: 4, open: [[mid - 1.76, mid + 1.76]], ends: [false, true], rail: 'bars' });
  const top = stairs(p, c, [-13.8, -8.6, -20.6, -11], H, [0, 2], 1);
  // The laboratories: high windows on both floors, and a chimney for each fume cupboard.
  const lab = [-22.3, -13.8, -20.6, -3.2] as [number, number, number, number];
  hall(p, c, lab, 2, [2, 1, 2, 5], { size: [2.2, 1.7] });
  for (const f of [0, 1]) for (const u of [1.7, 4.7]) win(k, { x: -13.8, z: -3.2, t: 1 }, u, F + f * ST + 1.05, 2.2, 1.7, c);
  for (let i = 0; i < 5; i++) {
    const z = -18.6 + i * 3.3;
    k.box(0.75, 0.5, 0.75, STONE, [-20.6, H + 0.5, z], undefined, 0).drum(0.24, 2.6, SILVER, [-20.6, H + 1.95, z], 'y', undefined, 12).drum(0.02, 0.3, c.band, [-20.6, H + 3.55, z], 'y', 0.46, 12).drum(0.27, 0.12, c.band, [-20.6, H + 2.5, z], 'y', undefined, 12);
  }
  k.box(1.1, 0.7, 11.8, SILVER, [-18.7, H + 0.65, -12], undefined, 0);
  for (let i = 0; i < 3; i++) k.box(1.7, 1.1, 1.7, 0xe3e7ea, [-16.2, H + 0.85, -16 + i * 4], undefined, 0).drum(0.55, 0.08, DARK, [-16.2, H + 1.44, -16 + i * 4], 'y', undefined, 12);
  k.box(5.4, 0.78, 0.16, c.band, [-18.05, F + ST - 0.02, -3.1], undefined, 0).sign(5.2, 0.66, [-18.05, F + ST - 0.02, -3.02], [0, 0, 0], 0x1f7f7a, board('Science laboratories', '#ffffff', '#1f7f7a'));
  atom(k, -11.2, top + 1.75, -12.4, 1.45, c.band, 0xf08a24);
  k.box(0.14, 0.6, 0.14, DARK, [-11.2, top + 0.2, -12.4], undefined, 0);
  // A light roof over the way in, on slim columns.
  const x = row.x + mid, at = porch(p, c, row, mid, 8.4, V, 3.4, { cols: 4, steps: 3.2, thick: 0.34 });
  bigDoor(k, row, mid, F, 3, 2.5, 0, c);
  nameBoard(k, flat, x, at.top, at.z, 9.4, 1.05, 0x1a5f5c, board(s.name, '#ffffff', '#1a5f5c'));
  k.box(8.4, 0.06, 0.06, 'cyan', [x, at.top - 0.13, at.z + 0.02], undefined, 0);
  lay(p, x - 2.4, x + 2.4, at.z - 0.2, 0, PATH);
  noticeStand(p, x - 7.4, -7.4, c.band);
  noticeStand(p, x + 7.4, -7.4, c.band);
  cityFlag(p, 13.6, -5, 7.4);
  lay(p, -11.8, -5.6, -8.6, -2.6, GRASS);
  for (const q of [-11, -8.7, -6.4]) p.yard.ball([1.1, 0.9, 1.1], 0x4a8038, [q, 0.3, -9.2], undefined, 8);
  bench(p, -8.7, -5.4);
  plant(p, 19.4, -5.4, 5.6);
  for (const q of SIDES) pot(p.yard, x + q * 3.5, at.z + 0.6, 0xf0a52e);
  solar(k, 12, H + 0.28, -18.3, 14, 2);
};

// ---- 3. Kurnool Degree College: old stone, arches and red tiles ----

const degreeCollege: Builder = (p, s) => {
  campus(p, s.plot, [0, 7], { wall: 0xdcc59a, trim: 0xf1e4c6, band: 0xb08d5e });
  const k = p.house, c: Look = { wall: 0xdcc59a, trim: 0xf1e4c6, band: 0xb08d5e, post: 0xdcc59a, rail: 0x8a4a34, door: 0x5d3524 }, V = 2.8;
  const z0 = -25, front = -16.4, H = F + 2 * ST, MID = 5;
  for (const x of [-19.6, MID]) {
    wing(p, c, { x, z: front, t: 0 }, 14.6, { floors: 2, deep: -z0 + front, wide: V, rooms: 2, arch: true, rail: 'bars', roof: false, ends: [false, false] });
    tiles(k, [x - 0.6, x + 15.2, z0 - 0.5, front + V + 0.5], H, 2.6);
  }
  // The rooms at both ends come forward under their own roofs, with stone corners.
  for (const q of SIDES) {
    const r = [q > 0 ? 19.6 : -26.3, q > 0 ? 26.3 : -19.6, z0 - 0.2, -11.4] as [number, number, number, number], mid = (r[0] + r[1]) / 2;
    hall(p, c, r, 2, [0, q > 0 ? 3 : 0, 2, q > 0 ? 0 : 3], { roof: false, h: H + 0.5 });
    put(k, flat, r[0] - 0.14, r[1] + 0.14, F + ST - 0.2, F + ST + 0.02, r[2] - 0.14, r[3] + 0.14, c.trim);
    put(k, flat, r[0] - 0.3, r[1] + 0.3, H + 0.3, H + 0.56, r[2] - 0.3, r[3] + 0.3, c.trim);
    tiles(k, [r[0] - 0.55, r[1] + 0.55, r[2] - 0.45, r[3] + 0.55], H + 0.56, 3);
    for (const e of [r[0], r[1]]) for (let i = 0; i < 10; i++) k.box(i % 2 ? 0.5 : 0.8, 0.5, 0.12, c.trim, [e + (e < mid ? 1 : -1) * (i % 2 ? 0.2 : 0.35), F + 1.3 + i * 0.62, r[3] + 0.03], undefined, 0);
    // A pair of tall arched windows on each floor.
    for (const f of [0, 1]) {
      const y = F + f * ST + 0.75, w: Side = { x: mid, z: r[3], t: 0 };
      put(k, w, -1.75, 1.75, y, y + 2.45, 0, 0.05, 'pane');
      arcade(k, w, -1.95, 1.95, 2, y - 0.02, y + 2.55, 0.42, 0.02, 0.2, c.trim, y + 1.55);
      put(k, w, -2.15, 2.15, y - 0.2, y, -0.02, 0.32, c.trim);
      for (const u of [-0.98, 0.98]) put(k, w, u - 0.04, u + 0.04, y, y + 2.3, 0.05, 0.12, c.door);
      put(k, w, -1.75, 1.75, y + 1.46, y + 1.54, 0.05, 0.12, c.door);
    }
  }
  // The middle, under a gable with the clock: three open arches, a balcony over them.
  const g0 = -11.2, wide = MID, y1 = H + 1.3, peak = 4;
  block(p, -wide, wide, z0 - 0.2, g0 - 2.6, y1 + p.rise);
  put(k, flat, -wide, wide, p.deep, y1, z0 - 0.2, g0 - 2.6, c.wall);
  put(k, flat, -wide, wide, p.deep, F, g0 - 2.6, g0 + 0.1, STONE);
  const face: Side = { x: -wide, z: g0, t: 0 }, rear: Side = { x: 0, z: z0 - 0.2, t: 2 };
  for (const f of [0, 1]) for (const u of [-3.2, 0, 3.2]) win(k, rear, u, F + f * ST + 1.05, 1.8, 1.5, c);
  for (const f of [0, 1]) {
    const y = F + f * ST;
    arcade(k, face, 0, wide * 2, 3, y, f ? y1 : y + ST - 0.16, 0.8, -0.5, 0, c.wall, y + 1.75);
    for (const q of SIDES) put(k, flat, q > 0 ? wide - 0.4 : -wide, q > 0 ? wide : -wide + 0.4, y, f ? y1 : y + ST - 0.16, g0 - 2.6, g0 - 0.45, c.wall);
    put(k, flat, -wide - 0.12, wide + 0.12, y + ST - 0.18, y + ST + 0.04, g0 - 2.6, g0 + 0.16, c.trim);
  }
  railing(k, face, 0.3, wide * 2 - 0.3, F + ST, -0.25, 'bars', c);
  bigDoor(k, { x: 0, z: g0 - 2.6, t: 0 }, 0, F, 2.6, 2.6, 0, c);
  for (const u of [-3.2, 3.2]) win(k, { x: 0, z: g0 - 2.6, t: 0 }, u, F + 1, 1.3, 1.5, c, false);
  for (const u of [-3.2, 0, 3.2]) door(k, { x: 0, z: g0 - 2.6, t: 0 }, u, F + ST, c, 1.2);
  const gable = new THREE.Shape();
  gable.moveTo(-wide, y1);
  gable.lineTo(wide, y1);
  gable.lineTo(0, y1 + peak);
  gable.closePath();
  place(k, flat, new THREE.ExtrudeGeometry(gable, { depth: g0 - z0 + 0.2, bevelEnabled: false }).translate(0, 0, z0 - 0.2), c.wall);
  const slope = Math.hypot(wide, peak), tilt = Math.atan2(peak, wide), long = g0 - z0 + 1.1;
  for (const q of SIDES) for (let i = 0; i < 6; i++) {
    const t = (i + 0.5) / 6, L = (slope + 0.7) / 6 + 0.05, d = -0.6 + t * (slope + 0.7);
    // From the eaves up to the ridge, one row of tiles over the other.
    k.box(L, 0.14, long, i % 2 ? 0xb5492c : 0xa84026, [q * (wide - d * Math.cos(tilt)), y1 + d * Math.sin(tilt) + 0.12 + (i % 2) * 0.03, (g0 + z0) / 2], [0, 0, -q * tilt], 0);
  }
  k.box(0.35, 0.25, long + 0.05, 0x8f3320, [0, y1 + peak + 0.24, (g0 + z0) / 2], undefined, 0);
  for (const q of SIDES) k.box(slope + 0.6, 0.3, 0.2, c.trim, [q * (wide + 0.4) * 0.5, y1 + peak / 2 - 0.2, g0 + 0.08], [0, 0, -q * tilt], 0);
  clock(k, 0, y1 + 1.35, g0 + 0.02, 0.95, c.trim);
  // A small bell tower on the ridge.
  const by = y1 + peak - 0.3, bz = g0 - 4.4;
  k.box(1.7, 1, 1.7, c.wall, [0, by + 0.3, bz], undefined, 0).box(2, 0.16, 2, c.trim, [0, by + 0.86, bz], undefined, 0);
  for (const a of SIDES) for (const b of SIDES) k.box(0.24, 1.5, 0.24, c.trim, [a * 0.68, by + 1.65, bz + b * 0.68], undefined, 0);
  k.drum(0.12, 0.5, BRASS, [0, by + 1.85, bz], 'y', 0.36, 12).box(2, 0.16, 2, c.trim, [0, by + 2.45, bz], undefined, 0).add(new THREE.ConeGeometry(1.5, 1.5, 4).rotateY(Math.PI / 4), 0xa84026, [0, by + 3.28, bz]);
  // Name, steps, garden.
  nameBoard(k, flat, 0, F + ST - 0.5, g0 + 0.36, 8.6, 0.85, 0x5d3524, board(s.name, '#f6e7c4', '#5d3524', '#d9b25c'));
  const out = g0 + flight(p, { x: 0, z: g0, t: 0 }, 0, 7.4, 0.1);
  solid(p, flat, -wide, wide, g0 - 2.6, g0 + 0.1, F + 0.1);
  for (const u of [-1, -0.34, 0.34, 1]) post(p, u * (wide - 0.4), g0 - 0.25, 0.8, H);
  lay(p, -3, 3, out - 0.2, 0, PATH);
  for (const q of SIDES) {
    const a = q > 0 ? 4.6 : -17.6;
    lay(p, a, a + 13, -9.6, -2.6, GRASS);
    for (const z of [-9.8, -2.2]) hedge(p, a, a + 13, z - 0.3, z + 0.3, 0.6);
    bench(p, a + 6.5, -8.2);
    plant(p, a + (q > 0 ? 10.4 : 2.6), -5.6, 6);
    pot(p.yard, q * 4, out + 0.5, 0xe24a5a);
  }
  cityFlag(p, 7.6, -5.8, 8);
};

// ---- 4. Kurnool Medical College: the grandest, with a round lecture theatre ----

/** A doctor in a long white coat, made of stone: nobody real. */
export function doctor(p: CivicPlan, x: number, z: number): void {
  const k = p.yard, M = 0xf6f5f0, y = 1.75;
  k.box(2.6, 1, 2.6, STONE, [x, 0, z], undefined, 0).box(1.7, 1.3, 1.7, 0xe7e2d6, [x, 1.1, z]).box(1.95, 0.14, 1.95, M, [x, y, z], undefined, 0);
  for (const s of SIDES) k.box(0.24, 0.9, 0.28, M, [x + s * 0.17, y + 0.5, z]).box(0.24, 0.12, 0.42, M, [x + s * 0.17, y + 0.13, z + 0.08], undefined, 0);
  k.drum(0.3, 1.25, M, [x, y + 1.25, z], 'y', 0.42, 12).ball([0.86, 0.5, 0.5], M, [x, y + 1.85, z], undefined, 10).ball([0.38, 0.46, 0.4], M, [x, y + 2.35, z], undefined, 12).ball([0.42, 0.26, 0.44], 0xe4e0d6, [x, y + 2.52, z - 0.03], undefined, 10);
  // One arm holds a book, the other points ahead.
  k.bar([x + 0.4, y + 1.82, z], [x + 0.5, y + 1.3, z + 0.12], 0.11, M, 8).bar([x + 0.5, y + 1.3, z + 0.12], [x + 0.16, y + 1.32, z + 0.44], 0.1, M, 8).box(0.36, 0.46, 0.1, 0xe4e0d6, [x + 0.12, y + 1.42, z + 0.48], [-0.2, 0, 0], 0);
  k.bar([x - 0.4, y + 1.82, z], [x - 0.72, y + 1.6, z + 0.3], 0.11, M, 8).bar([x - 0.72, y + 1.6, z + 0.3], [x - 0.78, y + 1.95, z + 0.66], 0.09, M, 8);
  k.add(new THREE.TorusGeometry(0.2, 0.028, 4, 12).scale(1, 1.4, 1), 0x8d949c, [x, y + 1.72, z + 0.25], [-0.15, 0, 0]);
  block(p, x - 1.3, x + 1.3, z - 1.3, z + 1.3, 4);
}
/** The outline of something round, as a solid. */
function drumSolid(p: CivicPlan, x: number, z: number, r: number, h: number): void {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 14; i++) pts.push([x + Math.cos((i / 14) * Math.PI * 2) * r, z + Math.sin((i / 14) * Math.PI * 2) * r]);
  p.solids.push({ pts, h: h + p.rise });
}

/** The old college, now the exam hall: the college moved to the main road (medicalCollege.ts). */
const examHall: Builder = (p, s) => {
  const k = p.house, c: Look = { wall: 0xf4efe2, trim: 0xffffff, band: 0x9c3f3a, post: 0xffffff, rail: 0x9c3f3a, door: 0x6d2b2a }, V = 2.4;
  const back = -38.6, front = -31.6, M = 8;
  // The middle first: four storeys, twice as deep as the wings.
  const top = hall(p, c, [-M, M, back, -24], 4, [0, 1, 4, 1], { size: [2.2, 1.5] });
  wing(p, c, { x: -33.6, z: front, t: 0 }, 33.6 - M, { floors: 3, deep: front - back, wide: V, rooms: 3, back: 1, ends: [true, false], rail: 'bars' });
  const H = wing(p, c, { x: M, z: front, t: 0 }, 33.6 - M, { floors: 3, deep: front - back, wide: V, rooms: 3, back: 1, ends: [false, true], rail: 'bars' });
  const face: Side = { x: 0, z: -24, t: 0 };
  // Glass over the porch between flat columns, and the cross on top.
  for (const u of [-7.6, -4.55, -1.52, 1.52, 4.55, 7.6]) put(k, face, u - 0.3, u + 0.3, F, top, 0, 0.32, c.trim);
  for (const u of [-6.08, -3.04, 0, 3.04, 6.08]) for (const f of [1, 2, 3]) {
    put(k, face, u - 1.22, u + 1.22, F + f * ST + 0.8, F + f * ST + 2.9, 0, 0.09, 'pane');
    put(k, face, u - 0.04, u + 0.04, F + f * ST + 0.8, F + f * ST + 2.9, 0, 0.14, c.trim);
    put(k, face, u - 1.22, u + 1.22, F + f * ST - 0.1, F + f * ST + 0.8, 0, 0.12, c.band);
  }
  put(k, face, -3.4, 3.4, top + 1, top + 3.3, -0.75, -0.25, c.wall);
  put(k, face, -3.6, 3.6, top + 3.3, top + 3.48, -0.85, -0.15, c.trim);
  cross(p, 0, top + 2.15, -24.25, 1.6, 'red');
  for (const q of SIDES) pulse(k, face, q > 0 ? 1.1 : -3.1, q > 0 ? 3.1 : -1.1, top + 2.0, -0.2, 0.7, 'red');
  // The porch: six round columns two storeys high.
  const at = porch(p, c, face, 0, 15.2, 0, 5.2, { cols: 6, round: 0.36, top: F + 2 * ST - 0.6, steps: 11 });
  bigDoor(k, face, 0, F, 3.4, 2.9, 0, c);
  for (const u of [-5.2, 5.2]) win(k, face, u, F + 1, 2.2, 1.7, c, false);
  put(k, face, -7.7, 7.7, at.top, at.top + 1.7, 4.8, 5.26, c.band);
  put(k, face, -7.8, 7.8, at.top + 1.7, at.top + 1.86, 4.7, 5.36, c.trim);
  sign(k, face, 0, at.top + 0.88, 5.26, 13.4, 1.3, 0x7d2f2c, board('Exam hall', '#ffffff', '#7d2f2c'));
  // The lecture theatre: round, with fins, joined to the wing by a glass passage.
  const x = 24.6, z = -19.2, R = 7.6, h = 7.4;
  k.drum(R, h - p.deep, c.wall, [x, (h + p.deep) / 2, z], 'y', undefined, 32).drum(R + 0.06, F + 1 - p.deep, c.band, [x, (F + 1 + p.deep) / 2, z], 'y', undefined, 32);
  k.drum(R + 0.05, 1.5, 'pane', [x, 4.9, z], 'y', undefined, 32).drum(R + 0.35, 0.35, c.trim, [x, h + 0.1, z], 'y', undefined, 32).drum(R * 0.3, 1.3, 0xb8bec6, [x, h + 0.92, z], 'y', R + 0.1, 32).drum(R * 0.3, 0.8, c.wall, [x, h + 1.9, z], 'y', undefined, 20).drum(0.3, 0.6, c.band, [x, h + 2.6, z], 'y', R * 0.36, 20);
  for (let i = 0; i < (k.fine ? 22 : 14); i++) {
    const a = (i / (k.fine ? 22 : 14)) * Math.PI * 2;
    k.box(0.22, h - p.deep, 0.42, c.trim, [x + Math.sin(a) * (R + 0.12), (h + p.deep) / 2, z + Math.cos(a) * (R + 0.12)], [0, a, 0], 0);
  }
  drumSolid(p, x, z, R + 0.2, h);
  const link = [x - 2.2, x + 2.2, -29.4, -25.6] as [number, number, number, number];
  hall(p, c, link, 1, [0, 0, 0, 0], { h: F + 3 });
  put(k, { x: link[0], z: link[2], t: 3 }, 0.4, 2.6, F + 0.4, F + 2.6, 0, 0.07, 'pane');
  put(k, { x: link[1], z: link[3], t: 1 }, 1.2, 3.4, F + 0.4, F + 2.6, 0, 0.07, 'pane');
  // Its own door, looking at the drive.
  k.box(3.4, 3, 1.4, c.band, [x, F + 1.2, z + R], undefined, 0).box(2.4, 2.4, 0.1, 'pane', [x, F + 1.3, z + R + 0.7], undefined, 0).box(4.2, 0.2, 2.6, c.trim, [x, F + 2.8, z + R + 0.7], undefined, 0).sign(4, 0.55, [x, F + 3.25, z + R + 0.74], [0, 0, 0], 0x9c3f3a, board('Lecture theatre', '#ffffff', '#9c3f3a')).box(4.1, 0.66, 0.12, c.band, [x, F + 3.25, z + R + 0.67], undefined, 0);
  block(p, x - 1.7, x + 1.7, z + R - 0.4, z + R + 0.7, 3);
  // The garden, the drive and the gate.
  campus(p, s.plot, [0, 8], { wall: c.wall, trim: c.trim, band: c.band });
  lay(p, -4, 4, -17.4, 0, PATH);
  round(p, -20, -14, 9.4, PATH, 0.1);
  round(p, -20, -14, 7.8, GRASS, 0.15);
  round(p, -20, -14, 2.8, PATH, 0.2);
  plant(p, -20, -14, 7);
  for (let i = 0; i < 12; i++) p.yard.ball([0.9, 0.7, 0.9], i % 3 ? 0x4a8038 : 0xe0607a, [-20 + Math.sin((i / 12) * 6.283) * 6.6, 0.3, -14 + Math.cos((i / 12) * 6.283) * 6.6], undefined, 7);
  for (const q of [-31.6, -8.8]) bench(p, q, -14, 'z');
  for (const [a, b] of [[-31, -4.4], [-9, -4.4], [9, -5], [32, -5]] as const) plant(p, a, b, 6);
  for (const q of SIDES) { lamp(p, q * 5, -4); lamp(p, q * 5, -13); }
  cityFlag(p, 10.6, -13, 9);
  solar(k, -21, H + 0.28, -36.6, 20, 2);
};

// ---- 5. Kurnool Nursing College: white, blue and pink, a U round a garden ----

const nursingCollege: Builder = (p, s) => {
  const k = p.house, c: Look = { wall: 0xfafaf7, trim: 0xffffff, band: 0x7fb2dc, post: 0xffffff, rail: 0xe58aa8, door: 0x4a7fae }, home: Look = { ...c, wall: 0xfbe6ec, band: 0xe58aa8, rail: 0x7fb2dc }, V = 2.2;
  const B = -26.6, L = -12.6;
  // Classrooms at the back and on the right, the nurses' home on the left; stairs in both corners.
  const H = wing(p, c, { x: L, z: B, t: 0 }, 25.2, { floors: 2, deep: 6.4, wide: V, rooms: 3, bays: 7, open: [[10.98, 14.22]], ends: [false, false], rail: 'pipe' });
  hall(p, c, [-22.2, L, -33, B + V + 0.3], 2, [0, 0, 3, 0]);
  hall(p, home, [-L, 22.2, -33, B + V + 0.3], 3, [0, 0, 3, 0]);
  stairs(p, c, [-22.4, -17.4, -31.4, -26], H, [3]);
  stairs(p, home, [17.4, 22.4, -31.4, -26], F + 3 * ST, [1], 2);
  const zs = B + V + 0.3, leg = -8.2 - zs;
  wing(p, c, { x: L - V - 0.8, z: zs + leg, t: 1 }, leg, { floors: 2, deep: 6.6, wide: V, rooms: 2, back: 2, ends: [true, false], rail: 'pipe' });
  // The home: three floors, a balcony of its own for every room.
  const r = [15.4, 22.2, zs, -8.2] as [number, number, number, number], hh = hall(p, home, r, 3, [1, 5, 0, 0], { size: [1.5, 1.35] }), side = walls(r)[3][0], one = leg / 4;
  for (let f = 0; f < 3; f++) for (let i = 0; i < 4; i++) {
    const u = (i + 0.5) * one, y = F + f * ST;
    door(k, side, u - 0.75, y, home, 0.95);
    win(k, side, u + 0.75, y + 1, 1.2, 1.4, home, false);
    if (!f) continue;
    put(k, side, u - one / 2 + 0.2, u + one / 2 - 0.2, y - 0.16, y, 0, 1.5, c.trim);
    put(k, side, u - one / 2 + 0.2, u + one / 2 - 0.2, y, y + 0.95, 1.38, 1.5, i % 2 === f % 2 ? home.rail : home.band);
    for (const q of [-1, 1]) put(k, side, u + q * (one / 2 - 0.26) - 0.06, u + q * (one / 2 - 0.26) + 0.06, y, y + 0.95, 0, 1.38, c.trim);
    // Somebody's washing.
    if ((i + f) % 2) for (const [q, t] of [[-0.8, 0xf7c33b], [-0.1, 0x5aa9c8], [0.6, 0xfafaf7]] as const) put(k, side, u + q, u + q + 0.55, y + 0.5, y + 1.12, 1.52, 1.55, t);
  }
  put(k, side, 0.2, leg - 0.2, hh, hh + 0.18, 0.28, 1.7, c.trim);
  put(k, side, 0, leg, p.deep, F, 0, 1.3, STONE);
  solid(p, side, 0, leg, 0, 1.3, F);
  k.sign(5, 0.6, [18.8, F + ST - 0.4 + 0.1, -8.2 + 0.12], [0, 0, 0], 0xe58aa8, board('Nurses hostel', '#ffffff', '#d06a8c')).box(5.2, 0.76, 0.1, 0xd06a8c, [18.8, F + ST - 0.3, -8.2 + 0.06], undefined, 0);
  // The porch wears a nurse's cap.
  const row: Side = { x: 0, z: B, t: 0 }, at = porch(p, c, row, 0, 9, V, 3.2, { cols: 4, steps: 2.9, thick: 0.36 });
  bigDoor(k, row, 0, F, 3, 2.5, 0, c);
  nameBoard(k, flat, 0, at.top - 0.02, at.z, 9.6, 1, 0x4a7fae, board(s.name, '#ffffff', '#3f74a4'));
  const cap = new THREE.Shape(), y = at.top + 1.12;
  for (const [i, [a, b]] of ([[-2.5, 0], [2.5, 0], [3.3, 2.5], [1.7, 2.2], [0, 2.75], [-1.7, 2.2], [-3.3, 2.5]] as const).entries()) i ? cap.lineTo(a, y + b) : cap.moveTo(a, y + b);
  cap.closePath();
  const cz = at.z - 1.7;
  place(k, flat, new THREE.ExtrudeGeometry(cap, { depth: 1.4, bevelEnabled: false }).translate(0, 0, cz), WHITE);
  put(k, flat, -2.56, 2.56, y - 0.02, y + 0.5, cz - 0.05, cz + 1.46, 0x7fb2dc);
  put(k, flat, -2.58, 2.58, y + 0.5, y + 0.6, cz - 0.06, cz + 1.47, 0xe58aa8);
  put(k, flat, -2.2, 2.2, at.top, y, cz + 0.2, cz + 1.2, c.trim);
  cross(p, 0, y + 1.42, cz + 1.4, 1.1, 0xe0587f);
  // The garden.
  campus(p, s.plot, [0, 6.4], { wall: c.wall, trim: c.trim, band: c.band });
  lay(p, -2.4, 2.4, at.z - 0.4, 0, PATH);
  for (const q of SIDES) {
    const a = q > 0 ? 3.4 : -11.2;
    lay(p, a, a + 7.8, -18.6, -9, GRASS);
    flowers(p, a + 0.4, a + 7.4, -9.5, [0xe58aa8, 0xfafaf7, 0x7fb2dc], 9);
    flowers(p, a + 0.4, a + 7.4, -18.1, [0xfafaf7, 0xe58aa8], 7);
    bench(p, a + 3.9, -16.4, 'x', 0x4a7fae);
    plant(p, a + (q > 0 ? 6 : 1.8), -13, 5);
    lamp(p, q * 3, -4);
  }
  cityFlag(p, 6.4, -5, 7.4);
  noticeStand(p, -8, -5, 0x7fb2dc);
  solar(k, -18.6, F + 2 * ST + 0.28, -20, 5, 3);
};

// ---- 6. Kurnool Girls High School: pink, lavender and white, an H with a play court ----

const girlsSchool: Builder = (p, s) => {
  const k = p.house, c: Look = { wall: 0xf4c9d8, trim: 0xffffff, band: 0x8f6bb8, post: 0xffffff, rail: 0x8f6bb8, door: 0x6a4a96 }, V = 2.3;
  const A = -14.4, B = -39, row: Side = { x: -15.4, z: -29, t: 0 }, long = A - B;
  // The bar of the H, then its two legs, and the stairs where they cross.
  const H = wing(p, c, row, 30.8, { floors: 2, deep: 6.6, rooms: 4, bays: 7, wide: V, open: [[13.38, 17.42]], ends: [false, false], rail: 'jali' });
  for (const q of SIDES) stairs(p, c, [q > 0 ? 15.4 : -20.2, q > 0 ? 20.2 : -15.4, -35.8, -26.2], H, [0, 2], 1);
  wing(p, c, { x: -20.2, z: A, t: 1 }, long, { floors: 2, deep: 7, rooms: 3, wide: V, back: 1, rail: 'jali' });
  wing(p, c, { x: 20.2, z: B, t: 3 }, long, { floors: 2, deep: 7, rooms: 3, wide: V, back: 1, rail: 'jali' });
  // Kites on the ends that look at the road.
  for (const [i, q] of SIDES.entries()) {
    put(k, flat, q * 23.7 - 3.1, q * 23.7 + 3.1, F + 1.15, F + 5.65, A - 0.05, A + 0.7, c.trim);
    k.sign(5.8, 4.2, [q * 23.7, F + 3.4, A + 0.7], [0, 0, 0], 0xbfe0ee, kites(i * 3 + 1), PAINT);
  }
  const at = porch(p, c, row, 15.4, 8.6, V, 3.2, { cols: 4, steps: 3.7, thick: 0.34 });
  bigDoor(k, row, 15.4, F, 3, 2.5, 0, c);
  nameBoard(k, flat, 0, at.top, at.z, 10.6, 1.1, 0x6a4a96, board(s.name, '#ffffff', '#6a4a96', '#f4c9d8'));
  // The yard: the assembly court in the H, play on one side, cycles on the other.
  campus(p, s.plot, [0, 6], { wall: 0xf9e3ea, trim: c.trim, band: c.band });
  lay(p, -2.4, 2.4, at.z - 0.2, 0, PATH);
  lay(p, -14.6, -3, -23, -14, 0xc7a47c);
  stage(p, -10, -19, 6, 3, c.band);
  cityFlag(p, -4.8, -18.6, 7.6);
  lay(p, 4, 14.6, -22, -14.4, GRASS);
  flowers(p, 4.6, 14, -14.8, [0xe8447a, 0xf7c33b, 0xfafaf7], 9);
  plant(p, 9.4, -18.6, 5.8);
  bench(p, 5.8, -18.6, 'z', c.band);
  // Throwball: a court with a net; and the kho-kho lane with its two poles.
  const y = p.yard, tx = -20, tz = -7.4;
  lay(p, tx - 6.4, tx + 6.4, tz - 5, tz + 5, 0xc26a4a);
  court(p, tx, tz, 11.4, 8.4);
  lay(p, tx - 0.04, tx + 0.04, tz - 4.2, tz + 4.2, 0xf7f3e6, 0.15);
  for (const q of SIDES) { y.box(0.1, 2.9, 0.1, DARK, [tx, 1.1, tz + q * 4.5], undefined, 0); post(p, tx, tz + q * 4.5, 0.16, 2.5); }
  netOf(p, tx, tz, 4.5);
  const kx = -8.6, kz = -7.4;
  lay(p, kx - 2.6, kx + 2.6, kz - 5, kz + 5, SAND);
  court(p, kx, kz, 4.6, 9.2);
  for (let i = 0; i < 6; i++) lay(p, kx - 2.3, kx + 2.3, kz - 2.9 + i * 1.16 - 0.03, kz - 2.9 + i * 1.16 + 0.03, 0xf7f3e6, 0.15);
  for (const q of SIDES) { y.bar([kx, -0.3, kz + q * 4.1], [kx, 1.25, kz + q * 4.1], 0.07, 0xe58a26, 8); post(p, kx, kz + q * 4.1, 0.16, 1.2); }
  // Two rows of cycles under a roof.
  lay(p, 7, 26.4, -11.4, -2.4, 0xb9b2a4);
  shed(p, 8, 26, -10.6, -7.6, 2.5, c.band);
  cycles(p, 8.8, 25.2, -9.1, y.fine ? 17 : 12);
  cycles(p, 13, 25.2, -5, y.fine ? 10 : 7);
  y.box(0.1, 2.4, 0.1, DARK, [10, 1, -5.4], undefined, 0).box(2.2, 0.5, 0.08, c.band, [10, 1.95, -5.36], undefined, 0).sign(2.1, 0.44, [10, 1.95, -5.31], [0, 0, 0], 0x6a4a96, board('Cycles', '#ffffff', '#6a4a96'));
  solar(k, 0, H + 0.28, -33.6, 16, 2);
};

// ---- 7. Kurnool Jubilee College: silver and deep blue, where students also live ----

const jubileeCollege: Builder = (p, s) => {
  const k = p.house, c: Look = { wall: 0xe9edf1, trim: 0xffffff, band: 0x2a4f94, post: SILVER, rail: 0x2a4f94, door: 0x183262 }, home: Look = { ...c, wall: 0xd3dbe6 }, V = 2.4;
  const z = -31.4, M = 6, D = 6.8;
  // The long front, with the way in through the middle, and a leg down the left side.
  const g = hall(p, c, [-M, M, z - D, z + V + 1], 3, [0, 0, 3, 0], { h: F + 3 * ST + 1 });
  wing(p, c, { x: -43.4, z, t: 0 }, 43.4 - M, { floors: 2, deep: D, wide: V, rooms: 4, back: 1, ends: [true, false], rail: 'pipe' });
  const H = wing(p, c, { x: M, z, t: 0 }, 27.4 - M, { floors: 2, deep: D, wide: V, rooms: 2, back: 1, ends: [false, false], rail: 'pipe' });
  stairs(p, c, [27.4, 34.4, z - D, z + V + 0.3], H, [0, 2]);
  hall(p, c, [34.4, 43.4, z - D, z + V + 0.3], 2, [0, 2, 2, 0]);
  const from = z + V + 0.3;
  wing(p, c, { x: 36.6, z: from, t: 3 }, -7 - from, { floors: 2, deep: 6.8, wide: V, rooms: 3, back: 1, ends: [false, true], rail: 'pipe' });
  // Glass in the middle, and the silver arch over the steps.
  const face: Side = { x: 0, z: z + V + 1, t: 0 };
  put(k, face, -4.9, 4.9, F + 3.3, g - 0.6, 0, 0.1, 'pane');
  for (let i = 0; i <= 6; i++) put(k, face, -4.9 + i * 1.633 - 0.06, -4.9 + i * 1.633 + 0.06, F + 3.3, g - 0.6, 0, 0.26, SILVER);
  for (const y of [F + 5.1, F + 6.9, F + 8.7]) put(k, face, -4.9, 4.9, y, y + 0.14, 0, 0.2, c.band);
  bigDoor(k, face, 0, F, 3.6, 2.7, 0, c);
  for (const u of [-4, 4]) win(k, face, u, F + 1, 1.7, 1.5, c, false);
  const at = porch(p, c, face, 0, 9.6, 0, 3.6, { cols: 4, round: 0.24, top: F + 3, steps: 7 }), az = face.z + 4.4, R = 8.2;
  nameBoard(k, face, 0, at.top, at.front, 10.4, 1.15, 0x24468a, board(s.name, '#ffffff', '#24468a', '#c9d1da'));
  const lift = 3.2, m = k.fine ? 22 : 16;
  for (const [r, thick, tint] of [[R, 0.42, SILVER], [R - 0.46, 0.05, 'ice']] as const) k.add(new THREE.TorusGeometry(r, thick, tint === 'ice' ? 4 : 6, m, Math.PI), tint, [0, lift, az + (tint === 'ice' ? 0.12 : 0)]);
  for (const q of SIDES) {
    k.drum(0.42, lift - p.deep, SILVER, [q * R, (lift + p.deep) / 2, az], 'y', undefined, 9).box(1.5, 1 - p.deep, 1.5, c.band, [q * R, (1 + p.deep) / 2, az], undefined, 0);
    post(p, q * R, az, 1.5, 9);
  }
  k.box(3.4, 1.5, 0.3, c.band, [0, lift + R + 0.55, az], undefined, 0).sign(3.1, 1.25, [0, lift + R + 0.55, az + 0.15], [0, 0, 0], 0x24468a, board('Jubilee', '#ffffff', '#24468a'));
  // The library: a round reading room.
  const lx = -31, lz = -15, r = 7.4, h = 8.4;
  k.drum(r + 0.26, F + 1 - p.deep, c.band, [lx, (F + 1 + p.deep) / 2, lz], 'y', undefined, 26).drum(r - 0.25, h - F - 1, 'pane', [lx, (h + F + 1) / 2, lz], 'y', undefined, 26).drum(r + 0.06, 0.7, c.wall, [lx, F + 4.1, lz], 'y', undefined, 26).drum(r + 0.4, 0.5, c.trim, [lx, h + 0.2, lz], 'y', undefined, 26).drum(1.6, 1.7, SILVER, [lx, h + 1.3, lz], 'y', r + 0.2, 26).drum(1.6, 0.9, 'pane', [lx, h + 2.6, lz], 'y', undefined, 18).drum(0.2, 0.7, c.band, [lx, h + 3.4, lz], 'y', 1.95, 18);
  const fins = k.fine ? 18 : 14;
  for (let i = 0; i < fins; i++) {
    const a = (i / fins) * Math.PI * 2;
    k.box(0.3, h - F - 1, 0.5, c.trim, [lx + Math.sin(a) * (r - 0.05), (h + F + 1) / 2, lz + Math.cos(a) * (r - 0.05)], [0, a, 0], 0);
  }
  drumSolid(p, lx, lz, r + 0.2, h);
  const lib: Side = { x: lx, z: lz + r, t: 0 };
  put(k, lib, -1.8, 1.8, p.deep, F + 3, -1, 0.7, c.band);
  put(k, lib, -1.2, 1.2, F, F + 2.4, 0.6, 0.78, 'pane');
  put(k, lib, -2.3, 2.3, F + 3, F + 3.2, -1, 1.9, c.trim);
  sign(k, lib, 0, F + 3.62, 0.76, 3.4, 0.62, 0x24468a, board('Library', '#ffffff', '#24468a'));
  put(k, lib, -1.8, 1.8, F + 3.2, F + 4, 0.4, 0.75, c.band);
  solid(p, lib, -1.8, 1.8, -1, 0.7, F + 3);
  // The hostel behind: four floors, a balcony along each.
  const hr = [-39, 14, -52.6, -45.6] as [number, number, number, number], tall = hall(p, home, hr, 4, [0, 1, 7, 1], { size: [1.6, 1.35] }), [hs, hw] = walls(hr)[0];
  for (let f = 0; f < 4; f++) {
    const y = F + f * ST;
    for (let i = 0; i < 8; i++) {
      door(k, hs, (hw * (i + 0.28)) / 8, y, home, 0.95);
      win(k, hs, (hw * (i + 0.68)) / 8, y + 1, 1.6, 1.4, home, false);
    }
    if (f) put(k, hs, 0, hw, y - 0.16, y, 0, 1.6, c.trim);
    railing(k, hs, 0, hw, y, 1.5, 'wall', { ...home, rail: f % 2 ? c.band : 0x7f97bd });
  }
  put(k, hs, 0, hw, p.deep, F, 0, 1.6, STONE);
  for (let i = 0; i <= 8; i++) put(k, hs, Math.min(hw - 0.3, Math.max(0, (hw * i) / 8 - 0.15)), Math.min(hw, Math.max(0.3, (hw * i) / 8 + 0.15)), F, tall, 1.42, 1.66, SILVER);
  put(k, hs, 0, hw, tall, tall + 0.2, 0.28, 1.8, c.trim);
  solid(p, hs, 0, hw, 0, 1.6, tall);
  stairs(p, home, [14, 19, -52.6, -44.6], tall - 1, [0, 1, 2], 3);
  // The round lawn, with the drive round it.
  campus(p, s.plot, [0, 8], { wall: c.wall, trim: c.trim, band: c.band });
  const cx = 0, cz = -13.4;
  lay(p, -4, 4, -4.4, 0, PATH);
  lay(p, -4, 4, at.z - 0.4, -21.4, PATH);
  round(p, cx, cz, 10, PATH);
  round(p, cx, cz, 6.4, GRASS, 0.16);
  for (let i = 0; i < 16; i++) p.yard.add(new THREE.IcosahedronGeometry(0.45, 0).scale(1, 0.75, 1), i % 2 ? 0x4a8038 : 0xf3f1ea, [cx + Math.sin((i / 16) * 6.283) * 5.7, 0.35, cz + Math.cos((i / 16) * 6.283) * 5.7]);
  // A silver ball over water in the middle; the flag stands beside the drive.
  p.yard.drum(2.1, 0.9, WHITE, [cx, 0.2, cz], 'y', undefined, 24).drum(1.85, 0.06, 0x4f9fc0, [cx, 0.66, cz], 'y', undefined, 24).drum(0.28, 1.1, c.band, [cx, 0.9, cz], 'y', 0.5, 12).ball([1.7, 1.7, 1.7], SILVER, [cx, 2.2, cz], undefined, 18);
  drumSolid(p, cx, cz, 2.1, 1.2);
  cityFlag(p, -12.6, -5, 9);
  for (const q of SIDES) { lamp(p, q * 10.6, cz); lamp(p, q * 5, -3); }
  lay(p, 13, 32, -25.4, -4, GRASS);
  for (const [a, b] of [[17, -8], [27, -19], [-19.4, -7.4], [-17, -22]] as const) plant(p, a, b, 6.2);
  for (const a of [17, 28]) bench(p, a, -14);
  // A volleyball court for the students who live here.
  lay(p, 22, 42.4, -53, -42.4, 0xb5613f);
  court(p, 32.2, -47.7, 16, 8);
  for (const q of SIDES) { p.yard.box(0.1, 2.9, 0.1, DARK, [32.2, 1.1, -47.7 + q * 4.4], undefined, 0); post(p, 32.2, -47.7 + q * 4.4, 0.16, 2.5); }
  netOf(p, 32.2, -47.7, 4.4);
  solar(k, -24, H + 0.28, z - 4.6, 26, 2);
};

// ---- 8. Kurnool Men's College: brick and cream, an E with a sports hall ----

/** A basket on its post, looking along x: `way` 1 or -1. */
function basket(p: CivicPlan, x: number, z: number, way: 1 | -1): void {
  const k = p.yard;
  k.box(0.2, 3.6, 0.2, DARK, [x - way * 1.1, 1.4, z], undefined, 0).bar([x - way * 1.1, 2.9, z], [x - way * 0.05, 3.2, z], 0.07, DARK, 6).box(0.07, 1.05, 1.8, 0xf4f4f0, [x, 3.35, z], undefined, 0).box(0.03, 0.45, 0.6, 0xd1492e, [x + way * 0.05, 3.2, z], undefined, 0).box(0.03, 0.33, 0.48, 0xf4f4f0, [x + way * 0.065, 3.2, z], undefined, 0);
  k.add(new THREE.TorusGeometry(0.24, 0.025, 4, 12).rotateX(Math.PI / 2), 0xe0682a, [x + way * 0.34, 3.0, z]).drum(0.23, 0.4, 0xe9e9e4, [x + way * 0.34, 2.78, z], 'y', 0.14, 8);
  post(p, x - way * 1.1, z, 0.3, 3.4);
}

const mensCollege: Builder = (p, s) => {
  const k = p.house, c: Look = { wall: 0xbf6a4e, trim: 0xf3e6c8, band: 0x86402f, post: 0xf3e6c8, rail: 0xf3e6c8, door: 0x4f2a1e }, V = 2.4, D = 7;
  const z = -45.6, y = p.yard;
  // The back of the E, its short leg on the left as you come in, and the way in at the middle.
  wing(p, c, { x: -32, z, t: 0 }, 26, { floors: 2, deep: D, wide: V, rooms: 3, back: 1, ends: [false, false], rail: 'pipe' });
  const H = wing(p, c, { x: 6, z, t: 0 }, 35, { floors: 2, deep: D, wide: V, rooms: 4, back: 1, ends: [false, true], rail: 'pipe' });
  hall(p, c, [-41, -32, z - D, z + V + 0.3], 2, [0, 0, 3, 0]);
  stairs(p, c, [-41.2, -36, z - 5.6, z + 0.2], H, [3]);
  const from = z + V + 0.3;
  wing(p, c, { x: -34.4, z: -21, t: 1 }, -21 - from, { floors: 2, deep: 6.6, wide: V, rooms: 3, back: 1, ends: [true, false], rail: 'pipe' });
  const mid = hall(p, c, [-6, 6, z - D, -27], 2, [0, 4, 2, 4], { h: H + 1 }), face: Side = { x: 0, z: -27, t: 0 };
  // Brick piers with cream between them, and the name over the porch.
  for (const u of [-5.6, -2.2, 2.2, 5.6]) put(k, face, u - 0.4, u + 0.4, p.deep, mid + 1.6, 0, 0.4, c.band);
  put(k, face, -5.2, 5.2, mid + 1, mid + 2.1, -0.3, 0.2, c.wall);
  put(k, face, -6.2, 6.2, mid + 2.1, mid + 2.32, -0.4, 0.5, c.trim);
  for (const u of [-3.9, 0, 3.9]) win(k, face, u, F + ST + 1, u ? 2 : 3, 1.9, c, false);
  for (const u of [-3.9, 3.9]) win(k, face, u, F + 1, 1.8, 1.6, c, false);
  const at = porch(p, c, face, 0, 11.7, 0, 4.2, { cols: 4, steps: 7, thick: 0.5 });
  bigDoor(k, face, 0, F, 3.2, 2.6, 0, c);
  nameBoard(k, face, 0, at.top, at.front, 11.4, 1.2, 0x86402f, board(s.name, '#f8ecd0', '#86402f', '#f3e6c8'));
  clock(k, 0, mid + 0.35, -26.9, 0.62, c.trim);
  // The sports hall: brick walls, glass high up, and a curved roof on steel ribs.
  const r = [19, 41, -39.6, -19] as [number, number, number, number], wide = r[1] - r[0], cx = (r[0] + r[1]) / 2, h = 6.6, rise = 3.4, n = k.fine ? 16 : 10;
  hall(p, c, r, 1, [0, 0, 0, 0], { roof: false, h });
  const arc = (over: number, up: number): THREE.Shape => {
    const q = new THREE.Shape(), a = wide / 2 + over;
    q.moveTo(-a, h);
    q.lineTo(a, h);
    for (let i = 0; i <= n; i++) q.lineTo(a * Math.cos((i / n) * Math.PI), h + up * 0.25 + (rise + up * 0.75) * Math.sin((i / n) * Math.PI) ** 0.8);
    q.closePath();
    return q;
  };
  const vault = (over: number, up: number, z0: number, z1: number, tint: number): void => place(k, flat, new THREE.ExtrudeGeometry(arc(over, up), { depth: z1 - z0, bevelEnabled: false }).translate(cx, 0, z0), tint);
  vault(0.3, 0.2, r[2] - 0.2, r[3] + 0.2, 0xaeb8c2);
  for (let i = 0; i <= 5; i++) { const at = r[2] - 0.35 + (i * (r[3] - r[2] + 0.36)) / 5; vault(0.42, 0.38, at, at + 0.34, i === 0 || i === 5 ? c.trim : 0x8d98a4); }
  for (const [side, long] of [walls(r)[1], walls(r)[3]]) for (let i = 0; i < 5; i++) {
    const u = (long * (i + 0.5)) / 5;
    win(k, side, u, 4.3, 2.9, 1.5, c, false);
    put(k, side, u - long / 10 - 0.25, u - long / 10 + 0.25, p.deep, h, 0, 0.4, c.band);
  }
  const gym: Side = { x: cx, z: r[3], t: 0 };
  for (const u of [-10.7, -5.4, 5.4, 10.7]) put(k, gym, u - 0.3, u + 0.3, p.deep, h, 0, 0.35, c.band);
  for (const u of [-8, 8]) win(k, gym, u, 3.4, 3.2, 2.2, c, false);
  // Doors at the yard's own height: balls and mats go in here.
  put(k, gym, -2.6, 2.6, p.deep, F + 3, -0.05, 0.12, c.trim);
  for (const u of [-1.2, 1.2]) { put(k, gym, u - 1.12, u + 1.12, p.deep, F + 2.7, 0, 0.18, c.door); put(k, gym, u - 0.6, u + 0.6, F + 1.4, F + 2.3, 0, 0.22, 'pane'); }
  put(k, gym, -3.2, 3.2, F + 3.05, F + 3.25, 0, 1.6, c.trim);
  put(k, gym, -3.4, 3.4, F + 4.1, F + 5.2, 0, 0.2, c.band);
  sign(k, gym, 0, F + 4.65, 0.2, 6.6, 0.9, 0x86402f, board('Sports hall', '#f8ecd0', '#86402f'));
  k.drum(1.05, 0.14, 0xe0682a, [cx, h + 2.1, r[3] + 0.42], 'z', undefined, 22);
  strokes(k, { x: cx, z: r[3] + 0.5, t: 0 }, [[-1.05, h + 2.1, 1.05, h + 2.1], [0, h + 1.05, 0, h + 3.15], [-0.74, h + 1.36, -0.5, h + 2.1], [-0.5, h + 2.1, -0.74, h + 2.84], [0.74, h + 1.36, 0.5, h + 2.1], [0.5, h + 2.1, 0.74, h + 2.84]], 0, 0.07, DARK);
  // The yard.
  campus(p, s.plot, [0, 8], { wall: c.wall, trim: c.trim, band: c.band });
  lay(p, -3.6, 3.6, -22.6, 0, PATH);
  const bx = -23, bz = -10.4;
  lay(p, bx - 15.4, bx + 15.4, bz - 8.4, bz + 8.4, 0x3f7d6a);
  lay(p, bx - 13, bx + 13, bz - 6.6, bz + 6.6, 0xb5613f, 0.14);
  court(p, bx, bz, 26, 13.2, 0xf7f3e6, 0.2);
  lay(p, bx - 0.05, bx + 0.05, bz - 6.6, bz + 6.6, 0xf7f3e6, 0.2);
  round(p, bx, bz, 1.8, 0xf7f3e6, 0.2, 1.7);
  for (const q of SIDES) {
    lay(p, q > 0 ? bx + 7.4 : bx - 13, q > 0 ? bx + 13 : bx - 7.4, bz - 2.4, bz + 2.4, 0x3f7d6a, 0.17);
    court(p, bx + q * 10.2, bz, 5.6, 4.8, 0xf7f3e6, 0.21);
    basket(p, bx + q * 12, bz, q > 0 ? -1 : 1);
    lamp(p, q * 5, -4);
    lamp(p, q * 5, -16);
  }
  lay(p, 9.4, 40, -9.4, -2, 0xa8a296);
  shed(p, 10, 39.4, -8.4, -5, 2.6, 0x9fa9b3);
  motorbikes(p, 11.4, 38, -6.8, 10);
  y.sign(4, 0.5, [15, 2.78, -4.7], [0, 0, 0], 0x86402f, board('Two wheelers', '#f8ecd0', '#86402f')).box(4.2, 0.62, 0.08, c.band, [15, 2.78, -4.76], undefined, 0);
  // The assembly court between the legs of the E.
  stage(p, -18, -38.4, 7, 3.4, c.trim);
  cityFlag(p, 11.6, -20, 9);
  for (const [a, b] of [[-26, -27], [-13, -27], [12, -31], [36, -13.6]] as const) plant(p, a, b, 6.4);
  bench(p, 11.6, -26);
  solar(k, 22, H + 0.28, z - 4.6, 24, 2);
};

// ---- 9. Kurnool Women's College: violet and cream, round a courtyard ----

const womensCollege: Builder = (p, s) => {
  const k = p.house, c: Look = { wall: 0xf5e8cb, trim: 0xfffaf0, band: 0x6b3c98, post: 0xfffaf0, rail: 0x6b3c98, door: 0x43206a }, V = 2.3, H = F + 2 * ST;
  const A = -14, x0 = -33.4, x1 = 13, mid = (x0 + x1) / 2, G = 4;
  // The front: rooms behind a veranda, closed with stone screens, and an arch in the middle that goes through.
  for (const [a, b] of [[x0, mid - G], [mid + G, x1]] as const) {
    const w: Side = { x: a, z: A - V, t: 0 }, long = b - a, bays = 4, one = long / bays;
    wing(p, c, w, long, { floors: 2, deep: 6.2, wide: V, rooms: 2, back: 1, ends: [a === x0, b === x1], rail: 'wall' });
    for (let i = 0; i < bays; i++) for (const f of [0, 1]) {
      const y = F + f * ST, u = i * one, e = V - 0.2;
      // Each second bay is closed up to the beam, the others stay open over the low wall.
      if ((i + f) % 2) continue;
      put(k, w, u + 0.18, u + one - 0.18, y + 2.72, y + 2.86, e - 0.07, e + 0.07, c.band);
      jali(k, w, u + 0.2, u + one - 0.2, y + 1.05, y + 2.76, e, 0x8a5fb0, 0.56);
    }
  }
  const face: Side = { x: mid, z: A, t: 0 }, back = A - V - 6.2;
  for (const q of SIDES) {
    const a = q > 0 ? mid + 2.4 : mid - G, b = q > 0 ? mid + G : mid - 2.4;
    block(p, a, b, back, A + 0.6, H + 2 + p.rise);
    put(k, flat, a, b, p.deep, H + 1.2, back, A + 0.6, c.band);
  }
  arcade(k, face, -G - 0.02, G + 0.02, 1, F + 1, H + 1.2, 3.2, 0.5, 0.72, c.band, F + 2.6);
  put(k, face, -2.42, 2.42, F + 5.1, H + 1.2, -V - 6.2, 0.55, c.band);
  put(k, flat, mid - 2.4, mid + 2.4, p.deep, F, back, A + 0.6, STONE);
  bigDoor(k, { x: mid, z: back + 3, t: 0 }, 0, F, 4.4, 4.2, 0, c);
  put(k, flat, mid - 2.4, mid + 2.4, F, F + 5.1, back + 2.6, back + 3, c.wall);
  solid(p, flat, mid - 2.4, mid + 2.4, back + 2.6, A + 0.6, F + 5);
  roof(p, c, [mid - G, mid + G, back, A + 0.6], H + 1.2, 0.5);
  nameBoard(k, face, 0, H - 0.75, 1.0, 11.4, 1.15, 0x43206a, board(s.name, '#ffffff', '#43206a', '#d9b8f0'));
  flight(p, face, 0, 4.6, 0.6);
  // The other three sides look into the courtyard.
  const B = -38.4;
  wing(p, c, { x: x0 + 8.8, z: B, t: 0 }, x1 - x0 - 17.6, { floors: 2, deep: 6.6, wide: V, rooms: 3, back: 1, ends: [false, false], rail: 'bars' });
  wing(p, c, { x: x0 + 6.5, z: back, t: 1 }, back - (B + V), { floors: 2, deep: 6.5, wide: V, rooms: 2, back: 1, ends: [false, false], rail: 'bars' });
  wing(p, c, { x: x1 - 6.5, z: B + V, t: 3 }, back - (B + V), { floors: 2, deep: 6.5, wide: V, rooms: 2, back: 1, ends: [false, false], rail: 'bars' });
  for (const q of SIDES) {
    hall(p, c, [q > 0 ? x1 - 8.8 : x0, q > 0 ? x1 : x0 + 8.8, B - 6.6, B + V + 0.2], 2, [0, 0, 3, 0]);
    stairs(p, c, [q > 0 ? x1 - 5 : x0 - 0.2, q > 0 ? x1 + 0.2 : x0 + 5, B - 5, B + 0.6], H, [q > 0 ? 1 : 3]);
  }
  lay(p, x0 + 9, x1 - 9, B + V + 0.4, back - 0.2, GRASS);
  round(p, mid, -29.3, 3, PATH, 0.15);
  plant(p, mid, -29.3, 7);
  // The curved stair tower at the corner, with a window that climbs round it.
  const tx = x1 + 0.6, tz = A - 1.6, R = 3.6, top = H + 3.6;
  k.drum(R, top - p.deep, c.wall, [tx, (top + p.deep) / 2, tz], 'y', undefined, 30).drum(R + 0.05, F + 1 - p.deep, c.band, [tx, (F + 1 + p.deep) / 2, tz], 'y', undefined, 30).drum(R + 0.45, 0.3, c.trim, [tx, top + 0.12, tz], 'y', undefined, 30).drum(0.25, 1.7, c.band, [tx, top + 1.1, tz], 'y', R + 0.1, 30).ball([0.5, 0.5, 0.5], 'gold', [tx, top + 2.1, tz], undefined, 10);
  const panes = 11;
  for (let i = 0; i < panes; i++) {
    const a = -0.95 + (i * 3.1) / panes, y = F + 1.7 + i * 0.66, sx = Math.sin(a), cz = Math.cos(a);
    k.box(1.02, 1.6, 0.12, c.trim, [tx + sx * (R - 0.03), y + 0.7, tz + cz * (R - 0.03)], [0, a, 0], 0).box(0.8, 1.38, 0.12, 'pane', [tx + sx * (R + 0.02), y + 0.7, tz + cz * (R + 0.02)], [0, a, 0], 0);
  }
  drumSolid(p, tx, tz, R, top);
  // The open-air theatre: rows of seats in half rings, a round stage, and a wall behind it.
  const ox = 25.4, oz = -31, seats = 5;
  for (let i = 0; i < seats; i++) {
    const r0 = 3.9 + i * 0.95, h = 0.42 * (i + 1), a0 = 0, m = p.yard.fine ? 14 : 9, q = new THREE.Shape();
    q.absarc(0, 0, r0 + 0.95, a0, Math.PI, false);
    q.absarc(0, 0, r0, Math.PI, a0, true);
    q.closePath();
    // Lying down, open towards the back of the plot, where the stage is.
    p.yard.add(new THREE.ExtrudeGeometry(q, { depth: h + 0.6, bevelEnabled: false, curveSegments: m }).rotateX(Math.PI / 2).translate(0, h, 0), i % 2 ? 0x9a74bd : CREAM, [ox, 0, oz]);
  }
  const ring = (r0: number, h: number): void => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) pts.push([ox + Math.cos((i / 12) * Math.PI) * r0, oz + Math.sin((i / 12) * Math.PI) * r0]);
    p.solids.push({ pts, h });
  };
  ring(3.9, 0.5);
  ring(8.65, 2.1);
  for (const q of SIDES) p.solids.push({ pts: [[ox + q * 3.9, oz], [ox + q * 8.65, oz]], h: 2.1 });
  p.yard.box(9, 1.1, 5, STONE, [ox, 0.05, oz - 6.6], undefined, 0).box(9.2, 0.1, 5.2, c.band, [ox, 0.64, oz - 6.6], undefined, 0).box(9, 3.8, 0.35, c.wall, [ox, 2.4, oz - 9], undefined, 0).box(9.4, 0.2, 0.8, c.trim, [ox, 4.4, oz - 9], undefined, 0);
  arcade(p.yard, { x: ox, z: oz - 8.82, t: 0 }, -4.4, 4.4, 3, 0.7, 4.1, 0.7, 0, 0.12, c.band, 2.3);
  block(p, ox - 4.5, ox + 4.5, oz - 9.2, oz - 4.1, 0.7);
  p.solids.push({ pts: [[ox - 4.5, oz - 9], [ox + 4.5, oz - 9]], h: 4.3 });
  // The garden in front.
  campus(p, s.plot, [mid, 7], { wall: c.wall, trim: c.trim, band: c.band });
  lay(p, mid - 2.6, mid + 2.6, A + 1.6, 0, PATH);
  for (const [a, b] of [[-32.4, mid - 4], [mid + 4, 8.6]] as const) {
    lay(p, a, b, -11, -3, GRASS);
    hedge(p, a, b, -3, -2.4, 0.6);
    flowers(p, a + 0.6, b - 0.6, -10.6, [0x9a5fc4, 0xf7c33b, 0xe8447a], 11);
    bench(p, a + 5, -6.4, 'x', c.band);
    bench(p, b - 5, -6.4, 'x', c.band);
    plant(p, (a + b) / 2, -6.6, 5.6);
  }
  lay(p, 14, 33, -20.6, -3, PATH);
  round(p, ox, -10.6, 4.4, GRASS, 0.15);
  cityFlag(p, ox, -10.6, 8);
  for (const q of SIDES) { bench(p, ox + q * 6, -10.6, 'z', c.band); lamp(p, mid + q * 3.6, -4); }
  solar(k, mid, H + 0.28, B - 4.4, 18, 2);
};

export const SCHOOLS = { highSchool, juniorCollege, degreeCollege, examHall, nursingCollege, girlsSchool, jubileeCollege, mensCollege, womensCollege } satisfies Record<string, Builder>;
