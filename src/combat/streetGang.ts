import type * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import type { MapData } from '../map/types';
import type { RoadGraph } from '../ai/graph';
import { standSpot } from '../ai/standSpot';
import { inVillas } from '../map/villas';
import { policeStations } from '../map/police';
import { OnFootPlayer } from '../player/onFoot';
import { GANG_LOOK } from '../people/cast';
import { GUARD_HP, type Foe } from './gang';

// Sultan Bhai's men in the streets of the Old City (task A.7c). A few of them hang about near you.
// Come close and one shouts a warning; stay, or hit one, and they fight. Not on police land, not in
// Seema Villas, not at the palace (the guards are there), and gone once you have beaten the boss.
// Each phone runs its own men, like the police on foot, and friends see and can fight them.

/** The gang's streets: this far round the fort. */
export const GANG_LAND_M = 700;
const STATION_M = 70, TRAINING = { x: 2950, z: -3010, r: 90 }, PALACE_M = 130;
/** The gang's shirt, the same as the guards of the palace. */

/** They hang about this far from you, come and go out of your sight, and are gone past the last one. */
const NEAR = 45, FAR = 90, GONE_M = 140;
/** Close enough to be told to leave; how long you have; and how far is far enough. */
export const WARN_M = 16;
export const WARN_S = 5;
const CLEAR_M = 25;
/** Driving past faster than this does not bother them (m/s). */
const PASSING = 6;
const LOSE_M = 60, LOSE_S = 6;
/** Seconds before the next group: when you come into their streets, after a group is done, after they let you go. */
const FIRST_S = 8, NEXT_S = 45, CALM_S = 20;
/** Men who are down lie this long at least, and go when you are not looking. */
const LIE_S = 20;

/** The men of a mission stand this far from who they are after. */
export const STAGE_R = 1.9;

const RUN = 5.4;
const SEE = 45, GUN_M = 24, GUN_STAND = 12, GUN_EVERY = 2.6, GUN_DAMAGE = 5, GUN_CHANCE = 0.42, SHOTS_APART = 0.5;
const STICK_M = 1.9, STICK_EVERY = 1.6, STICK_DAMAGE = 6;
/** They take turns with the sticks: four at once would put you down in seconds. */
const SWINGS_APART = 0.75;

const WARNING = 'Idi maa area. Vellipo!';
const ATTACK = 'Kottandi ra!';

export type Gun = 'pistol' | 'lathi';
const GROUP: readonly Gun[] = ['lathi', 'pistol', 'lathi'];
const COLLECTORS: readonly Gun[] = ['lathi', 'pistol', 'lathi', 'lathi'];

export interface Thug {
  /** network id: friends see your men */
  nid: number;
  fig: OnFootPlayer;
  gun: Gun;
  hp: number;
  /** seconds on the ground, -1 while standing */
  downT: number;
  looted: boolean;
  cd: number;
  sees: boolean;
  thinkT: number;
  /** stuck against something: goes round it this way for a moment */
  round: number;
  roundT: number;
  /** seconds he has been getting nowhere */
  stuckT: number;
}

export type StreetEvent =
  | { k: 'shot'; from: { x: number; y: number; z: number }; hit: boolean; damage: number }
  | { k: 'swing'; from: { x: number; z: number }; damage: number }
  | { k: 'say'; text: string };

export interface StreetView {
  /** the player, or null: down, riding along, just back on their feet */
  me: Foe | null;
  /** where they are even when nobody may be fought, and which way a vehicle goes (null on foot) */
  at: { x: number; y: number; z: number };
  way: number | null;
  speed: number;
  /** no trouble now: police after you, a round, the boss is beaten */
  calm: boolean;
  visible: (x: number, z: number) => boolean;
}

/** Is this one of the gang's streets? */
export function gangLand(map: MapData): (x: number, z: number) => boolean {
  const fort = map.landmarks.find((l) => l.id === 'fort');
  if (!fort) {
    console.error('Old City gang: no fort in the map; the gang is off');
    return () => false;
  }
  const stations = policeStations(map);
  return (x, z) =>
    Math.hypot(x - fort.x, z - fort.z) < GANG_LAND_M &&
    !stations.some((s) => Math.hypot(x - s.x, z - s.z) < STATION_M) &&
    Math.hypot(x - TRAINING.x, z - TRAINING.z) > TRAINING.r &&
    !(map.palace && Math.hypot(x - map.palace.x, z - map.palace.z) < PALACE_M) &&
    !inVillas(map, x, z);
}

