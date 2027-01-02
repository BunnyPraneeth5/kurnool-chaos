// How people move: standing, walking, running, crouching, jumping, falling, hitting, aiming, emotes
// and sitting. Everything is worked out from a few numbers each frame; there are no recorded moves.
import * as THREE from 'three';
import type { EmoteId } from '../net/acts';
import type { Who } from './designs';
import { HIP_Y, LEG, type Rig, type Side } from './rig';
import type { V3 } from './shapes';

export type HitKind = 'punch' | 'swing' | 'slap' | 'kick' | 'cricket';
/** What the game puts in the right hand, by how it is held. */
export type Hold = 'none' | 'stick' | 'bat' | 'pistol' | 'long' | 'rocket' | 'throw';
/** How one person moves: everything is a multiplier or an angle in radians. */
interface Style {
  hit: HitKind; /** the hitting hand */ hand?: 1 | -1;
  /** What each hand holds in the design: hangs down straight, or stays with the hand. */ left?: 'hang' | 'firm'; right?: 'hang' | 'firm';
  /** Long part of it points down in the fist. */ down?: boolean;
  step?: number; sway?: number; lean?: number; arms?: number; look?: number; crouch?: number; /** a long skirt keeps the knees low */ skirt?: boolean;
}
const STYLE: Record<Who, Style> = {
  player: { hit: 'punch', sway: 1.1 },
  student: { hit: 'slap', hand: -1, sway: 1.2, step: 0.95, left: 'firm' },
  aunty: { hit: 'slap', hand: 1, left: 'hang', skirt: true, sway: 1.5, step: 0.8 },
  uncle: { hit: 'punch', left: 'hang', skirt: true, step: 0.85, sway: 1.2, lean: -0.06 },
  driver: { hit: 'punch', right: 'hang', sway: 1.1 },
  constable: { hit: 'swing', right: 'hang', arms: 1.1, lean: -0.03 },
  inspector: { hit: 'punch', left: 'firm', arms: 1.05, lean: -0.03 },
  commando: { hit: 'swing', right: 'firm', down: true, step: 1.05, arms: 0.8, sway: 0.6, lean: 0.06 },
  shopkeeper: { hit: 'slap', hand: 1, left: 'firm', sway: 1.4, step: 0.9, lean: -0.05 },
  kid: { hit: 'cricket', right: 'hang', down: true, arms: 1.2 },
  grandmother: { hit: 'swing', hand: 1, left: 'hang', down: true, skirt: true, step: 0.6, sway: 0.8, arms: 0.6 },
  teaSeller: { hit: 'kick', left: 'hang', right: 'hang', arms: 0.5 },
  doctor: { hit: 'slap', hand: 1, left: 'firm', step: 0.95 },
  boss: { hit: 'punch', skirt: true, step: 0.95, sway: 2, arms: 0.9, lean: -0.08 },
  gangMan: { hit: 'swing', right: 'firm', down: true, sway: 1.7 },
  thief: { hit: 'kick', right: 'firm', crouch: 0.16, lean: 0.12, look: 3 },
};

/** The shape of a step at one speed: leg swing, knee, arm swing, elbow, lean, twist and hop. */
export interface Gait { swing: number; knee: number; arm: number; elbow: number; lean: number; twist: number; hop: number }
const GAITS: [number, Gait][] = [
  [0, { swing: 0, knee: 0, arm: 0, elbow: 0, lean: 0, twist: 0, hop: 0 }],
  [1.35, { swing: 0.44, knee: 0.95, arm: 0.5, elbow: 0.22, lean: 0.03, twist: 0.13, hop: 0 }],
  [5, { swing: 0.74, knee: 1.5, arm: 0.78, elbow: 1.05, lean: 0.12, twist: 0.2, hop: 0.05 }],
  [9, { swing: 0.98, knee: 2, arm: 1.05, elbow: 1.5, lean: 0.24, twist: 0.25, hop: 0.085 }],
];
export function gaitAt(speed: number, out: Gait): Gait {
  const v = Math.min(GAITS[GAITS.length - 1][0], Math.max(0, speed));
  let i = 0;
  while (i < GAITS.length - 2 && v > GAITS[i + 1][0]) i++;
  const [v0, a] = GAITS[i], [v1, b] = GAITS[i + 1], k = (v - v0) / (v1 - v0);
  for (const q of Object.keys(a) as (keyof Gait)[]) out[q] = a[q] + (b[q] - a[q]) * k;
  return out;
}
const LEG_LENGTH = LEG.thigh + LEG.shin;
/** Metres covered by one full cycle (two steps), so that feet do not slide. */
export const strideOf = (swing: number, hop = 0): number => Math.max(0.25, 4 * LEG_LENGTH * Math.sin(swing) * (1 + 0.22 * Math.min(1, hop / 0.075)));
/** Legs never go faster than this many cycles a second. */
const FASTEST = 3.4;

