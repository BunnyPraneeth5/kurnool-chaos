import * as THREE from 'three';
import type { Draw, Kit, Neon, Tint } from '../../police/kit';

// Smooth, light bodies for the city's vehicles (A.15f): a skin over cross-sections, painted patch by
// patch, so windows, posts and stripes are the skin itself and nothing lies on top of it. The looks
// come from the pictures Bunny chose (docs/design/vehicles). +z front, y up, +x the vehicle's left.

export const both = (f: (s: 1 | -1) => void): void => { f(1); f(-1); };
export const FLAT = Math.PI / 2;
export const STEEL = 0xb9c0c8, CHAR = 0x2a2d33, RUBBER = 0x1a1b1f, GLASS = 0x1d2f3c, DARK = 0x141518, MIRROR = 0x9db4bf;

export type Line = (z: number) => number;
export type Wide = (z: number, y: number) => number;
/** A colour, or one that changes along the body. */
export type Along = Tint | ((z: number) => Tint);
export interface Arch { z: number; y: number; r: number }

/** A line through points [z, value], its corners rounded over `soft` metres. */
export function line(pts: readonly (readonly [number, number])[], soft = 0.08): Line {
  const at = (z: number): number => {
    if (z <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) {
      const [a, u] = pts[i - 1], [b, v] = pts[i];
      return u + ((v - u) * (z - a)) / (b - a);
    }
    return pts[pts.length - 1][1];
  };
  return (z) => {
    let s = 0;
    for (let i = -4; i <= 4; i++) s += at(z + (i / 4) * soft);
    return s / 9;
  };
}

/** How far a rounded end comes in at z. */
export function nose(z: number, z0: number, z1: number, r0: number, r1 = r0): number {
  const one = (d: number, r: number): number => (d >= r || r <= 0 ? 0 : r * (1 - Math.sqrt(Math.max(0, 1 - (1 - Math.max(0, d) / r) ** 2))));
  return one(z - z0, r0) + one(z1 - z, r1);
}

/** The lower edge, lifted over the wheels. */
export const over = (base: number, arches: readonly Arch[]): Line => (z) => {
  let y = base;
  for (const a of arches) if (Math.abs(z - a.z) < a.r) y = Math.max(y, a.y + Math.sqrt(a.r ** 2 - (z - a.z) ** 2));
  return y;
};

export interface Skin {
  z0: number;
  z1: number;
  low: Line;
  top: Line;
  /** half the width at (z, y) */
  wide: Wide;
  /** the side from the lower edge up: each colour reaches to its height, the last to the roof's edge */
  side: readonly (readonly [number, Along])[];
  corner: Along;
  over: Along;
  round?: number;
  crown?: number;
  arches?: readonly Arch[];
  /** m between cuts, and cuts that must be there (where a colour changes) */
  step?: number;
  cuts?: readonly number[];
  /** rounded ends get more cuts */
  soft?: number;
}

