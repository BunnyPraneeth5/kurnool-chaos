// Eight sample people in the smooth cartoon style (Bunny, 2026-12-31). Samples only.
import { blackHelmet, ridingHelmet } from './helmets';
import * as THREE from 'three';
import { ball, loft, merge, onRing, paint, ringAt, sheet, tag, tube, words, type Ring, type Tint, type V3 } from './shapes';
import { PART, bindRig, type ArmBind, type RigSpec } from './rig';

type G = THREE.BufferGeometry;
type P = [number, number, number, number, number?];
/** One design, ready to be drawn by any number of figures. */
export interface Design { name: string; about: string; /** height, 1 is 2 m with hair */ tall: number; geometry: THREE.BufferGeometry; spec: RigSpec; /** words on the clothes: made when first drawn, they need a page */ signs: (() => THREE.Mesh)[] }
/** What can be changed on a design. */
export interface Dress { shirt?: number; trousers?: number; skin?: number; shaved?: boolean; saree?: number; gold?: number; blouse?: number; /** the right hand is empty and closed: the game puts a weapon in it */ armed?: boolean; /** police: a riding helmet, or the black team's hard one, in place of the cap */ helmet?: boolean }

const HEAD: Ring[] = [
  { y: 1.512, w: 0.13, d: 0.12, z: 0.05 }, { y: 1.538, w: 0.225, d: 0.22, z: 0.034 }, { y: 1.6, w: 0.312, d: 0.312, z: 0.016 },
  { y: 1.68, w: 0.355, d: 0.352, z: 0.004 }, { y: 1.77, w: 0.366, d: 0.372, z: 0 }, { y: 1.85, w: 0.338, d: 0.348, z: -0.004 },
  { y: 1.905, w: 0.25, d: 0.262, z: -0.008 }, { y: 1.938, w: 0.1, d: 0.11, z: -0.01 },
];
/** How far forward the face is at (x, y). */
const faceZ = (x: number, y: number): number => {
  const r = ringAt(HEAD, y), n = r.n ?? 2.3;
  return (r.z ?? 0) + (r.d / 2) * Math.max(0, 1 - Math.min(1, Math.abs(x) / (r.w / 2)) ** n) ** (1 / n);
};
const onFace = (x: number, y: number, out = 0): V3 => [x, y, faceZ(x, y) + out];
const dark = (hex: number, k: number): number => new THREE.Color(hex).multiplyScalar(k).getHex();
const both = (f: (s: 1 | -1) => G[]): G[] => [...f(1), ...f(-1)];
const legBoth = (f: (s: 1 | -1) => G[]): G[] => [...tag(PART.legL, f(1)), ...tag(PART.legR, f(-1))];
const footBoth = (f: (s: 1 | -1) => G[]): G[] => [...tag(PART.footL, f(1)), ...tag(PART.footR, f(-1))];

interface Face { skin: number; brow: number; lips?: number; old?: boolean; woman?: boolean; smile?: number; angry?: number; lash?: boolean; masked?: boolean }
function head(f: Face): G[] {
  const out: G[] = [loft(HEAD, [f.skin, dark(f.skin, 0.86)], { seg: 28, steps: 15 })];
  const lip = f.lips ?? dark(f.skin, 0.62), sm = f.smile ?? 0.012, angry = f.angry ?? 0;
  out.push(loft([{ y: 1.39, w: 0.15, d: 0.15, z: -0.008 }, { y: 1.46, w: 0.132, d: 0.135, z: -0.004 }, { y: 1.56, w: 0.14, d: 0.15, z: 0.004 }], [dark(f.skin, 0.72), dark(f.skin, 0.9)], { seg: 12 }));
  for (const s of [1, -1]) {
    const x = s * 0.077, y = 1.698, z = faceZ(x, y), turn = s * 0.32;
    const eye = (w: number, h: number, d: number, off: number, tint: Tint, dx = 0, dy = 0): G => ball([0, 0, 0], [w, h, d], tint, 12).rotateY(turn).translate(x + dx + Math.sin(turn) * off, y + dy, z + Math.cos(turn) * off);
    out.push(eye(0.084, 0.078, 0.03, -0.003, 0xf6f1e8));
    out.push(eye(0.05, 0.053, 0.014, 0.0085, 0x3d2417, -s * 0.005, -0.002));
    out.push(eye(0.029, 0.031, 0.01, 0.0125, 0x0b0706, -s * 0.005, -0.002));
    out.push(eye(0.013, 0.013, 0.006, 0.0165, 0xffffff, -s * 0.005 + 0.009, 0.009));
    // The upper eyelid rests on the eye: calm, not staring.
    out.push(...tag(PART.lids, [eye(0.088, 0.034, 0.03, -0.003, dark(f.skin, 0.93), 0, 0.037 - angry * 0.009)]));
    // Upper lid, a line that gives the eye its look.
    const lid: P[] = [-1, -0.5, 0, 0.55, 1].map((k) => [x + s * k * 0.043, y + 0.006 + 0.017 * (1 - k * k) - angry * 0.007, faceZ(x + s * k * 0.043, y) + 0.004 + 0.015 * (1 - k * k), f.lash ? 0.012 : 0.01, 0.012]);
    out.push(...tag(PART.lash, [tube(lid, f.lash ? 0x140d0c : dark(f.skin, 0.4), { seg: 5, steps: 7 })]));
    if (f.lash) out.push(tube([[...onFace(x + s * 0.043, y + 0.008, 0.006), 0.01], [...onFace(x + s * 0.06, y + 0.022, 0.006), 0.004]], 0x140d0c, { seg: 5, steps: 3 }));
    // Eyebrow: thick near the nose, thin outside.
    const by = 1.768 - angry * 0.006, th = f.woman ? 0.012 : 0.021;
    out.push(tube([[...onFace(s * 0.03, by - angry * 0.012, 0.004), th * 0.8, 0.012], [...onFace(s * 0.07, by + 0.013, 0.005), th, 0.014], [...onFace(s * 0.125, by - 0.004, 0.003), th * 0.4, 0.008]], f.brow, { seg: 6, steps: 6, side: [0, 1, 0] }));
    // Ear.
    out.push(ball([s * 0.186, 1.672, -0.008], [0.038, 0.1, 0.062], [f.skin, dark(f.skin, 0.88)], 9, [0, s * 0.35, s * -0.12]));
    out.push(ball([s * 0.2, 1.672, 0.004], [0.016, 0.062, 0.034], dark(f.skin, 0.7), 7, [0, s * 0.35, s * -0.12]));
    if (f.old) out.push(tube([[...onFace(s * 0.058, 1.632, 0.002), 0.006], [...onFace(s * 0.082, 1.594, 0.002), 0.006]], dark(f.skin, 0.66), { seg: 4, steps: 3 }));
  }
  // Nose: a bridge, a round tip and two wings.
  const nz = faceZ(0, 1.65);
  out.push(tube([[0, 1.735, faceZ(0, 1.735) - 0.008, 0.026, 0.02], [0, 1.695, nz + 0.003, 0.034, 0.028], [0, 1.655, nz + 0.016, 0.046, 0.04]], f.skin, { seg: 9, steps: 6 }));
  out.push(ball([0.021, 1.645, nz + 0.008], [0.03, 0.026, 0.032], dark(f.skin, 0.93), 7), ball([-0.021, 1.645, nz + 0.008], [0.03, 0.026, 0.032], dark(f.skin, 0.93), 7));
  // Mouth.
  if (f.masked) return out;
  const my = 1.587, mw = f.woman ? 0.044 : 0.052;
  const mouth = (dy: number, k: number, th: number, z: number, tint: number): G => tube([-1, -0.5, 0, 0.5, 1].map((u) => [...onFace(u * mw * k, my + dy + sm * u * u, z), th * (1 - 0.6 * u * u) + 0.002, 0.012] as P), tint, { seg: 6, steps: 8, side: [0, 1, 0] });
  if (f.woman) out.push(mouth(0.006, 0.9, 0.014, 0.003, lip), mouth(-0.009, 0.8, 0.017, 0.004, lip));
  else out.push(mouth(-0.01, 0.72, 0.014, 0.003, dark(f.skin, 0.8)));
  out.push(mouth(0, 1, 0.006, 0.0065, 0x4a1f1c));
  return out;
}

/** One sweep of hair, drawn as three strands side by side. */
function sweep(pts: P[], tints: [number, number], spread = 0.02): G[] {
  return [0, 1, 2].map((i) => tube(pts.map((q, j) => { const f = (i - 1) * spread * (1 - (0.6 * j) / (pts.length - 1)); return [q[0], q[1] - f, q[2] - f * 0.35 + (i === 1 ? 0.003 : 0), q[3] * 0.62, (q[4] ?? q[3])] as P; }), i === 1 ? [dark(tints[0], 1.5), dark(tints[1], 1.35)] : tints, { seg: 7, steps: 12, side: [0, 1, 0] }));
}
function moustache(tint: number, w = 0.075, thick = 0.03, up = 0.004): G[] {
  return both((s) => [tube([[...onFace(s * 0.004, 1.615, 0.008), thick, 0.02], [...onFace(s * w * 0.5, 1.611, 0.009), thick * 0.95, 0.022], [...onFace(s * w, 1.603 + up, 0.004), thick * 0.3, 0.01]], tint, { seg: 7, steps: 7, side: [0, 1, 0] })]);
}

/** A short beard along the jaw, up to the sideburns. */
function beard(tint: number, out: number, front = 1.566): G {
  const pos: number[] = [], idx: number[] = [], cols = 16, rows = 4;
  for (let i = 0; i <= cols; i++) {
    const a = ((i / cols) * 2 - 1) * 1.62, k = Math.abs(a), top = front + THREE.MathUtils.smoothstep(k, 0.3, 0.75) * 0.045 + THREE.MathUtils.smoothstep(k, 0.8, 1.5) * 0.075;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, y = 1.513 + (top - 1.513) * t, p = onRing(ringAt(HEAD, y), a, j === rows || i === 0 || i === cols ? -0.004 : out);
      pos.push(p[0], p[1] - (1 - t) * out, p[2]);
    }
  }
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const k = i * (rows + 1) + j; idx.push(k, k + rows + 1, k + rows + 2, k, k + rows + 2, k + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return paint(g, tint);
}

/** Hair as a thick cap over the skull; the line where it starts goes round the head. */
function hair(tint: Tint, front: number, side: number, back: number, thick: (a: number, t: number) => number, seg = 22, rows = 7): G {
  const pos: number[] = [], idx: number[] = [], S = THREE.MathUtils.smoothstep;
  for (let i = 0; i < seg; i++) {
    let a = (i / seg) * Math.PI * 2;
    if (a > Math.PI) a -= Math.PI * 2;
    const k = Math.abs(a), line = k < 1.45 ? front + (side - front) * S(k, 0.75, 1.3) : side + (back - side) * S(k, 1.75, 2.2);
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, y = line + (1.932 - line) * Math.sin((t * Math.PI) / 2);
      const g = j === 0 ? -0.004 : thick(a, t) * Math.min(1, 0.55 + t * 2);
      const p = onRing(ringAt(HEAD, y), a), nx = p[0] / 0.0335, ny = Math.max(0, p[1] - 1.72) / 0.0475, nz = p[2] / 0.0346, l = Math.hypot(nx, ny, nz) || 1;
      pos.push(p[0] + (nx / l) * g, p[1] + (ny / l) * g, p[2] + (nz / l) * g);
    }
  }
  const w = rows + 1, top = pos.length / 3;
  pos.push(0, 1.941 + thick(0, 1), -0.01);
  for (let i = 0; i < seg; i++) {
    const n = (i + 1) % seg;
    for (let j = 0; j < rows; j++) idx.push(i * w + j, n * w + j, n * w + j + 1, i * w + j, n * w + j + 1, i * w + j + 1);
    idx.push(i * w + rows, n * w + rows, top);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  paint(g, tint);
  const c = g.attributes.color;
  for (let i = 0; i < seg; i++) for (let j = 0; j <= rows; j++) { const k = i * w + j, m = 1 + ([0.55, -0.32, 0.1, -0.22][i % 4] * (seg > 40 ? 1 : 0.45)) * (1 - (0.75 * j) / rows); c.setXYZ(k, c.getX(k) * m, c.getY(k) * m, c.getZ(k) * m); }
  return g;
}

/** Palm, four fingers and a thumb at the end of a forearm. `fist` closes them round something. */
function hand(s: number, elbow: V3, wrist: V3, tint: number, fist = false, small = 1): G[] {
  const parts: G[] = [ball([0, -0.045, 0], [0.042, 0.1, 0.082], tint, 9)];
  for (let i = 0; i < 4; i++) {
    const z = 0.029 - i * 0.0195, len = [0.056, 0.064, 0.06, 0.047][i];
    parts.push(fist
      ? tube([[0, -0.078, z, 0.024], [-s * 0.02, -0.108, z, 0.024], [-s * 0.046, -0.09, z, 0.023], [-s * 0.044, -0.062, z, 0.02]], tint, { seg: 6, steps: 6, side: [0, 0, 1] })
      : tube([[0, -0.078, z, 0.0225], [-s * 0.003, -0.082 - len * 0.55, z * 1.05, 0.021], [-s * 0.014, -0.082 - len, z * 1.05, 0.017]], tint, { seg: 6, steps: 4, side: [0, 0, 1] }));
  }
  parts.push(fist
    ? tube([[0, -0.03, 0.036, 0.027], [-s * 0.024, -0.062, 0.052, 0.025], [-s * 0.052, -0.082, 0.034, 0.02]], tint, { seg: 6, steps: 5 })
    : tube([[0, -0.028, 0.034, 0.026], [-s * 0.006, -0.055, 0.056, 0.024], [-s * 0.012, -0.083, 0.062, 0.018]], tint, { seg: 6, steps: 5 }));
  const down = new THREE.Vector3(wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]).normalize();
  const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), down)).setPosition(...wrist);
  return parts.map((g) => g.scale(small, small, small).applyMatrix4(m));
}