const HIT_S = 0.55;
/** A hit in the game counts at once, so the arm starts already drawn back. */
const HIT_FROM = 0.27;

const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vd = new THREE.Vector3();
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const bump = (a: number, w: number): number => Math.exp(-((wrap(a) / w) ** 2));
const ease = (t: number): number => t * t * (3 - 2 * t);

/** One moment of a hit: arm directions for a right hand (x is mirrored for a left one), weapon turn, body turn. */
interface Key { t: number; up?: V3; out?: V3; /** other arm */ up2?: V3; out2?: V3; /** turn of the weapon: 0 points up, a quarter turn forward */ item?: number; /** the same for a thing drawn with its long part down (rest = 0) */ drop?: number; yaw?: number; lean?: number; /** kicking leg, forward */ leg?: number; knee?: number; step?: number }
const GUARD = { up: [-0.3, -0.92, 0.12] as V3, out: [0.18, 0.5, 0.85] as V3, up2: [0.3, -0.88, 0.3] as V3, out2: [-0.25, 0.62, 0.74] as V3 };
const HITS: Record<HitKind, Key[]> = {
  punch: [
    { t: 0, ...GUARD, yaw: 0, step: 0.2 },
    { t: 0.28, ...GUARD, up: [-0.5, -0.62, -0.6], out: [0.12, 0.2, 0.97], yaw: -0.5, lean: -0.04, step: 0.25 },
    { t: 0.46, ...GUARD, up: [-0.02, 0.03, 1], out: [0.14, 0.05, 1], yaw: 0.62, lean: 0.16, step: 0.5 },
    { t: 0.6, ...GUARD, up: [-0.02, -0.02, 1], out: [0.14, 0, 1], yaw: 0.6, lean: 0.16, step: 0.5 },
    { t: 1, ...GUARD, yaw: 0, step: 0.2 },
  ],
  swing: [
    { t: 0, ...GUARD, item: 0, drop: 0, yaw: 0, step: 0.2 },
    { t: 0.3, ...GUARD, up: [-0.5, 0.72, -0.3], out: [0.1, 0.75, -0.65], item: -0.75, drop: -3.93, yaw: -0.4, lean: -0.14, step: 0.2 },
    { t: 0.46, ...GUARD, up: [-0.1, 0.12, 1], out: [0.12, -0.25, 0.96], item: 1.5, drop: -1.37, yaw: 0.4, lean: 0.24, step: 0.55 },
    { t: 0.6, ...GUARD, up: [-0.05, -0.35, 0.95], out: [0.15, -0.6, 0.8], item: 2.0, drop: -0.79, yaw: 0.5, lean: 0.3, step: 0.55 },
    { t: 1, ...GUARD, item: 0, drop: 0, yaw: 0, step: 0.2 },
  ],
  slap: [
    { t: 0, ...GUARD, yaw: 0, step: 0.15 },
    { t: 0.3, ...GUARD, up: [-0.92, 0.05, -0.4], out: [-0.62, 0.55, 0.3], yaw: -0.7, step: 0.15 },
    { t: 0.46, ...GUARD, up: [-0.25, 0.05, 0.96], out: [0.35, 0.12, 0.92], yaw: 0.35, lean: 0.08, step: 0.4 },
    { t: 0.62, ...GUARD, up: [0.35, -0.12, 0.92], out: [0.85, 0, 0.5], yaw: 0.75, lean: 0.08, step: 0.4 },
    { t: 1, ...GUARD, yaw: 0, step: 0.15 },
  ],
  kick: [
    { t: 0, ...GUARD, step: 0.1, leg: 0, knee: 0.1 },
    { t: 0.28, ...GUARD, step: 0, leg: 0.75, knee: 1.7, lean: -0.08, yaw: -0.15 },
    { t: 0.46, ...GUARD, step: 0, leg: 1.5, knee: 0.08, lean: -0.42, yaw: 0.25 },
    { t: 0.58, ...GUARD, step: 0, leg: 1.4, knee: 0.15, lean: -0.38, yaw: 0.25 },
    { t: 0.8, ...GUARD, step: 0.1, leg: 0.5, knee: 1.1, lean: 0 },
    { t: 1, ...GUARD, step: 0.1, leg: 0, knee: 0.1 },
  ],
  cricket: [
    { t: 0, up: [0, -0.95, 0.35], out: [0.25, -0.9, 0.35], up2: [-0.1, -0.85, 0.5], out2: [-0.75, -0.6, 0.35], drop: 0.15, yaw: -0.5, step: 0.3 },
    { t: 0.3, up: [-0.4, -0.5, -0.65], out: [0, -0.3, -0.95], up2: [-0.35, -0.8, 0.2], out2: [-0.85, -0.45, -0.2], drop: 1.9, yaw: -0.95, step: 0.3 },
    { t: 0.46, up: [0, -0.8, 0.6], out: [0.2, -0.7, 0.68], up2: [0, -0.62, 0.78], out2: [-0.75, -0.35, 0.55], drop: -0.3, yaw: 0.1, lean: 0.12, step: 0.6 },
    { t: 0.66, up: [0.35, 0.1, 0.93], out: [0.5, 0.75, 0.3], up2: [0.3, 0.05, 0.95], out2: [-0.4, 0.8, 0.3], drop: -2.6, yaw: 0.7, lean: 0, step: 0.6 },
    { t: 1, up: [0, -0.95, 0.35], out: [0.25, -0.9, 0.35], up2: [-0.1, -0.85, 0.5], out2: [-0.75, -0.6, 0.35], drop: 0.15, yaw: -0.5, step: 0.3 },
  ],
};

