// Smooth bodies for the vehicle samples: a skin over cross-sections, bands that follow it, and soft limbs.
// Same directions as the police kit: +z front, y up, +x the vehicle's left, wheels on y 0.
import * as THREE from 'three';
import { tube } from '../../../src/people/shapes';
import { Kit, type V } from '../police/kit';

export const both = (f: (s: 1 | -1) => void): void => { f(1); f(-1); };
export const FLAT = Math.PI / 2;
export const STEEL = 0xb9c0c8, CHAR = 0x2a2d33, RUBBER = 0x1a1b1f, GLASS = 0x1d2f3c, CREAM = 0xf3ead2;
type Line = (z: number) => number;
type Wide = (z: number, y: number) => number;

/** A line through points [z, value], its corners rounded over `soft` metres. */
export function line(pts: readonly (readonly [number, number])[], soft = 0.08): Line {
  const at = (z: number): number => {
    if (z <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const [a, u] = pts[i - 1], [b, v] = pts[i]; return u + ((v - u) * (z - a)) / (b - a); }
    return pts[pts.length - 1][1];
  };
  return (z) => { let s = 0; for (let i = -4; i <= 4; i++) s += at(z + (i / 4) * soft); return s / 9; };
}
/** How far a rounded end comes in at z. */
export const nose = (z: number, z0: number, z1: number, r0: number, r1 = r0): number => {
  const one = (d: number, r: number): number => (d >= r || r <= 0 ? 0 : r * (1 - Math.sqrt(Math.max(0, 1 - (1 - Math.max(0, d) / r) ** 2))));
  return one(z - z0, r0) + one(z1 - z, r1);
};
export interface Arch { z: number; y: number; r: number }
export const over = (base: Line | number, arches: readonly Arch[]): Line => (z) => {
  let y = typeof base === 'number' ? base : base(z);
  for (const a of arches) if (Math.abs(z - a.z) < a.r) y = Math.max(y, a.y + Math.sqrt(a.r ** 2 - (z - a.z) ** 2));
  return y;
};
function columns(z0: number, z1: number, arches: readonly Arch[], fine: number): number[] {
  const out = new Set<number>(), n = Math.max(8, Math.round((z1 - z0) / fine)), end = Math.min(0.4, (z1 - z0) / 3);
  for (let i = 0; i <= n; i++) out.add(z0 + ((z1 - z0) * i) / n);
  for (let i = 0; i < 7; i++) { const d = end * (1 - Math.cos((i / 6) * FLAT)); out.add(z0 + d); out.add(z1 - d); }
  for (const a of arches) for (let i = 0; i <= 18; i++) { const z = a.z - a.r * Math.cos((i / 18) * Math.PI); if (z > z0 && z < z1) out.add(z); }
  return [...out].sort((a, b) => a - b).filter((z, i, all) => !i || z - all[i - 1] > 0.0005);
}
const mesh = (pos: number[], idx: number[]): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };

