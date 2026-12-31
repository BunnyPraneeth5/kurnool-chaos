import type * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import { OnFootPlayer } from '../player/onFoot';
import { officerLook, type OfficerKind } from '../people/cast';
import { VEHICLES, type VehicleType } from '../vehicles/params';
import type { WeaponId } from './weapons';
import type { Cop, Cops } from '../ai/cops';
import { clearLine } from '../ai/sight';
import { Health } from './health';

// Cops on foot (task M.11). Police heat stops at 3 stars, so: at 2+ stars, when you are on
// foot near a chasing cop car, it stops and an officer gets out and runs after you. Officers
// bust you if they reach you while you stand still, lose you faster when you crouch out of
// sight, and at 3 stars shoot (cartoon tracers; a roll dodges, cover blocks). Hit them and
// they go down for a while. Local to each player, like the cops. Softened on 2026-12-04
// (Bunny: cops too strong): 2 officers at most, slower, rarer and weaker shots, slower busts.
//
// A.15b (Bunny, 2026-12-31): at 2 stars constables with a lathi and no gun; at 3 an inspector and a
// constable with pistols; from 4 only the black team, with vests. They are smarter, not stronger:
// some run round to your side, but together they shoot no more often than two officers did.

const GET_OUT_M = 30;
const RUN = 5.6; // m/s (you walk 5, run 9)
const SEE_M = 45;
const SEE_CROUCHED_M = 14;
const GIVE_UP_S = 3;
const GIVE_UP_CROUCHED_S = 2;
const BUST_M = 1.5;
const BUST_SPEED = 2.5;
const BUST_S = 2;
const SHOOT_M = 30;
const SHOOT_EVERY = 2.2;
const SHOT_DAMAGE = 5;
const OFFICER_HP = 45;
const OFFICER_DOWN_S = 10;
/** At most this many out at once, by stars. */
const MAX_OUT = [0, 0, 2, 2, 3, 6];
/** Out of one vehicle: the van lets out four at the back (and with it on the way, one from each SUV). */
const crew = (type: VehicleType, heat: number): number => (type === 'lorry' ? 4 : type === 'suv' && heat < 5 ? 2 : 1);
const VEST_HP = 65;
/** All of the black team together: seconds between two shots. */
const TEAM_SHOT_S = SHOOT_EVERY / 2;
/** Run round: to this far beside you first, for at most this long. */
const FLANK_M = 11;
const FLANK_S = 6;
const LATHI_M = 1.9;
const LATHI_EVERY = 1.3;
const LATHI_DAMAGE = 7;

export interface Officer {
  /** network id (Phase S): friends see your officers */
  nid: number;
  fig: OnFootPlayer;
  kind: OfficerKind;
  /** runs round to this side of you first (-1, 1), or straight at you (0) */
  flank: number;
  flankT: number;
  car: Cop;
  hp: Health;
  seenT: number;
  lastX: number;
  lastZ: number;
  shootCd: number;
  back: boolean;
  /** line of sight is checked 4 times a second, not every frame */
  sightT: number;
  sees: boolean;
}

export interface OfficerTarget {
  x: number;
  y: number;
  z: number;
  speed: number;
  onFoot: boolean;
  crouched: boolean;
  rolling: boolean;
  /** safe at the villas: they turn back */
  home?: boolean;
}

export interface OfficerShot {
  from: { x: number; y: number; z: number };
  hit: boolean;
  damage: number;
  /** hit with a lathi, not shot */
  lathi?: boolean;
}

/** What he holds at these stars. */
const holds = (kind: OfficerKind, heat: number): WeaponId => (kind === 'black' ? 'rifle' : kind === 'inspector' || heat >= 3 ? 'pistol' : 'lathi');