/** What somebody is doing this moment. */
export interface Doing {
  /** m/s, below 0 is backwards */
  speed: number;
  air?: boolean;
  crouched?: boolean;
  /** 'fly': thrown through the air; 'lie': on the ground; 'roll': tucked in a dodge roll */
  limp?: 'fly' | 'lie' | 'roll' | null;
  emote?: EmoteId | null;
  hold?: Hold;
  /** a gun went off: 1 down to 0 */
  kick?: number;
  /** stepping sideways: the legs are turned this far from where the body looks (radians) */
  legs?: number;
  /** busy with something, one round in TASK_S seconds (a ball bowled: 0.6 s) */
  task?: 'talk' | 'serve' | 'phone' | 'bowl';
  /** no looking round or blinking: for steps that repeat */
  plain?: boolean;
}

/** A weapon points this way (0 up, a quarter turn forward) while nothing happens. */
const REST: Record<Hold, number> = { none: 0, stick: 0.32, bat: 2.35, pistol: Math.PI / 2, long: Math.PI / 2, rocket: Math.PI / 2, throw: Math.PI / 2 };

/** One round of talking or serving takes this long (s), so it can go round and round. */
export const TASK_S = 2.4;

export class Motion {
  private readonly style: Style;
  private readonly gait = gaitAt(0, {} as Gait);
  private readonly want = {} as Gait;
  private v = 0;
  /** seconds one full cycle of steps takes now */
  cycle = 1;
  private phase = Math.random() * 6;
  private time = Math.random() * 20;
  private hitT = -1;
  private hitKind: HitKind = 'punch';
  private hitHand: 1 | -1 = -1;
  private hurtT = -1;
  private blinkAt = 1 + Math.random() * 3;
  private readonly lidRest: [THREE.Vector3, THREE.Vector3];
  /** the last pose before a change (standing up, jumping, aiming), to go over from softly */
  private readonly before: THREE.Quaternion[];
  private readonly hipBefore = new THREE.Vector3();
  private change = 1;
  private still = false;
  private mode = '';

  constructor(readonly rig: Rig, who: Who, private readonly scale = 1) {
    this.style = STYLE[who];
    this.lidRest = [rig.lids.position.clone(), rig.lash.position.clone()];
    this.before = rig.all.map(() => new THREE.Quaternion());
  }

  /** Hit now. Without a kind: the way this person hits. `quick`: the arm starts drawn back, as the game needs it. */
  hit(kind: HitKind = this.style.hit, hand: 1 | -1 = this.style.hand ?? -1, quick = true): void {
    this.hitKind = kind;
    this.hitHand = hand;
    this.hitT = quick ? HIT_FROM : 0;
    this.quick = quick;
    if (quick) this.soften(0.4);
  }
  private quick = true;
  hurt(): void { this.hurtT = 0; }
  private taskT = 0;
  /** What they are busy with starts from its beginning. */
  startTask(): void { this.taskT = 0; }

  private soften(from = 0): void {
    this.rig.all.forEach((b, i) => this.before[i].copy(b.quaternion));
    this.hipBefore.copy(this.rig.hips.position);
    this.change = from;
  }