/** A closed skin from side to side over the top, with flat ends. */
export function shell(k: Kit, o: Skin): void {
  const TURN = k.fine ? 3 : 2, zs = cutsOf(o, k.fine), rows = o.side.length;
  const section = (z: number): [number, number][] => {
    const lo = o.low(z), hi = Math.max(lo + 0.002, o.top(z)), r = Math.min(o.round ?? 0.1, (hi - lo) * 0.7, o.wide(z, hi) * 0.8), p: [number, number][] = [[o.wide(z, lo), lo]];
    o.side.forEach(([y], i) => {
      const h = i === rows - 1 ? hi - r : THREE.MathUtils.clamp(y, lo, hi - r);
      p.push([o.wide(z, h), h]);
    });
    const x = p[rows][0];
    for (let i = 1; i <= TURN; i++) p.push([x - r + r * Math.cos((i / TURN) * FLAT), hi - r + r * Math.sin((i / TURN) * FLAT)]);
    p.push([0, hi + (o.crown ?? 0.02)]);
    return [...p, ...p.slice(0, -1).reverse().map(([a, b]) => [-a, b] as [number, number])];
  };
  const all = zs.map(section), m = all[0].length, mid = (m - 1) / 2, pos: number[] = [], idx: number[] = [];
  all.forEach((c, i) => c.forEach(([x, y]) => pos.push(x, y, zs[i])));
  for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < m - 1; j++) {
    const a = i * m + j;
    idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nor = g.attributes.normal, bins = new Map<Tint, { p: number[]; n: number[] }>();
  const colour = (j: number, z: number): Tint => {
    const q = j < mid ? j : m - 2 - j, t = q < rows ? o.side[q][1] : q < rows + TURN ? o.corner : o.over;
    return typeof t === 'function' ? t(z) : t;
  };
  const tri = (tint: Tint, at: readonly THREE.Vector3[], n: (i: number) => readonly [number, number, number]): void => {
    if (at[1].clone().sub(at[0]).cross(at[2].clone().sub(at[0])).lengthSq() < 1e-10) return;
    let b = bins.get(tint);
    if (!b) bins.set(tint, (b = { p: [], n: [] }));
    at.forEach((v, i) => { b.p.push(v.x, v.y, v.z); b.n.push(...n(i)); });
  };
  const v = (i: number): THREE.Vector3 => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  for (let q = 0; q < idx.length; q += 3) {
    const f = idx.slice(q, q + 3), cell = Math.floor(q / 6), i = Math.floor(cell / (m - 1));
    tri(colour(cell % (m - 1), (zs[i] + zs[i + 1]) / 2), f.map(v), (e) => [nor.getX(f[e]), nor.getY(f[e]), nor.getZ(f[e])]);
  }
  // The flat ends, in the same colours.
  for (const [i, out] of [[0, -1], [zs.length - 1, 1]] as const) for (let j = 0; j < mid; j++) {
    const a = v(i * m + j), b = v(i * m + j + 1), c = v(i * m + m - 1 - j), d = v(i * m + m - 2 - j), t = colour(j, zs[i]), n = (): readonly [number, number, number] => [0, 0, out];
    if (out > 0) { tri(t, [a, b, c], n); tri(t, [b, d, c], n); } else { tri(t, [a, c, b], n); tri(t, [b, c, d], n); }
  }
  // The hollow over each wheel.
  for (const s of [1, -1]) for (let i = 1; i < zs.length; i++) {
    const zm = (zs[i - 1] + zs[i]) / 2;
    if (!o.arches?.some((a) => Math.abs(zm - a.z) < a.r)) continue;
    const y0 = o.low(zs[i - 1]), y1 = o.low(zs[i]), x0 = o.wide(zs[i - 1], y0), x1 = o.wide(zs[i], y1), deep = 0.4;
    const a = new THREE.Vector3(s * x0, y0, zs[i - 1]), b = new THREE.Vector3(s * (x0 - deep), y0, zs[i - 1]), c = new THREE.Vector3(s * x1, y1, zs[i]), d = new THREE.Vector3(s * (x1 - deep), y1, zs[i]), n = (): readonly [number, number, number] => [0, -1, 0];
    if (s > 0) { tri(DARK, [a, c, b], n); tri(DARK, [b, c, d], n); } else { tri(DARK, [a, b, c], n); tri(DARK, [b, d, c], n); }
  }
  // Dark behind each wheel, so nobody looks through to the other side.
  for (const a of o.arches ?? []) { const y = Math.min(a.y + a.r, ...[-1, 0, 1].map((e) => o.top(a.z + e * (a.r + 0.03)) - 0.13)), lo = a.y * 0.8; k.box((o.wide(a.z, y) - 0.3) * 2, y - lo + 0.02, a.r * 2 + 0.06, DARK, [0, (y + lo) / 2 + 0.01, a.z], undefined, 0); }
  for (const [tint, b] of bins) k.add(flat(b.p, b.n), tint);
}

function cutsOf(o: Skin, fine: boolean): number[] {
  const { z0, z1 } = o, out: number[] = [z0, z1], must = [...(o.cuts ?? [])], step = (o.step ?? 0.4) * (fine ? 1 : 1.5), n = Math.max(2, Math.round((z1 - z0) / step)), ends = fine ? 4 : 3;
  for (const a of o.arches ?? []) for (let i = 0; i <= (fine ? 10 : 6); i++) must.push(a.z - a.r * Math.cos((i / (fine ? 10 : 6)) * Math.PI));
  if (o.soft) for (let i = 1; i <= ends; i++) { const d = o.soft * (1 - Math.cos((i / ends) * FLAT)); must.push(z0 + d, z1 - d); }
  for (const z of must) if (z > z0 + 0.004 && z < z1 - 0.004 && !out.some((q) => Math.abs(q - z) < 0.003)) out.push(z);
  // Plain cuts only where there is no other one near.
  for (let i = 1; i < n; i++) { const z = z0 + ((z1 - z0) * i) / n; if (!out.some((q) => Math.abs(q - z) < step * 0.45)) out.push(z); }
  return out.sort((a, b) => a - b);
}