interface Arm { elbow: V3; wrist: V3; fist?: boolean }
interface ArmLook { skin: number; sleeve: Tint; /** 0 none, 0.5 half, 1 full */ long: number; w?: number; cuff?: number; glove?: number; small?: number; from?: V3 }
function arm(s: 1 | -1, pose: Arm, o: ArmLook): G[] {
  const w = o.w ?? 1, a: V3 = o.from ?? [s * 0.2, 1.372, 0], e = pose.elbow, r = pose.wrist, out: G[] = [];
  const mix = (p: V3, q: V3, k: number): V3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
  const side: V3 = [0, 0, 1];
  out.push(tube([[...mix(a, e, 0.3), 0.092 * w], [...e, 0.082 * w], [...mix(e, r, 0.4), 0.08 * w], [...r, 0.054 * w]], [o.skin, o.skin], { seg: 10, steps: 9, side }));
  if (o.long === 0) out.push(tube([[a[0] * 0.8, a[1] + 0.004, a[2], 0.1 * w], [a[0] * 1.05, a[1] - 0.03, a[2], 0.122 * w], [...mix(a, e, 0.46), 0.104 * w]], o.skin, { seg: 12, steps: 9, side }));
  if (o.long > 0) {
    const pts: P[] = [[a[0] * 0.82, a[1] + 0.006, a[2], 0.1 * w], [a[0] * 1.06, a[1] - 0.03, a[2], 0.128 * w], [...mix(a, e, 0.46), 0.126 * w]];
    if (o.long < 0.4) pts.push([...mix(a, e, 0.6), 0.12 * w]);
    else if (o.long < 0.9) pts.push([...mix(a, e, 0.86), 0.126 * w]);
    else pts.push([...e, 0.108 * w], [...mix(e, r, 0.5), 0.096 * w], [...mix(e, r, 0.95), 0.078 * w]);
    out.push(tube(pts, o.sleeve, { seg: 13, steps: pts.length * 3, side }));
    if (o.cuff !== undefined) {
      const k = o.long < 0.9 ? mix(a, e, o.long < 0.4 ? 0.6 : 0.88) : mix(e, r, 0.95), b = o.long < 0.9 ? mix(a, e, o.long < 0.4 ? 0.66 : 0.95) : mix(e, r, 1), t = (o.long < 0.9 ? 0.133 : 0.086) * w;
      out.push(tube([[...k, t], [...b, t]], o.cuff, { seg: 12, steps: 2, side }));
    }
  }
  out.push(...hand(s, e, r, o.glove ?? o.skin, pose.fist, o.small ?? 1));
  out[0].userData.arm = { s, a, e, r } satisfies ArmBind;
  return tag(s > 0 ? PART.armL : PART.armR, out);
}
const HANG = (s: number, out = 0): Arm => ({ elbow: [s * (0.282 + out), 1.135, -0.012], wrist: [s * (0.292 + out), 0.925, 0.055] });

interface Legs { /** a long top hides the hips */ noHips?: boolean; cloth: Tint; hem?: number; w?: number; wide?: number; short?: number; stance?: number }
function legs(o: Legs): G[] {
  const w = o.w ?? 1, wide = o.wide ?? 1, end = o.short ?? 0.085, st = o.stance ?? 0.105;
  return [
    ...(o.noHips ? [] : [loft([{ y: 0.795, w: 0.1 * w, d: 0.05 * w }, { y: 0.835, w: 0.2 * w, d: 0.12 * w }, { y: 0.9, w: 0.3 * w, d: 0.18 * w }, { y: 0.99, w: 0.325 * w, d: 0.225 * w }], Array.isArray(o.cloth) ? o.cloth[0] : o.cloth, { seg: 16 })]),
    ...legBoth((s) => {
      const list = [tube([...(o.noHips ? [] : [[s * 0.076, 0.955, 0, 0.168 * w, 0.19 * w] as P]), [s * 0.082, 0.84, 0, 0.18 * w, 0.2 * w], [s * 0.092, 0.66, 0.006, 0.156 * w], [s * 0.099, 0.46, 0.01, 0.13 * wide], [s * st, 0.27, -0.004, 0.122 * wide], [s * st, end, -0.006, 0.112 * wide]], o.cloth, { seg: 12, steps: 11, side: [1, 0, 0], round: false })];
      if (o.hem !== undefined) list.push(tube([[s * st, end + 0.042, -0.005, 0.127 * wide], [s * st, end - 0.002, -0.006, 0.124 * wide]], o.hem, { seg: 12, steps: 2, side: [1, 0, 0], round: false }));
      return list;
    }),
  ];
}
function shoes(upper: number, sole: number, o: { lace?: number; high?: boolean; big?: number; stance?: number } = {}): G[] {
  const b = o.big ?? 1, st = o.stance ?? 0.107;
  return footBoth((s) => {
    const x = s * st, list = [
      loft([{ y: 0, w: 0.112 * b, d: 0.268 * b, z: 0.046, x, n: 2.7 }, { y: 0.026, w: 0.118 * b, d: 0.276 * b, z: 0.046, x, n: 2.7 }], sole, { seg: 16, steps: 2 }),
      loft([{ y: 0.022, w: 0.106 * b, d: 0.262 * b, z: 0.045, x, n: 2.6 }, { y: 0.056, w: 0.106 * b, d: 0.25 * b, z: 0.041, x, n: 2.4 }, { y: 0.088, w: 0.1 * b, d: 0.17 * b, z: 0.008, x }, ...(o.high ? [{ y: 0.13, w: 0.112 * b, d: 0.134 * b, z: -0.008, x }, { y: 0.215, w: 0.136 * b, d: 0.142 * b, z: -0.006, x }] : [{ y: 0.112, w: 0.104 * b, d: 0.118 * b, z: -0.012, x }])], [upper, dark(upper, 0.85)], { seg: 14, steps: 8 }),
    ];
    if (o.lace !== undefined) for (const [y, z] of [[0.094, 0.066], [0.082, 0.092]]) list.push(tube([[x - 0.026, y - 0.004, z, 0.008], [x, y + 0.004, z, 0.008], [x + 0.026, y - 0.004, z, 0.008]], o.lace, { seg: 4, steps: 3, side: [0, 1, 0] }));
    return list;
  });
}
function sandals(skin: number, strap: number, st = 0.105): G[] {
  return footBoth((s) => {
    const x = s * st, list = [
      loft([{ y: 0, w: 0.106, d: 0.258, z: 0.045, x, n: 2.7 }, { y: 0.02, w: 0.108, d: 0.262, z: 0.045, x, n: 2.7 }], 0x3a2618, { seg: 14, steps: 2 }),
      loft([{ y: 0.018, w: 0.086, d: 0.215, z: 0.034, x }, { y: 0.045, w: 0.084, d: 0.2, z: 0.03, x }, { y: 0.075, w: 0.076, d: 0.13, z: 0.004, x }, { y: 0.15, w: 0.072, d: 0.078, z: -0.012, x }], skin, { seg: 12, steps: 7 }),
      tube([[x - 0.05, 0.022, 0.07, 0.03, 0.012], [x, 0.066, 0.066, 0.03, 0.012], [x + 0.05, 0.022, 0.07, 0.03, 0.012]], strap, { seg: 6, steps: 7, side: [0, 0, 1] }),
    ];
    for (let i = 0; i < 5; i++) list.push(ball([x - s * (0.03 - i * 0.0155), 0.03, 0.146 - i * 0.008 - (i ? 0 : 0.002)], [i ? 0.017 : 0.025, 0.02, 0.032], skin, 6));
    return list;
  });
}

const MAN: Ring[] = [
  { y: 0.86, w: 0.356, d: 0.25 }, { y: 0.98, w: 0.35, d: 0.238 }, { y: 1.1, w: 0.37, d: 0.245, z: 0.004 }, { y: 1.24, w: 0.42, d: 0.268, z: 0.006 },
  { y: 1.35, w: 0.426, d: 0.246, z: 0 }, { y: 1.42, w: 0.345, d: 0.196, z: -0.006 }, { y: 1.462, w: 0.172, d: 0.152, z: -0.006 },
];
const tucked = (b: Ring[]): Ring[] => [{ ...ringAt(b, 0.95), y: 0.95 }, ...b.filter((q) => q.y > 0.99)];
const WOMAN: Ring[] = [
  { y: 0.86, w: 0.348, d: 0.25 }, { y: 0.95, w: 0.32, d: 0.225 }, { y: 1.05, w: 0.278, d: 0.198 }, { y: 1.15, w: 0.312, d: 0.216, z: 0.008 }, { y: 1.25, w: 0.348, d: 0.248, z: 0.02 },
  { y: 1.35, w: 0.35, d: 0.215, z: 0.002 }, { y: 1.415, w: 0.28, d: 0.172, z: -0.006 }, { y: 1.455, w: 0.152, d: 0.14, z: -0.006 },
];
const BELLY: Ring[] = [
  { y: 0.86, w: 0.4, d: 0.3, z: 0.01 }, { y: 0.98, w: 0.43, d: 0.355, z: 0.035 }, { y: 1.08, w: 0.438, d: 0.365, z: 0.04 }, { y: 1.22, w: 0.44, d: 0.31, z: 0.018 },
  { y: 1.35, w: 0.436, d: 0.252, z: 0 }, { y: 1.42, w: 0.35, d: 0.2, z: -0.006 }, { y: 1.462, w: 0.176, d: 0.156, z: -0.006 },
];
/** A thin line lying on a body, from point to point: (angle, height). */
const on = (body: Ring[], pts: [number, number][], w: number, tint: number, out = 0.004, d = 0.01): G =>
  tube(pts.map(([a, y]) => [...onRing(ringAt(body, y), a, out), w, d] as P), tint, { seg: 6, steps: Math.max(2, pts.length * 3), side: Math.abs(pts[0][1] - pts[pts.length - 1][1]) > 0.02 ? [1, 0, 0] : [0, 1, 0] });
const band = (body: Ring[], y: number, h: number, tint: number, grow = 0.008): G =>
  loft([ringAt(body, y - h / 2), ringAt(body, y + h / 2)], tint, { seg: 20, steps: 2, grow, open: 'both' });
const buttons = (body: Ring[], from: number, to: number, n: number, tint: number, out = 0.008): G[] =>
  Array.from({ length: n }, (_, i) => ball(onRing(ringAt(body, from + ((to - from) * i) / (n - 1)), 0, out), [0.013, 0.013, 0.007], tint, 6));
/** Two collar wings and the band behind the neck. */
function collar(tint: number, open = 0): G[] {
  return [
    tube(Array.from({ length: 9 }, (_, i) => { const a = 0.55 + open * 0.3 + (i / 8) * (Math.PI * 2 - 1.1 - open * 0.6); return [Math.sin(a) * 0.088, 1.468 + 0.016 * (1 - Math.cos(a)) / 2, -0.004 + Math.cos(a) * 0.088, 0.034, 0.018] as P; }), tint, { seg: 6, steps: 16, side: [0, 1, 0], round: false }),
    ...both((s) => [sheet([[s * 0.03, 1.462, 0.088], [s * 0.075, 1.482, 0.052], [s * 0.094, 1.485, 0]], [[s * (0.052 + open * 0.02), 1.398, 0.108], [s * 0.1, 1.422, 0.086], [s * 0.122, 1.438, 0.02]], tint, 6, 2, 0.008)]),
  ];
}
function belt(body: Ring[], y: number, tint: number, buckle: number): G[] {
  const p = onRing(ringAt(body, y), 0, 0.016);
  return [band(body, y, 0.046, tint, 0.012), loft([{ y: y - 0.025, w: 0.062, d: 0.012, z: p[2], n: 6 }, { y: y + 0.025, w: 0.062, d: 0.012, z: p[2], n: 6 }], buckle, { seg: 12, steps: 2 })];
}
function pocket(body: Ring[], a: number, y: number, tint: number, flap: number): G[] {
  const at = (k: number, yy: number, out: number): V3 => onRing(ringAt(body, yy), a + k, out);
  return [
    sheet([at(-0.27, y + 0.035, 0.009), at(0, y + 0.035, 0.013), at(0.27, y + 0.035, 0.009)], [at(-0.25, y - 0.045, 0.009), at(0, y - 0.05, 0.013), at(0.25, y - 0.045, 0.009)], tint, 5, 2, 0),
    sheet([at(-0.29, y + 0.042, 0.014), at(0, y + 0.042, 0.018), at(0.29, y + 0.042, 0.014)], [at(-0.28, y + 0.018, 0.014), at(0, y + 0.008, 0.019), at(0.28, y + 0.018, 0.014)], flap, 5, 1, 0),
  ];
}

