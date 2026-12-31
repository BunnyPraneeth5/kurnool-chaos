// Three styles of police station. The plot starts at the road edge (z 0) and goes back along -z; the front looks along +z.
import * as THREE from 'three';
import { Kit, text } from './kit';

const both = (f: (s: 1 | -1) => void): void => { f(1); f(-1); };
const GLASS = 0x34505f, WHITE = 0xf4f1ea, BLUE = 0x1f4694, RED = 0xb92b30, STONE = 0x8d857a, IRON = 0x3c4149, PAVE = 0xb7afa1, FLAT = Math.PI / 2;
export interface Colours { wall: number; trim: number; band: number }
const board = (name: string, back = '#1b3f8f') => text(name.toUpperCase(), '#ffffff', { back, edge: '#ffffff', round: 0.08, fill: 0.62 });

/** A window with a frame, a sunshade and bars. */
function windowAt(k: Kit, x: number, y: number, z: number, w = 1.3, h = 1.2, o: { trim?: number; bars?: boolean; turn?: 0 | 1 | -1; shade?: boolean } = {}): void {
  const t = o.turn ?? 0, at = (a: number, b: number, out: number): [number, number, number] => (t === 0 ? [x + a, y + b, z + out] : [x + t * out, y + b, z + a]), size = (a: number, b: number, c: number): [number, number, number] => (t === 0 ? [a, b, c] : [c, b, a]), put = (a: number, b: number, c: number, tint: number, p: [number, number, number]): void => { k.box(...size(a, b, c), tint, p, undefined, 0); };
  put(w + 0.16, h + 0.16, 0.08, o.trim ?? WHITE, at(0, 0, 0.02));
  put(w, h, 0.05, GLASS, at(0, 0, 0.06));
  put(0.05, h, 0.03, o.trim ?? WHITE, at(0, 0, 0.09));
  if (o.bars) for (let i = -2; i <= 2; i++) put(0.025, h, 0.025, IRON, at((i * w) / 5.4, 0, 0.12));
  if (o.shade !== false) put(w + 0.5, 0.09, 0.55, o.trim ?? WHITE, at(0, h / 2 + 0.2, 0.26));
}
/** Compound wall with piers and an iron railing along the front, plain at the sides. `gate` is [middle, width]. */
function wall(k: Kit, w: number, d: number, gate: [number, number], c: Colours): void {
  const run = (a: [number, number], b: [number, number], rail: boolean): void => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), across = a[1] === b[1], n = Math.max(1, Math.round(long / 2.6)), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, high = rail ? 0.75 : 1.5;
    if (long < 0.3) return;
    k.box(across ? long : 0.18, high, across ? 0.18 : long, c.wall, [mx, high / 2, mz], undefined, 0).box(across ? long : 0.24, 0.08, across ? 0.24 : long, c.trim, [mx, high, mz], undefined, 0);
    for (let i = 0; i <= n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n; k.box(0.32, 1.62, 0.32, c.band, [x, 0.81, z], undefined, 0).box(0.42, 0.1, 0.42, WHITE, [x, 1.66, z], undefined, 0); }
    if (rail) { k.box(long, 0.05, 0.05, IRON, [mx, 1.42, mz], undefined, 0); for (let x = a[0] + 0.2; x < b[0]; x += 0.24) k.box(0.03, 0.7, 0.03, IRON, [x, 1.12, mz], undefined, 0); }
  };
  const x = w / 2 - 0.2, z = -0.3, back = -d + 0.2, g0 = gate[0] - gate[1] / 2, g1 = gate[0] + gate[1] / 2;
  run([-x, z], [g0, z], true); run([g1, z], [x, z], true); run([-x, back], [-x, z], false); run([x, back], [x, z], false); run([-x, back], [x, back], false);
  // The gate stands open, folded back into the yard.
  both((s) => { const gx = gate[0] + (s * gate[1]) / 2; k.box(0.45, 2.3, 0.45, c.band, [gx, 1.15, z], undefined, 0.03).box(0.6, 0.12, 0.6, WHITE, [gx, 2.36, z], undefined, 0.03).ball([0.3, 0.3, 0.3], WHITE, [gx, 2.56, z], undefined, 10); for (let i = 0; i < 7; i++) k.box(0.04, 1.6, 0.04, IRON, [gx - s * 0.12, 0.95, z - 0.35 - i * 0.26], undefined, 0); for (const y of [0.25, 1.1, 1.72]) k.box(0.05, 0.05, 1.7, IRON, [gx - s * 0.12, y, z - 1.13], undefined, 0); });
}
function mast(k: Kit, x: number, y: number, z: number, h: number): void {
  both((s) => k.bar([x + s * 0.28, y, z + 0.16], [x, y + h, z], 0.025, 0xb23a34, 5));
  k.bar([x, y, z - 0.32], [x, y + h, z], 0.025, 0xb23a34, 5);
  for (let i = 1; i < 6; i++) { const r = 0.28 * (1 - i / 6), a = y + (h * i) / 6; k.bar([x - r, a, z + r * 0.55], [x + r, a, z + r * 0.55], 0.014, i % 2 ? 0xf0efe9 : 0xb23a34, 4).bar([x + r, a, z + r * 0.55], [x, a, z - r * 1.1], 0.014, 0xf0efe9, 4).bar([x, a, z - r * 1.1], [x - r, a, z + r * 0.55], 0.014, 0xf0efe9, 4); }
  k.round('red', 0.07, 0.12, [x, y + h + 0.05, z], 'y').drum(0.34, 0.06, 0xe9e9e4, [x + 0.12, y + h * 0.62, z + 0.12], 'z', 0.3);
}
function tank(k: Kit, x: number, y: number, z: number): void { k.drum(0.55, 0.95, 0x1d1f24, [x, y + 0.75, z], 'y', undefined, 14).drum(0.3, 0.14, 0x1d1f24, [x, y + 1.28, z], 'y', 0.52, 14).box(1.2, 0.28, 1.2, STONE, [x, y + 0.14, z], undefined, 0); }
function flag(k: Kit, x: number, z: number, h = 7): void {
  k.box(0.9, 0.22, 0.9, WHITE, [x, 0.11, z], undefined, 0.02).box(0.6, 0.22, 0.6, BLUE, [x, 0.33, z], undefined, 0.02).bar([x, 0.3, z], [x, h, z], 0.04, 0xe5e6e8, 8).ball([0.15, 0.15, 0.15], 0xd9ac3c, [x, h + 0.05, z], undefined, 8);
  for (let i = 0; i < 6; i++) { const a = Math.sin(i * 1.1) * 0.09; k.box(0.285, 0.5, 0.02, RED, [x + 0.18 + i * 0.27, h - 0.35, z + a], [0, -Math.cos(i * 1.1) * 0.3, 0], 0).box(0.285, 0.5, 0.02, BLUE, [x + 0.18 + i * 0.27, h - 0.85, z + a], [0, -Math.cos(i * 1.1) * 0.3, 0], 0); }
}
function tree(k: Kit, x: number, z: number, h = 5.5): void {
  k.bar([x, 0, z], [x + 0.15, h * 0.55, z], 0.17, 0x6b4a32, 7).bar([x + 0.1, h * 0.4, z], [x + 0.9, h * 0.65, z + 0.2], 0.08, 0x6b4a32, 6).bar([x + 0.1, h * 0.42, z], [x - 0.7, h * 0.66, z - 0.2], 0.08, 0x6b4a32, 6);
  for (const [a, b, c, r, t] of [[0, 0.78, 0, 2.6, 0x4f8a3c], [0.95, 0.7, 0.3, 1.9, 0x5c9a45], [-0.9, 0.69, -0.2, 2.0, 0x437a35], [0.1, 0.72, 0.85, 1.8, 0x5f9c48], [0.2, 0.95, -0.2, 1.7, 0x66a64e]] as const) k.ball([r, r * 0.72, r], t, [x + a, h * b, z + c], undefined, 11);
}
function pot(k: Kit, x: number, z: number, bloom = 0x5c9a45): void { k.drum(0.19, 0.3, 0xa7552f, [x, 0.15, z], 'y', 0.13, 10).ball([0.5, 0.5, 0.5], 0x4f8a3c, [x, 0.5, z], undefined, 9).ball([0.24, 0.2, 0.24], bloom, [x + 0.08, 0.7, z + 0.06], undefined, 7); }
/** The guard's box at the gate, with red and blue stripes. */
function sentry(k: Kit, x: number, z: number): void {
  k.box(1.15, 0.12, 1.15, STONE, [x, 0.06, z], undefined, 0).box(1.05, 2.1, 0.07, WHITE, [x, 1.15, z - 0.49], undefined, 0);
  both((s) => { k.box(0.07, 2.1, 1.05, WHITE, [x + s * 0.49, 1.15, z], undefined, 0); for (let i = 0; i < 4; i++) k.box(0.08, 0.14, 1.06, i % 2 ? BLUE : RED, [x + s * 0.495, 0.45 + i * 0.32, z], undefined, 0); });
  k.box(1.4, 0.1, 1.4, BLUE, [x, 2.26, z], undefined, 0.03).box(1.0, 0.1, 1.0, BLUE, [x, 2.35, z], undefined, 0.03);
}