function flat(p: number[], n: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  return g;
}

/** A soft round limb through points [x, y, z, width, depth?]; the width lies along `side`. */
export function limb(k: Kit, pts: readonly (readonly [number, number, number, number, number?])[], tint: Tint, seg = 8, steps = 6, side: readonly [number, number, number] = [1, 0, 0]): void {
  const S = Math.max(4, Math.round(seg * (k.fine ? 1 : 0.72))), N = Math.max(3, Math.round(steps * (k.fine ? 1 : 0.7)));
  const way = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'), size = pts.map((p) => [p[3], p[4] ?? p[3]]);
  const pos: number[] = [], idx: number[] = [], p = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), at = f * (pts.length - 1), a = Math.min(pts.length - 2, Math.floor(at)), w = at - a, wide = size[a][0] * (1 - w) + size[a + 1][0] * w, deep = size[a][1] * (1 - w) + size[a + 1][1] * w;
    way.getPoint(f, p);
    way.getTangent(f, t);
    u.set(...side).addScaledVector(t, -t.dot(u)).normalize();
    v.crossVectors(t, u);
    for (let j = 0; j < S; j++) {
      const q = (j / S) * Math.PI * 2, x = (Math.cos(q) * wide) / 2, y = (Math.sin(q) * deep) / 2;
      pos.push(p.x + u.x * x + v.x * y, p.y + u.y * x + v.y * y, p.z + u.z * x + v.z * y);
      if (i) { const a0 = (i - 1) * S + j, b0 = (i - 1) * S + ((j + 1) % S); idx.push(a0, b0, a0 + S, b0, b0 + S, a0 + S); }
    }
  }
  for (let j = 1; j < S - 1; j++) { const e = (N - 1) * S; idx.push(0, j + 1, j, e, e + j, e + j + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  k.add(g, tint);
}

/** A thin dark line up the side (a door's edge). */
export function seam(k: Kit, z: number, y0: number, y1: number, wide: Wide, tint: Tint = 0x17181b): void {
  if (!k.fine) return;
  both((s) => {
    const p: number[] = [], n: number[] = [], w = 0.007, N = 3;
    for (let i = 0; i < N; i++) {
      const a = y0 + ((y1 - y0) * i) / N, b = y0 + ((y1 - y0) * (i + 1)) / N, q = [[a, z - w * s], [b, z - w * s], [a, z + w * s], [b, z - w * s], [b, z + w * s], [a, z + w * s]];
      for (const [y, d] of q) { p.push(s * (wide(d, y) + 0.004), y, d); n.push(s, 0, 0); }
    }
    k.add(flat(p, n), tint);
  });
}

export type Rim = 'alloy' | 'dark' | 'sport' | 'steel' | 'lorry';
const RIMS: Record<Rim, { arms: number; ink: string; hub: string; wide: number }> = {
  alloy: { arms: 5, ink: '#dfe3e7', hub: '#c3c9cf', wide: 0.24 },
  dark: { arms: 6, ink: '#596069', hub: '#8b929c', wide: 0.24 },
  sport: { arms: 10, ink: '#4a4e57', hub: '#c9a44a', wide: 0.1 },
  steel: { arms: 8, ink: '#c0c6cc', hub: '#c8322c', wide: 0.17 },
  lorry: { arms: 8, ink: '#f6c52c', hub: '#c92f2a', wide: 0.17 },
};
const rimDraw = (rim: Rim): Draw => (g, w, h) => {
  const { arms, ink, hub, wide } = RIMS[rim], c = w / 2, R = w / 2;
  g.fillStyle = '#1c1d21';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#23262b';
  g.beginPath(); g.arc(c, c, R * 0.94, 0, 7); g.fill();
  g.strokeStyle = ink;
  g.lineWidth = R * 0.12;
  g.beginPath(); g.arc(c, c, R * 0.86, 0, 7); g.stroke();
  g.lineWidth = R * wide;
  for (let i = 0; i < arms; i++) { const a = (i / arms) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * R * 0.84, c + Math.sin(a) * R * 0.84); g.stroke(); }
  g.fillStyle = hub;
  g.beginPath(); g.arc(c, c, R * 0.25, 0, 7); g.fill();
};