export class StreetGang {
  readonly list: Thug[] = [];
  mood: 'hang' | 'warn' | 'fight' = 'hang';
  /** They are part of a mission: they stay where they are and wait for `fight`. */
  staged = false;
  readonly land: (x: number, z: number) => boolean;
  private t = 0;
  private cd = FIRST_S;
  private quietT = 0;
  private lostT = 0;
  private shotCd = 0;
  private swingCd = 0;
  private known = { x: 0, y: 0, z: 0 };

  constructor(
    private readonly scene: THREE.Scene,
    private readonly world: CollisionWorld,
    map: MapData,
    private readonly graph: RoadGraph,
    private readonly random: () => number = Math.random,
    private readonly nextId: () => number = () => -1,
  ) {
    this.land = gangLand(map);
  }

  /** Men still standing. */
  get up(): number {
    return this.list.filter((o) => o.downT < 0).length;
  }

  get fighting(): boolean {
    return this.mood === 'fight' && this.up > 0;
  }

  clear(): void {
    for (const o of this.list) this.scene.remove(o.fig.figure);
    this.list.length = 0;
    this.mood = 'hang';
    this.staged = false;
    this.lostT = this.quietT = 0;
  }

  // --- where they stand ----------------------------------------------------------------------

  private put(guns: readonly Gun[], x: number, z: number, r: number): void {
    this.clear();
    guns.forEach((gun, i) => {
      const a = (i * Math.PI * 2) / guns.length + 0.4;
      const at = this.world.collide(x + Math.sin(a) * r, z + Math.cos(a) * r, 0.5, this.world.heightAt(x, z) + 0.3);
      const fig = new OnFootPlayer(at.x, at.z, a + Math.PI, GANG_LOOK);
      fig.y = this.world.heightAt(at.x, at.z);
      fig.setWeapon(gun);
      fig.sync();
      this.scene.add(fig.figure);
      this.list.push({ nid: this.nextId(), fig, gun, hp: GUARD_HP, downT: -1, looted: false, cd: 0.6 + this.random(), sees: false, thinkT: this.random() * 0.25, round: 1, roundT: 0, stuckT: 0 });
    });
  }

  /** A new group near the player, out of their sight. */
  private come(v: StreetView): boolean {
    for (let i = 0; i < 6; i++) {
      // A driver meets them further up the road.
      const drives = v.way !== null && v.speed > PASSING;
      const a = drives ? v.way! + (this.random() - 0.5) * 1.2 : this.random() * Math.PI * 2;
      const d = (drives ? 40 : 0) + NEAR + this.random() * (FAR - NEAR) * 0.8;
      const c = standSpot(this.graph, this.world, v.at.x + Math.sin(a) * d, v.at.z + Math.cos(a) * d, 0.9, this.random, this.land);
      if (!c || Math.hypot(c.x - v.at.x, c.z - v.at.z) < NEAR || v.visible(c.x, c.z)) continue;
      this.put(GROUP, c.x, c.z, 0.95);
      return true;
    }
    return false;
  }

  /** The men of a mission, round somebody at (x, z). Not while others stand about near the player: false. */
  stage(x: number, z: number, at: { x: number; z: number }, visible: (x: number, z: number) => boolean): boolean {
    if (this.list.some((o) => Math.hypot(o.fig.x - at.x, o.fig.z - at.z) < 40 || visible(o.fig.x, o.fig.z))) return false;
    this.put(COLLECTORS, x, z, STAGE_R);
    this.staged = true;
    return true;
  }

  /** They stop talking. */
  fight(me: { x: number; y: number; z: number }): void {
    this.mood = 'fight';
    this.lostT = 0;
    this.known = { x: me.x, y: me.y, z: me.z };
    for (const o of this.list) o.cd = Math.max(o.cd, 0.5 + this.random() * 0.8);
  }

  // --- one frame -----------------------------------------------------------------------------