/** Face width, height, jaw width, head size and a bent back, so nobody is a copy. */
const BUILD: Record<string, [face: number, tall: number, jaw?: number, head?: number, stoop?: number]> = {
  Player: [0.97, 1], 'College student': [0.93, 0.94, 0.92], Aunty: [1.02, 0.91], Uncle: [1.05, 0.96], 'Auto driver': [0.94, 0.98, 0.84], 'Police constable': [1.04, 1.01, 1.14], 'Police inspector': [0.94, 0.96, 0.94], 'Black team': [1.02, 1.05],
  Shopkeeper: [1.08, 0.95, 1.12], 'School kid': [1.02, 0.66, 0.96, 1.42], Grandmother: [0.99, 0.87, 0.94, 1.1, 0.17], 'Tea seller': [0.92, 0.97, 0.82], Doctor: [0.95, 0.95, 0.88], 'Gang boss': [1.08, 1.06, 1.16], 'Gang man': [1.0, 1.05, 1.16, 1.05], Thief: [0.95, 0.99, 0.9],
};

function person(name: string, about: string, all: G[], signs: (() => THREE.Mesh)[] = [], armed = false): Design {
  const [face, tall, jaw = 1, big = 1.1, stoop = 0] = BUILD[name], parts = armed ? all.filter((q) => q.getAttribute('part').getX(0) !== PART.itemR) : all;
  const arms = parts.map((q) => q.userData.arm as ArmBind | undefined).filter((q) => q !== undefined), g = merge(parts);
  for (const q of all) q.dispose();
  /** Bigger head, wider or thinner face, bent back: the same for the skin and the joints. */
  const shape = (x: number, y: number, z: number, hand = false): V3 => {
    const e = THREE.MathUtils.smoothstep(y, 1.47, 1.56), k = 1 + (big - 1) * e, wide = 1 + (face * (1 + (jaw - 1) * (1 - THREE.MathUtils.smoothstep(y, 1.55, 1.7))) - 1) * e;
    const q: V3 = Math.abs(x) < 0.265 && !hand ? [x * k * wide, 1.5 + (y - 1.5) * k, z * k] : [x, y, z];
    q[2] += stoop * Math.max(0, y - 0.95) ** 2;
    return q;
  };
  return { name, about, tall, geometry: g, spec: bindRig(g, arms, shape), signs };
}

const BLACK = 0x1d1719, SOFT = 0x2a1f1e;

/** A shirt worn open: round the back and sides, two free front edges. */
function openShirt(shirt: number, a0 = 0.46, body: Ring[] = MAN, low = 0.8): G {
  const pos: number[] = [], idx: number[] = [], rows = 12, cols = 24;
  for (let j = 0; j <= rows; j++) {
    const y = low + (1.455 - low) * (j / rows), ring = ringAt(body, Math.max(body[0].y, y)), edge = a0 + 0.1 * (1 - j / rows) + (y > 1.38 ? (y - 1.38) * 3 : 0);
    for (let i = 0; i <= cols; i++) pos.push(...onRing({ ...ring, y }, edge + (Math.PI * 2 - edge * 2) * (i / cols), 0.017 + 0.018 * (1 - j / rows) + (i === 0 || i === cols ? 0.005 : 0)));
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = j * (cols + 1) + i; idx.push(k, k + 1, k + cols + 2, k, k + cols + 2, k + cols + 1); }
  const n = pos.length / 3, back = idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]] + n), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...pos], 3));
  g.setIndex([...idx, ...back]);
  g.computeVertexNormals();
  return paint(g, [shirt, dark(shirt, 0.78)]);
}

function hero(o: Dress = {}): Design {
  const skin = o.skin ?? 0xb87b52, shirt = o.shirt ?? 0x1f8f94, tee = 0xf3efe6, jeans = o.trousers ?? 0x36507c;
  const look: ArmLook = { skin, sleeve: [shirt, dark(shirt, 0.86)], long: 0.6, cuff: dark(shirt, 1.22) };
  return person('Player', 'You: every part can be changed', [
    ...head({ skin, brow: BLACK, smile: 0.021, angry: -0.45 }),
    hair([0x33262a, BLACK], 1.835, 1.665, 1.56, (_, t) => 0.013 + 0.02 * t),
    ...[-3, -2, -1, 0, 1, 2, 3].map((i) => {
      const x = i * 0.04 + 0.012, k = 1 - (i / 4.2) ** 2, z = faceZ(Math.min(0.15, Math.max(-0.15, x)), 1.84);
      return tube([[x + (i % 2 ? 0.006 : -0.004), i % 2 ? 1.852 : 1.836, z - 0.012, 0.066, 0.04], [x + 0.008, 1.885 + 0.03 * k, z + 0.012, 0.09, 0.056], [x + 0.022, 1.95 + 0.038 * k, z - 0.05, 0.094, 0.06], [x * 0.9 + 0.026, 1.945 + 0.022 * k, z - 0.15, 0.058, 0.046], [x * 0.7 + 0.02, 1.925, z - 0.23, 0.03, 0.026]] as P[], i % 2 ? [0x3a2b2d, 0x241a1c] : [0x33262a, BLACK], { seg: 9, steps: 12 });
    }),
    ...(o.shaved ? [] : [beard(0x3a2a26, 0.008)]),
    ...moustache(0x3a2a26, 0.06, 0.016, 0),
    loft(MAN, [tee, 0xd9d3c6], { seg: 20 }), on(MAN, [[-1.2, 1.452], [-0.5, 1.43], [0, 1.42], [0.5, 1.43], [1.2, 1.452]], 0.016, 0xd9d3c6),
    openShirt(shirt), ...collar(dark(shirt, 0.9), 1),
    ...arm(1, { ...HANG(1), fist: o.armed }, look), ...arm(-1, { elbow: [-0.298, 1.15, -0.03], wrist: [-0.262, 0.99, 0.135], fist: true }, look),
    ...legs({ cloth: [jeans, dark(jeans, 0.8)], hem: dark(jeans, 1.6) }), ...shoes(0xe9e4da, 0xffffff, { lace: 0xc33b2e }),
    // Watch.
    ...tag(PART.armL, [tube([[0.292, 0.962, 0.047, 0.072], [0.292, 0.938, 0.052, 0.07]], 0x222222, { seg: 10, steps: 2, side: [0, 0, 1] }), ball([0.332, 0.95, 0.052], [0.014, 0.036, 0.036], 0xe2b23c, 8)]),
  ], [], o.armed);
}

function girl(): Design {
  const skin = 0xc88f66, kurti = 0xe0a21c, jeans = 0x33466b, pack = 0xb33a4a;
  const K: Ring[] = [{ y: 0.56, w: 0.47, d: 0.35 }, { y: 0.72, w: 0.43, d: 0.32 }, { y: 0.86, w: 0.372, d: 0.272 }, ...WOMAN.slice(1)];
  const look: ArmLook = { skin, sleeve: [kurti, dark(kurti, 0.85)], long: 0.6, cuff: 0x8c2748, w: 0.86, small: 0.9, from: [0.168, 1.365, 0] };
  const R: ArmLook = { ...look, from: [-0.168, 1.365, 0] };
  const strap = (s: number): G => tube([[...onRing(ringAt(WOMAN, 1.05), s * 1.25, 0.012), 0.034, 0.012], [...onRing(ringAt(WOMAN, 1.22), s * 0.66, 0.014), 0.036, 0.012], [...onRing(ringAt(WOMAN, 1.36), s * 0.62, 0.014), 0.036, 0.012], [s * 0.1, 1.45, -0.02, 0.036, 0.014], [s * 0.1, 1.38, -0.12, 0.036, 0.014]], dark(pack, 0.72), { seg: 6, steps: 14, side: [1, 0, 0] });
  const braid: G[] = Array.from({ length: 9 }, (_, i) => ball([0.012 * (i % 2 ? 1 : -1), 1.62 - i * 0.054, -0.2 - 0.012 * Math.sin(i * 0.5)], [0.068 - i * 0.003, 0.074, 0.062 - i * 0.002], i % 2 ? BLACK : SOFT, 7));
  return person('College student', 'Kurti, jeans, backpack and a long braid', [
    ...head({ skin, brow: BLACK, woman: true, lash: true, lips: 0xb4524e, smile: 0.019, angry: -0.6 }),
    hair([0x4a3535, BLACK], 1.826, 1.62, 1.555, combed(0.02), 48, 9),
    ...both((s) => [...sweep([[...onFace(s * 0.012, 1.864, 0.02), 0.06, 0.03], [...onFace(s * 0.1, 1.836, 0.021), 0.066, 0.03], [s * 0.183, 1.74, 0.06, 0.056, 0.03], [s * 0.19, 1.635, 0.035, 0.026, 0.018]], [0x4a3535, BLACK]), ball([s * 0.192, 1.612, 0.004], [0.02, 0.028, 0.02], 0xe8b92e, 6)]),
    ...braid, tube([[0, 1.165, -0.19, 0.05], [0, 1.15, -0.19, 0.05]], 0xd8395c, { seg: 8, steps: 2 }), ball([0, 1.115, -0.19], [0.045, 0.075, 0.04], BLACK, 7),
    loft(K, [kurti, dark(kurti, 0.86)], { seg: 22, steps: 18 }),
    band(K, 0.578, 0.034, 0x8c2748, 0.006), band(K, 0.612, 0.01, 0xf6e4b0, 0.006),
    ...both((s) => [on(WOMAN, [[s * 0.55, 1.44], [s * 0.2, 1.38], [0, 1.33]], 0.02, 0x8c2748, 0.006)]), ...buttons(WOMAN, 1.2, 1.31, 4, 0xf6e4b0),
    ...arm(1, { elbow: [0.246, 1.15, -0.03], wrist: [0.16, 1.2, 0.165], fist: true }, look), ...arm(-1, HANG(-1, -0.04), R),
    ...legs({ cloth: [jeans, dark(jeans, 0.86)], w: 0.9, wide: 0.86, noHips: true }), ...shoes(0xd8395c, 0xffffff, { lace: 0xffffff, big: 0.92 }),
    loft([{ y: 0.98, w: 0.26, d: 0.13, z: -0.19, n: 3.2 }, { y: 1.06, w: 0.3, d: 0.17, z: -0.195, n: 3.2 }, { y: 1.26, w: 0.29, d: 0.16, z: -0.19, n: 3 }, { y: 1.37, w: 0.22, d: 0.11, z: -0.17, n: 2.6 }], [pack, dark(pack, 0.8)], { seg: 18 }),
    loft([{ y: 1.02, w: 0.2, d: 0.05, z: -0.285, n: 3.5 }, { y: 1.17, w: 0.2, d: 0.05, z: -0.288, n: 3.5 }], dark(pack, 0.78), { seg: 14 }),
    strap(1), strap(-1),
  ]);
}