/** Tyres with a drawn rim in a deep dish: `at` lists [x, z]. All of one vehicle share a drawing. */
export function wheels(k: Kit, at: readonly (readonly [number, number])[], r: number, w: number, rim: Rim, glow?: Neon, axis: 'x' | 'z' = 'x', y = r): void {
  const S = k.fine ? 16 : 11, h = w / 2, c = r * 0.13, [u0, v0, u1, v1] = k.room(0.34, 0.34, 0x1c1d21, rimDraw(rim));
  for (const [x, z] of at) {
    const out = x < 0 ? -1 : 1, turn = axis === 'z' ? -out * FLAT : 0;
    // Out over the wheel: inner edge of the tread, tread, shoulder, and down into the dish.
    const tyre = new THREE.LatheGeometry([[r, -h], [r, h - c], [r - c, h], [r * 0.66, h * 0.82]].map(([a, b]) => new THREE.Vector2(a, b)), S);
    k.add((out > 0 ? tyre.rotateZ(-FLAT) : tyre.rotateZ(-FLAT).rotateY(Math.PI)).rotateY(turn), RUBBER, [x, y, z]);
    const disc = new THREE.CircleGeometry(r * 0.68, S).rotateY(out * FLAT).translate(out * h * 0.8, 0, 0).rotateY(turn).toNonIndexed(), uv = disc.attributes.uv, t: number[] = [];
    for (let i = 0; i < uv.count; i++) t.push(u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
    k.add(disc, 0xffffff, [x, y, z], [0, 0, 0], t);
    if (glow) k.add(new THREE.RingGeometry(r * 0.66, r * 0.735, S).rotateY(out * FLAT).translate(out * h * 0.92, 0, 0).rotateY(turn), glow, [x, y, z]);
  }
}

/** A two-wheeler's wheel: a round tyre with thin wires or wide alloy arms. */
export function ring(k: Kit, z: number, r: number, o: { fat?: number; arms?: number; wires?: number; rim?: number; glow?: Neon } = {}): void {
  const f = o.fat ?? 0.055, rim = o.rim ?? STEEL, ri = r - f * 1.9;
  k.ring(r - f, f, RUBBER, [0, r, z], 25).drum(f * 0.85, f * 2.6, rim, [0, r, z], 'x', undefined, 10);
  k.ring(ri, f * (o.glow ? 0.2 : 0.3), o.glow ?? rim, [0, r, z], 22, 3);
  for (let i = 0; i < (o.arms ?? 0); i++) { const a = (i / o.arms!) * Math.PI * 2 + 0.3; k.box(f * 0.8, ri - f * 0.4, f * 0.8, rim, [0, r + Math.cos(a) * ri * 0.5, z + Math.sin(a) * ri * 0.5], [a, 0, 0], 0); }
  const n = Math.round((o.wires ?? 0) * (k.fine ? 1 : 0.6));
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; k.bar([(i % 2 ? f : -f) * 0.9, r, z], [0, r + Math.sin(a) * ri, z + Math.cos(a) * ri], 0.005, rim, 3); }
}

/** A mudguard over a wheel, from one angle to another (0 is forward, a quarter turn is up). */
export function guard(k: Kit, z: number, r: number, from: number, to: number, wide: number, tint: Tint, gap = 0.03, x = 0, thick = 0.03): void {
  const pts: [number, number, number, number, number][] = [];
  for (let i = 0; i <= 6; i++) { const a = from + ((to - from) * i) / 6; pts.push([x, r + Math.sin(a) * (r + gap), z + Math.cos(a) * (r + gap), wide, thick]); }
  limb(k, pts, tint, 6, 8);
}

/** A mirror on its arm, both sides. */
export function mirrors(k: Kit, arm: readonly [number, number, number], at: readonly [number, number, number], size: readonly [number, number, number], tint: Tint, round = false): void {
  both((s) => {
    k.bar([s * arm[0], arm[1], arm[2]], [s * at[0], at[1], at[2]], 0.012, CHAR, 4);
    if (round) k.ball(size, tint, [s * at[0], at[1], at[2]], undefined, 9);
    else k.box(size[0], size[1], size[2], tint, [s * at[0], at[1], at[2]], undefined, 0.02);
    k.box(size[0] * 0.76, size[1] * 0.76, 0.01, MIRROR, [s * at[0], at[1], at[2] - size[2] / 2 - 0.002]);
  });
}