  update(dt: number, d: Doing): void {
    const s = this.style, n = this.gait, rig = this.rig, hold = d.hold ?? 'none';
    const mode = `${d.air ? 1 : 0}${d.crouched ? 1 : 0}${d.limp ?? ''}${d.emote ?? ''}${hold}`;
    if (mode !== this.mode) { if (this.mode) this.soften(); this.mode = mode; }
    this.time += dt;
    this.taskT += dt;
    this.still = !!d.plain;
    this.change = Math.min(1, this.change + dt / 0.16);
    this.v += (d.speed / this.scale - this.v) * (1 - Math.exp(-dt * 12));
    if (Math.abs(this.v) < 0.03) this.v = 0;
    gaitAt(Math.abs(this.v), this.want);
    for (const key of Object.keys(this.want) as (keyof Gait)[]) n[key] = this.want[key];
    const step = (s.step ?? 1) * (s.skirt ? 1 - 0.32 * Math.min(1, n.hop / 0.075) : 1), low2 = d.crouched ? 0.62 : 1, A = n.swing * step * low2, hop = d.crouched ? 0 : n.hop;
    const often = Math.min(FASTEST, Math.abs(this.v) / strideOf(A, hop));
    this.cycle = 1 / Math.max(0.01, often);
    this.phase += Math.sign(this.v) * often * dt * Math.PI * 2;
    if (d.limp) { this.limp(d.limp); this.finish(dt, d.limp !== 'roll', 0); return; }

    const p = this.phase, moving = d.air ? 0 : Math.min(1, n.swing / 0.44), breath = d.task ? 0 : Math.sin(this.time * 1.7), idle = 1 - moving, crouch = (s.crouch ?? 0) + (d.crouched ? 0.55 : 0);
    let key: Key | null = null, mix = 0;
    const hand = this.hitHand;
    if (this.hitT >= 0) {
      this.hitT += dt / (this.quick ? HIT_S : 0.95);
      if (this.hitT >= 1) { this.hitT = -1; } else { key = this.keyAt(HITS[this.hitKind], this.hitT); mix = ease(Math.min(1, this.quick ? 1 : this.hitT / 0.14, (1 - this.hitT) / 0.22)); }
    }
    // Hitting on the run: the legs keep running.
    const plant = mix * (1 - 0.85 * Math.min(1, Math.abs(this.v) / 3)) * (d.air ? 0 : 1);
    let hurt = 0;
    if (this.hurtT >= 0) {
      this.hurtT += dt;
      hurt = Math.sin(Math.min(1, this.hurtT / 0.12) * Math.PI / 2) * Math.max(0, 1 - Math.max(0, this.hurtT - 0.12) / 0.6);
      if (this.hurtT > 0.75) this.hurtT = -1;
    }
    const dance = d.emote === 'dance' ? 1 : 0, beat = this.time * 6, bow = d.emote === 'namaste' ? 0.28 : 0, aims = hold === 'pistol' || hold === 'long' || hold === 'rocket';

    // --- body
    const sway = (s.sway ?? 1) * moving * (aims ? 0.5 : 1), side = Math.sin(p), twist = n.twist * (1 - mix) * (aims ? 0.35 : 1);
    rig.hips.rotation.set(crouch * 0.3 * (1 - mix) + n.lean * 0.35, -side * twist * 0.8 + (d.legs ?? 0), Math.cos(p) * 0.045 * sway + dance * Math.sin(beat) * 0.16);
    const lean = n.lean * 0.65 * (this.v < 0 ? -0.4 : 1) + (s.lean ?? 0) + crouch * 0.6 + bow + breath * 0.012 * idle + (key?.lean ?? 0) * mix - hurt * 0.42 - (d.kick ?? 0) * 0.08;
    rig.chest.rotation.set(lean, side * twist * 1.7 - (d.legs ?? 0) + (key?.yaw ?? 0) * mix * -hand + hurt * 0.3 + (hold === 'long' ? -0.3 : 0) + dance * Math.sin(beat * 0.5) * 0.3, -Math.cos(p) * 0.06 * sway + Math.sin(this.time * 0.6) * 0.012 * idle - dance * Math.sin(beat) * 0.22);
    const glance = Math.sin(this.time * 0.5) * Math.sin(this.time * 0.83) * 0.42 * (s.look ?? 1) * (idle * 0.8 + 0.2) * (1 - mix) * (aims || d.emote || d.plain ? 0 : 1);
    rig.head.rotation.set(-lean * 0.75 - n.lean * 0.3 + bow * 1.3 - hurt * 0.2 + Math.cos(p * 2) * 0.02 * moving, glance - side * twist * 0.9 - (key?.yaw ?? 0) * mix * -hand * 0.8 + (hold === 'long' ? 0.3 : 0), Math.cos(p) * 0.02 * sway - hurt * 0.12);

    // --- legs: turn them, then lower the hips until the lower foot touches the ground
    let low = -1;
    for (const l of [rig.left, rig.right]) {
      const a = p + (l.s === 1 ? 0 : Math.PI), back = Math.max(0, Math.cos(a + 0.35));
      let thigh = A * Math.sin(a) + n.lean * 0.5, knee = 0.07 * moving + (hop / 0.075) * 0.26 + n.knee * low2 * (s.skirt ? 0.62 : 1) * step * back ** 1.3 + 0.16 * moving * bump(a - Math.PI / 2 - 0.7, 0.8), foot = moving * (-0.26 * bump(a - Math.PI / 2, 0.55) * Math.max(0, 1 - hop / 0.12) + 0.62 * bump(a - Math.PI * 1.5, 0.85) + 0.12 * back);
      thigh += crouch * 1.3; knee += crouch * 2.6;
      if (d.air) { thigh = l.s === 1 ? 0.75 : -0.15; knee = l.s === 1 ? 1.15 : 0.75; foot = 0.45; }
      if (dance) { const up = Math.max(0, Math.sin(beat + (l.s === 1 ? 0 : Math.PI))); thigh = 0.15 + up * 0.55; knee = 0.3 + up * 0.9; foot = up * 0.3; }
      if (key && plant > 0) {
        // One foot forward, the other back.
        const front = l.s !== hand, st = key.step ?? 0;
        let t2 = front ? 0.12 + st * 0.75 : -0.1 - st * 0.55, k2 = front ? 0.12 + st * 0.9 : 0.1 + st * 0.25, f2 = front ? 0 : st * 0.55;
        if (key.leg !== undefined && !front) { t2 = key.leg - st; k2 = key.knee ?? 0; f2 = -key.leg * 0.95; } else if (key.leg !== undefined) { t2 = key.leg * -0.1; k2 = 0.12 + key.leg * 0.1; }
        const w = key.leg !== undefined ? mix : plant;
        thigh += (t2 - thigh) * w; knee += (k2 - knee) * w; foot += (f2 - foot) * w;
      } else if (aims && !d.air) { const w = 0.7 * idle; thigh += ((l.s === 1 ? 0.22 : -0.24) + crouch * 1.3 - thigh) * w; knee += ((l.s === 1 ? 0.24 : 0.12) + crouch * 2.6 - knee) * w; }
      if (hurt > 0) { const t2 = l.s === 1 ? 0.15 : -0.38; thigh += (t2 - thigh) * hurt; knee += (0.35 - knee) * hurt; foot += (0 - foot) * hurt; }
      l.thigh.rotation.set(-thigh - rig.hips.rotation.x, 0, l.s * 0.02 * idle - rig.hips.rotation.z);
      l.shin.rotation.set(knee, 0, 0);
      l.foot.rotation.set(foot - (knee - thigh), 0, 0);
      low = Math.max(low, LEG.thigh * Math.cos(thigh) + LEG.shin * Math.cos(thigh - knee) + LEG.foot * Math.cos(foot) + Math.max(0.17 * Math.sin(foot), -0.08 * Math.sin(foot), 0));
    }
    rig.hips.position.set(Math.cos(p) * -0.022 * sway, d.air ? HIP_Y : low + hop * Math.max(0, Math.abs(Math.sin(p + 0.2)) - 0.45) * 1.8 + dance * Math.abs(Math.sin(beat)) * 0.05, 0);

    // --- arms
    qb.setFromEuler(rig.hips.rotation).multiply(q1.setFromEuler(rig.chest.rotation)).invert();
    for (const l of [rig.left, rig.right]) this.arm(l, d, hold, key, mix, hurt, hand);
    this.finish(dt, false, hurt);
  }