  update(dt: number, v: StreetView): StreetEvent[] {
    const out: StreetEvent[] = [];
    this.shotCd = Math.max(0, this.shotCd - dt);
    this.swingCd = Math.max(0, this.swingCd - dt);
    this.quietT = Math.max(0, this.quietT - dt);
    if (!this.list.length) {
      if (v.calm || !this.land(v.at.x, v.at.z)) this.cd = Math.max(this.cd, FIRST_S);
      else if ((this.cd -= dt) <= 0) this.cd = this.come(v) ? NEXT_S : 2;
      return out;
    }
    const mid = this.middle(), far = Math.hypot(mid.x - v.at.x, mid.z - v.at.z);
    // Gone when nobody is looking: too far, all down for a while, or the boss is beaten.
    if (!this.staged && this.mood !== 'fight') {
      const done = this.up === 0 && this.list.every((o) => o.downT > LIE_S);
      if (far > GONE_M || ((done || v.calm) && (far > 60 || !v.visible(mid.x, mid.z)))) {
        this.clear();
        this.cd = NEXT_S;
        return out;
      }
    }
    if (this.mood === 'fight' && !this.up) this.mood = 'hang';
    const { me } = v;
    let seen = false;
    for (const o of this.list) {
      const f = o.fig;
      if (o.downT >= 0 || f.tumbling) {
        if (o.downT >= 0) o.downT += dt;
        f.update(dt, { thr: 0, steer: 0, hand: false }, this.world);
        continue;
      }
      o.cd = Math.max(0, o.cd - dt);
      o.thinkT -= dt;
      if (o.thinkT <= 0) {
        o.thinkT = 0.25;
        o.sees = !!me && this.canSee(f, me);
      }
      if (o.sees && me) seen = true;
      if (this.mood === 'fight') this.attack(o, dt, me, out);
      else {
        // They look at who comes near, otherwise at each other.
        const to = me && o.sees && Math.hypot(me.x - f.x, me.z - f.z) < CLEAR_M ? me : mid;
        if (Math.hypot(to.x - f.x, to.z - f.z) > 0.3) f.a += turn(Math.atan2(to.x - f.x, to.z - f.z), f.a) * Math.min(1, dt * 6);
        f.update(dt, { thr: 0, steer: 0, hand: false }, this.world);
      }
    }
    if (me && seen) this.known = { x: me.x, y: me.y, z: me.z };
    this.apart(dt);
    this.talk(dt, v, seen, out);
    return out;
  }

  private middle(): { x: number; z: number } {
    const men = this.up ? this.list.filter((o) => o.downT < 0) : this.list;
    return { x: men.reduce((s, o) => s + o.fig.x, 0) / men.length, z: men.reduce((s, o) => s + o.fig.z, 0) / men.length };
  }

  /** From standing about to a warning to a fight, and back. */
  private talk(dt: number, v: StreetView, seen: boolean, out: StreetEvent[]): void {
    const { me } = v;
    if (!this.up) return;
    const near = me ? Math.min(...this.list.filter((o) => o.downT < 0).map((o) => Math.hypot(o.fig.x - me.x, o.fig.z - me.z))) : Infinity;
    if (this.mood === 'fight') {
      this.lostT = me && seen && near < LOSE_M ? 0 : this.lostT + dt;
      if (this.lostT > LOSE_S || near > LOSE_M * 1.5) {
        this.mood = 'hang';
        this.quietT = CALM_S;
      }
      return;
    }
    if (this.staged) return;
    if (this.mood === 'hang') {
      if (!me || v.calm || this.quietT > 0 || !seen || near > (me.crouched ? 6 : WARN_M) || v.speed > PASSING) return;
      this.mood = 'warn';
      this.t = 0;
      this.list.find((o) => o.downT < 0)?.fig.startEmote('point');
      out.push({ k: 'say', text: WARNING });
      return;
    }
    this.t += dt;
    if (!me || v.calm || near > CLEAR_M) {
      this.mood = 'hang';
      this.quietT = me && !v.calm ? 3 : CALM_S;
    } else if (this.t > WARN_S && seen) {
      out.push({ k: 'say', text: ATTACK });
      this.fight(me);
    }
  }

  private canSee(f: OnFootPlayer, me: Foe): boolean {
    const d = Math.hypot(me.x - f.x, me.z - f.z);
    if (d > SEE || (me.crouched && this.mood !== 'fight' && d > WARN_M) || Math.abs(me.y - f.y) > 6) return false;
    const n = Math.max(2, Math.ceil(d / 1.5));
    for (let k = 1; k < n; k++) if (this.world.collide(f.x + ((me.x - f.x) * k) / n, f.z + ((me.z - f.z) * k) / n, 0.2, f.y + 1.3).hit) return false;
    return true;
  }

