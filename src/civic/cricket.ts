import * as THREE from 'three';
import type { Ped } from '../ai/pedestrians';
import type { Spot } from './jobs';

// The students' cricket game on the college's sports ground: the bowler runs up, the batter hits, a
// fielder runs for the ball and throws it back. It stops when one of the three is scared away.

/** When each part of one ball starts (s). */
const T = { walk: 0, run: 2.4, bowl: 4.1, hit: 5.0, field: 7.2, back: 8.2, end: 9.6 } as const;
const BOWL_S = 0.6, BAT_S = 0.9, RUN_UP_M = 6;

export class Cricket {
  private readonly ball: THREE.Mesh;
  private readonly bat: THREE.Mesh;
  private t = 0;
  private fielder = 0;
  private at = { x: 0, z: 0 };
  private readonly men: { bat: Spot; bowl: Spot; field: Spot[] } | null;
  private readonly v = new THREE.Vector3();

  /** `spots` in the order of collegeBlocks.ts: batter, runner, bowler, then fielders. */
  constructor(scene: THREE.Scene, spots: readonly Spot[]) {
    this.men = spots.length > 4 ? { bat: spots[0], bowl: spots[2], field: spots.slice(3) } : null;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshLambertMaterial({ color: 0xc62f2c }));
    this.bat = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 0.05).translate(0, -0.42, 0), new THREE.MeshLambertMaterial({ color: 0xe0bd84 }));
    this.ball.visible = this.bat.visible = false;
    if (this.men) scene.add(this.ball, this.bat);
  }

  update(dt: number, out: ReadonlyMap<Spot, Ped>): void {
    const m = this.men;
    if (!m) return;
    const bat = out.get(m.bat), bowl = out.get(m.bowl), ready = (p?: Ped): p is Ped => !!p && p.down <= 0 && p.flee <= 0;
    const field = m.field[this.fielder], man = out.get(field);
    if (!ready(bat) || !ready(bowl) || !ready(man)) {
      for (const s of [m.bat, m.bowl, ...m.field]) { const p = out.get(s); if (p?.job) p.job.led = undefined; }
      this.ball.visible = this.bat.visible = false;
      this.t = 0;
      if (!man) this.fielder = (this.fielder + 1) % m.field.length;
      return;
    }
    const t = (this.t += dt);
    // Down the pitch, from the bowler to the batter.
    const dx = m.bat.x - m.bowl.x, dz = m.bat.z - m.bowl.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d, face = Math.atan2(ux, uz);
    const crease = { x: m.bowl.x + ux * 2, z: m.bowl.z + uz * 2 }, start = { x: crease.x - ux * RUN_UP_M, z: crease.z - uz * RUN_UP_M };
    bowl.job!.led = { ...(t < T.run ? start : crease), a: face, run: t >= T.run && t < T.bowl, act: t >= T.bowl && t < T.bowl + BOWL_S ? 'bowl' : 'stand', t: (t - T.bowl) / BOWL_S };
    const swing = t - (T.hit - 0.35);
    bat.job!.led = { x: m.bat.x, z: m.bat.z, a: face + Math.PI, run: false, act: swing >= 0 && swing < BAT_S ? 'bat' : 'stand', t: swing / BAT_S };
    const gone = t > T.hit && t < T.back;
    man.job!.led = { ...(gone ? this.at : field), a: gone ? Math.atan2(m.bowl.x - this.at.x, m.bowl.z - this.at.z) : field.a, run: gone, act: t > T.field && t < T.back ? 'serve' : 'stand', t: null };
    // The ball.
    const hand = this.v.set(crease.x, bowl.y + 2, crease.z), b = this.ball.position;
    const fly = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, k: number, high: number): void => { b.set(ax + (bx - ax) * k, ay + (by - ay) * k + high * 4 * k * (1 - k), az + (bz - az) * k); };
    const g = bat.y, hx = m.bat.x - ux * 0.7, hz = m.bat.z - uz * 0.7;
    if (t < T.bowl + 0.3) b.set(bowl.x, bowl.y + 1, bowl.z);
    else if (t < T.hit) fly(hand.x, hand.y, hand.z, hx, g + 0.5, hz, (t - T.bowl - 0.3) / (T.hit - T.bowl - 0.3), 0);
    else if (t < T.field) fly(hx, g + 0.5, hz, this.at.x, man.y + 0.1, this.at.z, (t - T.hit) / (T.field - T.hit), 4);
    else if (t < T.back) b.set(man.x, man.y + 0.7, man.z);
    else fly(this.at.x, man.y + 1.6, this.at.z, bowl.x, bowl.y + 1.1, bowl.z, Math.min(1, (t - T.back) / (T.end - T.back)), 3);
    // The bat follows the swing: back, through the ball, and up.
    const k = Math.max(0, Math.min(1, swing / BAT_S)), turn = swing < 0 || swing > BAT_S ? 0.1 : k < 0.35 ? -1.9 * (k / 0.35) : -1.9 + 4.3 * Math.min(1, (k - 0.35) / 0.3);
    this.bat.position.set(bat.x - ux * 0.35, bat.y + 0.95, bat.z - uz * 0.35);
    this.bat.rotation.set(-turn, bat.a, 0, 'YXZ');
    this.ball.visible = this.bat.visible = true;
    if (t >= T.end) {
      this.t = 0;
      man.job!.led = undefined;
      this.fielder = Math.floor(Math.random() * m.field.length);
    }
    if (this.t < T.hit - 0.1) {
      // Where the next ball goes: some steps from the next fielder.
      const f = m.field[this.fielder], a = this.t === 0 ? Math.random() * 6.28 : null;
      if (a !== null || (!this.at.x && !this.at.z)) { const h = a ?? 1; this.at = { x: f.x + Math.sin(h) * 4, z: f.z + Math.cos(h) * 4 }; }
    }
  }
}