  /** Thrown, lying or rolling: the caller turns the whole body. */
  private limp(how: 'fly' | 'lie' | 'roll'): void {
    const rig = this.rig, t = this.time;
    rig.hips.rotation.set(0, 0, 0);
    rig.hips.position.set(0, HIP_Y, 0);
    const roll = how === 'roll', fly = how === 'fly';
    rig.chest.rotation.set(roll ? 0.75 : fly ? Math.sin(t * 9) * 0.25 : 0, fly ? Math.sin(t * 7) * 0.2 : 0, 0);
    rig.head.rotation.set(roll ? 0.7 : fly ? Math.sin(t * 11) * 0.3 : 0.05, how === 'lie' ? 0.35 : 0, 0);
    for (const l of [rig.left, rig.right]) {
      const f = l.s === 1 ? 0 : 2.1;
      if (roll) { l.thigh.rotation.set(-1.95, 0, 0); l.shin.rotation.set(2.2, 0, 0); l.foot.rotation.set(0.3, 0, 0); q1.setFromAxisAngle(X, -0.9); q2.setFromAxisAngle(X, -1.9); }
      else if (fly) { l.thigh.rotation.set(Math.sin(t * 16 + f) * 0.8 - 0.2, 0, l.s * 0.22); l.shin.rotation.set(0.7 + Math.sin(t * 14 + f) * 0.6, 0, 0); l.foot.rotation.set(0.4, 0, 0); q1.setFromAxisAngle(Z, l.s * (1.3 + Math.sin(t * 20 + f) * 0.5)); q2.setFromAxisAngle(X, Math.sin(t * 18 + f) * 0.9).multiply(q1); }
      else { l.thigh.rotation.set(l.s === 1 ? -0.25 : 0, 0, l.s * 0.2); l.shin.rotation.set(l.s === 1 ? 0.5 : 0.05, 0, 0); l.foot.rotation.set(0.5, 0, 0); q1.setFromAxisAngle(Z, l.s * 1.05); q2.setFromAxisAngle(Z, l.s * 1.5); }
      l.upper.quaternion.copy(q1);
      l.fore.quaternion.copy(q3.copy(q1).invert().multiply(q2));
      l.item.quaternion.identity();
    }
  }

