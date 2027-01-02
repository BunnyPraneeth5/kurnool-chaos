import * as THREE from 'three';
import { Kit, Sheet } from '../police/kit';
import { SIDES } from './parts';

// The skeleton that the students took out for tea (Hospital Side, step 8). He waits on the bench at
// Doctor Chai; you can take him along, and bring him home to the anatomy block for a little money.

/** His place on the bench, in the plot of the college wall. */
export const BENCH = { x: -15.7, z: -2.6 } as const;
/** How far from the bench, and from the anatomy block's plot, his card shows (m). */
export const TAKE_M = 2.6, HOME_M = 3;
export const HOME_PAY = 100;
/** After this long (s) the students have him on the bench again. */
export const AWAY_S = 300;
/** He complains about the driving at most this often, and talks this often anyway (s). */
const HURT_S = 5, TALK_S = 22;

export const TALK = ['Nenu 1987 batch topper ni', 'Drive bagundi. AC pettu, emukalu challabadali', 'Lunch ki aagudama? Potta ledu kani aakali undi', 'Seat belt ekkada? Naaku already okasari ayyindi', 'Naa weight entha? Calcium matrame', 'Exam ki nannu chusi raasaru andaru'] as const;
export const HURT = ['Ayyo! Naa emukalu!', 'Slow ga po ra! Inkoti virigindi', 'Naa kaalu ekkada padindi?', 'Doctor ni pilu! Oh, nenu doctor college lo ne unna'] as const;

/** Where he is, and what he says. Pure: tested in tests/campusFun.test.ts. */
export class Bones {
  where: 'bench' | 'with' | 'home' = 'bench';
  private t = 0;
  private hurt = 0;
  private line = 0;

  take(): void {
    if (this.where !== 'bench') return;
    this.where = 'with';
    this.t = 4; // first a word soon after the start
    this.hurt = 0;
  }
  /** Back on the bench: put down there, or dropped when you were knocked out. */
  sitDown(): void { this.where = 'bench'; }
  /** Given back at the anatomy block. */
  bringHome(): boolean {
    if (this.where !== 'with') return false;
    this.where = 'home';
    this.t = AWAY_S;
    return true;
  }
  /** One frame; what he says now, if anything. `bump`: the vehicle hit something. */
  update(dt: number, driving: boolean, bump: boolean): string | null {
    this.hurt -= dt;
    if (this.where === 'home') {
      if ((this.t -= dt) <= 0) this.where = 'bench';
      return null;
    }
    if (this.where !== 'with' || !driving) return null;
    if (bump && this.hurt <= 0) {
      this.hurt = HURT_S;
      this.t = Math.max(this.t, HURT_S + 3);
      return HURT[this.line++ % HURT.length];
    }
    if ((this.t -= dt) > 0) return null;
    this.t = TALK_S;
    return TALK[this.line++ % TALK.length];
  }
}

/** Old bones with a glass of tea and a student card. He sits at 0.5 m, his feet on the ground. */
export function skeletonModel(fine: boolean): THREE.Mesh {
  const y = new Kit(new Sheet(32, 32), fine, 1, true), b = 0xece5cf, d = 0x24201c, s0 = 0.5;
  y.ball([0.23, 0.25, 0.26], b, [0, s0 + 0.93, 0.03], undefined, 12).box(0.14, 0.08, 0.13, b, [0, s0 + 0.79, 0.08]);
  for (const s of SIDES) y.ball([0.07, 0.075, 0.05], d, [s * 0.052, s0 + 0.93, 0.145], undefined, 7);
  y.box(0.1, 0.014, 0.012, d, [0, s0 + 0.8, 0.147], undefined, 0);
  y.bar([0, s0 + 0.05, -0.03], [0, s0 + 0.8, 0], 0.026, b, 6).bar([-0.19, s0 + 0.67, 0], [0.19, s0 + 0.67, 0], 0.02, b, 5).ball([0.3, 0.13, 0.16], b, [0, s0 + 0.08, 0], undefined, 8);
  for (let i = 0; i < 4; i++) y.add(new THREE.TorusGeometry(0.135 - Math.abs(i - 1.4) * 0.012, 0.013, 4, 12).scale(1, 0.72, 1).rotateX(Math.PI / 2 + 0.16), b, [0, s0 + 0.35 + i * 0.08, 0.02]);
  for (const s of SIDES) y.bar([s * 0.1, s0 + 0.06, 0.03], [s * 0.13, s0 + 0.05, 0.45], 0.024, b, 5).bar([s * 0.13, s0 + 0.03, 0.46], [s * 0.13, 0.06, 0.42], 0.02, b, 5).box(0.07, 0.04, 0.22, b, [s * 0.13, 0.03, 0.5]);
  y.bar([0.19, s0 + 0.66, 0], [0.27, s0 + 0.36, 0.05], 0.018, b, 5).bar([0.27, s0 + 0.36, 0.05], [0.17, s0 + 0.52, 0.28], 0.016, b, 5).drum(0.035, 0.1, 0xb5652a, [0.16, s0 + 0.57, 0.3], 'y', 0.042, 8);
  y.bar([-0.19, s0 + 0.66, 0], [-0.27, s0 + 0.36, 0.04], 0.018, b, 5).bar([-0.27, s0 + 0.36, 0.04], [-0.14, s0 + 0.12, 0.3], 0.016, b, 5);
  y.box(0.1, 0.13, 0.01, 0xffffff, [0, s0 + 0.38, 0.175], undefined, 0);
  const m = new THREE.Mesh(y.body(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.name = 'skeleton';
  return m;
}