/** Style 1, the big town station: two floors, a stair tower, a wide porch, a yard with a wall. */
export function townStation(name: string, short: string, c: Colours = { wall: 0xf0dcb0, trim: 0xf7f2e4, band: 0xa8433a }, plot: [number, number] = [22, 18]): THREE.Group {
  const k = new Kit(true), [w, d] = plot, bw = w - 3.4, bd = 8, bz = -d + 1.1 + bd / 2, front = bz + bd / 2, H = 7.2, bx = 0.4;
  k.box(w, 0.06, d, PAVE, [0, 0.03, -d / 2], undefined, 0);
  k.box(bw, H, bd, c.wall, [bx, H / 2, bz], undefined, 0).box(bw + 0.14, 0.9, bd + 0.14, c.band, [bx, 0.45, bz], undefined, 0).box(bw + 0.5, 0.28, bd + 0.5, c.trim, [bx, 3.6, bz], undefined, 0).box(bw + 0.36, 0.7, bd + 0.36, c.trim, [bx, H + 0.2, bz], undefined, 0).box(bw - 0.3, 0.2, bd - 0.3, STONE, [bx, H + 0.5, bz], undefined, 0);
  k.box(bw + 0.4, 0.14, bd + 0.4, BLUE, [bx, H - 0.02, bz], undefined, 0).box(bw + 0.4, 0.07, bd + 0.4, RED, [bx, H - 0.14, bz], undefined, 0);
  // Tower on the road corner, with its own words and a clock.
  const tx = bx - bw / 2 + 1.7, tz = front - 0.9, TH = 10.4;
  k.box(3.6, TH, 3.6, c.band, [tx, TH / 2, tz], undefined, 0).box(4.0, 0.3, 4.0, c.trim, [tx, TH + 0.1, tz], undefined, 0).box(3.1, 0.5, 3.1, c.wall, [tx, TH + 0.45, tz], undefined, 0).box(1.2, 5.6, 0.08, c.trim, [tx - 0.95, 4.6, tz + 1.82], undefined, 0).box(0.9, 5.3, 0.06, GLASS, [tx - 0.95, 4.6, tz + 1.86], undefined, 0);
  for (let i = 0; i < 6; i++) k.box(0.95, 0.06, 0.05, c.trim, [tx - 0.95, 2.4 + i * 0.88, tz + 1.9], undefined, 0);
  k.drum(0.85, 0.1, c.trim, [tx, 9.0, tz + 1.83], 'z', undefined, 24).drum(0.72, 0.05, 0xfdfcf7, [tx, 9.0, tz + 1.88], 'z', undefined, 24).box(0.06, 0.5, 0.03, IRON, [tx + 0.1, 9.18, tz + 1.92], [0, 0, -0.5], 0).box(0.05, 0.36, 0.03, IRON, [tx - 0.14, 9.06, tz + 1.92], [0, 0, 1.1], 0);
  k.sign(0.86, 5.0, [tx + 0.75, 4.75, tz + 1.815], [0, 0, 0], (g, a, b) => { g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${a * 0.92}px "Arial Black", Arial`; [...'POLICE'].forEach((s, i) => g.fillText(s, a / 2, (b / 6) * (i + 0.53))); });
  mast(k, tx, TH + 0.7, tz, 4.2);
  // Porch with four pillars and the name.
  const px = bx + 1.6, pw = 6.6;
  k.box(pw, 0.45, 3.0, c.trim, [px, 3.55, front + 1.4], undefined, 0.03).box(pw - 0.4, 0.3, 2.9, STONE, [px, 0.15, front + 1.35], undefined, 0).box(pw + 0.5, 0.15, 3.6, STONE, [px, 0.075, front + 1.5], undefined, 0);
  for (const s of [-1, -0.36, 0.36, 1]) k.box(0.42, 3.1, 0.42, WHITE, [px + (s * (pw - 0.7)) / 2, 1.8, front + 2.55], undefined, 0.03).box(0.5, 0.7, 0.5, c.band, [px + (s * (pw - 0.7)) / 2, 0.6, front + 2.55], undefined, 0.03);
  k.box(pw + 0.5, 1.2, 0.14, BLUE, [px, 4.3, front + 2.8], undefined, 0.03).sign(pw + 0.4, 1.12, [px, 4.3, front + 2.875], [0, 0, 0], board(name));
  k.box(2.0, 2.4, 0.1, 0x5a3a26, [px, 1.5, front + 0.04], undefined, 0).box(1.7, 2.2, 0.06, GLASS, [px, 1.45, front + 0.08], undefined, 0).lamp('red', 0.35, 0.2, 0.2, [px + 0.3, 5.02, front + 2.75]).lamp('blue', 0.35, 0.2, 0.2, [px - 0.3, 5.02, front + 2.75]);
  // Upstairs: a long balcony; windows with shades and bars.
  const from = tx + 2.6, to = bx + bw / 2 - 0.9, n = Math.max(3, Math.round((to - from) / 2.7));
  for (let i = 0; i <= n; i++) { const x = from + 0.4 + ((to - from - 0.4) * i) / n; windowAt(k, x, 5.55, front, 1.25, 1.45, { trim: c.trim }); if (Math.abs(x - px) > pw / 2 + 0.6) windowAt(k, x, 2.05, front, 1.25, 1.2, { trim: c.trim, bars: true }); }
  k.box(to - from + 1.6, 0.14, 1.2, c.trim, [(from + to) / 2, 3.8, front + 0.6], undefined, 0);
  for (const y of [4.1, 4.4, 4.7]) k.box(to - from + 1.5, 0.04, 0.04, IRON, [(from + to) / 2, y, front + 1.14], undefined, 0);
  for (let x = from - 0.7; x <= to + 0.75; x += 0.8) k.box(0.05, 0.95, 0.05, IRON, [x, 4.3, front + 1.14], undefined, 0);
  both((s) => { for (const y of [2.05, 5.55]) for (const q of [-1.9, 0.6]) windowAt(k, bx + (s * bw) / 2, y, bz + q, 1.2, 1.2, { trim: c.trim, bars: y < 3, turn: s }); });
  tank(k, bx + bw / 2 - 1.6, H + 0.55, bz - 1.8); tank(k, bx + bw / 2 - 3.1, H + 0.55, bz - 1.8);
  // Yard.
  const gate: [number, number] = [w / 2 - 4.6, 5.4];
  wall(k, w, d, gate, c); sentry(k, gate[0] - gate[1] / 2 - 1.1, -1.35); flag(k, -w / 2 + 7.2, -2.6, 6.6);
  k.sign(1.9, 0.5, [-w / 2 + 3.4, 0.46, -0.1], [0, 0, 0], text(short.toUpperCase(), '#ffffff', { back: '#1b3f8f', fill: 0.72 }));
  for (const x of [-w / 2 + 4.6, -w / 2 + 5.6, -w / 2 + 6.6]) pot(k, x, -1.1, 0xe24a5a);
  const g = k.done('Big town station');
  g.userData.park = [[w / 2 - 2.6, -5.0, 0], [w / 2 - 5.2, -5.0, 0]];
  return g;
}

/** Style 2, the old bungalow: one floor, a red tiled roof, a deep veranda with round pillars and a garden. */
export function bungalowStation(name: string, short: string, c: Colours = { wall: 0xeec56c, trim: 0xfaf5e6, band: 0x8f3a2c }, plot: [number, number] = [17, 15], garden = true): THREE.Group {
  const k = new Kit(true), [w, d] = plot, bw = w - 3, bd = Math.min(7.2, d - 6.6), bz = -d + 0.9 + bd / 2, front = bz + bd / 2, B = 0.55, H = 3.5, TILE = 0xb5492c, V = 2.4;
  k.box(w, 0.05, d, garden ? 0x93a565 : 0xc3b38f, [0, 0.025, -d / 2], undefined, 0).box(2.6, 0.07, -front, PAVE, [0, 0.04, front / 2], undefined, 0);
  k.box(bw + 0.5, B, bd + V + 0.5, STONE, [0, B / 2, bz + V / 2], undefined, 0).box(bw, H, bd, c.wall, [0, B + H / 2, bz], undefined, 0).box(bw + 0.08, 0.55, bd + 0.08, c.band, [0, B + 0.27, bz], undefined, 0).box(bw + 0.1, 0.18, bd + 0.1, c.trim, [0, B + H - 0.1, bz], undefined, 0);
  // Hipped roof with rows of tiles.
  const hip = (cx: number, cz: number, y: number, a: number, b: number, top: number, high: number): void => {
    const rows = 9;
    for (let i = 0; i < rows; i++) { const t = i / rows, q = (i + 1) / rows, wa = a * (1 - t) + top * t, da = b * (1 - t) + 0.12 * t, wb = a * (1 - q) + top * q, db = b * (1 - q) + 0.12 * q, y0 = y + high * t, y1 = y + high * q + 0.05, g = new THREE.BufferGeometry(), A = [[-wa / 2, y0, da / 2], [wa / 2, y0, da / 2], [wa / 2, y0, -da / 2], [-wa / 2, y0, -da / 2]], C = [[-wb / 2, y1, db / 2], [wb / 2, y1, db / 2], [wb / 2, y1, -db / 2], [-wb / 2, y1, -db / 2]], pos: number[] = [];
      for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, lift = (p: number[]): number[] => [p[0], p[1] + 0.06, p[2]]; pos.push(...A[e], ...A[f], ...lift(A[f]), ...A[e], ...lift(A[f]), ...lift(A[e]), ...lift(A[e]), ...lift(A[f]), ...C[f], ...lift(A[e]), ...C[f], ...C[e]); }
      if (i === 0) pos.push(...A[0], ...A[2], ...A[1], ...A[0], ...A[3], ...A[2]);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); k.add(g, i % 2 ? TILE : 0xa84026, [cx, 0, cz]); }
    k.box(top + 0.3, 0.16, 0.26, 0x8f3320, [cx, y + high + 0.08, cz], undefined, 0.04);
  };
  hip(0, bz, B + H, bw + 1.5, bd + 1.5, bw - bd + 1, 2.3);
  // Veranda: a lower sloping roof on round white pillars.
  const vz = front + V - 0.25, roof = new THREE.BoxGeometry(bw + 1.0, 0.12, V + 0.9);
  k.add(roof, TILE, [0, B + 3.02, front + V / 2 + 0.12], [0.24, 0, 0]);
  for (let i = 0; i < 4; i++) k.box(bw + 1.02, 0.05, 0.1, 0x8f3320, [0, B + 3.32 - i * 0.2, front + 0.3 + i * 0.8], [0.24, 0, 0], 0);
  const cols = Math.round(bw / 2.6);
  for (let i = 0; i <= cols; i++) { const x = -bw / 2 + 0.25 + ((bw - 0.5) * i) / cols; if (Math.abs(x) < 0.7) continue; k.drum(0.15, 2.2, WHITE, [x, B + 1.35, vz], 'y', 0.18, 14).box(0.46, 0.24, 0.46, WHITE, [x, B + 0.12, vz], undefined, 0.02).box(0.42, 0.14, 0.42, WHITE, [x, B + 2.48, vz], undefined, 0.02); }
  k.box(bw + 0.2, 0.2, 0.24, c.trim, [0, B + 2.62, vz], undefined, 0);
  // Steps, doors, barred windows, the name on a little gable.
  for (let i = 0; i < 3; i++) k.box(2.6 + (2 - i) * 0.3, 0.18, 0.35, i % 2 ? 0x9c9487 : STONE, [0, 0.09 + i * 0.18, front + V + 1.0 - i * 0.33], undefined, 0);
  k.box(1.7, 2.35, 0.08, c.trim, [0, B + 1.17, front + 0.02], undefined, 0).box(1.4, 2.2, 0.06, 0x2e6b52, [0, B + 1.1, front + 0.06], undefined, 0).box(0.04, 2.2, 0.03, c.trim, [0, B + 1.1, front + 0.1], undefined, 0);
  for (const q of [0.27, 0.41]) both((s) => windowAt(k, s * bw * q, B + 1.65, front, 1.05, 1.3, { trim: c.trim, bars: true, shade: false }));
  both((s) => { windowAt(k, (s * bw) / 2, B + 1.75, bz, 1.2, 1.3, { trim: c.trim, bars: true, turn: s }); });
  const sw = Math.min(7.2, bw - 3);
  k.box(sw, 1.15, 0.16, BLUE, [0, B + 3.25, front + V + 0.35], undefined, 0.03).sign(sw - 0.06, 1.08, [0, B + 3.25, front + V + 0.436], [0, 0, 0], board(name)).lamp('red', 0.3, 0.18, 0.18, [0.25, B + 3.93, front + V + 0.35]).lamp('blue', 0.3, 0.18, 0.18, [-0.25, B + 3.93, front + V + 0.35]);
  mast(k, bw / 2 - 1.6, B + H + 0.6, bz - 1.6, 5.2);
  wall(k, w, d, [0, 4.2], { ...c, band: c.band }); flag(k, w / 2 - 2.0, -2.0, 6.2);
  tree(k, -w / 2 + 1.9, -2.1, 5.8);
  for (const x of [-2.9, 2.9]) pot(k, x, front + V + 1.0, 0xf0a52e);
  k.box(1.8, 0.08, 0.45, 0x7a5032, [w / 2 - 4.5, 0.5, -1.4], undefined, 0).box(0.1, 0.46, 0.4, STONE, [w / 2 - 5.2, 0.23, -1.4], undefined, 0).box(0.1, 0.46, 0.4, STONE, [w / 2 - 3.8, 0.23, -1.4], undefined, 0);
  k.sign(1.7, 0.45, [w / 2 - 3.6, 0.46, -0.1], [0, 0, 0], text(short.toUpperCase(), '#ffffff', { back: '#1b3f8f', fill: 0.72 }));
  const g = k.done('Old bungalow');
  g.userData.park = [];
  return g;
}

/** Style 3, for tight lanes: narrow, two floors on pillars with parking under, and a cabin on the roof. */
export function laneStation(name: string, short: string, c: Colours = { wall: 0xf3f4f3, trim: 0xd9dee4, band: 0x2a5bb0 }, kind: 'town' | 'traffic' | 'women' = 'town', plot: [number, number] = [11, 15]): THREE.Group {
  const k = new Kit(true), [w, d] = plot, bw = w - 1.0, bd = d - 4.6, bz = -d + 0.5 + bd / 2, front = bz + bd / 2, G = 3.2, F = 3.3, H = G + F * 1.0 + F;
  k.box(w, 0.06, d, PAVE, [0, 0.03, -d / 2], undefined, 0);
  // Ground floor: open for the vehicles at one side, the office at the other.
  const ox = -bw / 2 + 2.6;
  k.box(5.2, G, bd - 0.4, c.wall, [ox, G / 2, bz - 0.2], undefined, 0).box(5.26, 0.7, bd - 0.34, c.band, [ox, 0.35, bz - 0.2], undefined, 0).box(bw - 5.2, G, 0.2, c.trim, [bw / 2 - (bw - 5.2) / 2, G / 2, bz - bd / 2 + 0.1], undefined, 0);
  for (const z of [front - 0.3, bz - 0.6]) k.box(0.42, G, 0.42, WHITE, [bw / 2 - 0.25, G / 2, z], undefined, 0).box(0.46, 0.9, 0.46, 0xf2b920, [bw / 2 - 0.25, 0.5, z], undefined, 0).box(0.47, 0.25, 0.47, IRON, [bw / 2 - 0.25, 0.5, z], undefined, 0);
  // Two upper floors that reach out over the front.
  k.box(bw, F * 2, bd + 0.9, c.wall, [0, G + F, bz + 0.45], undefined, 0);
  const f = front + 0.9;
  for (const y of [G + 0.1, G + F, H]) k.box(bw + 0.24, 0.24, bd + 1.14, y === H ? c.trim : c.band, [0, y, bz + 0.45], undefined, 0);
  k.box(bw + 0.1, 0.75, 0.14, c.wall, [0, H + 0.45, f - 0.07], undefined, 0);
  both((s) => k.box(0.14, 0.75, bd + 0.9, c.wall, [s * (bw / 2 - 0.02), H + 0.45, bz + 0.45], undefined, 0));
  // Ribbon windows with upright fins; a glass stair corner.
  const gx = -bw / 2 + 1.25;
  k.box(2.1, F * 2 - 0.3, 0.12, c.trim, [gx, G + F + 0.05, f + 0.03], undefined, 0).box(1.85, F * 2 - 0.55, 0.08, 0x4b7f93, [gx, G + F + 0.05, f + 0.08], undefined, 0);
  for (let i = 1; i < 6; i++) k.box(1.9, 0.07, 0.06, c.trim, [gx, G + 0.25 + i * 1.02, f + 0.13], undefined, 0);
  k.box(0.07, F * 2 - 0.55, 0.06, c.trim, [gx, G + F, f + 0.13], undefined, 0);
  const wx = gx + 1.4 + (bw - 3.3) / 2, ww = bw - 3.3;
  for (const y of [G + F / 2 + 0.12, G + F * 1.5 + 0.12]) { k.box(ww, 1.5, 0.1, c.trim, [wx, y, f + 0.02], undefined, 0).box(ww - 0.2, 1.3, 0.06, GLASS, [wx, y, f + 0.06], undefined, 0).box(ww + 0.2, 0.1, 0.6, c.trim, [wx, y + 0.85, f + 0.3], undefined, 0); for (let i = 0; i <= 6; i++) k.box(0.08, 1.5, 0.3, i % 2 ? c.band : WHITE, [wx - ww / 2 + (ww * i) / 6, y, f + 0.18], undefined, 0); }
  both((s) => { for (const y of [G + F / 2 + 0.1, G + F * 1.5 + 0.1]) for (const q of [-0.28, 0.12]) windowAt(k, (s * bw) / 2, y, bz + q * bd, 1.3, 1.2, { trim: c.trim, turn: s }); });
  // Door, name board over it, a tall lit sign on the edge that can be seen along the lane.
  k.box(1.7, 2.3, 0.1, c.trim, [ox - 0.6, 1.2, front - 0.38], undefined, 0).box(1.4, 2.15, 0.08, GLASS, [ox - 0.6, 1.12, front - 0.33], undefined, 0).box(2.6, 0.16, 1.5, STONE, [ox - 0.6, 0.1, front + 0.1], undefined, 0); windowAt(k, ox + 1.5, 1.75, front - 0.4, 1.3, 1.1, { trim: c.trim, bars: true, shade: false });
  k.box(bw - 0.1, 0.95, 0.2, BLUE, [0, G + 0.02, f + 0.16], undefined, 0.03).sign(bw - 0.2, 0.86, [0, G + 0.02, f + 0.266], [0, 0, 0], board(name));
  k.box(0.22, 4.4, 1.0, BLUE, [bw / 2 + 0.13, G + F + 0.35, f + 0.55], undefined, 0.04); 
  const tall = (g: CanvasRenderingContext2D, a: number, b: number): void => { g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${a * 0.84}px "Arial Black", Arial`; [...'POLICE'].forEach((s, i) => g.fillText(s, a / 2, (b / 6) * (i + 0.53))); };
  k.sign(0.8, 4.2, [bw / 2 + 0.245, G + F + 0.35, f + 0.55], [0, FLAT, 0], tall).sign(0.8, 4.2, [bw / 2 + 0.015, G + F + 0.35, f + 0.55], [0, -FLAT, 0], tall).lamp('red', 0.2, 0.2, 0.3, [bw / 2 + 0.13, G + F + 2.68, f + 0.75]).lamp('blue', 0.2, 0.2, 0.3, [bw / 2 + 0.13, G + F + 2.68, f + 0.35]);
  // On the roof.
  if (kind === 'traffic') {
    // A round glass cabin that watches the crossing, and a signal.
    const x = -1.4, z = f - 2.4;
    k.drum(1.75, 0.9, 0xf2b920, [x, H + 0.55, z], 'y', undefined, 20).drum(1.72, 0.22, IRON, [x, H + 0.55, z], 'y', 1.78, 20).drum(1.72, 1.35, 0x4b7f93, [x, H + 1.67, z], 'y', 1.62, 20).drum(2.15, 0.2, WHITE, [x, H + 2.45, z], 'y', 1.95, 20).drum(1.2, 0.3, c.band, [x, H + 2.68, z], 'y', 2.0, 20);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.bar([x + Math.sin(a) * 1.66, H + 1.0, z + Math.cos(a) * 1.66], [x + Math.sin(a) * 1.76, H + 2.36, z + Math.cos(a) * 1.76], 0.045, WHITE, 5); }
    mast(k, x, H + 2.8, z, 2.6);
    k.bar([bw / 2 - 0.9, H + 0.2, f - 0.7], [bw / 2 - 0.9, H + 2.9, f - 0.7], 0.06, IRON).box(0.5, 1.4, 0.35, 0x1b1d22, [bw / 2 - 0.9, H + 2.5, f - 0.6], undefined, 0.05).round('red', 0.16, 0.05, [bw / 2 - 0.9, H + 2.95, f - 0.41]).round('amber', 0.16, 0.05, [bw / 2 - 0.9, H + 2.5, f - 0.41]).drum(0.16, 0.05, 0x2faf5a, [bw / 2 - 0.9, H + 2.05, f - 0.41], 'z');
    for (let i = 0; i < 12; i++) k.box(bw / 12, 0.24, 0.04, i % 2 ? 0x1b1d22 : 0xf2b920, [-bw / 2 + (bw / 12) * (i + 0.5), H + 0.72, f + 0.02], undefined, 0);
  } else {
    k.box(3.2, 2.3, 3.2, c.wall, [-bw / 2 + 1.9, H + 1.2, bz - bd / 2 + 2.2], undefined, 0).box(3.6, 0.18, 3.6, c.band, [-bw / 2 + 1.9, H + 2.4, bz - bd / 2 + 2.2], undefined, 0); mast(k, -bw / 2 + 1.9, H + 2.5, bz - bd / 2 + 2.2, 3.6); tank(k, bw / 2 - 1.4, H + 0.1, bz - bd / 2 + 1.7);
    if (kind === 'women') {
      // Flowers over the edge, a shade on the terrace, a help number.
      for (let i = 0; i < 9; i++) k.ball([1.0, 0.5, 0.5], 0x4f8a3c, [-bw / 2 + 0.6 + i * ((bw - 1.2) / 8), H + 0.85, f - 0.05], undefined, 8).ball([0.4, 0.3, 0.3], i % 2 ? 0xe2558c : 0xf39ab8, [-bw / 2 + 0.75 + i * ((bw - 1.4) / 8), H + 0.98, f + 0.12], undefined, 7);
      both((s) => { for (const z of [f - 1.0, f - 3.6]) k.bar([1.8 + s * 2.2, H, z], [1.8 + s * 2.2, H + 2.3, z], 0.05, IRON, 6); }); k.box(5.0, 0.1, 3.2, c.band, [1.8, H + 2.35, f - 2.3], undefined, 0.02);
    }
  }
  both((s) => pot(k, s * (w / 2 - 0.5), -0.6, kind === 'women' ? 0xe2558c : 0xf0a52e));
  if (kind === 'women') k.sign(2.3, 0.55, [bw / 2 - 2.4, 2.2, bz - bd / 2 + 0.215], [0, 0, 0], text('HELP 24 HOURS', '#ffffff', { back: '#b03a72', fill: 0.62 }));
  k.sign(1.3, 0.38, [ox + 1.5, 0.95, front - 0.39], [0, 0, 0], text(short.toUpperCase(), '#ffffff', { back: '#1b3f8f', fill: 0.7 }));
  const g = k.done('Narrow lane station');
  g.userData.park = [[bw / 2 - 2.35, front - 2.6, 0]];
  return g;
}