  /** Blinking, and going over softly from the pose before a change. */
  private finish(dt: number, out: boolean, hurt: number): void {
    const rig = this.rig;
    if (!this.still) this.blinkAt -= dt;
    if (this.blinkAt < -0.13) this.blinkAt = 1.6 + Math.random() * 3.4;
    const shut = Math.max(out || hurt > 0.3 ? 1 : 0, this.blinkAt < 0 ? Math.sin((-this.blinkAt / 0.13) * Math.PI) : 0);
    rig.lids.scale.y = 1 + shut * 1.85;
    rig.lids.position.copy(this.lidRest[0]).z += shut * 0.012;
    // The lash line slides down with the edge of the lid and goes flat; it must not stretch with it.
    rig.lash.scale.y = 1 - shut * 0.55;
    rig.lash.position.copy(this.lidRest[1]).add(va.set(0, -0.034 * shut, 0.016 * shut));
    if (this.change >= 1) return;
    const k = ease(this.change);
    rig.all.forEach((b, i) => b.quaternion.copy(q1.copy(this.before[i]).slerp(b.quaternion, k)));
    rig.hips.position.lerpVectors(this.hipBefore, vb.copy(rig.hips.position), k);
  }

  private arm(l: Side, d: Doing, hold: Hold, key: Key | null, mix: number, hurt: number, hand: 1 | -1): void {
    const s = this.style, n = this.gait, right = l.s === -1, armed = right && hold !== 'none', held = armed ? undefined : right ? s.right : s.left, drawn = Math.acos(THREE.MathUtils.clamp(l.up.dot(l.out), -1, 1)), calm = held === 'hang' ? 0.35 : armed ? 0.55 : drawn > 1.1 ? 0.3 : 1;
    const a = this.phase + (l.s === 1 ? Math.PI : 0), swing = n.arm * (s.arms ?? 1) * calm * Math.sin(a), bend = Math.max(0, n.elbow * (held === 'hang' || armed ? 0.5 : 1) * (1 + 0.18 * Math.sin(a)) - drawn * 0.8);
    // Running: elbows go back, fists in front.
    q1.setFromAxisAngle(X, -(swing - Math.min(0.35, n.elbow * 0.2) * calm) - hurt * 0.7);
    q2.setFromAxisAngle(X, -(swing - Math.min(0.35, n.elbow * 0.2) * calm) - bend - hurt * 1.1);
    const up = d.kick ?? 0;
    // Guns point ahead in the world, whatever the body does.
    if (hold === 'pistol' && right) { this.aim(l, q1, vd.set(0.05, -0.12 + up * 0.35, 1).applyQuaternion(qb), 1); this.aimFore(l, q2, vd.set(0.08, 0.02 + up * 0.5, 1).applyQuaternion(qb), 1); }
    else if (hold === 'long') this.reach(l, right ? vd.set(-0.13, 1.2 + up * 0.03, 0.2 - up * 0.07) : vd.set(-0.06, 1.23 + up * 0.05, 0.46 - up * 0.07), 0.25);
    else if (hold === 'rocket') this.reach(l, right ? vd.set(-0.27, 1.38, 0.16 - up * 0.1) : vd.set(-0.17, 1.42, 0.42 - up * 0.1), 0.2);
    else if (d.air) { q1.setFromAxisAngle(Z, l.s * 0.75).multiply(q3.setFromAxisAngle(X, l.s === 1 ? -0.4 : 0.3)); q2.setFromAxisAngle(X, -0.7).multiply(q1); }
    const t = this.time;
    if (d.emote === 'wave' && right) { this.aim(l, q1, vd.set(-0.75, 0.62, 0.15), 1); this.aimFore(l, q2, vd.set(-0.15 + Math.sin(t * 10) * 0.55, 1, 0.1), 1); }
    if (d.emote === 'point' && right) { this.aim(l, q1, vd.set(-0.05, 0.02, 1).applyQuaternion(qb), 1); this.aimFore(l, q2, vd.set(0, 0.05, 1).applyQuaternion(qb), 1); }
    if (d.emote === 'namaste') this.reach(l, vd.set(l.s * 0.028, 1.23, 0.25), 0.5);
    if (d.emote === 'dance') { const k = Math.sin(t * 6 + (right ? 1 : 0)); this.aim(l, q1, vd.set(l.s * 0.9, 0.45 + k * 0.4, 0.2), 1); this.aimFore(l, q2, vd.set(l.s * -0.1, 1, 0.25 + k * 0.4), 1); }
    if (d.task) this.busy(l, d.task, right);
    let turn: number | undefined;
    if (key && mix > 0) {
      const main = l.s === hand, m = (v: V3): THREE.Vector3 => vd.set(v[0] * -hand, v[1], v[2]).normalize(), kUp = main ? key.up : key.up2, kOut = main ? key.out : key.out2;
      // The free hand comes up as a guard, but tea and kettles stay down.
      const w = main ? (this.hitKind === 'kick' ? 0 : mix) : held === 'hang' ? mix * 0.25 : mix;
      if (kUp && kOut) { this.aim(l, q1, m(kUp), w); this.aimFore(l, q2, m(kOut), w); }
      if (main && (held || armed)) turn = armed ? key.item : s.down ? key.drop : key.item;
    }
    l.upper.quaternion.copy(q1);
    l.fore.quaternion.copy(q3.copy(q1).invert().multiply(q2));
    // What the hand holds: pointing where the game needs it, hanging straight down, or staying with the hand.
    if (armed) {
      const angle = turn === undefined ? REST[hold] : REST[hold] + (turn - REST[hold]) * mix;
      q3.copy(qb).multiply(qa.setFromAxisAngle(X, angle - Math.PI / 2 - (hold === 'pistol' || hold === 'long' ? up * 0.35 : 0)));
    } else {
      if (held === 'hang') q3.copy(qb); else q3.copy(q2);
      // Someone who gets hit throws the arms up, but the weapon keeps pointing down.
      if (held === 'firm' && s.down && hurt > 0) q3.slerp(qb, hurt);
      if (turn !== undefined) q3.slerp(qa.setFromAxisAngle(X, turn), mix);
    }
    l.item.quaternion.copy(q2).invert().multiply(q3);
  }