export class Officers {
  readonly list: Officer[] = [];
  private bustT = 0;
  private teamCd = 0;
  /** 0..1 while an officer's bust is building (HUD). */
  bustLevel = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly world: CollisionWorld,
    private readonly nextId: () => number = () => -1,
  ) {}

  clear(): void {
    for (const o of this.list) {
      this.scene.remove(o.fig.figure);
      o.car.men(false);
    }
    this.list.length = 0;
    this.bustT = this.bustLevel = 0;
  }

  /** No wall between two points (sampled every `step` m and at least at the middle, at chest height). */
  clearLine(x0: number, z0: number, x1: number, z1: number, y: number, step = 1.5): boolean {
    return clearLine(this.world, x0, z0, x1, z1, y, step);
  }

  /** One frame. Returns the shots fired at you and whether you were busted. */
  update(dt: number, cops: Cops, t: OfficerTarget): { shots: OfficerShot[]; busted: boolean } {
    const shots: OfficerShot[] = [];
    const heat = cops.heat;
    // Get out of nearby chasing cars.
    this.teamCd -= dt;
    const most = MAX_OUT[heat] ?? 0;
    if (t.onFoot && this.list.length < most) {
      for (const c of cops.cops) {
        if ((c.block && c.type !== 'lorry') || c.leaving || c.hold || c.wreck > 0 || this.list.some((o) => o.car === c)) continue;
        if (Math.hypot(c.x - t.x, c.z - t.z) > GET_OUT_M) continue;
        for (let n = crew(c.type, heat); n > 0 && this.list.length < most; n--) this.spawn(c, heat);
        if (this.list.length >= most) break;
      }
    }
    let nearest = Infinity;
    for (const o of [...this.list]) {
      const f = o.fig;
      const up = o.hp.update(dt);
      if (up) f.setDown(false);
      if (o.hp.isDown || f.tumbling) {
        f.update(dt, { thr: 0, steer: 0, hand: false }, this.world);
        continue;
      }
      f.setWeapon(holds(o.kind, heat));
      const carGone = !cops.cops.includes(o.car) || o.car.wreck > 0;
      const d = Math.hypot(t.x - f.x, t.z - f.z);
      // Seen: in range with a clear line; crouched you are only seen close up.
      o.sightT -= dt;
      if (o.sightT <= 0) {
        o.sightT = 0.25;
        o.sees = d < SEE_M && this.clearLine(f.x, f.z, t.x, t.z, f.y + 1.2);
      }
      const seen = !o.back && !t.home && heat > 0 && t.onFoot && o.sees && d < (t.crouched ? SEE_CROUCHED_M : SEE_M);
      if (seen) {
        o.seenT = 0;
        o.lastX = t.x;
        o.lastZ = t.z;
      } else o.seenT += dt;
      if (heat === 0 || o.car.leaving || o.seenT > (t.crouched ? GIVE_UP_CROUCHED_S : GIVE_UP_S) || (!t.onFoot && d > 25)) o.back = true;
      // Where to run: at you, to where you were last seen, or back to the car.
      let gx = o.lastX, gz = o.lastZ;
      if (o.flank && !o.back && seen) {
        // Round to your side (across the line from their car to you), then in.
        const ux = t.x - o.car.x, uz = t.z - o.car.z, l = Math.hypot(ux, uz) || 1;
        const sx = t.x + (uz / l) * FLANK_M * o.flank, sz = t.z - (ux / l) * FLANK_M * o.flank;
        o.flankT += dt;
        if (o.flankT > FLANK_S || d < 5 || Math.hypot(sx - f.x, sz - f.z) < 3) o.flank = 0;
        else {
          gx = sx;
          gz = sz;
        }
      }
      if (o.back) {
        if (carGone) {
          if (d > 120) this.remove(o);
          gx = f.x;
          gz = f.z;
        } else {
          gx = o.car.x + Math.cos(o.car.a) * 1.8;
          gz = o.car.z - Math.sin(o.car.a) * 1.8;
          if (Math.hypot(gx - f.x, gz - f.z) < 1.2) {
            this.remove(o);
            continue;
          }
        }
      }
      const want = Math.atan2(gx - f.x, gz - f.z);
      const dist = Math.hypot(gx - f.x, gz - f.z);
      f.a = want;
      const close = !o.back && seen && d < BUST_M + 0.3;
      f.update(dt, { thr: dist > 0.6 && !close ? RUN / 9 : 0, steer: 0, hand: true }, this.world);
      if (!o.back && !t.home) nearest = Math.min(nearest, d);
      o.shootCd -= dt;
      // The lathi: only if you do not stand still to be arrested.
      const lathi = holds(o.kind, heat) === 'lathi';
      if (lathi && seen && d < LATHI_M && Math.abs(t.speed) >= BUST_SPEED && o.shootCd <= 0) {
        o.shootCd = LATHI_EVERY;
        f.swing();
        shots.push({ from: { x: f.x, y: f.y + 1.35, z: f.z }, hit: !t.rolling, damage: LATHI_DAMAGE, lathi: true });
      }
      // 3 stars: shoot.
      const wait = o.kind === 'black' && this.teamCd > 0;
      if (heat >= 3 && !lathi && !wait && seen && d < SHOOT_M && d > 2.5 && o.shootCd <= 0) {
        this.teamCd = TEAM_SHOT_S;
        o.shootCd = SHOOT_EVERY * (0.8 + Math.random() * 0.4);
        f.fired();
        const chance = t.rolling ? 0 : t.crouched ? 0.3 : 0.55;
        shots.push({ from: { x: f.x, y: f.y + 1.35, z: f.z }, hit: Math.random() < chance, damage: SHOT_DAMAGE });
      }
    }
    // Bust: an officer at your side while you stand still.
    let busted = false;
    if (nearest < BUST_M && Math.abs(t.speed) < BUST_SPEED && t.onFoot) {
      this.bustT += dt;
      if (this.bustT > BUST_S) busted = true;
    } else this.bustT = Math.max(0, this.bustT - dt * 0.5);
    this.bustLevel = this.bustT / BUST_S;
    if (busted) this.clear();
    return { shots, busted };
  }

  /**
   * Hit an officer; true when this put them down. F.2: a hit from `from` with `force` m/s
   * (5 or more) throws them; being knocked out always does.
   */
  hit(o: Officer, damage: number, from: { x: number; z: number } | null = null, force = 0): boolean {
    const down = o.hp.damage(damage);
    const f = o.fig;
    if (from && (force >= 5 || down)) f.knock(f.x - from.x, f.z - from.z, Math.max(force, 5));
    if (down) {
      o.hp.down = OFFICER_DOWN_S;
      f.setDown(true);
    }
    return down;
  }

  private spawn(c: Cop, heat: number): void {
    const mates = this.list.filter((o) => o.car === c).length, team = this.list.filter((o) => o.kind === 'black').length;
    const kind: OfficerKind = heat >= 4 ? 'black' : heat === 3 && !this.list.some((o) => o.kind === 'inspector') ? 'inspector' : 'constable';
    if (!mates) c.men(true);
    // Out of the driver's door (right-hand drive: the right side), the next one on the other side;
    // the van's crew at the back.
    const van = c.type === 'lorry', right = van ? (mates % 2 ? -0.6 : 0.6) : mates % 2 ? -1.6 : 1.6;
    const back = van ? VEHICLES.lorry.len / 2 + 0.9 + Math.floor(mates / 2) * 1.2 : 0;
    const s = Math.sin(c.a), k = Math.cos(c.a);
    const { x, z } = this.world.collide(c.x - k * right - s * back, c.z + s * right - k * back, 0.4, c.y + 0.3);
    const nid = this.nextId();
    const fig = new OnFootPlayer(x, z, c.a, officerLook(kind));
    fig.y = this.world.heightAt(x, z, c.y);
    fig.setWeapon(holds(kind, heat));
    this.scene.add(fig.figure);
    const hp = new Health(false);
    hp.hp = kind === 'black' ? VEST_HP : OFFICER_HP;
    // Two come straight at you, the third round one side, the next of them round the other.
    const flank = kind !== 'black' || team % 3 < 2 ? 0 : team % 6 < 3 ? 1 : -1;
    this.list.push({ nid, fig, kind, flank, flankT: 0, car: c, hp, seenT: 0, lastX: x, lastZ: z, shootCd: 1.5, back: false, sightT: 0, sees: false });
  }

  private remove(o: Officer): void {
    const i = this.list.indexOf(o);
    if (i >= 0) this.list.splice(i, 1);
    this.scene.remove(o.fig.figure);
    if (!this.list.some((q) => q.car === o.car)) o.car.men(false);
  }
}