/** Hair combed back: fine ridges from the hairline to the crown. */
const combed = (base: number) => (a: number, t: number): number => base + 0.012 * t + 0.0065 * Math.abs(Math.sin(a * 5.5)) * (1 - t * 0.8);
/** Round glasses with their arms. */
function glasses(tint: number): G[] {
  return [...both((s) => { const p = onFace(s * 0.077, 1.698, 0.03); return [paint(new THREE.TorusGeometry(0.052, 0.0055, 5, 18).rotateY(s * 0.28).translate(...p), tint), tube([[p[0] + s * 0.05, 1.706, p[2] - 0.014, 0.009], [s * 0.196, 1.704, 0.01, 0.009]], tint, { seg: 5, steps: 3 })]; }),
    tube([[-0.026, 1.706, faceZ(0, 1.7) + 0.034, 0.009], [0.026, 1.706, faceZ(0, 1.7) + 0.034, 0.009]], tint, { seg: 5, steps: 2 })];
}
interface SareeLook { name: string; about: string; skin: number; saree: number; gold: number; blouse: number; hair: [number, number]; old?: boolean }
function sareeWoman({ name, about, skin, saree, gold, blouse, hair: [light, deep], old }: SareeLook): Design {
  const S: Ring[] = [{ y: 0.03, w: 0.46, d: 0.4, z: 0.01 }, { y: 0.2, w: 0.43, d: 0.37, z: 0.008 }, { y: 0.5, w: 0.42, d: 0.335 }, { y: 0.78, w: 0.42, d: 0.31 }, { y: 0.9, w: 0.385, d: 0.282 }, { y: 1.0, w: 0.335, d: 0.246 }];
  const body = WOMAN.map((r) => ({ ...r, w: r.w * 1.1, d: r.d * 1.1 }));
  // Pleats in front, deepest at the feet.
  const pleat = (a: number, t: number): number => (Math.abs(a > Math.PI ? a - Math.PI * 2 : a) < 0.62 ? 0.012 * Math.cos(a * 22) * (1 - t * 0.8) : 0);
  const b = (a: number, y: number, out: number): V3 => onRing(ringAt(body, y), a, out);
  const upper: V3[] = [b(-1.9, 1.1, 0.012), b(-1.0, 1.16, 0.022), b(-0.55, 1.215, 0.026), b(-0.1, 1.29, 0.028), b(0.3, 1.37, 0.026), [0.11, 1.468, 0.03], [0.1, 1.462, -0.06], [0.07, 1.36, -0.152], [0.04, 1.1, -0.16], [0.03, 0.72, -0.185]];
  const lower: V3[] = [b(-1.9, 0.95, 0.018), b(-1.0, 0.96, 0.026), b(-0.4, 0.99, 0.03), b(0.25, 1.08, 0.032), b(0.8, 1.2, 0.03), [0.226, 1.38, 0.03], [0.222, 1.38, -0.06], [0.2, 1.28, -0.13], [0.2, 1.05, -0.14], [0.22, 0.7, -0.165]];
  const mix = (k: number): V3[] => upper.map((p, i) => [p[0] + (lower[i][0] - p[0]) * k, p[1] + (lower[i][1] - p[1]) * k, p[2] + (lower[i][2] - p[2]) * k] as V3);
  const look: ArmLook = { skin, sleeve: [blouse, dark(blouse, 0.85)], long: 0.3, cuff: gold, w: 0.98, small: 0.92, from: [0.186, 1.362, 0] };
  const flowers = Array.from({ length: 11 }, (_, i) => { const a = -1.7 + (i / 10) * 3.4; return ball([Math.sin(a) * 0.085, 1.695 + Math.cos(a) * 0.085, -0.205], [0.034, 0.034, 0.034], i % 3 === 1 ? 0xf0a23a : 0xfdfaf0, 6); });
  return person(name, about, [
    ...head({ skin, brow: old ? 0x8f8780 : BLACK, woman: true, lash: !old, old, lips: old ? 0x8a4a42 : 0x98403a, smile: old ? 0.02 : 0.016, angry: old ? -0.3 : -0.4 }), ball(onFace(0, 1.782, 0.002), [0.016, 0.016, 0.006], 0x8c1428, 8),
    hair([light, deep], 1.84, 1.64, 1.56, combed(0.014), 48, 9),
    ...both((s) => [...sweep([[...onFace(s * 0.012, 1.868, 0.016), 0.06, 0.03], [...onFace(s * 0.1, 1.835, 0.018), 0.078, 0.034], [s * 0.18, 1.745, 0.07, 0.084, 0.036], [s * 0.2, 1.685, -0.01, 0.08, 0.036], [s * 0.15, 1.67, -0.13, 0.05, 0.03]], [light, deep], 0.024)]),
    ...(old ? glasses(0x6a4a2c) : []), ...Array.from({ length: old ? 0 : 9 }, (_, i) => ball([0.15 + 0.03 * Math.sin(i * 0.4), 1.66 - i * 0.03, -0.14 + i * 0.013], [0.036, 0.036, 0.036], i % 3 === 1 ? 0xf0a23a : 0xfdfaf0, 6)),
    ball([0, 1.695, -0.2], [0.14, 0.14, 0.11], deep, 11), ...(old ? [] : flowers),
    ...both((s) => [ball([s * 0.196, 1.612, 0.004], [0.026, 0.034, 0.022], gold, 7)]),
    loft(body, [blouse, dark(blouse, 0.85)], { seg: 20 }), loft([{ ...ringAt(body, 0.98) }, { ...ringAt(body, 1.03) }, { ...ringAt(body, 1.1) }], skin, { seg: 20, grow: 0.004, open: 'both' }),
    loft(S, [saree, dark(saree, 0.8)], { seg: 48, steps: 9, wave: pleat }),
    loft([ringAt(S, 0.032), ringAt(S, 0.06), ringAt(S, 0.1)], gold, { seg: 48, steps: 3, grow: 0.004, open: 'both', wave: (a) => pleat(a, 0.05) }),
    sheet(upper, lower, [saree, dark(saree, 0.86)], 34, 5, 0.012), sheet(mix(0.86), mix(1.02), gold, 34, 1, 0.004), sheet(mix(-0.02), mix(0.07), gold, 34, 1, 0.004),
    tube([[-0.05, 1.452, 0.082, 0.012], [0, 1.4, 0.125, 0.012], [0.05, 1.452, 0.082, 0.012]], gold, { seg: 6, steps: 9 }), ball([0, 1.394, 0.13], [0.026, 0.03, 0.014], gold, 8),
    ...arm(1, old ? { elbow: [0.288, 1.13, -0.02], wrist: [0.27, 1.0, 0.16], fist: true } : { elbow: [0.27, 1.14, -0.02], wrist: [0.2, 1.06, 0.17], fist: true }, look), ...arm(-1, HANG(-1, -0.01), { ...look, from: [-0.186, 1.362, 0] }),
    ...tag(PART.armR, [0.955, 0.972, 0.989].map((y, i) => tube([[-0.281, y + 0.006, 0.043 - i * 0.004, 0.067], [-0.281, y - 0.004, 0.046 - i * 0.004, 0.067]], i === 1 ? 0x2f9e4f : gold, { seg: 10, steps: 2, side: [0, 0, 1] }))),
    ...sandals(skin, 0x8a5a2c, 0.085),
    // A walking stick, or a cloth shopping bag.
    ...tag(PART.itemL, old ? [tube([[0.24, 0.0, 0.29, 0.03], [0.238, 0.6, 0.26, 0.03], [0.236, 1.0, 0.24, 0.032], [0.236, 1.05, 0.21, 0.034], [0.236, 1.045, 0.15, 0.034]], [0x9c6a34, 0x6d4522], { seg: 8, steps: 14 })] : [
    loft([{ y: 0.66, w: 0.1, d: 0.26, x: 0.235, z: 0.19, n: 4 }, { y: 0.78, w: 0.12, d: 0.27, x: 0.235, z: 0.19, n: 4 }, { y: 0.9, w: 0.07, d: 0.25, x: 0.225, z: 0.19, n: 4 }], [0xe9dcc0, 0xcdbb95], { seg: 16 }), loft([{ y: 0.75, w: 0.124, d: 0.274, x: 0.235, z: 0.19, n: 4 }, { y: 0.79, w: 0.124, d: 0.274, x: 0.234, z: 0.19, n: 4 }], 0x2f7d4a, { seg: 16, steps: 2 }),
    tube([[0.225, 0.89, 0.1, 0.012], [0.2, 0.98, 0.17, 0.012], [0.225, 0.89, 0.28, 0.012]], 0x8a6a3a, { seg: 5, steps: 9 }),
    ]),
  ]);
}

function uncle(): Design {
  const skin = 0x8f5835, shirt = 0xf4f0e4, lungi = 0x35639c, grey = 0xb9b2aa;
  const L: Ring[] = [{ y: 0.14, w: 0.4, d: 0.34, z: 0 }, { y: 0.4, w: 0.42, d: 0.34 }, { y: 0.7, w: 0.42, d: 0.33, z: 0.004 }, { y: 0.93, w: 0.39, d: 0.29, z: 0.02 }];
  const look: ArmLook = { skin, sleeve: [shirt, 0xd8d2c2], long: 0.6, cuff: 0xe6e0d0, w: 1.06 };
  const fold = (a: number, t: number): number => 0.007 * Math.cos(a * 9) * (1 - t);
  const glass = both((s) => { const p = onFace(s * 0.077, 1.698, 0.03); return [paint(new THREE.TorusGeometry(0.052, 0.0055, 5, 18).rotateY(s * 0.28).translate(...p), 0x2b2320), tube([[p[0] + s * 0.05, 1.706, p[2] - 0.014, 0.009], [s * 0.196, 1.704, 0.01, 0.009]], 0x2b2320, { seg: 5, steps: 3 })]; });
  return person('Uncle', 'Lungi, white shirt, belly and grey moustache', [
    ...head({ skin, brow: 0x9a938c, old: true, smile: 0.008 }), hair([0xc9c3bb, grey], 1.925, 1.665, 1.56, (a, t) => 0.02 * THREE.MathUtils.smoothstep(Math.abs(a), 0.9, 1.5) * (1 - 0.5 * t) + 0.004),
    ...moustache(0xd2ccc4, 0.085, 0.036, 0.012), ...glass, tube([[-0.026, 1.706, faceZ(0, 1.7) + 0.034, 0.009], [0.026, 1.706, faceZ(0, 1.7) + 0.034, 0.009]], 0x2b2320, { seg: 5, steps: 2 }),
    loft([{ ...BELLY[0], y: 0.82, w: 0.468, d: 0.405, z: 0.022 }, ...BELLY.slice(1)], [shirt, 0xd9d3c4], { seg: 22, steps: 14 }), ...collar(0xeae4d4), ...buttons(BELLY, 0.92, 1.36, 5, 0x8f8a80), ...pocket(BELLY, 0.62, 1.24, 0xe9e3d3, 0xe0dac9),
    ball(onRing(ringAt(BELLY, 1.29), 0.55, 0.012), [0.012, 0.06, 0.012], 0x2458a8, 6),
    loft(L, [lungi, dark(lungi, 0.8)], { seg: 30, steps: 9, wave: fold }), ...[0.2, 0.235, 0.5, 0.77].map((y, i) => loft([ringAt(L, y - (i ? 0.007 : 0.018)), ringAt(L, y + (i ? 0.007 : 0.018))], i ? 0xe8e2cf : 0xc9983a, { seg: 30, steps: 2, grow: 0.004, open: 'both', wave: (a) => fold(a, (y - 0.14) / 0.79) })),
    ...arm(1, { elbow: [0.315, 1.15, -0.01], wrist: [0.22, 1.06, 0.215], fist: true }, look), ...arm(-1, HANG(-1, 0.035), look),
    // Tea.
    ...tag(PART.itemL, [loft([{ y: 1.05, w: 0.046, d: 0.046, x: 0.155, z: 0.262 }, { y: 1.115, w: 0.062, d: 0.062, x: 0.155, z: 0.262 }], 0xdfe9ea, { seg: 12, steps: 2 }), loft([{ y: 1.108, w: 0.052, d: 0.052, x: 0.155, z: 0.262 }, { y: 1.118, w: 0.054, d: 0.054, x: 0.155, z: 0.262 }], 0xa8693a, { seg: 12, steps: 2 })]),
    ...sandals(skin, 0x5a3a22, 0.1),
  ]);
}

function driver(): Design {
  const skin = 0x7c492c, khaki = 0xb08d52, vest = 0xf1ece0, towel = 0xc7362e;
  const look: ArmLook = { skin, sleeve: [khaki, dark(khaki, 0.85)], long: 0.6, cuff: dark(khaki, 1.12) };
  const tw: V3[] = [[-0.105, 1.13, 0.178], [-0.12, 1.3, 0.176], [-0.128, 1.44, 0.085], [-0.128, 1.468, -0.02], [-0.125, 1.4, -0.12], [-0.12, 1.2, -0.158]];
  const tw2 = tw.map((q) => [q[0] - 0.09, q[1] - (q[1] > 1.4 ? 0.05 : 0), q[2] - (Math.abs(q[2]) > 0.1 ? Math.sign(q[2]) * 0.024 : 0)] as V3);
  const m2 = (k: number): V3[] => tw.map((q, i) => [q[0] + (tw2[i][0] - q[0]) * k, q[1] + (tw2[i][1] - q[1]) * k, q[2] + (tw2[i][2] - q[2]) * k] as V3);
  return person('Auto driver', 'Open khaki shirt, towel and a big moustache', [
    ...head({ skin, brow: BLACK, smile: 0.014 }), hair([0x33282a, BLACK], 1.83, 1.655, 1.555, (a, t) => 0.016 + 0.02 * t + 0.008 * Math.sin(a * 7) * t), ...moustache(BLACK, 0.092, 0.036, 0.018),
    loft(MAN, [vest, 0xd8d2c4], { seg: 20 }), openShirt(khaki, 0.5), ...collar(dark(khaki, 0.92), 1),
    sheet(tw, tw2, [towel, dark(towel, 0.85)], 18, 4, 0.01), sheet(m2(0.25), m2(0.33), 0xf6eee0, 18, 1, 0.012), sheet(m2(0.67), m2(0.75), 0xf6eee0, 18, 1, 0.012),
    ...arm(1, HANG(1, 0.01), look), ...arm(-1, { elbow: [-0.3, 1.14, -0.02], wrist: [-0.27, 0.98, 0.14], fist: true }, look),
    // His keys.
    ...tag(PART.itemR, [paint(new THREE.TorusGeometry(0.02, 0.004, 5, 12).translate(-0.255, 0.86, 0.19), 0xd9d9d9), ball([-0.255, 0.82, 0.19], [0.018, 0.05, 0.006], 0xe2b23c, 6)]),
    ...legs({ cloth: [khaki, dark(khaki, 0.8)], wide: 1.05, short: 0.15, hem: dark(khaki, 0.92) }), ...sandals(skin, 0x3a2618),
  ]);
}