  /** Hands that talk, pour tea, hold a phone or bowl a ball. */
  private busy(l: Side, task: NonNullable<Doing['task']>, right: boolean): void {
    const w = (this.taskT / TASK_S) * Math.PI * 2, s = l.s;
    if (task === 'talk') {
      const k = right ? 1 : 0.45, a = right ? w : w + 1.3;
      this.aim(l, q1, vd.set(s * 0.3, -0.9, 0.3 + Math.sin(a) * 0.08), k);
      this.aimFore(l, q2, vd.set(s * (0.12 + Math.sin(a) * 0.4), 0.25 + Math.sin(a * 2) * 0.28, 0.85), k);
    } else if (task === 'serve') {
      this.aim(l, q1, vd.set(s * 0.22, -0.82, 0.5 + (right ? Math.sin(w) * 0.2 : 0)), 1);
      this.aimFore(l, q2, vd.set(-s * 0.25, (right ? 0.3 + Math.sin(w) * 0.45 : 0.02), 0.95), 1);
    } else if (task === 'phone') {
      if (!right) return;
      this.aim(l, q1, vd.set(-0.42, -0.82, 0.38), 1);
      this.aimFore(l, q2, vd.set(0.35, 0.95, 0.02), 1);
    } else {
      // Over the arm: from behind, over the head and down in front.
      const u = Math.min(1, this.taskT / 0.55), h = -2.2 + u * 5.2;
      if (right) { vd.set(-0.12, Math.cos(h - 0.4), Math.sin(h - 0.4)); this.aim(l, q1, vd, 1); this.aimFore(l, q2, vd.set(-0.1, Math.cos(h - 0.3), Math.sin(h - 0.3)), 1); }
      else { this.aim(l, q1, vd.set(0.2, 0.9 - u * 1.8, 0.5), 1); this.aimFore(l, q2, vd.set(0.1, 0.9 - u * 1.8, 0.5), 1); }
    }
  }