  private attack(o: Thug, dt: number, me: Foe | null, out: StreetEvent[]): void {
    const f = o.fig, at = o.sees && me ? me : this.known;
    const d = Math.hypot(at.x - f.x, at.z - f.z), level = Math.abs(at.y - f.y) < 1.5;
    const gun = o.gun === 'pistol';
    const stop = gun ? (o.sees ? GUN_STAND : 3) : o.sees ? STICK_M - 0.4 : 1;
    if (!me || d < stop) {
      if (d > 0.2) f.a = Math.atan2(at.x - f.x, at.z - f.z);
      f.update(dt, { thr: 0, steer: 0, hand: false }, this.world);
      o.stuckT = o.roundT = 0;
    } else this.run(o, dt, at, d);
    if (!me || !o.sees || me.rolling || o.cd > 0) return;
    if (gun && d < GUN_M && this.shotCd <= 0) {
      f.a = Math.atan2(me.x - f.x, me.z - f.z);
      f.fired();
      o.cd = GUN_EVERY * (0.8 + this.random() * 0.4);
      this.shotCd = SHOTS_APART;
      out.push({ k: 'shot', from: { x: f.x, y: f.y + 1.35, z: f.z }, hit: this.random() < GUN_CHANCE * (me.crouched ? 0.6 : 1), damage: GUN_DAMAGE });
    } else if (!gun && this.swingCd <= 0 && d < STICK_M + (me.driving ? 1 : 0) && level) {
      f.swing();
      o.cd = STICK_EVERY;
      this.swingCd = SWINGS_APART;
      out.push({ k: 'swing', from: { x: f.x, z: f.z }, damage: STICK_DAMAGE });
    }
  }

  /** Straight at them; against a wall or a vehicle he goes round it for a moment. */
  private run(o: Thug, dt: number, at: { x: number; z: number }, d: number): void {
    const f = o.fig, x = f.x, z = f.z;
    o.roundT -= dt;
    f.a = Math.atan2(at.x - x, at.z - z) + (o.roundT > 0 ? o.round * 1.25 : 0);
    f.update(dt, { thr: RUN / 9, steer: 0, hand: true }, this.world);
    if (o.roundT > 0) return;
    o.stuckT = d > 2 && Math.hypot(f.x - x, f.z - z) < RUN * dt * 0.45 ? o.stuckT + dt : 0;
    if (o.stuckT < 0.3) return;
    o.stuckT = 0;
    o.round = -o.round;
    o.roundT = 0.9;
  }

  /** They do not stand in each other. */
  private apart(dt: number): void {
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) {
      const p = this.list[i], q = this.list[j];
      if (p.downT >= 0 || q.downT >= 0 || p.fig.tumbling || q.fig.tumbling) continue;
      const dx = q.fig.x - p.fig.x, dz = q.fig.z - p.fig.z, d = Math.hypot(dx, dz);
      if (d >= 1.1) continue;
      const k = ((1.1 - d) * Math.min(1, dt * 5)) / 2, nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
      for (const [o, s] of [[p, -1], [q, 1]] as const) {
        const r = this.world.collide(o.fig.x + nx * k * s, o.fig.z + nz * k * s, 0.5, o.fig.y + 0.3);
        o.fig.x = r.x;
        o.fig.z = r.z;
      }
    }
  }

  /** Hit one of them: true when this put him down. The others join in. */
  hit(o: Thug, damage: number, from: { x: number; z: number } | null, force: number): boolean {
    if (o.downT >= 0 || damage <= 0) return false;
    const f = o.fig;
    o.hp -= damage;
    const down = o.hp <= 0;
    if (down || force >= 5) f.knock(from ? f.x - from.x : -Math.sin(f.a), from ? f.z - from.z : -Math.cos(f.a), Math.max(force, 5));
    if (down) {
      o.downT = 0;
      f.setDown(true);
    }
    if (this.mood !== 'fight') this.fight({ x: from?.x ?? f.x, y: f.y, z: from?.z ?? f.z });
    return down;
  }
}

function turn(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