function shades(frame: number): G[] {
  return [
    ...both((s) => { const q = onFace(s * 0.076, 1.7, 0.026); return [ball(q, [0.1, 0.078, 0.022], [0x2a3140, 0x11151d], 12, [0, s * 0.3, s * -0.06]), tube([[q[0] + s * 0.046, 1.712, q[2] - 0.012, 0.01], [s * 0.194, 1.704, 0.01, 0.01]], frame, { seg: 5, steps: 3 })]; }), tube([[-0.03, 1.712, faceZ(0, 1.7) + 0.03, 0.009], [0.03, 1.712, faceZ(0, 1.7) + 0.03, 0.009]], frame, { seg: 5, steps: 2 }),
  ];
}
const KHAKI = 0xb9945a, KHAKI2 = 0xa07d47;
function shoulderFlaps(tint: number, mark: number, w = 1): G[] {
  return both((s) => [tube([[s * 0.095 * w, 1.462, 0, 0.066, 0.02], [s * 0.15 * w, 1.442, 0, 0.07, 0.02], [s * 0.2 * w, 1.42, 0, 0.074, 0.02], [s * 0.232 * w, 1.396, 0, 0.074, 0.02]], tint, { seg: 8, steps: 6, side: [0, 0, 1] }),
    ...[0.175, 0.2].map((x) => ball([s * x * w, 1.441 - (x - 0.175) * 0.55, 0], [0.012, 0.014, 0.054], mark, 7))]);
}
function peakedCap(tint: number, bandTint: number, badge: number): G[] {
  const lean = (g: G): G => g.translate(0, -1.8, 0).rotateX(-0.06).translate(0, 1.8, -0.004);
  return [
    loft([{ y: 1.815, w: 0.398, d: 0.402, n: 2.1 }, { y: 1.868, w: 0.402, d: 0.408, n: 2.1 }], bandTint, { seg: 24, steps: 2 }),
    loft([{ y: 1.862, w: 0.4, d: 0.406, n: 2.1 }, { y: 1.91, w: 0.475, d: 0.48, z: 0.004, n: 2.1 }, { y: 1.945, w: 0.482, d: 0.486, z: 0.006, n: 2.1 }, { y: 1.972, w: 0.4, d: 0.41, z: 0, n: 2.1 }, { y: 1.98, w: 0.2, d: 0.2, n: 2 }], [tint, dark(tint, 0.85)], { seg: 24, steps: 12 }),
    sheet([-0.95, -0.5, 0, 0.5, 0.95].map((a) => [Math.sin(a) * 0.202, 1.828, Math.cos(a) * 0.202] as V3), [-0.9, -0.5, 0, 0.5, 0.9].map((a) => [Math.sin(a) * 0.225, 1.8 - 0.012 * Math.cos(a), Math.cos(a) * 0.3 - 0.01] as V3), 0x1b1719, 12, 3, 0.008),
    tube([-0.8, 0, 0.8].map((a) => [Math.sin(a) * 0.206, 1.834, Math.cos(a) * 0.208, 0.012] as P), badge, { seg: 5, steps: 9 }),
    ball([0, 1.895, 0.232], [0.05, 0.056, 0.02], badge, 9), ball([0, 1.895, 0.243], [0.024, 0.028, 0.01], 0x9c1f2b, 7),
  ].map(lean);
}

function constable(o: Dress = {}): Design {
  const skin = 0x9a603c, look: ArmLook = { skin, sleeve: [KHAKI, dark(KHAKI, 0.86)], long: 0.6, cuff: KHAKI2, w: 1.06 };
  const lathi = (g: G): G => tag(PART.itemR, [g])[0];
  const made = person('Police constable', '1 to 3 stars: khaki, cap and lathi', [
    ...head({ skin, brow: BLACK, smile: 0.002, angry: 0.7 }), hair(BLACK, 1.84, 1.67, 1.59, (_, t) => 0.018 * (1 - t)), ...moustache(BLACK, 0.088, 0.032, 0.014), ...peakedCap(KHAKI, 0x7a1f2a, 0xe7bd4a),
    loft(tucked(MAN), [KHAKI, dark(KHAKI, 0.86)], { seg: 22, steps: 12 }), ...collar(KHAKI2), on(MAN, [[0, 1.02], [0, 1.2], [0, 1.4]], 0.032, dark(KHAKI, 0.94), 0.005, 0.01), ...buttons(MAN, 1.06, 1.36, 5, 0xe7bd4a, 0.013), ...pocket(MAN, 0.62, 1.255, KHAKI2, dark(KHAKI2, 0.92)), ...pocket(MAN, -0.62, 1.255, KHAKI2, dark(KHAKI2, 0.92)),
    ...shoulderFlaps(KHAKI2, 0x7a1f2a), ...belt(MAN, 0.975, 0x4a2a18, 0xe7bd4a),
    // Whistle cord.
    tube([[0.15, 1.45, 0.05, 0.012], [0.12, 1.35, 0.13, 0.012], [0.085, 1.27, 0.15, 0.012]], 0x7a1f2a, { seg: 5, steps: 8 }),
    ...arm(1, HANG(1, 0.01), look), ...arm(-1, { elbow: [-0.312, 1.15, -0.03], wrist: [-0.3, 1.02, 0.16], fist: true }, look),
    lathi(tube([[-0.262, 0.46, 0.29, 0.03], [-0.27, 0.96, 0.245, 0.032], [-0.282, 1.6, 0.19, 0.034]], [0xc08a4a, 0x9c6a34], { seg: 8, steps: 6 })), lathi(tube([[-0.262, 0.455, 0.29, 0.036], [-0.263, 0.5, 0.287, 0.036]], 0x3a2618, { seg: 8, steps: 2 })),
    ...legs({ cloth: [KHAKI, dark(KHAKI, 0.8)], w: 1.02, short: 0.17 }), ...shoes(0x4a2a18, 0x1e1512, { lace: 0x2a180e, high: true }),
  ], [() => words(['KURNOOL', 'POLICE'], MAN, Math.PI, 1.245, 0.26, 0.13, '#4a1119', null, 0.006), () => words(['POLICE'], MAN, -0.62, 1.325, 0.1, 0.028, '#ffffff', '#7a1f2a', 0.013)], o.armed);
  if (o.helmet) made.geometry = ridingHelmet(made.geometry);
  return made;
}

function inspector(o: Dress = {}): Design {
  const skin = 0xb87d55, look: ArmLook = { skin, sleeve: [KHAKI, dark(KHAKI, 0.86)], long: 0.6, cuff: KHAKI2, w: 0.92, small: 0.92, from: [0.172, 1.365, 0] };
  return person('Police inspector', '2 to 3 stars: gives the orders, sunglasses and radio', [
    ...head({ skin, brow: BLACK, woman: true, lash: true, smile: 0.001, angry: 0.5, lips: 0x96463e }), hair([0x33282a, BLACK], 1.835, 1.65, 1.585, (_, t) => 0.018 * (1 - t)), ball([0, 1.665, -0.205], [0.125, 0.12, 0.09], BLACK, 10), ...peakedCap(KHAKI, 0x1b2a4a, 0xf2f2f2),
    ...shades(0xcaa64a),
    loft(tucked(WOMAN), [KHAKI, dark(KHAKI, 0.86)], { seg: 22, steps: 16 }), ...collar(KHAKI2), ...buttons(WOMAN, 1.04, 1.36, 5, 0xf2f2f2), ...pocket(WOMAN, 0.66, 1.25, KHAKI2, dark(KHAKI2, 0.92)), ...pocket(WOMAN, -0.66, 1.25, KHAKI2, dark(KHAKI2, 0.92)), ...shoulderFlaps(KHAKI2, 0xf2d27a, 0.9), ...belt(WOMAN, 0.955, 0x4a2a18, 0xe7bd4a),
    ...arm(1, { elbow: [0.262, 1.17, -0.02], wrist: [0.15, 1.32, 0.17], fist: true }, look), ...arm(-1, { ...HANG(-1, -0.03), fist: o.armed }, { ...look, from: [-0.172, 1.365, 0] }),
    // Radio.
    ...tag(PART.itemL, [loft([{ y: 1.35, w: 0.05, d: 0.036, x: 0.112, z: 0.21, n: 5 }, { y: 1.49, w: 0.05, d: 0.036, x: 0.11, z: 0.2, n: 5 }], 0x20242b, { seg: 12, steps: 2 }), tube([[0.124, 1.49, 0.2, 0.012], [0.126, 1.58, 0.196, 0.008]], 0x111111, { seg: 5, steps: 2 }), ball([0.106, 1.47, 0.22], [0.012, 0.012, 0.008], 0xff4a3a, 5)]),
    loft([{ y: 0.84, w: 0.05, d: 0.1, x: -0.2, z: 0.02, n: 4 }, { y: 0.96, w: 0.056, d: 0.11, x: -0.196, z: 0.02, n: 4 }], 0x3a2114, { seg: 12, steps: 3 }),
    ...legs({ cloth: [KHAKI, dark(KHAKI, 0.8)], w: 0.98, wide: 0.94, short: 0.17 }), ...shoes(0x4a2a18, 0x1e1512, { lace: 0x2a180e, high: true, big: 0.93 }),
  ], [() => words(['KURNOOL', 'POLICE'], WOMAN, Math.PI, 1.24, 0.23, 0.12, '#4a1119', null, 0.006)], o.armed);
}

function commando(o: Dress = {}): Design {
  const skin = 0x8f5835, suit = 0x23262d, plate = 0x15171c, strap = 0x343943;
  const V: Ring[] = [{ y: 1.0, w: 0.42, d: 0.31, z: 0.004, n: 2.8 }, { y: 1.12, w: 0.445, d: 0.335, z: 0.006, n: 2.9 }, { y: 1.27, w: 0.45, d: 0.345, z: 0.006, n: 2.9 }, { y: 1.38, w: 0.385, d: 0.3, z: 0, n: 2.6 }, { y: 1.43, w: 0.29, d: 0.23, z: -0.004 }];
  const look: ArmLook = { skin, sleeve: [suit, dark(suit, 0.85)], long: 1, cuff: strap, glove: 0x101114, w: 1.14, small: 1.06, from: [0.21, 1.365, 0] };
  const mask = loft([{ ...HEAD[0], y: 1.505 }, ...HEAD.slice(1, 3), ringAt(HEAD, 1.645), ringAt(HEAD, 1.662)], [0x202329, 0x15171b], { seg: 20, steps: 9, grow: 0.009, open: 'top' });
  const pouch = (a: number, y: number): G[] => { const q = onRing(ringAt(V, y), a, 0.018); return [loft([{ y: y - 0.05, w: 0.082, d: 0.05, x: q[0], z: q[2], n: 5 }, { y: y + 0.05, w: 0.082, d: 0.05, x: q[0], z: q[2], n: 5 }], 0x2b2f38, { seg: 12, steps: 3 }), loft([{ y: y + 0.024, w: 0.088, d: 0.056, x: q[0], z: q[2], n: 5 }, { y: y + 0.054, w: 0.088, d: 0.056, x: q[0], z: q[2], n: 5 }], 0x3a404b, { seg: 12, steps: 2 })]; };
  const made = person('Black team', '4 and 5 stars: helmet, mask, vest and gloves', [
    ...head({ skin, brow: BLACK, smile: 0, angry: 1.4, masked: true }), mask, tube([[0, 1.676, faceZ(0, 1.67) + 0.014, 0.075, 0.04], [0, 1.645, faceZ(0, 1.65) + 0.012, 0.12, 0.066], [0, 1.59, faceZ(0, 1.59) - 0.004, 0.13, 0.04]], 0x1f2228, { seg: 10, steps: 7 }),
    // Helmet, open over the face, with goggles pushed up.
    hair([0x343943, 0x181a20], 1.842, 1.7, 1.6, () => 0.034, 28, 9),
    tube([-1.5, -0.75, 0, 0.75, 1.5].map((a) => [Math.sin(a) * 0.208, 1.868, Math.cos(a) * 0.212 - 0.006, 0.032, 0.016] as P), 0x0f1013, { seg: 6, steps: 13, side: [0, 1, 0] }),
    ...both((s) => [ball([s * 0.055, 1.878, 0.202], [0.112, 0.074, 0.05], 0x0f1013, 11, [-0.25, s * 0.22, 0]), ball([s * 0.055, 1.88, 0.217], [0.09, 0.054, 0.04], [0x5aa3b8, 0x1f4a5c], 11, [-0.25, s * 0.22, 0]), tube([[s * 0.2, 1.72, 0.03, 0.016, 0.01], [s * 0.165, 1.6, 0.05, 0.016, 0.01], [s * 0.07, 1.51, 0.075, 0.016, 0.01]], 0x0f1013, { seg: 5, steps: 8 })]),
    loft(MAN, [suit, dark(suit, 0.85)], { seg: 20 }), loft(V, [0x23262e, plate], { seg: 26, steps: 12 }),
    ...both((s) => [tube([[s * 0.13, 1.33, 0.165, 0.062, 0.03], [s * 0.145, 1.44, 0.08, 0.066, 0.034], [s * 0.145, 1.455, -0.03, 0.066, 0.034], [s * 0.13, 1.36, -0.155, 0.062, 0.03]], 0x2f343d, { seg: 7, steps: 11, side: [1, 0, 0] }), ball([s * 0.232, 1.392, 0], [0.12, 0.1, 0.17], [0x2f343d, plate], 11, [0, 0, s * -0.5])]),
    ...pouch(-0.5, 1.07), ...pouch(0, 1.07), ...pouch(0.5, 1.07), band(V, 1.02, 0.03, strap, 0.006), ...belt(MAN, 0.955, 0x0f1013, 0x59606c),
    ...arm(1, HANG(1, 0.05), look), ...arm(-1, { elbow: [-0.345, 1.15, -0.03], wrist: [-0.29, 1.0, 0.15], fist: true }, { ...look, from: [-0.21, 1.365, 0] }),
    ...tag(PART.armL, [ball([0.345, 1.145, -0.038], [0.09, 0.105, 0.085], 0x15171c, 9)]), ...tag(PART.armR, [ball([-0.345, 1.145, -0.038], [0.09, 0.105, 0.085], 0x15171c, 9)]), ...legBoth((s) => [ball([s * 0.1, 0.475, 0.07], [0.12, 0.14, 0.07], [0x343943, 0x15171c], 10)]),
    // Baton.
    ...tag(PART.itemR, [tube([[-0.262, 0.66, 0.2, 0.034], [-0.26, 0.95, 0.225, 0.032], [-0.262, 1.12, 0.235, 0.036]], 0x0c0d10, { seg: 8, steps: 5 })]),
    loft([{ y: 0.72, w: 0.06, d: 0.12, x: 0.2, z: 0.01, n: 4 }, { y: 0.9, w: 0.064, d: 0.13, x: 0.2, z: 0.01, n: 4 }], 0x15171c, { seg: 12, steps: 3 }), tube([[0.2, 0.9, 0.03, 0.036], [0.205, 0.97, 0.02, 0.034]], 0x2b2f38, { seg: 7, steps: 3 }),
    ...legs({ cloth: [suit, dark(suit, 0.82)], w: 1.04, wide: 1.1, short: 0.17 }), ...shoes(0x14151a, 0x0a0a0c, { lace: 0x3a404b, high: true, big: 1.08 }),
  ], [() => words(['KURNOOL', 'POLICE'], V, Math.PI, 1.26, 0.31, 0.15, '#f4f4f0', null, 0.006), () => words(['KURNOOL POLICE'], V, 0, 1.285, 0.25, 0.05, '#f4f4f0', '#15171c', 0.012)], o.armed);
  if (o.helmet) made.geometry = blackHelmet(made.geometry);
  return made;
}