export interface Skin { z0: number; z1: number; low: Line; top: Line; wide: Wide; round?: number; crown?: number; arches?: Arch[]; fine?: number; /** colour of the hollow over the wheels */ under?: number }
/** A closed skin from side to side over the top, with flat ends. */
export function shell(k: Kit, o: Skin, tint: number): void {
  const zs = columns(o.z0, o.z1, o.arches ?? [], o.fine ?? 0.12), pos: number[] = [], idx: number[] = [], SIDE = 7, TURN = 6, TOP = 3;
  let m = 0;
  const cut = (z: number): [number, number][] => {
    const lo = o.low(z), hi = Math.max(lo + 0.002, o.top(z)), r = Math.min(o.round ?? 0.1, (hi - lo) * 0.7, o.wide(z, hi) * 0.8), p: [number, number][] = [];
    for (let i = 0; i <= SIDE; i++) { const y = lo + ((hi - r - lo) * i) / SIDE; p.push([o.wide(z, y), y]); }
    const x = p[SIDE][0];
    for (let i = 1; i <= TURN; i++) { const a = (i / TURN) * FLAT; p.push([x - r + r * Math.cos(a), hi - r + r * Math.sin(a)]); }
    for (let i = 1; i <= TOP; i++) { const t = i / TOP; p.push([(x - r) * (1 - t), hi + (o.crown ?? 0.02) * (1 - (1 - t) ** 2)]); }
    return [...p, ...p.slice(0, -1).reverse().map(([a, b]) => [-a, b] as [number, number])];
  };
  const cuts = zs.map(cut);
  m = cuts[0].length;
  cuts.forEach((c, i) => c.forEach(([x, y]) => pos.push(x, y, zs[i])));
  for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
  k.add(mesh(pos, idx), tint);
  for (const [i, out] of [[0, -1], [zs.length - 1, 1]] as const) {
    const p: number[] = [], q: number[] = [];
    cuts[i].forEach(([x, y]) => p.push(x, y, zs[i]));
    for (let j = 0; j < (m - 1) / 2; j++) { const a = j, b = j + 1, c = m - 1 - j, d = m - 2 - j; if (out > 0) q.push(a, b, c, b, d, c); else q.push(a, c, b, b, c, d); }
    k.add(mesh(p, q), tint);
  }
  // The underside, and the hollow over each wheel.
  const p: number[] = [], q: number[] = [];
  both((s) => zs.forEach((z, i) => { const y = o.low(z), x = o.wide(z, y), b = p.length / 3; p.push(s * x, y, z, s * Math.max(0, x - 0.42), y, z); if (i) q.push(...(s > 0 ? [b - 2, b, b - 1, b, b + 1, b - 1] : [b - 2, b - 1, b, b, b - 1, b + 1])); }));
  k.add(mesh(p, q), o.under ?? 0x17181c);
}
/** A band lying on a skin, all along both sides, and across the ends if asked. */
export function band(k: Kit, o: { z0: number; z1: number; wide: Wide; arches?: Arch[]; fine?: number }, y0: Line | number, y1: Line | number, tint: number, out = 0.01, ends: 'both' | 'front' | 'back' | 'none' = 'none', sides: 1 | -1 | 0 = 0): void {
  const zs = columns(o.z0, o.z1, o.arches ?? [], o.fine ?? 0.12), lo: Line = typeof y0 === 'number' ? () => y0 : y0, hi: Line = typeof y1 === 'number' ? () => y1 : y1, N = 4, mid = (o.z0 + o.z1) / 2, half = (o.z1 - o.z0) / 2;
  const far = (z: number): number => (z > mid ? (ends === 'both' || ends === 'front' ? 1 : 0) : ends === 'both' || ends === 'back' ? 1 : 0) * out * ((z - mid) / half) ** 5;
  for (const s of [1, -1] as const) {
    if (sides && sides !== s) continue;
    const pos: number[] = [], idx: number[] = [];
    zs.forEach((z, i) => { for (let j = 0; j <= N; j++) { const a = lo(z), y = a + ((Math.max(a, hi(z)) - a) * j) / N; pos.push(s * (o.wide(z, y) + out), y, z + far(z)); } if (i) for (let j = 0; j < N; j++) { const a = (i - 1) * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; if (s > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); } });
    k.add(mesh(pos, idx), tint);
  }
  for (const [z, f, on] of [[o.z1, 1, ends === 'both' || ends === 'front'], [o.z0, -1, ends === 'both' || ends === 'back']] as const) {
    if (!on) continue;
    const pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= N; j++) { const y = lo(z) + ((hi(z) - lo(z)) * j) / N, x = o.wide(z, y) + out; pos.push(x, y, z + f * out, -x, y, z + f * out); if (j) { const a = (j - 1) * 2, b = a + 1, c = a + 2, d = a + 3; if (f > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); } }
    k.add(mesh(pos, idx), tint);
  }
}
/** A soft round limb through points [x, y, z, width, depth?]. */
export function limb(k: Kit, pts: readonly [number, number, number, number, number?][], tint: number, seg = 10, steps = 10, side: V = [1, 0, 0]): void {
  const g = tube(pts, tint, { seg, steps, side: [...side] });
  for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  k.add(g, tint);
}
/** A two-wheeler's wheel: fat round tyre, thin wires or wide alloy arms. */
export function ring(k: Kit, z: number, r: number, o: { fat?: number; arms?: number; wires?: number; rim?: number; disc?: boolean; x?: number } = {}): void {
  const f = o.fat ?? 0.055, rim = o.rim ?? STEEL, x = o.x ?? 0, ri = r - f * 1.9;
  k.add(new THREE.TorusGeometry(r - f, f, 9, 32).rotateY(FLAT), RUBBER, [x, r, z]).add(new THREE.TorusGeometry(ri, f * 0.3, 6, 28).rotateY(FLAT).scale(3.2, 1, 1), rim, [x, r, z]).drum(f * 0.85, f * 2.6, rim, [x, r, z], 'x', undefined, 12);
  for (let i = 0; i < (o.arms ?? 0); i++) { const a = (i / o.arms!) * Math.PI * 2 + 0.3; k.box(f * 0.8, ri - f * 0.4, f * 0.75, rim, [x, r + Math.cos(a) * ri * 0.5, z + Math.sin(a) * ri * 0.5], [a, 0, 0], 0.012); }
  for (let i = 0; i < (o.wires ?? 0); i++) { const a = (i / o.wires!) * Math.PI * 2; k.bar([x + (i % 2 ? f : -f) * 0.9, r + Math.sin(a) * f * 0.8, z + Math.cos(a) * f * 0.8], [x, r + Math.sin(a) * ri, z + Math.cos(a) * ri], 0.0045, rim, 4); }
  if (o.disc) k.drum(ri * 0.52, 0.01, 0xd4d9de, [x + f * 1.35, r, z], 'x', undefined, 20);
}
/** A mudguard over a wheel, from one angle to another (0 is forward, a quarter turn is up). */
export function guard(k: Kit, z: number, r: number, from: number, to: number, wide: number, tint: number, gap = 0.03, x = 0): void {
  const pts: [number, number, number, number, number][] = [];
  for (let i = 0; i <= 8; i++) { const a = from + ((to - from) * i) / 8; pts.push([x, r + Math.sin(a) * (r + gap), z + Math.cos(a) * (r + gap), wide, 0.026]); }
  limb(k, pts, tint, 10, 14);
}
