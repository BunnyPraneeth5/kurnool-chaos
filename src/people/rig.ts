// A skeleton for the people. All bones stand unturned in the drawn pose, so a turn is always "from the drawn pose".
import * as THREE from 'three';
import type { V3 } from './shapes';

/** What a piece of a person moves with. `body` finds its own place by height. */
export const PART = { body: 0, armL: 1, armR: 2, itemL: 3, itemR: 4, legL: 5, legR: 6, footL: 7, footR: 8, lids: 9, lash: 10 } as const;
export interface ArmBind { s: 1 | -1; a: V3; e: V3; r: V3 }
export interface Side { s: 1 | -1; upper: THREE.Bone; fore: THREE.Bone; item: THREE.Bone; thigh: THREE.Bone; shin: THREE.Bone; foot: THREE.Bone; /** drawn directions of the arm */ up: THREE.Vector3; out: THREE.Vector3 }
export interface Rig { hips: THREE.Bone; chest: THREE.Bone; head: THREE.Bone; lids: THREE.Bone; /** the line on the edge of the eyelids */ lash: THREE.Bone; left: Side; right: Side; chestAt: THREE.Vector3; all: THREE.Bone[] }
/** What every figure of one design shares: where its joints are, and how its arms were drawn. */
export interface RigSpec { at: THREE.Vector3[]; parent: number[]; arms: { s: 1 | -1; ids: number[]; up: THREE.Vector3; out: THREE.Vector3 }[]; inverses: THREE.Matrix4[] }

export const HIP_Y = 0.9;
const KNEE_Y = 0.48, ANKLE_Y = 0.1;
export const LEG = { thigh: HIP_Y - KNEE_Y, shin: KNEE_Y - ANKLE_Y, foot: ANKLE_Y };

const S = THREE.MathUtils.smoothstep;
/** Falls from 1 to 0 as y goes from `lo` up to `hi`. */
const below = (y: number, lo: number, hi: number): number => 1 - S(y, lo, hi);

/** Bones are made in this order: hips, chest, head, lids, lash, then upper arm, forearm, item, thigh, shin and foot of each side. */
export const BONE = { hips: 0, chest: 1, head: 2 } as const;

/** Give the merged shape its bone weights (and its final form); returns what a figure needs to make its own bones. */
export function bindRig(g: THREE.BufferGeometry, arms: ArmBind[], shape: (x: number, y: number, z: number, hand?: boolean) => V3): RigSpec {
  if (arms.length !== 2) throw new Error('A person needs two arms');
  const left = arms.find((q) => q.s === 1)!, right = arms.find((q) => q.s === -1)!;
  const at: THREE.Vector3[] = [], parent: number[] = [];
  const bone = (p: V3, up = -1): number => {
    at.push(new THREE.Vector3(...p));
    return parent.push(up) - 1;
  };
  const hips = bone([0, HIP_Y, 0]), chest = bone([0, 1.02, 0], hips), head = bone(shape(0, 1.49, 0), chest), lids = bone(shape(0, 1.756, 0.14), head), lash = bone(shape(0, 1.704, 0.14), head);
  const side = (q: ArmBind): RigSpec['arms'][number] => {
    const a = shape(...q.a, true), e = shape(...q.e, true), r = shape(...q.r, true), out = new THREE.Vector3(...r).sub(new THREE.Vector3(...e)).normalize(), up = new THREE.Vector3(...e).sub(new THREE.Vector3(...a)).normalize();
    const upper = bone(a, chest), fore = bone(e, upper), item = bone([r[0] + out.x * 0.09, r[1] + out.y * 0.09, r[2] + out.z * 0.09], fore);
    const thigh = bone([q.s * 0.085, HIP_Y, 0], hips), shin = bone([q.s * 0.1, KNEE_Y, 0.006], thigh), foot = bone([q.s * 0.105, ANKLE_Y, -0.01], shin);
    return { s: q.s, ids: [upper, fore, item, thigh, shin, foot], up, out };
  };
  const L = side(left), R = side(right);
  const p = g.attributes.position, part = g.getAttribute('part'), index = new Uint16Array(p.count * 4), weight = new Float32Array(p.count * 4);
  const v = new THREE.Vector3(), e = new THREE.Vector3(), bend = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = part.getX(i), list: [number, number][] = [];
    const isL = k === PART.armL || k === PART.itemL || k === PART.legL || k === PART.footL, [upper, fore, item, thigh, shin, foot] = isL ? L.ids : R.ids, q = isL ? left : right, joint = isL ? L : R;
    if (k === PART.lids) list.push([lids, 1]);
    else if (k === PART.lash) list.push([lash, 1]);
    else if (k === PART.itemL || k === PART.itemR) list.push([item, 1]);
    else if (k === PART.armL || k === PART.armR) {
      e.set(...q.e);
      const f = S(bend.copy(joint.up).add(joint.out).normalize().dot(v.set(x, y, z).sub(e)), -0.045, 0.045), body = below(v.set(x, y, z).sub(e.set(...q.a)).dot(joint.up), -0.06, 0.045) * 0.8;
      list.push([chest, body * (1 - f)], [upper, (1 - body) * (1 - f)], [fore, f]);
    } else if (k === PART.legL || k === PART.legR) {
      const t = below(y, 0.84, 0.95), n = below(y, 0.41, 0.55);
      list.push([hips, 1 - t], [thigh, t * (1 - n)], [shin, t * n]);
    } else if (k === PART.footL || k === PART.footR) {
      const f = below(y, 0.085, 0.15);
      list.push([shin, 1 - f], [foot, f]);
    } else if (y < 0.92) {
      // Skirts, shirt tails and coats go along with the legs, more the lower they hang.
      const t = below(y, 0.5, 0.92), l = S(x, -0.13, 0.13), n = below(y, 0.36, 0.6);
      const w: [number, number][] = [[hips, 1 - t], [L.ids[3], t * l * (1 - n)], [R.ids[3], t * (1 - l) * (1 - n)], [L.ids[4], t * l * n], [R.ids[4], t * (1 - l) * n]];
      list.push(...w.sort((a, b) => b[1] - a[1]).slice(0, 4));
    } else {
      const c = S(y, 0.93, 1.12), h = S(y, 1.475, 1.535);
      list.push([hips, 1 - c], [chest, c * (1 - h)], [head, h]);
    }
    const sum = list.reduce((a, b) => a + b[1], 0);
    list.forEach(([b, w], j) => { index[i * 4 + j] = b; weight[i * 4 + j] = w / sum; });
    p.setXYZ(i, ...shape(x, y, z, k >= PART.armL && k <= PART.itemR));
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  g.deleteAttribute('part');
  return { at, parent, arms: [L, R], inverses: at.map((q) => new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z)) };
}

/** A set of bones for one figure, standing as drawn. */
export function makeRig(spec: RigSpec): Rig {
  const bones = spec.at.map((q, i) => {
    const b = new THREE.Bone();
    b.position.copy(q);
    if (spec.parent[i] >= 0) b.position.sub(spec.at[spec.parent[i]]);
    return b;
  });
  spec.parent.forEach((up, i) => { if (up >= 0) bones[up].add(bones[i]); });
  const [left, right] = spec.arms.map(({ s, ids, up, out }): Side => ({ s, up, out, upper: bones[ids[0]], fore: bones[ids[1]], item: bones[ids[2]], thigh: bones[ids[3]], shin: bones[ids[4]], foot: bones[ids[5]] }));
  return { hips: bones[0], chest: bones[1], head: bones[2], lids: bones[3], lash: bones[4], left, right, chestAt: spec.at[1], all: bones };
}