/** Cloth over one shoulder, lying on the body in front and behind. */
function shawl(body: Ring[], s: 1 | -1, tint: number, edge: number, low: number, wide = 0.5): G[] {
  const line = (a: number, x: number, y: number): V3[] => [...[low, (low + 1.36) / 2, 1.36].map((q) => onRing(ringAt(body, q), s * a, 0.024)), [s * x, y, 0], ...[1.34, 1.15, low + 0.04].map((q) => onRing(ringAt(body, q), s * (Math.PI - a), 0.024))];
  const one = line(0.42, 0.115, 1.482), two = line(0.42 + wide, 0.222, 1.44), mix = (k: number): V3[] => one.map((p, i) => [0, 1, 2].map((j) => p[j] + (two[i][j] - p[j]) * k) as V3);
  return [sheet(one, two, [tint, dark(tint, 0.85)], 26, 5, 0.008), sheet(mix(-0.02), mix(0.1), edge, 26, 1, 0.003), sheet(mix(0.9), mix(1.02), edge, 26, 1, 0.003)];
}
function bagStraps(body: Ring[], tint: number): G[] {
  return both((s) => [tube([[...onRing(ringAt(body, 1.05), s * 1.25, 0.012), 0.034, 0.012], [...onRing(ringAt(body, 1.22), s * 0.66, 0.014), 0.036, 0.012], [...onRing(ringAt(body, 1.36), s * 0.62, 0.014), 0.036, 0.012], [s * 0.1, 1.465, -0.02, 0.036, 0.014], [s * 0.1, 1.38, -0.12, 0.036, 0.014]], tint, { seg: 6, steps: 14, side: [1, 0, 0] })]);
}
const box = (x: number, y: number, z: number, w: number, h: number, d: number, tint: Tint, n = 5): G => loft([{ y: y - h / 2, w, d, x, z, n }, { y: y + h / 2, w, d, x, z, n }], tint, { seg: 16, steps: 2 });
const HOLD = (s: number): Arm => ({ elbow: [s * 0.3, 1.14, -0.02], wrist: [s * 0.27, 0.98, 0.14], fist: true });
const WAIST = (s: number): Arm => ({ elbow: [s * 0.315, 1.15, -0.01], wrist: [s * 0.22, 1.06, 0.215], fist: true });
/** Swept hair on top: how high, how messy. */
function locks(tints: [number, number], high: number, mess = 0): G[] {
  return [-3, -2, -1, 0, 1, 2, 3].map((i) => {
    const x = i * 0.042, k = 1 - (i / 4.4) ** 2, z = faceZ(Math.min(0.15, Math.abs(x)), 1.84), m = mess * (i % 2 ? 1 : -1);
    return tube([[x + m, 1.835 - Math.abs(m), z - 0.008, 0.05, 0.034], [x + m * 0.6, 1.88 + high * 0.5 * k, z, 0.082, 0.05], [x + 0.012, 1.93 + high * k, z - 0.07, 0.088, 0.054], [x * 0.8 + 0.012, 1.93 + high * 0.5 * k, z - 0.18, 0.05, 0.04]] as P[], tints, { seg: 9, steps: 11 });
  });
}

function shopkeeper(): Design {
  const skin = 0xa9704a, shirt = 0xd98a94, look: ArmLook = { skin, sleeve: [shirt, dark(shirt, 0.86)], long: 0.6, cuff: dark(shirt, 0.92), w: 1.08 };
  const body: Ring[] = [{ ...BELLY[0], y: 0.82, w: 0.468, d: 0.405, z: 0.022 }, ...BELLY.slice(1)];
  return person('Shopkeeper', 'Kirana shop: striped shirt, account book, pencil behind the ear', [
    ...head({ skin, brow: BLACK, smile: 0.024, angry: -0.4 }), hair([0x3a2e2e, BLACK], 1.85, 1.665, 1.565, (a, t) => 0.012 + 0.014 * t + 0.01 * Math.max(0, Math.sin(a + 0.6)), 30), ...moustache(BLACK, 0.066, 0.022, 0.002),
    tube([[-0.214, 1.742, 0.12, 0.016], [-0.222, 1.722, -0.06, 0.016]], 0xf0b52a, { seg: 6, steps: 2 }), tube([[-0.213, 1.7445, 0.142, 0.005], [-0.214, 1.742, 0.12, 0.015]], 0x2a2320, { seg: 6, steps: 2 }),
    loft(body, [shirt, dark(shirt, 0.88)], { seg: 24, steps: 14 }), ...Array.from({ length: 13 }, (_, i) => on(body, [0.85, 0.98, 1.1, 1.24, 1.36].map((y) => [0.24 + (i * (Math.PI * 2 - 0.48)) / 12, y] as [number, number]), 0.011, 0xf6e6e2, 0.0015, 0.008)),
    ...collar(dark(shirt, 0.94)), ...buttons(BELLY, 0.94, 1.36, 5, 0xffffff), ...pocket(BELLY, 0.62, 1.25, dark(shirt, 0.95), dark(shirt, 0.88)),
    ...arm(1, WAIST(1), look), ...arm(-1, HANG(-1, 0.035), look),
    // His account book.
    ...tag(PART.itemL, [...[box(0.135, 1.13, 0.262, 0.15, 0.2, 0.034, 0xa3202e), box(0.139, 1.13, 0.262, 0.15, 0.185, 0.024, 0xf4eedd), box(0.12, 1.13, 0.262, 0.03, 0.202, 0.037, 0x6e141f)].map((g) => g.translate(0, -1.13, 0).rotateZ(-0.12).translate(0, 1.13, 0))]),
    ...legs({ cloth: [0x5a5550, 0x48443f], w: 1.12, wide: 1.1 }), ...sandals(skin, 0x5a3a22),
  ]);
}

function kid(): Design {
  const skin = 0xb27a50, white = 0xf6f3ea, navy = 0x27375f, bag = 0x2a78b8, look: ArmLook = { skin, sleeve: [white, 0xdcd8cc], long: 0.6, cuff: 0xe8e4d8, w: 1.04 };
  return person('School kid', 'School uniform, tie, school bag and a cricket bat', [
    ...head({ skin, brow: BLACK, smile: 0.03, angry: -1 }), hair([0x33282a, BLACK], 1.835, 1.67, 1.57, (_, t) => 0.012 + 0.016 * t), ...locks([0x3a2c2c, BLACK], 0.02, 0.022),
    loft(tucked(MAN), [white, 0xdedacf], { seg: 22, steps: 12 }), ...collar(0xece8dc), on(MAN, [[0, 1.415], [0, 1.3], [0, 1.13]], 0.05, 0x9c1f2f, 0.012, 0.016), ball(onRing(ringAt(MAN, 1.42), 0, 0.022), [0.05, 0.04, 0.03], 0x7d1724, 8), ...[1.34, 1.24].map((y) => on(MAN, [[-0.09, y + 0.012], [0.09, y - 0.012]], 0.012, 0xf0c33c, 0.021, 0.006)), ...belt(MAN, 0.965, 0x9c1f2f, 0xd9d9d9),
    ...arm(1, HANG(1), look), ...arm(-1, HOLD(-1), look),
    // Shorts, socks and shoes.
    ...legBoth((s) => [tube([[s * 0.078, 0.955, 0, 0.17, 0.195], [s * 0.084, 0.82, 0, 0.186, 0.206], [s * 0.094, 0.66, 0.002, 0.182, 0.196], [s * 0.098, 0.54, 0.002, 0.188, 0.2]], [navy, dark(navy, 0.8)], { seg: 13, steps: 9, round: false }), tube([[s * 0.095, 0.62, 0.002, 0.128], [s * 0.1, 0.47, 0.008, 0.122], [s * 0.104, 0.3, -0.004, 0.112], [s * 0.105, 0.12, -0.006, 0.086]], skin, { seg: 11, steps: 9 }), tube([[s * 0.104, 0.33, -0.003, 0.122], [s * 0.105, 0.2, -0.005, 0.112], [s * 0.105, 0.09, -0.006, 0.1]], 0xf4f1e8, { seg: 11, steps: 5, round: false }), tube([[s * 0.104, 0.335, -0.003, 0.128], [s * 0.104, 0.305, -0.003, 0.127]], navy, { seg: 11, steps: 2, round: false })]),
    loft([{ y: 0.82, w: 0.16, d: 0.1 }, { y: 0.96, w: 0.31, d: 0.2 }], navy, { seg: 14, steps: 4 }), ...shoes(0x1c1a1e, 0x0f0e11, { lace: 0x3a383e }),
    loft([{ y: 0.95, w: 0.3, d: 0.15, z: -0.2, n: 3.4 }, { y: 1.05, w: 0.33, d: 0.2, z: -0.205, n: 3.4 }, { y: 1.3, w: 0.32, d: 0.19, z: -0.2, n: 3 }, { y: 1.4, w: 0.24, d: 0.12, z: -0.18, n: 2.6 }], [bag, dark(bag, 0.8)], { seg: 18 }), box(0, 1.08, -0.312, 0.22, 0.16, 0.05, 0xf0b52a, 3.5), ...bagStraps(MAN, dark(bag, 0.75)),
    // Cricket bat.
    ...tag(PART.itemR, [tube([[-0.246, 1.02, 0.17, 0.034], [-0.25, 0.8, 0.22, 0.034]], 0xb3282e, { seg: 8, steps: 4 }), ...[loft([{ y: 0.3, w: 0.1, d: 0.036, n: 4 }, { y: 0.42, w: 0.112, d: 0.052, n: 4 }, { y: 0.72, w: 0.11, d: 0.04, n: 4 }, { y: 0.81, w: 0.045, d: 0.034, n: 3 }], [0xe8c88c, 0xd6b06c], { seg: 14, steps: 9 }), box(0, 0.6, 0.012, 0.1, 0.09, 0.034, 0x2a78b8, 4)].map((g) => g.translate(0, -0.8, 0).rotateX(-0.2).translate(-0.25, 0.8, 0.22))]),
  ]);
}