  private aim(l: Side, q: THREE.Quaternion, dir: THREE.Vector3, w: number): void { q.slerp(qa.setFromUnitVectors(l.up, vc.copy(dir).normalize()), w); }
  private aimFore(l: Side, q: THREE.Quaternion, dir: THREE.Vector3, w: number): void { q.slerp(qa.setFromUnitVectors(l.out, vc.copy(dir).normalize()), w); }
  /** Put the hand on a point (in the space of the chest as drawn), elbow down and `wide` to the side: sets q1 and q2. */
  private reach(l: Side, to: THREE.Vector3, wide: number): void {
    reachTo(l, this.rig.chestAt, to, wide, q1, q2);
  }

  private keyAt(list: Key[], t: number): Key {
    let i = 0;
    while (i < list.length - 2 && t > list[i + 1].t) i++;
    const a = list[i], b = list[i + 1], raw = (t - a.t) / (b.t - a.t), u = i === 1 ? raw * raw : ease(raw);
    const num = (x?: number, y?: number): number | undefined => (x === undefined && y === undefined ? undefined : (x ?? 0) + ((y ?? 0) - (x ?? 0)) * u);
    const vec = (x?: V3, y?: V3): V3 | undefined => (x && y ? [x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u, x[2] + (y[2] - x[2]) * u] : undefined);
    return { t, up: vec(a.up, b.up), out: vec(a.out, b.out), up2: vec(a.up2, b.up2), out2: vec(a.out2, b.out2), item: num(a.item, b.item), drop: num(a.drop, b.drop), yaw: num(a.yaw, b.yaw), lean: num(a.lean, b.lean), leg: num(a.leg, b.leg), knee: num(a.knee, b.knee), step: num(a.step, b.step) };
  }
}

/** Two straight bones from the shoulder to a point. */
function reachTo(l: Side, chestAt: THREE.Vector3, to: THREE.Vector3, wide: number, up: THREE.Quaternion, fore: THREE.Quaternion): void {
  const a = l.fore.position.length(), b = l.item.position.length();
  va.copy(to).sub(chestAt).sub(l.upper.position);
  const far = Math.min(va.length(), (a + b) * 0.999), along = (a * a - b * b + far * far) / (2 * far), off = Math.sqrt(Math.max(0, a * a - along * along));
  va.normalize();
  // The elbow hangs below the line, a bit to the side.
  vb.set(l.s * wide, -1, 0).addScaledVector(va, -(l.s * wide * va.x - va.y)).normalize();
  vb.multiplyScalar(off).addScaledVector(va, along); // the elbow, seen from the shoulder
  va.multiplyScalar(far).sub(vb);
  up.setFromUnitVectors(l.up, vb.normalize());
  fore.setFromUnitVectors(l.out, va.normalize());
}

/** Sitting on a bike with both hands on the bars, behind the rider, or in a vehicle's seat. Turns the bones, once. */
export function sitDown(rig: Rig, how: 'driver' | 'cycle' | 'pillion' | 'cabin'): void {
  const ride = how !== 'cabin', cycle = how === 'cycle', lean = cycle ? 0.66 : how === 'driver' ? 0.52 : ride ? 0.12 : -0.08;
  rig.chest.rotation.x = lean;
  rig.head.rotation.x = -lean * 0.8;
  qb.setFromAxisAngle(X, lean).invert();
  for (const l of [rig.left, rig.right]) {
    // On a bicycle one foot is down on its pedal, the other up.
    const thigh = vd.set(l.s * (cycle ? 0.12 : ride ? 0.3 : 0.07), cycle ? (l.s === 1 ? -1.1 : -0.35) : ride ? -0.12 : 0.02, 1).normalize();
    l.thigh.quaternion.setFromUnitVectors(va.set(0, -1, 0), thigh);
    q1.copy(l.thigh.quaternion).invert();
    l.shin.quaternion.copy(q1).multiply(q2.setFromUnitVectors(va.set(0, -1, 0), vd.set(0, -1, ride ? -0.12 : 0.25).normalize()));
    l.foot.quaternion.copy(q3.copy(l.thigh.quaternion).multiply(l.shin.quaternion).invert());
    // Hands: on the bars, or on the knees.
    const to = cycle ? vd.set(l.s * 0.27, 0.95, 0.74) : how === 'driver' ? vd.set(l.s * 0.27, 1.1, 0.8) : how === 'pillion' ? vd.set(l.s * 0.17, 1.03, 0.36) : vd.set(l.s * 0.12, 1.03, 0.32);
    to.sub(rig.chestAt).applyQuaternion(qb).add(rig.chestAt);
    reachTo(l, rig.chestAt, to, 0.6, q1, q2);
    l.upper.quaternion.copy(q1);
    l.fore.quaternion.copy(q3.copy(q1).invert().multiply(q2));
    l.item.quaternion.copy(q2).invert().multiply(qb);
  }
}