function teaSeller(): Design {
  const skin = 0x85502f, vest = 0xf2eee3, lungi = 0x7a3a52, cloth = 0xefe6d2, steel: Tint = [0xd9dcdf, 0x9a9fa5];
  const L: Ring[] = [{ y: 0.46, w: 0.44, d: 0.35, z: 0.006 }, { y: 0.66, w: 0.42, d: 0.325, z: 0.004 }, { y: 0.88, w: 0.38, d: 0.274 }, { y: 0.965, w: 0.368, d: 0.258 }];
  const fold = (a: number, t: number): number => 0.008 * Math.cos(a * 8) * (1 - t), look: ArmLook = { skin, sleeve: vest, long: 0, w: 0.98 };
  return person('Tea seller', 'Vest, folded lungi, head cloth, kettle and glasses of tea', [
    ...head({ skin, brow: BLACK, smile: 0.024, angry: -0.4 }), beard(0x4a3830, 0.004, 1.56), ...moustache(0x2c2220, 0.07, 0.024, 0), hair(BLACK, 1.85, 1.675, 1.57, () => 0.01),
    loft([{ y: 1.83, w: 0.385, d: 0.39, z: -0.004 }, { y: 1.9, w: 0.4, d: 0.4, z: -0.006 }, { y: 1.955, w: 0.3, d: 0.31, z: -0.01 }, { y: 1.98, w: 0.12, d: 0.12, z: -0.01 }], [cloth, dark(cloth, 0.8)], { seg: 20, steps: 8 }),
    ...[[0.024, 0, 1.862, 0.196, cloth], [-0.026, 0.5, 1.878, 0.2, dark(cloth, 0.93)], [0.01, 1.4, 1.918, 0.172, cloth]].map(([tilt, turn, y, rad, tint]) => tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.sin(a) * rad, y + tilt * Math.cos(a + turn), Math.cos(a) * rad - 0.004, 0.062, 0.044] as P; }), tint, { seg: 8, steps: 34, side: [0, 1, 0], round: false })),
    tube(Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return [Math.sin(a) * 0.219, 1.862 + 0.024 * Math.cos(a), Math.cos(a) * 0.219 - 0.004, 0.012, 0.008] as P; }), 0xb3282e, { seg: 5, steps: 34, side: [0, 1, 0], round: false }), ball([-0.17, 1.86, 0.12], [0.075, 0.065, 0.07], dark(cloth, 0.9), 9), sheet([[-0.2, 1.87, 0.11], [-0.235, 1.8, 0.1], [-0.245, 1.72, 0.085]], [[-0.18, 1.86, 0.15], [-0.225, 1.79, 0.15], [-0.25, 1.71, 0.14]], cloth, 6, 2, 0.006),
    loft([{ ...MAN[0], y: 0.9, w: 0.35, d: 0.236 }, ...MAN.slice(1)], skin, { seg: 20 }), loft([{ ...ringAt(MAN, 0.92) }, ...MAN.slice(1, 4), { ...ringAt(MAN, 1.3) }], [vest, 0xd9d4c6], { seg: 22, steps: 10, grow: 0.007, open: 'top' }), ...both((s) => [tube([[...onRing(ringAt(MAN, 1.27), s * 0.7, 0.004), 0.12, 0.02], [...onRing(ringAt(MAN, 1.37), s * 0.78, 0.006), 0.088, 0.018], [s * 0.118, 1.452, 0, 0.062, 0.022], [...onRing(ringAt(MAN, 1.36), s * (Math.PI - 0.78), 0.004), 0.07, 0.018], [...onRing(ringAt(MAN, 1.27), s * (Math.PI - 0.7), 0.004), 0.12, 0.02]], vest, { seg: 7, steps: 16, side: [1, 0, 0] })]),
    loft(L, [lungi, dark(lungi, 0.82)], { seg: 34, steps: 8, wave: fold }), ...[0.5, 0.58, 0.66, 0.74, 0.82].map((y) => loft([ringAt(L, y - 0.006), ringAt(L, y + 0.006)], 0xe6c07a, { seg: 34, steps: 2, grow: 0.003, open: 'both', wave: (a) => fold(a, (y - 0.46) / 0.5) })), tube([[-0.1, 0.96, 0.135, 0.06, 0.04], [0.02, 0.945, 0.15, 0.075, 0.05], [0.11, 0.965, 0.132, 0.05, 0.036]], dark(lungi, 1.1), { seg: 8, steps: 8, side: [0, 1, 0] }),
    ...legBoth((s) => [tube([[s * 0.095, 0.62, 0.004, 0.13], [s * 0.1, 0.44, 0.012, 0.112], [s * 0.104, 0.3, -0.004, 0.106], [s * 0.105, 0.1, -0.008, 0.074]], skin, { seg: 11, steps: 9 })]), ...sandals(skin, 0x3a2618),
    ...arm(1, HOLD(1), look), ...arm(-1, HOLD(-1), look),
    // Kettle.
    ...tag(PART.itemR, [loft([{ y: 0.58, w: 0.16, d: 0.16, x: -0.25, z: 0.2 }, { y: 0.63, w: 0.205, d: 0.205, x: -0.25, z: 0.2 }, { y: 0.7, w: 0.19, d: 0.19, x: -0.25, z: 0.2 }, { y: 0.755, w: 0.1, d: 0.1, x: -0.25, z: 0.2 }], steel, { seg: 18, steps: 9 }), ball([-0.25, 0.77, 0.2], [0.035, 0.03, 0.035], 0x2a2320, 7), tube([[-0.25, 0.63, 0.29, 0.05], [-0.25, 0.68, 0.35, 0.036], [-0.25, 0.755, 0.385, 0.026]], steel, { seg: 8, steps: 7 }), tube([[-0.25, 0.73, 0.115, 0.014], [-0.25, 0.85, 0.12, 0.016], [-0.25, 0.9, 0.2, 0.022], [-0.25, 0.85, 0.28, 0.016], [-0.25, 0.73, 0.285, 0.014]], 0x2a2320, { seg: 6, steps: 14 })]),
    // Four glasses of tea in a wire holder.
    ...tag(PART.itemL, [box(0.25, 0.655, 0.2, 0.2, 0.014, 0.2, 0x8d9298, 3), tube([[0.25, 0.655, 0.2, 0.012], [0.25, 0.9, 0.2, 0.014]], 0x8d9298, { seg: 6, steps: 2 }), tube([[0.25, 0.895, 0.165, 0.018], [0.25, 0.9, 0.235, 0.018]], 0x8d9298, { seg: 6, steps: 2 })]),
    ...tag(PART.itemL, [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => [loft([{ y: 0.662, w: 0.05, d: 0.05, x: 0.25 + x * 0.05, z: 0.2 + z * 0.05 }, { y: 0.722, w: 0.062, d: 0.062, x: 0.25 + x * 0.05, z: 0.2 + z * 0.05 }], [0xc98a50, 0xa8693a], { seg: 12, steps: 2 }), loft([{ y: 0.72, w: 0.062, d: 0.062, x: 0.25 + x * 0.05, z: 0.2 + z * 0.05 }, { y: 0.745, w: 0.066, d: 0.066, x: 0.25 + x * 0.05, z: 0.2 + z * 0.05 }], 0xe6eeee, { seg: 12, steps: 2 })])]),
  ]);
}

function doctor(): Design {
  const skin = 0xba8058, coat = 0xf7f7f4, top = 0x2f8f8a;
  const C: Ring[] = [{ y: 0.58, w: 0.45, d: 0.33 }, { y: 0.86, w: 0.385, d: 0.29 }, { y: 0.95, w: 0.365, d: 0.268 }, { y: 1.05, w: 0.335, d: 0.246 }, { y: 1.15, w: 0.348, d: 0.25, z: 0.008 }, { y: 1.25, w: 0.368, d: 0.27, z: 0.018 }, ...WOMAN.slice(5)];
  const look: ArmLook = { skin, sleeve: [coat, 0xd9dcdc], long: 1, cuff: 0xe8eaea, w: 1.0, small: 0.92, from: [0.178, 1.365, 0] };
  const pipe = 0x2b2f38;
  return person('Doctor', 'White coat, stethoscope, name badge and file', [
    ...head({ skin, brow: BLACK, woman: true, lash: true, lips: 0xa8504a, smile: 0.02, angry: -0.45 }), hair([0x4a3535, BLACK], 1.832, 1.63, 1.555, combed(0.018), 48, 9),
    // Side parting, a loose fringe, and a ponytail.
    ...sweep([[...onFace(0.05, 1.878, 0.018), 0.07, 0.03], [...onFace(-0.05, 1.85, 0.022), 0.105, 0.034], [...onFace(-0.14, 1.79, 0.02), 0.1, 0.032], [-0.194, 1.68, 0.035, 0.05, 0.026]], [0x4a3535, BLACK], 0.034), ...sweep([[...onFace(0.055, 1.876, 0.018), 0.05, 0.03], [...onFace(0.13, 1.81, 0.018), 0.07, 0.032], [0.19, 1.69, 0.045, 0.04, 0.026]], [0x4a3535, BLACK]),
    tube([[0, 1.745, -0.185, 0.07], [0, 1.735, -0.245, 0.1], [0.01, 1.62, -0.27, 0.105], [0, 1.47, -0.235, 0.075], [-0.01, 1.38, -0.215, 0.03]], [0x4a3535, BLACK], { seg: 10, steps: 12 }), tube([[0, 1.75, -0.19, 0.082], [0, 1.745, -0.21, 0.082]], 0x2f8f8a, { seg: 10, steps: 2 }),
    ...both((s) => [ball([s * 0.197, 1.612, 0.004], [0.016, 0.016, 0.016], 0xf2f2f2, 6)]),
    loft([{ ...WOMAN[0], y: 0.82 }, ...WOMAN.slice(1)], [top, dark(top, 0.86)], { seg: 22, steps: 16 }), on(WOMAN, [[-0.6, 1.44], [0, 1.37], [0.6, 1.44]], 0.02, dark(top, 0.75), 0.004),
    openShirt(coat, 0.42, C, 0.58), ...both((s) => [sheet([[s * 0.088, 1.478, 0.01], [s * 0.1, 1.42, 0.085], onRing(ringAt(C, 1.3), s * 0.46, 0.028), onRing(ringAt(C, 1.17), s * 0.44, 0.026)], [[s * 0.125, 1.455, 0.01], [s * 0.15, 1.4, 0.075], onRing(ringAt(C, 1.29), s * 0.86, 0.03), onRing(ringAt(C, 1.17), s * 0.46, 0.028)], 0xe4e7e7, 10, 2, 0.004)]), ...pocket(C, 0.95, 0.85, 0xeef0f0, 0xdfe3e3).map((g) => g.translate(0.02, 0, 0.02)),
    tube([[-0.075, 1.27, 0.17, 0.014], [-0.1, 1.42, 0.112, 0.014], [-0.1, 1.49, -0.01, 0.014], [0, 1.5, -0.085, 0.014], [0.1, 1.49, -0.01, 0.014], [0.1, 1.42, 0.112, 0.014], [0.075, 1.27, 0.17, 0.014], [0.05, 1.17, 0.17, 0.014]], pipe, { seg: 6, steps: 34 }), ball([0.05, 1.155, 0.168], [0.046, 0.046, 0.02], 0xc9ced4, 10), tube([[-0.075, 1.28, 0.17, 0.014], [-0.055, 1.2, 0.17, 0.012]], 0xc9ced4, { seg: 6, steps: 3 }), tube([[-0.075, 1.28, 0.17, 0.014], [-0.1, 1.21, 0.168, 0.012]], 0xc9ced4, { seg: 6, steps: 3 }),
    ...arm(1, WAIST(1), look), ...arm(-1, HANG(-1, -0.01), { ...look, from: [-0.178, 1.365, 0] }),
    ...tag(PART.itemL, [...[box(0.13, 1.14, 0.262, 0.19, 0.25, 0.02, 0x2d66a8), box(0.13, 1.135, 0.274, 0.165, 0.22, 0.008, 0xfbfaf4), box(0.13, 1.255, 0.278, 0.07, 0.022, 0.014, 0xb9bec4)].map((g) => g.translate(0, -1.14, 0).rotateZ(-0.1).translate(0, 1.14, 0))]),
    ...legs({ cloth: [0x3a4a5c, 0x303d4c], w: 0.94, wide: 0.92 }), ...shoes(0xe9ecec, 0xffffff, { big: 0.92 }),
  ], [() => words(['DOCTOR'], C, -0.72, 1.215, 0.1, 0.03, '#ffffff', '#1f6f9c', 0.034)]);
}

const GANG = 0xb3182a;
function boss(o: Dress = {}): Design {
  const skin = 0x8a5433, shirt = 0x1f1d26, gold = 0xe7b437, white = 0xf6f2e6, L: Ring[] = [{ y: 0.05, w: 0.46, d: 0.39, z: 0.012 }, { y: 0.4, w: 0.45, d: 0.36, z: 0.01 }, { y: 0.7, w: 0.43, d: 0.335, z: 0.006 }, { y: 0.93, w: 0.39, d: 0.29, z: 0.02 }];
  const look: ArmLook = { skin, sleeve: [shirt, dark(shirt, 0.8)], long: 0.6, cuff: 0x34313e, w: 1.2, small: 1.06, from: [0.212, 1.368, 0] }, fold = (a: number, t: number): number => 0.01 * Math.cos(a * 10) * (1 - t * 0.9);
  const body: Ring[] = [{ ...BELLY[0], y: 0.82, w: 0.468, d: 0.405, z: 0.022 }, ...BELLY.slice(1).map((q) => ({ ...q, w: q.w * (q.y > 1.4 ? 1 : 1.04) }))];
  return person('Gang boss', 'Black shirt, white dhoti, red shawl, gold, a famous moustache', [
    ...head({ skin, brow: BLACK, smile: 0.002, angry: 0.9 }), hair([0x3a3030, BLACK], 1.852, 1.665, 1.56, (a, t) => 0.016 + 0.016 * t + 0.006 * Math.abs(Math.sin(a * 5)) * (1 - t), 46), ...shades(gold),
    ...both((s) => [tube([[...onFace(s * 0.004, 1.617, 0.012), 0.046, 0.028], [...onFace(s * 0.06, 1.606, 0.014), 0.046, 0.03], [...onFace(s * 0.115, 1.606, 0.012), 0.032, 0.022], [...onFace(s * 0.146, 1.645, 0.014), 0.014, 0.012]], BLACK, { seg: 8, steps: 11, side: [0, 1, 0] }), ball([s * 0.2, 1.628, 0.006], [0.02, 0.02, 0.02], gold, 7)]),
    loft(body, [shirt, dark(shirt, 0.82)], { seg: 24, steps: 14 }), ...collar(0x35323f), ...buttons(BELLY, 0.92, 1.36, 5, gold, 0.014),
    on(body, [[-0.75, 1.43], [-0.32, 1.33], [0, 1.29], [0.32, 1.33], [0.75, 1.43]], 0.02, gold, 0.014, 0.016), on(body, [[-0.85, 1.42], [-0.42, 1.27], [0, 1.2], [0.42, 1.27], [0.85, 1.42]], 0.015, gold, 0.016, 0.014), ball(onRing(ringAt(body, 1.185), 0, 0.02), [0.045, 0.05, 0.016], gold, 10),
    ...shawl(body, 1, GANG, gold, 0.98, 0.5),
    loft(L, [white, 0xd9d2c0], { seg: 44, steps: 9, wave: fold }), loft([ringAt(L, 0.055), ringAt(L, 0.12)], gold, { seg: 44, steps: 2, grow: 0.004, open: 'both', wave: (a) => fold(a, 0.02) }), on(L, [[0.16, 0.8], [0.2, 0.45], [0.24, 0.08]], 0.03, gold, 0.013, 0.01),
    ...arm(1, { elbow: [0.345, 1.15, -0.03], wrist: [0.3, 1.0, 0.15], fist: true }, look), ...arm(-1, { ...HANG(-1, 0.055), fist: o.armed }, { ...look, from: [-0.212, 1.368, 0] }),
    ...tag(PART.armR, [tube([[-0.346, 0.968, 0.043, 0.078], [-0.347, 0.944, 0.05, 0.078]], gold, { seg: 12, steps: 2, side: [0, 0, 1] })]), ...tag(PART.armL, [tube([[0.306, 1.02, 0.128, 0.08], [0.302, 1.008, 0.142, 0.08]], gold, { seg: 12, steps: 2, side: [0, 0, 1] })]),
    ...sandals(skin, 0x1c1614, 0.1),
  ], [], o.armed);
}

function gangMan(o: Dress = {}): Design {
  const skin = 0x74452a, tee = 0x25252b, look: ArmLook = { skin, sleeve: [tee, dark(tee, 0.82)], long: 0.3, w: 1.32, small: 1.08, from: [0.216, 1.366, 0] };
  const M: Ring[] = MAN.map((q) => ({ ...q, w: q.w * (q.y > 1.4 ? 1 : q.y > 1.2 ? 1.13 : 1.04), d: q.d * (q.y > 1.2 && q.y < 1.4 ? 1.12 : 1.04) }));
  const cargo = 0x5c5f4b;
  return person('Gang man', "The boss's men: black shirt, red arm cloth, iron rod", [
    ...head({ skin, brow: BLACK, smile: -0.004, angry: 1.3 }), hair([0x2c2423, BLACK], 1.846, 1.675, 1.59, () => 0.012, 30), beard(0x211918, 0.007, 1.562), ...moustache(0x211918, 0.062, 0.02, -0.006),
    // A scar through the eyebrow.
    tube([[...onFace(0.103, 1.802, 0.002), 0.005, 0.004], [...onFace(0.092, 1.772, 0.012), 0.012, 0.006], [...onFace(0.096, 1.744, 0.006), 0.005, 0.004]], 0xc08a6c, { seg: 5, steps: 5 }), ball([0.2, 1.628, 0.006], [0.02, 0.026, 0.014], 0xd9d9d9, 7),
    loft([{ ...M[0], y: 0.85 }, ...M.slice(1)], [tee, dark(tee, 0.82)], { seg: 24, steps: 13 }), on(M, [[-0.95, 1.445], [-0.4, 1.418], [0, 1.408], [0.4, 1.418], [0.95, 1.445]], 0.022, 0x3a3a42, 0.004), on(M, [[-0.7, 1.43], [-0.3, 1.33], [0, 1.3], [0.3, 1.33], [0.7, 1.43]], 0.013, 0xc9ced4, 0.012, 0.012),
    ...arm(1, HANG(1, 0.06), look), ...arm(-1, { elbow: [-0.35, 1.15, -0.03], wrist: [-0.3, 1.0, 0.15], fist: true }, { ...look, from: [-0.216, 1.366, 0] }),
    // The gang's red cloth, tied on the arm.
    ...tag(PART.armL, [tube([[0.296, 1.262, -0.006, 0.142], [0.305, 1.222, -0.008, 0.138]], GANG, { seg: 13, steps: 2, side: [0, 0, 1] }), ball([0.372, 1.245, -0.004], [0.035, 0.04, 0.04], dark(GANG, 0.85), 7), sheet([[0.375, 1.245, -0.02], [0.395, 1.19, -0.03], [0.39, 1.14, -0.02]], [[0.378, 1.245, 0.015], [0.4, 1.185, 0.025], [0.398, 1.13, 0.035]], GANG, 5, 2, 0.004), tube([[0.35, 0.985, 0.036, 0.086], [0.352, 0.945, 0.048, 0.084]], 0x17161a, { seg: 11, steps: 2, side: [0, 0, 1] })]),
    ...tag(PART.itemR, [tube([[-0.262, 0.36, 0.3, 0.028], [-0.272, 0.95, 0.24, 0.028], [-0.278, 1.16, 0.218, 0.028]], [0xa9adb3, 0x6f747b], { seg: 8, steps: 4 }), tube([[-0.271, 0.9, 0.245, 0.036], [-0.277, 1.1, 0.224, 0.036]], 0x2a2320, { seg: 8, steps: 2 })]),
    ...legs({ cloth: [cargo, dark(cargo, 0.82)], w: 1.05, wide: 1.16, short: 0.17 }), ...legBoth((s) => [box(s * 0.178, 0.6, 0.004, 0.05, 0.15, 0.13, dark(cargo, 0.92), 4), box(s * 0.18, 0.665, 0.004, 0.056, 0.03, 0.138, dark(cargo, 0.8), 4)]), ...belt(M, 0.9, 0x17161a, 0xb9bec4), ...shoes(0x2a2420, 0x120f0e, { lace: 0x6a5a48, high: true, big: 1.08 }),
  ], [], o.armed);
}

function thief(o: Dress = {}): Design {
  const skin = 0xa06a45, hood = 0x4c5560, mask = 0x1b1c21, look: ArmLook = { skin, sleeve: [hood, dark(hood, 0.84)], long: 1, cuff: dark(hood, 0.72), glove: 0x1e1f24, w: 1.12 };
  const H: Ring[] = [{ y: 0.84, w: 0.37, d: 0.265 }, { y: 0.9, w: 0.4, d: 0.29 }, { y: 1.02, w: 0.402, d: 0.288, z: 0.004 }, ...MAN.slice(3).map((q) => ({ ...q, w: q.w * 1.03, d: q.d * 1.06 }))];
  const cover = loft([{ ...HEAD[0], y: 1.505 }, ...HEAD.slice(1, 3), ringAt(HEAD, 1.645), ringAt(HEAD, 1.662)], [0x26272d, mask], { seg: 22, steps: 9, grow: 0.009, open: 'top' });
  return person('Thief', 'Hood, face cloth, gloves, stolen phone and a bag of cash', [
    ...head({ skin, brow: BLACK, masked: true, angry: -0.5 }), cover, tube([[0, 1.676, faceZ(0, 1.67) + 0.014, 0.075, 0.04], [0, 1.645, faceZ(0, 1.65) + 0.012, 0.12, 0.066], [0, 1.59, faceZ(0, 1.59) - 0.004, 0.13, 0.04]], 0x202127, { seg: 10, steps: 7 }),
    // Hood up, a bit of hair falling out.
    hair([dark(hood, 1.08), dark(hood, 0.8)], 1.868, 1.53, 1.5, (a, t) => 0.046 + 0.012 * Math.max(0, -Math.cos(a)) + 0.014 * t, 36, 9), tube(Array.from({ length: 13 }, (_, i) => { const a = -2.2 + (i / 12) * 4.4; return [Math.sin(a) * 0.178, 1.7 + Math.cos(a) * 0.175, 0.108 + 0.052 * Math.cos(a * 0.6), 0.032, 0.036] as P; }), dark(hood, 0.86), { seg: 8, steps: 26, side: [0, 0, 1] }), ...[-1, 0, 1].map((i) => tube([[...onFace(i * 0.035 - 0.03, 1.87, 0.012), 0.04, 0.026], [...onFace(i * 0.045 - 0.02, 1.828, 0.018), 0.04, 0.026], [...onFace(i * 0.05 + 0.01, 1.795, 0.01), 0.014, 0.012]], BLACK, { seg: 7, steps: 6 })),
    tube(Array.from({ length: 11 }, (_, i) => { const a = 0.3 + (i / 10) * (Math.PI * 2 - 0.6); return [Math.sin(a) * 0.13, 1.468 + 0.02 * (1 - Math.cos(a)) / 2, -0.006 + Math.cos(a) * 0.112, 0.03 + 0.036 * Math.min(1, Math.abs(Math.sin(a / 2)) * 1.6), 0.044] as P; }), dark(hood, 0.92), { seg: 9, steps: 22, side: [0, 1, 0] }),
    loft(H, [hood, dark(hood, 0.84)], { seg: 24, steps: 14 }), band(H, 0.862, 0.05, dark(hood, 0.72), 0.004), ...both((s) => [tube([[s * 0.05, 1.45, 0.095, 0.01], [s * 0.056, 1.36, 0.148, 0.01], [s * 0.052, 1.25 + s * 0.02, 0.158, 0.01]], 0xe9e6de, { seg: 5, steps: 7 }), sheet([onRing(ringAt(H, 1.08), 0, 0.012), onRing(ringAt(H, 1.08), s * 0.4, 0.012), onRing(ringAt(H, 1.0), s * 0.72, 0.01)], [onRing(ringAt(H, 0.93), 0, 0.012), onRing(ringAt(H, 0.93), s * 0.4, 0.012), onRing(ringAt(H, 0.93), s * 0.74, 0.01)], dark(hood, 0.9), 6, 2, 0.003)]),
    ...arm(1, { elbow: [0.29, 1.16, 0.0], wrist: [0.17, 1.25, 0.17], fist: true }, look), ...arm(-1, HOLD(-1), look),
    // Bag over the shoulder, too full to close.
    on(H, [[0.75, 1.42], [0.35, 1.28], [-0.2, 1.14], [-0.9, 1.02], [-1.5, 0.98]], 0.042, 0x6b4a2a, 0.012, 0.014),
    loft([{ y: 0.86, w: 0.24, d: 0.16, x: -0.03, z: -0.235 }, { y: 0.95, w: 0.36, d: 0.24, x: -0.03, z: -0.25 }, { y: 1.12, w: 0.34, d: 0.23, x: -0.02, z: -0.245 }, { y: 1.23, w: 0.17, d: 0.13, x: 0, z: -0.21 }, { y: 1.3, w: 0.24, d: 0.17, x: 0.01, z: -0.205 }], [0xa9865a, 0x7d5f3c], { seg: 20, steps: 13, open: 'top', wave: (a, t) => 0.006 * Math.sin(a * 6) * t }), tube(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [Math.sin(a) * 0.09, 1.23, -0.21 + Math.cos(a) * 0.07, 0.022] as P; }), 0x5a3f24, { seg: 6, steps: 16, side: [0, 1, 0], round: false }),
    ...[[-0.06, 0.2], [0, -0.1], [0.05, 0.35], [0.02, 0.7]].map(([x, t], i) => box(0, 0, 0, 0.075, 0.13, 0.012, i % 2 ? 0x7fae7a : 0xb48bc0, 6).rotateZ(t - 0.25).rotateY(i).translate(x, 1.32, -0.21 + (i % 2) * 0.03)),
    // The phone.
    ...tag(PART.itemR, [box(-0.25, 0.905, 0.215, 0.075, 0.15, 0.014, 0x16171c, 6), box(-0.25, 0.905, 0.2235, 0.066, 0.132, 0.004, 0x7fd0ea, 6)]),
    ...legs({ cloth: [0x3c4658, 0x2f3747], wide: 0.98 }), ...shoes(0x2a2c33, 0xe9e6de, { lace: 0xe9e6de }),
  ], [], o.armed);
}

const aunty = (o: Dress = {}): Design => sareeWoman({ name: 'Aunty', about: 'Silk saree with gold border, flowers in the hair', skin: o.skin ?? 0xa8683f, saree: o.saree ?? 0xb3224f, gold: o.gold ?? 0xe2ae35, blouse: o.blouse ?? 0x1f7a5a, hair: [0x4a3535, BLACK] });
const grandmother = (): Design => sareeWoman({ name: 'Grandmother', about: 'Cotton saree, grey bun, glasses and a walking stick', skin: 0x9c6642, saree: 0xcfc3dc, gold: 0x6d4a8f, blouse: 0x7d5a9c, hair: [0xd6d0c8, 0xaaa39b], old: true });
/** Everyone there is. The school kid is left out of the game until Bunny decides whether children walk about in it. */
export const DESIGNS = { player: hero, student: girl, aunty, uncle, driver, constable, inspector, commando, shopkeeper, kid, grandmother, teaSeller, doctor, boss, gangMan, thief } satisfies Record<string, (o?: Dress) => Design>;
export type Who = keyof typeof DESIGNS;
