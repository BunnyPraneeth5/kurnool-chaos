import { EARN, GANG, OfficerTally, POLICE, isPlayer, knockOutBill } from '../economy/rules';
import type * as THREE from 'three';
import type { Game } from '../game';
import { Vehicle } from '../vehicles/vehicle';
import { VEHICLES, type VehicleType } from '../vehicles/params';
import { hullDistance, overlap, type Bumper } from '../vehicles/hull';
import { runOverDamage } from '../vehicles/ram';
import type { Cop } from '../ai/cops';
import { addDent, hitSide, setDamageLook } from '../vehicles/models';
import type { OnFootPlayer } from '../player/onFoot';
import type { TrafficCar } from '../ai/traffic';
import type { GhostCar, GhostOfficer, GhostPed } from '../net/sharedWorld';
import { THROWN_IDS, type Report, type ThrownId, type WireThrow } from '../net/worldWire';
import type { Agent } from '../ai/agent';
import { isKid, type Ped } from '../ai/pedestrians';
import { nearestComeback } from '../map/hospitals';
import { nearestStation } from '../map/police';
import { sound } from '../audio/sound';
import { buzz } from '../ui/haptics';
import { CHAOS } from '../modes/chaosPoints';
import { Effects } from './effects';
import { CRASH_ONCE_S, Health, MAX_HP, SAFE_S, crashDamage } from './health';
import { Officers, type Officer } from './officers';
import { BOSS_HP, BOSS_NAME, CHASE_M, Gang, NEAR_M, type Foe, type GangEvent, type Guard } from './gang';
import { StreetGang, type Thug } from './streetGang';
import { dressSuv } from './bossLook';
import { hasWon, saveWin } from '../modes/wins';
import { price } from '../economy/wallet';
import type { WireGang } from '../net/worldWire';
import type { ArmId } from './arms';
import { Pickups, PICKUP_COLOUR } from './pickups';
import { Hazards } from './hazards';
import { initPickups, startPickup, stopPickup, updatePickups } from './pickup';
import { Food, type FoodId } from './food';
import { clampReach, driverShot, firstSolid, leadPoint, marchRay, offRay, pickHelp, rayBody, solveThrow, type Body, type P3 } from './aim';
import { knockForce } from './tumble';
import {
  WEAPONS, armed, loseCurrent, nextWeapon, pickUp, refill, spend, startInventory, usable, weaponLabel,
  type Inventory, type Weapon, type WeaponId,
} from './weapons';

// Fighting (tasks M.7 to M.12): your weapons and health, attacks with a little aim help, thrown
// things, blasts, vehicle damage, cops on foot and hits on friends. Pedestrians are knocked
// over but never hurt. Friends' hits are decided on the attacker's screen and ride on the
// state message (no extra messages, see ARCHITECTURE).

const GRAVITY = 20;
const CARJACK_SPEED = 4;
const STATION_REFILL_M = 8;
const WRECK_BLAST = { radius: 5, damage: 40 };
const SPLAT_COLOUR: Partial<Record<WeaponId, number>> = { balloon: 0x4fa8e8, tomato: 0xd8342c };
/** P.1: how long a puddle or tomato mess stays, and the size of the thing in the air. */
const PUDDLE_S: Partial<Record<WeaponId, number>> = { balloon: 20, tomato: 12 };
const THING_SIZE: Partial<Record<WeaponId, number>> = { balloon: 0.34, tomato: 0.26, cracker: 0.32, slipper: 0.32, coconut: 0.34, grease: 0.36, karam: 0.34, grenade: 0.28, rocket: 0.55 };
/** F.6: rocket speed (m/s) and the karam cloud's sting (health per second). */
const ROCKET_SPEED = 45;
/** A rocket starts this far clear of our own vehicle, so it does not blow up on it. */
const ROCKET_CLEAR_M = 0.8;
const KARAM_DPS = 4;
const GREASE_SPIN = 2.6;
/** How far the boss's guards hear a shot and a blast. */
const GUN_HEARD_M = 45;
const BLAST_HEARD_M = 70;
/** The area a boss belongs to, for the saved win. */
const OLD_CITY = 'old-city';
const HIT_THUG = 'Hit a gang man';
/** Friends' guards are drawn from this far. */
const GANG_VIEW_M = 260;
/** You see his SUV on the map and its health this far away. */
const WATCH_SUV_M = CHASE_M + 60;
/** The boss's SUV is armoured: weapons do this part of their damage to it. Ramming does more. */
const SUV_ARMOUR = 0.25;
/** The black team's vehicles take less from every hit (A.15b): the van is very strong. */
const COP_ARMOUR: Partial<Record<VehicleType, number>> = { suv: 0.7, lorry: 0.25 };
const copArmour = (type: VehicleType, cop: boolean): number => (cop ? COP_ARMOUR[type] ?? 1 : 1);
/** A ram counts from this closing speed (m/s), at most this much, and once in this time. */
const RAM_MIN = 2, RAM_MOST = 26, RAM_EVERY_S = 0.7;
/** How much of the crash our own vehicle takes when it rams him. */
const RAM_BACK = 0.42;
/** In a vehicle, it takes this part of what hits you. */
const VEHICLE_SHARE = 0.35;
/** A wreck burns this long, then blows up. With you inside, nothing blows it up in the first part. */
const WRECK_BURN_S = 8, WRECK_ESCAPE_S = 4;
/** Hold a throw this long before the arc and landing circle show (a tap just throws). */
const PREVIEW_AFTER_S = 0.15;
/**
 * Help for guns and throws on foot (plan 11): a target this close to the crosshair (radians) is hit
 * as if you were on it. Enemies first; people in the street and empty vehicles get much less.
 * Medium to start with; Bunny tunes it by playing.
 */
const HELP = {
  gun: { touch: [0.07, 0.025], mouse: [0.02, 0.006] },
  throw: { touch: [0.11, 0.05], mouse: [0.05, 0.025] },
} as const;
/** A marked target stays marked while you hold a throw, up to this much wider. */
const KEEP = 1.8;
/** Phones: the view turns this much slower with an enemy near the crosshair (radians). */
const SLOW_NEAR = 0.1, SLOW_LOOK = 0.55;
/** Seconds between two looks at what the crosshair is on. */
const AIM_EVERY_S = 0.05;
/** Pellets spread this much less with the closer view. */
const STEADY = 0.6;
const ENEMIES: readonly string[] = ['officer', 'ghostOfficer', 'guard', 'thug', 'friend', 'cop', 'extra'];
const PEOPLE: readonly string[] = ['ped', 'ghostPed', 'officer', 'ghostOfficer', 'guard', 'thug', 'extra'];
const THROW_RAY_M = 90;
/** F.2: a hit on you throws you when it is at least this hard (m/s); a knock-out always does. */
const PLAYER_KNOCK_MIN = 5;
/** F.2: a big hit (slow motion and a strong shake) at this force or more. */
const BIG_HIT = 9;
const MAX_BIG = 14;
/** Shared parked vehicles come back where they live this long after being wrecked. */
export const WRECK_BACK_MS = 120000;

/** A friend as drawn on this screen (set by the room code). */
export interface FriendBody {
  id: string;
  x: number;
  y: number;
  z: number;
  /** on foot, or the vehicle type they drive */
  type: 'foot' | VehicleType;
  a: number;
  /** m/s, and on foot whether they crouch or roll (the boss's guards look at these) */
  v?: number;
  crouched?: boolean;
  rolling?: boolean;
}

/** A hit on a friend, sent with our next state message. */
export interface HitOut {
  to: string;
  /** damage (0 for splashes) */
  d: number;
  k: WeaponId | 'blast' | 'car';
}

/** A fight mode is on for us (src/modes/fightPlay.ts): its own weapons and its own way of coming back. */
export interface FightRules {
  /** seconds on the ground, and safe after getting up */
  downS: number;
  safeS: number;
  /** what everyone carries, fresh in every life */
  weapons: () => Inventory;
  comeback: () => { x: number; z: number; heading: number };
  /** we were knocked out by this fighter ('' = nobody) */
  out: (by: string) => void;
}
/** In a fight, a knock-out belongs to whoever hurt us in this time. */
const FIGHT_CREDIT_MS = 10000;

/** Something else that can be hit, such as a delivery rider (F.5). */
export interface ExtraTarget {
  x: number;
  y: number;
  z: number;
  hit(from: { x: number; z: number }, force: number): void;
}

type TargetKind = 'ped' | 'officer' | 'friend' | 'traffic' | 'cop' | 'parked' | 'ghost' | 'ghostPed' | 'ghostOfficer' | 'guard' | 'thug' | 'extra';
interface Target {
  kind: TargetKind;
  x: number;
  y: number;
  z: number;
  r: number;
  ped?: Ped;
  officer?: Officer;
  friend?: FriendBody;
  agent?: Agent;
  vehicle?: Vehicle;
  /** a vehicle a friend's phone runs (Phase S): hits are sent to them */
  ghost?: GhostCar;
  /** a person a friend's phone runs (task S.4) */
  ghostPed?: GhostPed;
  /** a cop on foot from a friend's chase (task S.5) */
  ghostOfficer?: GhostOfficer;
  /** one of the Old City boss's people (task A.7a), run here or by a friend's phone */
  guard?: Guard;
  /** one of his men in the streets (task A.7c), run here */
  thug?: Thug;
  /** his SUV (an `agent` here or a `ghost`) */
  suv?: boolean;
  extra?: ExtraTarget;
}

interface Thrown {
  w: Weapon;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** firecrackers: seconds of fuse left after landing (-1 in the air) */
  fuse: number;
  slot: number;
  /** thrown by a friend (task S.6): looks the same, but only what we run is hit here */
  remote?: boolean;
  /** which friend (F.3 credit) */
  by?: string;
  /** seconds in the air (rockets give up after their range) */
  age?: number;
}

const isEnemy = (t: Target): boolean => ENEMIES.includes(t.kind) || !!t.ghost?.info.cop || !!t.suv;
/** What makes a target the same one a moment later (the list is new every time). */
const keyOf = (t: Target): unknown => t.friend?.id ?? t.ped ?? t.ghostPed ?? t.officer ?? t.ghostOfficer ?? t.guard ?? t.thug ?? t.extra ?? t.agent ?? t.vehicle ?? t.ghost;

/** The body a shot has to meet. */
function bodyOf(t: Target): Body {
  const v = t.agent ?? t.vehicle ?? t.ghost ?? (t.friend && t.friend.type !== 'foot' ? { a: t.friend.a, type: t.friend.type } : null);
  if (v) {
    const k = VEHICLES[v.type];
    return { x: t.x, y: t.y - 1, z: t.z, r: k.w / 2, h: k.roof, box: { a: v.a, w: k.w, len: k.len } };
  }
  const low = t.friend?.crouched || t.friend?.rolling;
  return { x: t.x, y: t.y - 1.1, z: t.z, r: t.r, h: low ? 1.3 : 1.8 };
}

/** The number on screen for a hit: what it took off (people in the street have no health: none). */
function hurtOf(t: Target, damage: number, w: Weapon): number {
  if (t.kind === 'ped' || t.kind === 'ghostPed' || t.kind === 'extra') return 0;
  if (t.kind === 'friend' || PEOPLE.includes(t.kind)) return damage;
  if (t.suv) return w.carDamage * SUV_ARMOUR;
  const v = t.agent ?? t.ghost;
  return w.carDamage * (v ? copArmour(v.type, t.kind === 'cop' || !!t.ghost?.info.cop) : 1);
}

export class Combat {
  readonly inv = startInventory();
  /** The rules of the fight we are in, or null. */
  fight: FightRules | null = null;
  /** Our own weapons while a fight lends us others. */
  private kept: Inventory | null = null;
  private fightHurt: { by: string; at: number } | null = null;
  /** A hit on a bot: true if it was one (set by the fight). */
  hitBot: (id: string, damage: number, kind: WeaponId | 'blast' | 'car', from: { x: number; z: number }, force: number) => boolean = () => false;
  /** Our own weapons, also during a fight: parcels, gifts and the cupboard are about these. */
  get own(): Inventory {
    return this.kept ?? this.inv;
  }

  /** A fight starts: our own weapons wait until it is over. */
  beginFight(rules: FightRules): void {
    if (!this.fight) this.kept = structuredClone(this.inv);
    if (this.down) stopPickup('me');
    this.fight = rules;
    this.fightHurt = null;
    this.food.clear();
    this.freshStart(rules.weapons());
  }

  /** The fight is over (or we left it): everything as it was. */
  endFight(): void {
    if (!this.fight) return;
    this.fight = null;
    const own = this.kept ?? startInventory();
    this.kept = null;
    this.freshStart(own);
  }

  private freshStart(inv: Inventory): void {
    Object.assign(this.inv, structuredClone(inv));
    this.game.player.setWeapon(this.inv.current);
    this.game.player.setDown(false);
    this.health.reset();
    this.health.safe = this.health.shield = 0;
    this.pendingHits.length = 0;
    this.holdT = -1;
    this.effects.showArc(null);
    this.effects.showLanding(null);
  }

  readonly health = new Health();
  readonly effects: Effects;
  readonly officers: Officers;
  readonly pickups: Pickups;
  /** The Old City boss and his guards; null on a map without his palace. */
  readonly gang: Gang | null;
  /** His men in the streets (task A.7c). */
  readonly street: StreetGang;
  /** The boss is beaten on this phone: his men leave the streets. */
  private won = hasWon(OLD_CITY);
  /** Sultan Bhai was beaten on this phone (the Old City's boards). */
  get oldCityWon(): boolean {
    return this.won;
  }
  /** F.6: grease puddles and karam clouds. */
  readonly hazards: Hazards;
  /** F.6: ragi sangati healing and the natukodi pulusu boost. */
  readonly food = new Food();
  /** F.3: officers hurt and knocked out in this chase (for the bill). */
  readonly tally = new OfficerTally();
  private steamT = 0;
  private karamT = 0;
  private slipCd = 0;
  /** Friends near us (set by the room code). */
  friends: () => FriendBody[] = () => [];
  /** May we hit this friend now (free roam yes; rounds by mode)? Set by the room code. */
  canHitFriend: (id: string) => boolean = () => true;
  /** Chor–Police: a police stun on a chor counts as a catch (set by the room code). */
  onStun: (id: string) => void = () => {};
  /** Friends' traffic and cops drawn here (Phase S, set by the room code). */
  ghosts: () => readonly GhostCar[] = () => [];
  /** Something we did to a thing a friend's phone runs: sent to them (Phase S). */
  report: (r: Report) => void = () => {};
  /** People near (x, z) should run on friends' screens too (Phase S: gunfire, a wreck blowing up). */
  scareFriends: (x: number, z: number, r: number) => void = () => {};
  /** Friends' people drawn here (task S.4), and knocking one over (sent to its phone). */
  ghostPeds: () => readonly GhostPed[] = () => [];
  knockGhost: (p: GhostPed, fromX: number, fromZ: number) => void = () => {};
  /** Friends' cops on foot drawn here (task S.5); a hit on one is sent to its phone. */
  ghostOfficers: () => readonly GhostOfficer[] = () => [];
  /** A shared parked vehicle was wrecked or blew up (told to friends). */
  onSharedWreck: (index: number, blown: boolean) => void = () => {};
  /** Hits on friends waiting for our next state message. */
  readonly pendingHits: HitOut[] = [];
  /** Our throws waiting for our next state message, so friends see them fly (task S.6). */
  readonly pendingThrows: WireThrow[] = [];
  /** HUD hooks. */
  onHurt: (fromAngle: number | null, splash: WeaponId | null) => void = () => {};
  onHitMark: (damage?: number) => void = () => {};
  private cd = 0;
  private holdT = -1;
  private readonly thrown: Thrown[] = [];
  private refillCd = 0;
  private smokeT = 0;
  private dotsT = 0;
  private readonly touch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  /** Where a shot or throw goes now, the target it will hit, and a wall before our gun. */
  aim: { at: P3; lock: Target | null; blocked: boolean } | null = null;
  /** an enemy near the crosshair: the view turns slower on phones (1 = as always) */
  lookSlow = 1;
  private aimT = 0;
  /** the vehicle or ride `aim` was made in */
  private aimedFrom: unknown = null;
  /** no attack until the button was let go (a cancelled throw, another weapon) */
  private letGo = false;
  /** the marked target of a throw and how it moves */
  private mark: { key: unknown; x: number; z: number; vx: number; vz: number; fresh: boolean } | null = null;
  private trailT = 0;
  /** F.2: where the last hit on us came from (a knock-out throws us away from it). */
  private lastFrom: { x: number; z: number } | null = null;

  constructor(
    private readonly game: Game,
    scene: THREE.Scene,
    private readonly low = false,
  ) {
    this.effects = new Effects(scene, low);
    this.officers = new Officers(scene, game.world, () => game.life.newId());
    this.gang = game.map.palace ? new Gang(scene, game.world, game.map, game.life.graph, Math.random, () => game.life.newId()) : null;
    this.street = new StreetGang(scene, game.world, game.map, game.life.graph, Math.random, () => game.life.newId());
    this.pickups = new Pickups(game.map, game.world, scene, low ? 6 : 12);
    this.hazards = new Hazards(scene);
    // The pick-up ambulance pool is built here, at game build time (loading), never mid-game.
    initPickups({
      scene,
      graph: game.life.graph,
      heightAt: (x, z, near) => game.world.heightAt(x, z, near),
      hideMe: (hidden) => {
        game.player.figure.visible = !hidden;
      },
    });
    game.player.setWeapon(this.inv.current);
  }

  get weapon(): Weapon {
    return WEAPONS[this.inv.current];
  }

  get down(): boolean {
    return this.health.isDown;
  }

  /** Text for the weapon button. */
  label(): string {
    return weaponLabel(this.inv);
  }

  /** P.1: what you are throwing, for the Attack button and the crosshair ("🎈 Water balloon ×5"). */
  throwLabel(): string {
    const w = this.weapon;
    return `${w.symbol} ${w.name} ×${this.inv.ammo[w.id] ?? 0}`;
  }

  select(id: WeaponId): void {
    if (!usable(this.inv, id)) return;
    this.inv.current = id;
    this.game.player.setWeapon(id);
    this.holdT = -1;
    this.letGo = true;
    this.aim = null;
    this.effects.showArc(null);
    this.effects.showLanding(null);
  }

  /** A throw is held: arc and landing circle show. */
  get holding(): boolean {
    return this.holdT >= 0;
  }

  /** Not throwing after all. */
  cancelThrow(): void {
    if (this.holdT < 0) return;
    this.holdT = -1;
    this.letGo = true;
    this.effects.showArc(null);
    this.effects.showLanding(null);
  }

  next(): void {
    this.select(nextWeapon(this.inv));
  }

  /** One frame. `attack`: pressed this frame; `held`: still held (guns keep firing, throws aim). */
  update(dt: number, attack: boolean, held: boolean, still: boolean): void {
    const g = this.game;
    this.cd = Math.max(0, this.cd - dt);
    this.effects.update(dt);
    this.updateHealth(dt);
    updatePickups(dt, g.car ?? g.player);
    if (this.inv.current !== 'fists' && !usable(this.inv, this.inv.current)) this.select(nextWeapon(this.inv));

    const onFoot = !g.car && !g.ride;
    if (this.aimedFrom !== (g.car ?? g.ride)) {
      this.aimedFrom = g.car ?? g.ride;
      this.aim = null;
    }
    const me = g.car ?? g.player;
    // Pickups and ammo at police stations.
    const took = this.pickups.update(dt, me.x, me.z, g.player.y, onFoot && !this.down && !this.fight);
    if (took) {
      const got = pickUp(this.inv, took);
      if (got) {
        g.toast(`Picked up: ${got}`);
        sound.cue('getIn');
        buzz(25);
      }
    }
    this.refillCd = Math.max(0, this.refillCd - dt);
    const st = this.refillCd <= 0 && onFoot && !this.fight ? nearestStation(g.map, me.x, me.z) : null;
    if (st && Math.hypot(st.x - me.x, st.z - me.z) < STATION_REFILL_M) {
      this.refillCd = 30;
      if (refill(this.inv)) g.toast('Ammo refilled at the police station');
    }
    this.dotsT -= dt;
    if (this.dotsT <= 0 || took) {
      this.dotsT = 1;
      g.minimap.pickups = this.fight ? [] : this.pickups.dots();
    }

    // Attacks.
    const w = this.weapon;
    const canUse = !still && !this.down && !g.player.tumbling && (onFoot || w.kind === 'gun');
    if (!held) this.letGo = false;
    if (attack) this.letGo = false; // a new press
    const press = attack || (held && !this.letGo);
    this.aimT -= dt;
    if (canUse && g.car && w.kind === 'gun') {
      // The driver's crosshair only shows where the shot goes (plan 12).
      if (!this.aim || this.aimT <= 0) {
        this.aim = this.driverAim(w);
        this.aimT = AIM_EVERY_S;
      }
      this.lookSlow = 1;
      this.effects.showLock(null);
    } else if (canUse && !g.car && w.kind !== 'melee' && (onFoot || w.kind === 'gun')) {
      if (w.kind === 'throw') this.aim = this.throwAim(w, dt);
      else if (!this.aim || this.aimT <= 0) {
        this.aim = this.gunAim(w);
        this.aimT = AIM_EVERY_S;
      }
      const t = this.aim.lock;
      this.effects.showLock(t ? { x: t.x, y: bodyOf(t).y, z: t.z } : null, t ? t.r + 0.5 : 1);
    } else if (this.aim) {
      this.aim = null;
      this.effects.showLock(null);
    }
    if (!this.aim) this.lookSlow = 1;
    if (canUse && w.kind === 'throw' && onFoot) {
      if (press && this.holdT < 0 && this.cd <= 0) this.holdT = 0;
      if (this.holdT >= 0) {
        if (held) {
          this.holdT += dt;
          if (this.holdT >= PREVIEW_AFTER_S) this.previewThrow();
        } else {
          this.throwIt();
          this.holdT = -1;
          this.effects.showArc(null);
          this.effects.showLanding(null);
        }
      }
    } else {
      if (this.holdT >= 0) {
        this.effects.showArc(null);
        this.effects.showLanding(null);
      }
      this.holdT = -1;
      if (canUse && (attack || (press && w.kind === 'gun')) && this.cd <= 0) {
        if (w.kind === 'melee') this.melee(w);
        else if (w.kind === 'gun') this.shoot(w);
      }
    }
    this.updateThrown(dt);
    this.updateHazards(dt);
    this.updateFood(dt);
    this.updateOfficers(dt);
    this.updateGang(dt);
    this.updateStreet(dt);
    this.updateVehicles(dt);
  }

  // --- health -----------------------------------------------------------------------------

  /** Safe at the villas now (N.2): no damage, and the police leave us alone. */
  home = false;

  private updateHealth(dt: number): void {
    const g = this.game;
    if (g.player.rolling) this.health.shield = Math.max(this.health.shield, 0.05);
    const wasDown = this.health.isDown;
    const up = this.health.update(dt);
    this.home = g.inVillas && this.health.atHome();
    if (up && wasDown) this.getUp();
  }

  /**
   * Take a hit (cops' shots, blasts, friends). `from` is where it came from, for the HUD;
   * `knock` (F.2) how hard it throws you on foot, in m/s.
   */
  hurt(damage: number, from: { x: number; z: number } | null, splash: WeaponId | null = null, knock = 0): void {
    const g = this.game;
    if (this.health.safe > 0 || this.health.never) return; // just respawned (F.3)
    const me = g.car ?? g.player;
    const ang = from ? Math.atan2(from.x - me.x, from.z - me.z) : null;
    this.onHurt(ang, splash);
    if (splash || damage <= 0) return;
    // In a vehicle, the vehicle takes it.
    if (g.car) {
      this.damageVehicle({ kind: 'parked', x: g.car.x, y: g.car.y, z: g.car.z, r: 1, vehicle: g.car }, damage * VEHICLE_SHARE, false, from);
      return;
    }
    if (g.ride) return; // riders are safe in a friend's vehicle
    buzz(40);
    if (from) this.lastFrom = { x: from.x, z: from.z };
    const p = g.player;
    if (from && knock >= PLAYER_KNOCK_MIN && !this.health.isDown) {
      p.knock(p.x - from.x, p.z - from.z, knock);
      this.effects.blood(p.x, p.y + 1.1, p.z, p.y, p.x - from.x, p.z - from.z);
      if (knock >= BIG_HIT) g.bigHit(1);
    }
    if (this.health.damage(damage)) this.knockedOut();
  }

  /** F.3: this friend, or the police, hurt us or made us crash ('' is ourselves: nobody to blame). */
  blame(by: string): void {
    if (!by || this.down || this.health.safe > 0) return;
    if (this.fight) this.fightHurt = { by, at: performance.now() };
    else this.game.freeRound.hurtBy(by);
  }

  private knockedOut(): void {
    const g = this.game;
    const p = g.player;
    // F.2: thrown away from the last hit, if that hit did not throw us already.
    if (!p.tumbling) {
      const f = this.lastFrom;
      p.knock(f ? p.x - f.x : -Math.sin(p.a), f ? p.z - f.z : -Math.cos(p.a), 6);
    }
    g.bigHit(0.8);
    g.player.setDown(true);
    if (this.fight) return this.outOfFight(this.fight);
    startPickup('me', p.x, p.z, p);
    g.chaos.knockedOut();
    sound.cue('busted');
    const h = nearestComeback(g.map, g.world, g.player.x, g.player.z);
    const lost = loseCurrent(this.inv);
    g.player.setWeapon(this.inv.current);
    g.freeRound.knockedOut(Date.now(), (by) => {
      g.events.down(by);
      return g.settle(knockOutBill(by, this.tally.hurt, this.tally.out, isPlayer(by) ? g.freeRound.nickOf(by) : ''), h?.name ?? null, lost ? WEAPONS[lost].name : null);
    });
    this.tally.clear();
    g.toast(h ? `Poyav ra! Knocked out, getting up at ${h.name}` : 'Poyav ra! Knocked out', 'bad');
    this.holdT = -1;
    this.effects.showArc(null);
    this.effects.showLanding(null);
  }

  /** Knocked out in a fight: no bill, no hospital; back in the picked place soon. */
  private outOfFight(rules: FightRules): void {
    const h = this.fightHurt;
    this.fightHurt = null;
    this.health.down = rules.downS;
    sound.cue('busted');
    this.holdT = -1;
    this.effects.showArc(null);
    this.effects.showLanding(null);
    rules.out(h && performance.now() - h.at < FIGHT_CREDIT_MS ? h.by : '');
  }

  private getUp(): void {
    const g = this.game;
    if (this.fight) {
      const at = this.fight.comeback(), safe = this.fight.safeS;
      const held = this.inv.current;
      this.freshStart(this.fight.weapons());
      this.select(held);
      this.health.safe = safe;
      g.toFoot(at.x, at.z, at.heading);
      return;
    }
    stopPickup('me'); // shows the figure again; an ambulance still on the road drives off
    g.player.setDown(false);
    this.health.safe = SAFE_S;
    const h = nearestComeback(g.map, g.world, g.player.x, g.player.z);
    g.life.forget();
    this.officers.clear();
    if (!this.street.staged) this.street.clear();
    if (h) {
      g.toFoot(h.x, h.z, h.a);
      g.rideWaiting(h);
      sound.radio.news.note('hospital');
    }
    refill(this.inv);
    refill(this.inv, false);
    g.toast(h ? `Malli lechav! Back on your feet at ${h.name}` : 'Malli lechav! Back on your feet');
    g.econ.afterRespawn();
  }

  /** F.7: a friend drove into us on foot (our screen decides, like every hit). */
  runOver(by: Bumper): void {
    const v = by.speed ?? 0;
    const n = runOverDamage(v, VEHICLES[by.type].mass);
    if (!n || !by.id || this.down || this.health.safe > 0 || this.health.shield > 0 || !this.canHitFriend(by.id)) return;
    this.blame(by.id);
    sound.thud(0.8);
    const back = v < 0 ? -1 : 1;
    // Thrown the way it drives, and off to our side of it.
    const p = this.game.player;
    const from = { x: p.x - Math.sin(by.a) * back * 3 + (by.x - p.x) * 0.5, z: p.z - Math.cos(by.a) * back * 3 + (by.z - p.z) * 0.5 };
    this.hurt(n, from, null, Math.min(13, 3 + Math.abs(v) * 0.45));
  }

  // --- aiming ------------------------------------------------------------------------------

  /**
   * Everything that can be hit near (x, z) within `range`. `y` is the height the hit comes from: the
   * palace has floors, so his people only count with nothing in between and at most `tall` m up or down.
   */
  private targets(x: number, z: number, range: number, y: number, tall = 2): Target[] {
    const g = this.game;
    const out: Target[] = [];
    const near = (tx: number, tz: number): boolean => Math.abs(tx - x) < range + 6 && Math.abs(tz - z) < range + 6;
    for (const p of g.life.peds.everyone()) if (near(p.x, p.z) && p.down <= 0 && !isKid(p)) out.push({ kind: 'ped', x: p.x, y: p.y + 1.1, z: p.z, r: 0.45, ped: p });
    for (const p of this.ghostPeds()) if (near(p.x, p.z) && !p.down) out.push({ kind: 'ghostPed', x: p.x, y: p.y + 1.1, z: p.z, r: 0.45, ghostPed: p });
    for (const o of this.officers.list) if (near(o.fig.x, o.fig.z) && !o.hp.isDown) out.push({ kind: 'officer', x: o.fig.x, y: o.fig.y + 1.1, z: o.fig.z, r: 0.5, officer: o });
    for (const o of this.ghostOfficers()) if (near(o.fig.x, o.fig.z) && !o.info.down) out.push({ kind: 'ghostOfficer', x: o.fig.x, y: o.fig.y + 1.1, z: o.fig.z, r: 0.5, ghostOfficer: o });
    if (this.gang && this.gang.mode !== 'off') {
      for (const o of this.gang.list) {
        const f = o.fig, at = { x: f.x, y: f.y + 1.1, z: f.z };
        if (o.up && near(f.x, f.z) && Math.abs(at.y - y) <= tall && this.gang.open({ x, y, z }, at)) out.push({ kind: 'guard', ...at, r: 0.5, guard: o });
      }
    }
    for (const o of this.street.list) if (o.downT < 0 && near(o.fig.x, o.fig.z)) out.push({ kind: 'thug', x: o.fig.x, y: o.fig.y + 1.1, z: o.fig.z, r: 0.5, thug: o });
    for (const f of this.friends()) {
      if (!near(f.x, f.z)) continue;
      const foot = f.type === 'foot';
      out.push({ kind: 'friend', x: f.x, y: f.y + (foot ? 1.1 : 1), z: f.z, r: foot ? 0.5 : VEHICLES[f.type as VehicleType].w / 2 + 0.3, friend: f });
    }
    for (const c of g.life.traffic.cars) if (near(c.x, c.z) && !c.blown) out.push({ kind: 'traffic', x: c.x, y: c.y + 1, z: c.z, r: VEHICLES[c.type].w / 2 + 0.3, agent: c });
    for (const c of g.life.cops.cops) if (near(c.x, c.z) && !c.blown) out.push({ kind: 'cop', x: c.x, y: c.y + 1, z: c.z, r: VEHICLES[c.type].w / 2 + 0.3, agent: c });
    for (const v of g.vehicles) if (v !== g.car && v.mesh.visible && near(v.x, v.z) && !v.blown) out.push({ kind: 'parked', x: v.x, y: v.y + 1, z: v.z, r: v.t.w / 2 + 0.3, vehicle: v });
    for (const c of this.ghosts()) if (near(c.x, c.z) && !c.info.blown) out.push({ kind: 'ghost', x: c.x, y: c.y + 1, z: c.z, r: VEHICLES[c.type].w / 2 + 0.3, ghost: c, suv: this.isBossSuv(c) });
    const suv = this.bossCar;
    if (suv && near(suv.x, suv.z) && !suv.blown) out.push({ kind: 'cop', x: suv.x, y: suv.y + 1, z: suv.z, r: VEHICLES[suv.type].w / 2 + 0.3, agent: suv, suv: true });
    // The racer and the thief of a mission: no police for them, nothing to take over.
    for (const c of g.missions.cars) if (near(c.x, c.z) && !c.blown) out.push({ kind: 'cop', x: c.x, y: c.y + 1, z: c.z, r: VEHICLES[c.type].w / 2 + 0.3, agent: c, suv: true });
    for (const e of g.econ.targets()) if (near(e.x, e.z)) out.push({ kind: 'extra', x: e.x, y: e.y, z: e.z, r: 0.6, extra: e });
    return out;
  }

  /** Distance from (x, z) to a target's body (vehicles: their hull). */
  private reach(t: Target, x: number, z: number): number {
    const body = t.agent ?? t.vehicle ?? t.ghost;
    if (body) return Math.max(0, hullDistance(body, x, z).d);
    if (t.friend && t.friend.type !== 'foot') return Math.max(0, hullDistance({ x: t.x, z: t.z, a: t.friend.a, type: t.friend.type }, x, z).d);
    return Math.max(0, Math.hypot(t.x - x, t.z - z) - t.r);
  }

  /** The best target in a cone round `aim`, or null. */
  private assist(list: Target[], x: number, z: number, aim: number, range: number, cone: number, from: { y: number }): Target | null {
    let best: Target | null = null;
    let bs = Infinity;
    for (const t of list) {
      if (t.kind === 'friend' && !this.canHitFriend(t.friend!.id)) continue;
      const d = this.reach(t, x, z);
      if (d > range) continue;
      const da = Math.abs(angDiff(Math.atan2(t.x - x, t.z - z), aim));
      if (da > cone + Math.atan2(t.r, Math.max(1, d))) continue;
      // People before vehicles, then the one closest to where you aim.
      const score = da * 3 + d * 0.02 + (t.kind === 'traffic' || t.kind === 'parked' || (t.kind === 'ghost' && !t.ghost!.info.cop) ? 0.6 : 0);
      if (score < bs && this.officers.clearLine(x, z, t.x, t.z, from.y, d < 6 ? 0.4 : 1.5)) {
        bs = score;
        best = t;
      }
    }
    return best;
  }

  // --- melee (M.8) --------------------------------------------------------------------------

  private melee(w: Weapon): void {
    this.health.endSafe();
    const g = this.game;
    const p = g.player;
    this.cd = w.cooldown;
    const list = this.targets(p.x, p.z, w.reach + 2, p.y + 1.1, 1.6);
    // Turn to the nearest thing in front within reach (a little help).
    const help = this.assist(list, p.x, p.z, p.a, w.reach + 0.6, (w.arc ?? 0.9) + 0.4, { y: p.y + 1.1 });
    if (help) p.a = Math.atan2(help.x - p.x, help.z - p.z);
    const kick = p.swing();
    const damage = (kick ? 20 : w.damage) * this.food.damageMul;
    sound.cue('getOut');
    let hits = 0;
    for (const t of list) {
      if (t.kind === 'friend' && !this.canHitFriend(t.friend!.id)) continue; // your own team
      const d = this.reach(t, p.x, p.z);
      if (d > w.reach) continue;
      const da = Math.abs(angDiff(Math.atan2(t.x - p.x, t.z - p.z), p.a));
      if (da > (w.arc ?? 0.9) + Math.atan2(t.r, Math.max(0.5, d))) continue;
      if (!this.officers.clearLine(p.x, p.z, t.x, t.z, p.y + 1, 0.4)) continue;
      // Hit a traffic vehicle's driver side slowly enough: carjack.
      if (t.kind === 'traffic' && w.id === 'fists' && Math.abs((t.agent as TrafficCar).speed) < CARJACK_SPEED && (t.agent as TrafficCar).wreck <= 0) {
        g.carjack(t.agent as TrafficCar);
        return;
      }
      // A black SUV whose men are out (A.15b).
      if (t.kind === 'cop' && w.id === 'fists' && g.canSteal(t.agent as Cop)) {
        g.stealSuv(t.agent as Cop);
        return;
      }
      // The same on a friend's traffic vehicle (Phase S): their phone lets it go.
      const gh = t.ghost;
      if (t.kind === 'ghost' && gh && !t.suv && w.id === 'fists' && !gh.info.cop && !gh.info.wreck && !gh.info.blown && Math.abs(gh.speed) < CARJACK_SPEED) {
        g.carjackGhost(gh);
        return;
      }
      this.hit(t, damage, w, { x: p.x, z: p.z });
      hits++;
      if (w.kind === 'melee' && t.kind !== 'traffic' && t.kind !== 'parked' && t.kind !== 'cop' && t.kind !== 'ghost') break; // one person per swing
    }
    if (hits) {
      buzz(30);
      sound.thud(0.35);
    }
  }

  // --- guns (M.9) ---------------------------------------------------------------------------

  private shoot(w: Weapon): void {
    const g = this.game;
    if (!spend(this.inv, w.id)) {
      g.toast(`Out of ${w.name.toLowerCase()} ammo`);
      this.next();
      return;
    }
    this.health.endSafe();
    this.cd = w.cooldown;
    if (g.car) this.shootAhead(w);
    else this.shootAimed(w);
  }

  /** Where the driver's shot goes: straight ahead, whatever the camera looks at (plan 12). */
  private driverAim(w: Weapon, list = this.aimable(this.game.car!.x, this.game.car!.z, w.reach + this.game.car!.t.len / 2, this.game.car!.y + 1.35)): { at: P3; lock: Target | null; blocked: boolean } {
    const c = this.game.car!;
    const r = driverShot(c, c.a, c.t.len / 2, w.reach, list.map(bodyOf), this.ground, this.wall);
    return { at: r.at, lock: list[r.hit] ?? null, blocked: r.blocked };
  }

  private shootAhead(w: Weapon): void {
    const g = this.game, c = g.car!;
    const from = { x: c.x, y: c.y + 1.35, z: c.z };
    const list = this.aimable(c.x, c.z, w.reach + c.t.len / 2, from.y);
    const on = this.aim = this.driverAim(w, list);
    const nose = c.t.len / 2;
    const muzzle = { x: c.x + Math.sin(c.a) * nose, y: from.y, z: c.z + Math.cos(c.a) * nose };
    this.effects.flash(muzzle.x, muzzle.y, muzzle.z, 0.16);
    const flat = Math.max(1, Math.hypot(on.at.x - c.x, on.at.z - c.z));
    // Up or down by what is ahead; with nothing there, by the slope under the wheels.
    const pitch = on.lock || on.blocked ? Math.atan2(on.at.y - from.y, flat) : c.pitch;
    if (w.rocket) {
      // F.6: a rocket flies straight (on friends' screens too) and blows up where it hits. It
      // starts clear of our nose, or friends would see it burst on our own vehicle.
      const cp = Math.cos(pitch);
      const d = { x: Math.sin(c.a) * cp, y: Math.sin(pitch), z: Math.cos(c.a) * cp };
      const clear = nose + ROCKET_CLEAR_M;
      const out = Math.min(clear, firstSolid(from, d, clear, this.ground, this.wall));
      this.launchThing(w, { x: from.x + d.x * out, y: from.y + d.y * out, z: from.z + d.z * out, vx: d.x * ROCKET_SPEED, vy: d.y * ROCKET_SPEED, vz: d.z * ROCKET_SPEED });
      this.rocketSound();
      return;
    }
    this.gunNoise(from);
    const pellets = w.pellets ?? 1;
    const bodies = list.map(bodyOf);
    for (let i = 0; i < pellets; i++) {
      // The shotgun still spreads, round straight ahead.
      const a = c.a + (pellets > 1 ? (Math.random() - 0.5) * (w.spread ?? 0) * 2 : 0);
      const r = driverShot(c, a, nose, w.reach, bodies, this.ground, this.wall);
      const t = list[r.hit];
      this.effects.tracer(muzzle.x, muzzle.y, muzzle.z, r.at.x, r.at.y, r.at.z, pellets > 1 ? 0xffc27a : 0xfff1a0);
      if (!t) continue;
      this.effects.flash(r.at.x, r.at.y, r.at.z, 0.12, 0xffffff);
      this.hit(t, w.damage, w, { x: c.x, z: c.z });
    }
  }

  private rocketSound(): void {
    sound.thud(0.6);
    buzz(40);
    this.game.shake(0.25);
  }

  /** A gunshot: heard, and people round it are scared. */
  private gunNoise(from: P3): void {
    sound.thud(0.25);
    buzz(15);
    this.game.life.peds.scare(from.x, from.z, 25);
    this.scareFriends(from.x, from.z, 25);
    this.gang?.noise(from.x, from.y, from.z, GUN_HEARD_M);
  }

  /** Where shots on foot start: our own chest, so never on the far side of a wall. */
  private gunFrom(): P3 {
    const p = this.game.player;
    return { x: p.x, y: p.y + 1.35, z: p.z };
  }

  private readonly ground = (x: number, z: number, y: number): number => this.game.world.heightAt(x, z, y);
  private readonly wall = (x: number, z: number, y: number): boolean => this.game.world.collide(x, z, 0.26, y).hit;

  /** The crosshair's ray from beside the player on: what is between the camera and us does not count. */
  private sight(from: P3): { o: P3; d: P3 } {
    const { o, d } = this.game.aimRay();
    const s = Math.max(0, (from.x - o.x) * d.x + (from.y - o.y) * d.y + (from.z - o.z) * d.z);
    return { o: { x: o.x + d.x * s, y: o.y + d.y * s, z: o.z + d.z * s }, d };
  }

  /** The friend's vehicle we ride in. */
  private rideHull(): Bumper | null {
    const ride = this.game.ride;
    const f = ride && this.friends().find((q) => q.id === ride.driver);
    return f && f.type !== 'foot' ? { x: f.x, z: f.z, a: f.a, type: f.type } : null;
  }

  /** Our own vehicle, its driver and whoever sits in it: never shot by us. */
  private ownVehicle(t: Target): boolean {
    const g = this.game;
    if (g.car && t.vehicle === g.car) return true;
    if (!t.friend) return false;
    if (g.ride && t.friend.id === g.ride.driver) return true;
    const v = g.car ?? this.rideHull();
    return !!v && hullDistance(v, t.x, t.z).d <= 0;
  }

  /** Everything we may hit near us. */
  private aimable(x: number, z: number, range: number, y: number): Target[] {
    return this.targets(x, z, range, y, 9).filter((t) => (t.kind !== 'friend' || this.canHitFriend(t.friend!.id)) && !this.ownVehicle(t));
  }

  /** The first body along a ray. */
  private firstBody(list: readonly Target[], o: P3, d: P3, max: number): { t: Target | null; s: number } {
    let t: Target | null = null, s = max;
    for (const q of list) {
      const k = rayBody(o, d, bodyOf(q), s);
      if (k < s) {
        s = k;
        t = q;
      }
    }
    return { t, s };
  }

  /** The crosshair's help: the target near it that nothing hides from `from`, and where to aim on it. */
  private help(list: readonly Target[], o: P3, d: P3, from: P3, reach: number, cones: readonly [number, number] | readonly number[]): { t: Target; at: P3 } | null {
    const c = [];
    for (const t of list) {
      if (Math.hypot(t.x - from.x, t.z - from.z) > reach + 1) continue;
      const { off, at } = offRay(o, d, bodyOf(t));
      if (off <= Math.max(cones[0], SLOW_NEAR)) c.push({ off, at, t, enemy: isEnemy(t) });
    }
    if (this.touch && c.some((q) => q.enemy && q.off < SLOW_NEAR)) this.lookSlow = SLOW_LOOK;
    for (;;) {
      const i = pickHelp(c, cones[0], cones[1]);
      if (i < 0) return null;
      const { t, at } = c[i];
      if (this.open(from, at, t)) return { t, at };
      c.splice(i, 1);
    }
  }

  /** Nothing solid on the way from a to b (a target's own walls and wheels do not count). */
  private open(a: P3, b: P3, t: Target | null = null): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    if (l < 0.5) return true;
    return firstSolid(a, { x: dx / l, y: dy / l, z: dz / l }, l - (t?.r ?? 0) - 0.3, this.ground, this.wall) === Infinity;
  }

  /** Where a shot goes: what the crosshair is on, or a target right beside it. */
  private gunAim(w: Weapon): { at: P3; lock: Target | null; blocked: boolean } {
    const from = this.gunFrom();
    const { o, d } = this.sight(from);
    const list = this.aimable(from.x, from.z, w.reach, from.y);
    this.lookSlow = 1;
    const on = this.firstBody(list, o, d, w.reach);
    const solid = firstSolid(o, d, on.s, this.ground, this.wall);
    const near = this.help(list, o, d, from, w.reach, HELP.gun[this.touch ? 'touch' : 'mouse']);
    const s = Math.min(on.s, solid);
    const at = { x: o.x + d.x * s, y: o.y + d.y * s, z: o.z + d.z * s };
    // Right on somebody: exactly there. Only an enemy beside the crosshair goes before a passer-by on it.
    if (on.t && solid === Infinity && (isEnemy(on.t) || !near || !isEnemy(near.t))) {
      const blocked = !this.open(from, at);
      return { at, lock: blocked ? null : on.t, blocked };
    }
    if (near) return { at: near.at, lock: near.t, blocked: false };
    return { at, lock: null, blocked: !this.open(from, at) };
  }

  /** On foot and riding along: from our chest to where the crosshair points, up and down too. */
  private shootAimed(w: Weapon): void {
    const g = this.game;
    const from = this.gunFrom();
    const at = (this.aim = this.gunAim(w)).at;
    let dx = at.x - from.x, dy = at.y - from.y, dz = at.z - from.z;
    let l = Math.hypot(dx, dy, dz);
    if (l < 0.7) {
      // Something right at our nose: simply the way we look.
      const d = g.aimRay().d;
      dx = d.x;
      dy = d.y;
      dz = d.z;
      l = 1;
    }
    const d = { x: dx / l, y: dy / l, z: dz / l };
    g.player.a = Math.atan2(d.x, d.z);
    g.player.fired();
    // Riding along, a rocket starts outside the vehicle we sit in.
    let out = 0.6;
    const ride = w.rocket ? this.rideHull() : null;
    while (ride && out < 8 && hullDistance(ride, from.x + d.x * out, from.z + d.z * out).d < ROCKET_CLEAR_M) out += 0.4;
    const muzzle = { x: from.x + d.x * out, y: from.y + d.y * out, z: from.z + d.z * out };
    this.effects.flash(muzzle.x, muzzle.y, muzzle.z, 0.16);
    if (w.rocket) {
      // F.6: a rocket flies (on friends' screens too) and blows up where it hits.
      this.launchThing(w, { ...muzzle, vx: d.x * ROCKET_SPEED, vy: d.y * ROCKET_SPEED, vz: d.z * ROCKET_SPEED });
      this.rocketSound();
      return;
    }
    this.gunNoise(from);
    const list = this.aimable(from.x, from.z, w.reach, from.y);
    const pellets = w.pellets ?? 1;
    const wide = pellets > 1 ? (w.spread ?? 0) * (g.aimingClosely ? STEADY : 1) : 0;
    for (let i = 0; i < pellets; i++) {
      const yaw = Math.atan2(d.x, d.z) + (Math.random() - 0.5) * wide * 2;
      const el = Math.asin(d.y) + (Math.random() - 0.5) * wide;
      const p = pellets > 1 ? { x: Math.sin(yaw) * Math.cos(el), y: Math.sin(el), z: Math.cos(yaw) * Math.cos(el) } : d;
      const body = this.firstBody(list, from, p, w.reach);
      const s = Math.min(body.s, firstSolid(from, p, body.s, this.ground, this.wall));
      const to = { x: from.x + p.x * s, y: from.y + p.y * s, z: from.z + p.z * s };
      this.effects.tracer(muzzle.x, muzzle.y, muzzle.z, to.x, to.y, to.z, pellets > 1 ? 0xffc27a : 0xfff1a0);
      if (!body.t || s < body.s) continue;
      this.effects.flash(to.x, to.y, to.z, 0.12, 0xffffff);
      this.hit(body.t, w.damage, w, { x: from.x, z: from.z });
    }
  }

  // --- throwing (M.10) ----------------------------------------------------------------------

  /** Where a throw starts: just in front of your hand, at shoulder height. */
  private launchFrom(): P3 {
    const p = this.game.player;
    const aim = this.game.aimYaw();
    return { x: p.x + Math.sin(aim) * 0.5, y: p.y + 1.7, z: p.z + Math.cos(aim) * 0.5 };
  }

  /**
   * Where a throw goes: the ground or wall the crosshair is on, or the target marked near it, a
   * little ahead of it when it moves. A marked target stays marked while you hold the throw.
   */
  private throwAim(w: Weapon, dt: number): { at: P3; lock: Target | null; blocked: boolean } {
    const g = this.game, p = g.player;
    const from = { x: p.x, y: p.y + 1.7, z: p.z };
    const { o, d } = this.sight(from);
    const list = this.aimable(p.x, p.z, w.reach + 2, p.y + 1.5);
    this.lookSlow = 1;
    const cones = HELP.throw[this.touch ? 'touch' : 'mouse'];
    let to: { t: Target; at: P3 } | null = null;
    const kept = this.holdT >= 0 && this.mark ? list.find((t) => keyOf(t) === this.mark!.key) : undefined;
    if (kept && Math.hypot(kept.x - p.x, kept.z - p.z) <= w.reach + 1) {
      const { off, at } = offRay(o, d, bodyOf(kept));
      if (off <= cones[isEnemy(kept) ? 0 : 1] * KEEP) to = { t: kept, at };
      if (this.touch && isEnemy(kept) && off < SLOW_NEAR) this.lookSlow = SLOW_LOOK;
    }
    to ??= this.help(list, o, d, from, w.reach, cones);
    if (!to) {
      this.mark = null;
      const hitAt = marchRay(o, d, THROW_RAY_M, this.ground, (x, z, y) => g.world.collide(x, z, 0.1, y).hit);
      const at = clampReach(p.x, p.z, hitAt, w.reach);
      // Pulled in from far away: on the ground there, not as high as over there.
      return { at: at === hitAt ? at : { ...at, y: g.world.heightAt(at.x, at.z, p.y + 1) }, lock: null, blocked: false };
    }
    const t = to.t, key = keyOf(t);
    let m = this.mark;
    if (m?.key !== key || !m) {
      const a = t.agent;
      m = this.mark = { key, x: t.x, z: t.z, vx: a ? Math.sin(a.a) * a.speed : 0, vz: a ? Math.cos(a.a) * a.speed : 0, fresh: !a };
    } else if (dt > 0) {
      // The first step tells the speed at once; after that it is only smoothed.
      const k = m.fresh ? 1 : Math.min(1, dt * 12);
      m.fresh = false;
      m.vx += ((t.x - m.x) / dt - m.vx) * k;
      m.vz += ((t.z - m.z) / dt - m.vz) * k;
      m.x = t.x;
      m.z = t.z;
    }
    const ahead = leadPoint(from, t, m.vx, m.vz);
    const at = clampReach(p.x, p.z, ahead, w.reach);
    const ground = g.world.heightAt(at.x, at.z, bodyOf(t).y + 0.5);
    // Things that hit go for the body; puddles, clouds and bangs for the ground at the feet.
    const body = !w.lands || w.lands === 'splash' || w.lands === 'impact';
    return { at: { x: at.x, y: body ? ground + 1 : ground, z: at.z }, lock: t, blocked: false };
  }

  private launch(): P3 & { vx: number; vy: number; vz: number } {
    const from = this.launchFrom();
    const at = this.aim?.at ?? { x: from.x, y: this.game.player.y, z: from.z };
    const v = solveThrow(from, at, GRAVITY);
    return { ...from, vx: v.vx, vy: v.vy, vz: v.vz };
  }

  private previewThrow(): void {
    const l = this.launch();
    const at = this.aim?.at;
    this.effects.showArc({ x: l.x, y: l.y, z: l.z }, l.vx, l.vy, l.vz, GRAVITY, at ? at.y : this.game.player.y);
    this.effects.showLanding(at ? { ...at, y: this.game.world.heightAt(at.x, at.z, at.y) } : null, this.weapon.radius ?? 2);
  }

  private throwIt(): void {
    const w = this.weapon;
    if (!spend(this.inv, w.id)) return;
    this.health.endSafe();
    this.cd = w.cooldown;
    this.game.player.swing();
    this.launchThing(w, this.launch());
  }

  /** Something flies from here (a throw or a rocket); friends see it fly too (task S.6). */
  private launchThing(w: Weapon, l: P3 & { vx: number; vy: number; vz: number }): void {
    const used = new Set(this.thrown.map((t) => t.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    if (slot >= 8) return;
    this.thrown.push({ w, ...l, fuse: -1, slot, age: 0 });
    if ((THROWN_IDS as readonly string[]).includes(w.id) && this.pendingThrows.length < 4) this.pendingThrows.push({ w: w.id as ThrownId, ...l });
  }

  /** F.11 tomato rain: something falls from the sky here (friends see it fall too). */
  dropFromSky(id: WeaponId, x: number, y: number, z: number): void {
    this.launchThing(WEAPONS[id], { x, y, z, vx: 0, vy: -2, vz: 0 });
  }

  /** A friend threw something (task S.6): fly the same arc here from the same start. */
  remoteThrow(t: WireThrow, from = ''): void {
    const used = new Set(this.thrown.map((q) => q.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    if (slot >= 8) return;
    this.thrown.push({ w: WEAPONS[t.w], x: t.x, y: t.y, z: t.z, vx: t.vx, vy: t.vy, vz: t.vz, fuse: -1, slot, remote: true, by: from, age: 0 });
  }

  private updateThrown(dt: number): void {
    const g = this.game;
    const trail = this.trailT <= 0;
    this.trailT = trail ? 0.03 : this.trailT - dt;
    for (const t of [...this.thrown]) {
      if (t.fuse >= 0) {
        // A firecracker on the ground, fizzing.
        t.fuse -= dt;
        if (Math.random() < 0.5) this.effects.flash(t.x, t.y + 0.15, t.z, 0.06, 0xffe08a);
        if (t.fuse <= 0) {
          this.blast(t.x, t.y, t.z, t.w.radius ?? 4, t.w.damage, t.w.carDamage, 'cracker', !!t.remote, t.w);
          this.drop(t);
        }
        continue;
      }
      t.age = (t.age ?? 0) + dt;
      if (t.w.rocket) {
        if (this.rocketStep(t, dt, trail)) this.drop(t);
        continue;
      }
      t.vy -= GRAVITY * dt;
      const nx = t.x + t.vx * dt, nz = t.z + t.vz * dt, ny = t.y + t.vy * dt;
      const ground = g.world.heightAt(nx, nz, t.y);
      const wall = g.world.collide(nx, nz, 0.12, ny).hit;
      t.x = nx;
      t.z = nz;
      t.y = ny;
      const colour = t.w.id === 'cracker' ? 0xd13b32 : PICKUP_COLOUR[t.w.id];
      this.effects.thing(t.slot, t, t.w.id as ArmId, THING_SIZE[t.w.id] ?? 0.2);
      // A trail of small dots behind it, so the throw is easy to follow.
      if (trail) this.effects.flash(t.x, t.y, t.z, 0.09, t.w.id === 'cracker' ? 0xffe08a : colour, 0.35);
      const lands = t.w.lands ?? 'splash';
      // Balloons, tomatoes, slippers and coconuts burst on the first body in their way.
      const body = (lands === 'splash' || lands === 'impact') && this.touches(t);
      if (ny > ground && !wall && !body) continue;
      t.y = body ? ground : Math.max(ny, ground);
      if (lands === 'fuse') {
        t.fuse = t.w.fuse ?? 0.8;
        t.vx = t.vz = t.vy = 0;
        this.effects.thing(t.slot, { ...t, y: t.y + 0.25 }, t.w.id as ArmId, THING_SIZE[t.w.id] ?? 0.2); // lies on the road, not in it
        continue;
      }
      if (lands === 'impact') this.impact(t);
      else if (lands === 'grease' || lands === 'karam') {
        this.hazards.add(lands, t.x, t.y, t.z, t.w.radius ?? 3, t.by);
        sound.splash(t.x, t.z);
        g.life.peds.scare(t.x, t.z, (t.w.radius ?? 3) + 4);
      } else this.splash(t);
      this.drop(t);
    }
  }

  /** Somebody or a vehicle is right where this flies (on every screen, so friends see it burst there too). */
  private touches(t: Thrown): boolean {
    const g = this.game, p = g.player;
    if (t.remote && !g.car && Math.hypot(p.x - t.x, p.z - t.z) < 0.6 && t.y > p.y && t.y < p.y + 1.8) return true;
    for (const q of this.aimable(t.x, t.z, 1, t.y)) {
      if (t.remote && q.friend?.id === t.by) continue; // it starts in their hand
      const b = bodyOf(q);
      if (t.y > b.y && t.y < b.y + b.h && this.reach(q, t.x, t.z) < 0.2) return true;
    }
    return false;
  }

  private drop(t: Thrown): void {
    this.effects.thing(t.slot, null);
    this.thrown.splice(this.thrown.indexOf(t), 1);
  }

  /** One step of a rocket in flight; true when it blew up (or ran out of range). */
  private rocketStep(t: Thrown, dt: number, trail: boolean): boolean {
    const g = this.game;
    const nx = t.x + t.vx * dt, ny = t.y + t.vy * dt, nz = t.z + t.vz * dt;
    this.effects.thing(t.slot, t, 'missile', THING_SIZE.rocket);
    if (trail) this.effects.puff(t.x, t.y, t.z, 'smoke', 0.35);
    const ground = g.world.heightAt(nx, nz, t.y);
    const wall = g.world.collide(nx, nz, 0.15, ny).hit;
    // A body in the way (only what we run blows it up on a friend's rocket, but all stop it).
    let body = false;
    for (const q of this.targets(nx, nz, 2, ny)) {
      if ((q.kind === 'friend' && !this.canHitFriend(q.friend!.id)) || (!t.remote && this.ownVehicle(q))) continue;
      if (this.reach(q, nx, nz) < 0.6 && Math.abs(q.y - ny) < 2) {
        body = true;
        break;
      }
    }
    const away = (t.age ?? 0) * ROCKET_SPEED > t.w.reach;
    t.x = nx;
    t.y = Math.max(ny, ground);
    t.z = nz;
    if (!(ny <= ground || wall || body || away)) return false;
    this.blast(t.x, t.y, t.z, t.w.radius ?? 7, t.w.damage, t.w.carDamage, 'cracker', !!t.remote, t.w);
    return true;
  }

  /** A slipper or coconut lands: it hits whoever is right there (our own throws only). */
  private impact(t: Thrown): void {
    const g = this.game;
    this.effects.puff(t.x, t.y + 0.3, t.z, 'dark', 0.3);
    sound.thud(0.35);
    if (t.remote) return; // the thrower's screen decides what it hit
    const r = t.w.radius ?? 1.3;
    let best: Target | null = null;
    let bd = r;
    for (const q of this.targets(t.x, t.z, r, t.y + 0.5)) {
      if (q.kind === 'friend' && !this.canHitFriend(q.friend!.id)) continue;
      const d = this.reach(q, t.x, t.z);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    // From where it came (the way it flew).
    const from = { x: t.x - t.vx * 0.2, z: t.z - t.vz * 0.2 };
    if (best) {
      this.hit(best, t.w.damage * this.food.damageMul, t.w, from);
    }
    if (t.w.id === 'slipper' && Math.hypot(g.player.x - t.x, g.player.z - t.z) < 30) g.toast('Slipper thrown! The shop gives it back free');
  }

  /** Grease and karam (F.6): what they do to us, our traffic and our people. */
  private updateHazards(dt: number): void {
    const g = this.game;
    this.hazards.update(dt);
    this.slipCd = Math.max(0, this.slipCd - dt);
    if (!this.hazards.list.length) return;
    const p = g.player;
    const c = g.car;
    // Our vehicle in grease spins out; in karam it wobbles (watering eyes).
    if (c && Math.abs(c.speed) > 3) {
      const puddle = this.hazards.inside('grease', c.x, c.z, c.y);
      if (puddle) {
        this.blame(puddle.by);
        const dir = (c.speed > 0 ? 1 : -1) * (Math.sin(performance.now() / 300) > 0 ? 1 : -1);
        c.a += dir * GREASE_SPIN * dt * Math.min(1, Math.abs(c.speed) / 10);
        c.speed *= Math.max(0, 1 - dt * 0.6);
        if (this.slipCd <= 0) {
          this.slipCd = 3;
          g.toast('Kandana! Jaarindi ra, spinning out');
          g.shake(0.25);
        }
      } else if (this.hazards.inside('karam', c.x, c.z, c.y)) c.a += Math.sin(performance.now() / 140) * dt * 1.4;
    }
    // On foot: grease throws you over, karam stings.
    if (!c && !g.ride && !this.down) {
      const puddle = this.slipCd <= 0 && p.speed > 2 && this.health.safe <= 0 ? this.hazards.inside('grease', p.x, p.z, p.y) : null;
      if (puddle) {
        this.blame(puddle.by);
        this.slipCd = 3;
        p.knock(Math.sin(p.a), Math.cos(p.a), 5);
        g.toast('Jaaripadda! Slipped on kandana grease');
      }
    }
    const meX = (c ?? p).x, meZ = (c ?? p).z;
    const cloud = g.ride || this.health.safe > 0 ? null : this.hazards.inside('karam', meX, meZ, p.y);
    if (cloud) {
      this.karamT -= dt;
      if (this.karamT <= 0) {
        this.karamT = 0.5;
        this.onHurt(null, 'karam');
        this.blame(cloud.by);
        if (!c) this.hurt(KARAM_DPS * 0.5, null);
      }
    }
    // Traffic: grease swings it sideways; people slip in grease and run from karam.
    for (const a of g.life.traffic.cars) {
      if (Math.abs(a.speed) > 3 && this.hazards.inside('grease', a.x, a.z) && Math.random() < dt * 3) a.shove(Math.cos(a.a) * 3 * (Math.random() < 0.5 ? 1 : -1), -Math.sin(a.a) * 3);
    }
    for (const h of this.hazards.list) {
      if (h.kind === 'karam' && Math.random() < dt * 2) g.life.peds.scare(h.x, h.z, h.r + 2);
      if (h.kind !== 'grease') continue;
      for (const q of g.life.peds.everyone()) {
        if (q.down <= 0 && Math.hypot(q.x - h.x, q.z - h.z) < h.r && Math.random() < dt * 1.5) g.life.peds.knock(q, q.x - 0.5, q.z - 0.5, 4);
      }
    }
  }

  /** Food (F.6): slow healing, and the spicy boost: faster, stronger, red, steaming ears. */
  private updateFood(dt: number): void {
    const g = this.game;
    const add = this.food.update(dt, this.health.hp, MAX_HP);
    if (add > 0 && !this.health.isDown) this.health.hp = Math.min(MAX_HP, this.health.hp + add);
    const p = g.player;
    p.speedMul = this.food.speedMul;
    p.setRed(this.food.boosted);
    if (!this.food.boosted || g.car) return;
    this.steamT -= dt;
    if (this.steamT <= 0) {
      this.steamT = 0.12;
      // Steam from both ears.
      const side = Math.random() < 0.5 ? 1 : -1;
      this.effects.puff(p.x + Math.cos(p.a) * 0.22 * side, p.y + 1.85, p.z - Math.sin(p.a) * 0.22 * side, 'smoke', 0.18);
    }
  }

  /** Eat food the rider brought. */
  eat(id: FoodId): void {
    this.food.eat(id, MAX_HP);
  }

  /** A balloon or tomato lands: a splat, people run, friends in range get a wet or red screen. */
  private splash(t: Thrown): void {
    const g = this.game;
    const r = t.w.radius ?? 2;
    this.effects.splash(t.x, t.y, t.z, r * 0.8, SPLAT_COLOUR[t.w.id] ?? 0xffffff, PUDDLE_S[t.w.id] ?? 6);
    sound.splash(t.x, t.z);
    g.life.peds.scare(t.x, t.z, r + 4);
    // A friend's throw: their screen decides who got wet (it comes as a hit).
    if (t.remote) return;
    for (const f of this.friends()) {
      if (f.type === 'foot' && Math.hypot(f.x - t.x, f.z - t.z) < r && this.canHitFriend(f.id)) {
        if (!f.id.startsWith('bot:')) this.pendingHits.push({ to: f.id, d: 0, k: t.w.id });
        this.onHitMark();
      }
    }
    // Ourselves too, if we threw it at our feet.
    if (Math.hypot(g.player.x - t.x, g.player.z - t.z) < r && !g.car) this.onHurt(null, t.w.id);
  }

  /**
   * A blast: damage falls off with distance; people knocked over, vehicles damaged, traffic
   * swerves. A firecracker flies on every screen (task S.6), so each phone blasts only what
   * it runs: the thrower's screen leaves friends' traffic and people to their own phones
   * (it lays their people down here at once), and a friend's cracker (`remote`) hits only
   * our own things, with no points or heat for us. A wreck blows up on one screen only, so
   * it reaches friends' things through reports.
   */
  blast(x: number, y: number, z: number, radius: number, damage: number, carDamage: number, cause: 'cracker' | 'wreck', remote = false, w: Weapon = WEAPONS.cracker): void {
    const g = this.game;
    this.effects.blast(x, y, z, radius);
    sound.thud(1);
    const me = g.car ?? g.player;
    const dm = Math.hypot(me.x - x, me.z - z);
    if (cause === 'wreck' && dm < 100) sound.radio.news.note('blast');
    if (dm < 30) {
      g.shake(Math.max(0.15, 0.6 * (1 - dm / 30)));
      buzz(60);
    }
    if (!remote) g.chaos.add(CHAOS.boom, 'Boom');
    this.gang?.noise(x, y, z, BLAST_HEARD_M);
    g.life.peds.scare(x, z, radius * 3);
    const everywhere = cause === 'cracker';
    // A cracker flies on every screen and scares people there; a wreck blows up only here.
    if (!everywhere && !remote) this.scareFriends(x, z, radius * 3);
    for (const t of this.targets(x, z, radius, y + 0.6, 2.6)) {
      const d = this.reach(t, x, z);
      if (d > radius) continue;
      const k = 1 - d / radius;
      if (t.kind === 'friend' && !this.canHitFriend(t.friend!.id)) continue;
      if (everywhere && t.kind === 'ghostPed') {
        t.ghostPed!.localDown = 2.5; // its phone knocks the real one over from the same blast
        continue;
      }
      if (everywhere && (t.kind === 'ghost' || t.kind === 'ghostOfficer')) continue;
      if (everywhere && t.kind === 'guard' && this.gang?.mode === 'watch') continue; // the same blast hits him on his own phone
      if (remote) {
        // Only what we run; the thrower's screen did friends and shared parked vehicles.
        if (t.kind === 'ped') g.life.peds.knock(t.ped!, x, z, knockForce(w.knock, k, 1));
        else if (t.kind === 'officer') this.officers.hit(t.officer!, damage * k, { x, z }, knockForce(w.knock, k, 1));
        else if (t.kind === 'traffic' || t.kind === 'cop') this.damageAgent(t.agent!, carDamage * k, t.kind === 'cop', false, { x, z });
        else if (t.kind === 'thug') this.street.hit(t.thug!, damage * k, { x, z }, knockForce(w.knock, k, 1));
        else if (t.kind === 'guard' && this.gang?.mode === 'run') this.gangHitByFriend(t.guard!.id, damage * k, { x, z }, knockForce(w.knock, k, 1));
        continue;
      }
      const fake: Weapon = { ...w, damage: damage * k, carDamage: carDamage * k };
      this.hit(t, damage * k, fake, { x, z }, cause === 'cracker' ? w.id : 'blast');
    }
    // Traffic swerves away (friends' too when only this screen has the blast: the shove is sent to them).
    for (const c of everywhere ? [...g.life.traffic.cars, ...(this.bossCar ? [this.bossCar] : [])] : [...g.life.traffic.cars, ...this.ghosts()]) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < 14 && d > 0.1) c.shove(((c.x - x) / d) * 2.5, ((c.z - z) / d) * 2.5);
    }
    // Us (a friend's cracker hurts us through their hit, not here).
    if (!remote && dm < radius + 0.5) {
      const k = 1 - dm / (radius + 0.5);
      this.hurt(damage * k, { x, z }, null, knockForce(w.knock, k, 1));
    }
  }

  // --- what a hit does ----------------------------------------------------------------------

  private hit(t: Target, damage: number, w: Weapon, from: { x: number; z: number }, kind: WeaponId | 'blast' = w.id): void {
    const g = this.game;
    this.onHitMark(hurtOf(t, damage, w));
    // F.2: how hard this throws a person (blasts: the fake weapon carries the reduced damage).
    const full = WEAPONS[w.id].damage;
    const force = knockForce(w.knock, damage, full);
    const person = t.kind === 'ped' || t.kind === 'ghostPed' || t.kind === 'officer' || t.kind === 'ghostOfficer' || t.kind === 'guard' || t.kind === 'thug' || t.kind === 'extra' || (t.kind === 'friend' && t.friend!.type === 'foot');
    if (person && damage > 0 && w.kind !== 'throw') this.effects.blood(t.x, t.y, t.z, t.y - 1.1, t.x - from.x, t.z - from.z);
    else if (person && damage > 0 && (kind === 'cracker' || kind === 'grenade' || kind === 'rocket' || kind === 'coconut' || kind === 'slipper')) this.effects.blood(t.x, t.y, t.z, t.y - 1.1, t.x - from.x, t.z - from.z);
    if (person && force >= BIG_HIT) g.bigHit(Math.min(1, force / MAX_BIG));
    switch (t.kind) {
      case 'ped':
        g.life.peds.knock(t.ped!, from.x, from.z, force);
        if (damage > 0) g.life.crime('hit', from, t.ped!);
        g.chaos.add(CHAOS.hit, 'Hit', EARN.person);
        break;
      case 'ghostPed':
        this.knockGhost(t.ghostPed!, from.x, from.z);
        if (damage > 0) g.life.crime('hit', from, t.ghostPed!);
        g.chaos.add(CHAOS.hit, 'Hit', EARN.person);
        break;
      case 'ghostOfficer':
        this.report({ k: 'officer', id: t.ghostOfficer!.nid, n: damage });
        if (t.ghostOfficer!.info.gang) {
          if (damage > 0) g.chaos.add(CHAOS.hit, HIT_THUG); // his phone counts who went down
          break;
        }
        if (damage > 0) g.life.crime(armed(w) ? 'shootPolice' : 'officer', from);
        this.hitOfficer(t.ghostOfficer!.nid, damage, false);
        break;
      case 'officer': {
        const out = this.officers.hit(t.officer!, damage, from, force);
        if (damage > 0) g.life.crime(armed(w) ? 'shootPolice' : 'officer', from);
        this.hitOfficer(t.officer!.nid, damage, out);
        break;
      }
      case 'guard':
        this.hitGuard(t.guard!, damage, from, force);
        break;
      case 'thug':
        this.hitThug(t.thug!, damage, from, force);
        break;
      case 'extra':
        if (damage <= 0) break; // a tomato does not knock a rider off
        t.extra!.hit(from, force);
        g.life.crime('hit', from);
        break;
      case 'friend': {
        const f = t.friend!;
        if (this.hitBot(f.id, damage, kind, from, force)) break;
        this.pendingHits.push({ to: f.id, d: Math.round(damage), k: kind });
        this.onStun(f.id);
        break;
      }
      case 'traffic':
      case 'cop':
        this.damageAgent(t.agent!, w.carDamage, t.kind === 'cop', true, from);
        if (!t.suv) this.vehicleCrime(t.kind === 'cop', w, from);
        break;
      case 'parked':
        this.damageVehicle(t, w.carDamage, true, from);
        break;
      case 'ghost': {
        // A friend's phone runs it: they apply the damage; the police notice us here.
        const c = t.ghost!;
        if (w.carDamage > 0) this.damageGhost(c, w.carDamage);
        if (!t.suv) this.vehicleCrime(!!c.info.cop, w, from);
        break;
      }
    }
  }

  /** We attacked a vehicle: any hit on a police one counts, others only when shot at (or wrecked: damageAgent). */
  private vehicleCrime(cop: boolean, w: Weapon, from: { x: number; z: number }): void {
    if (w.carDamage <= 0) return;
    if (cop) this.game.life.crime(armed(w) ? 'shootPolice' : 'officer', from);
    else if (armed(w)) this.game.life.crime('shoot', from);
  }

  /** Points for every hit on an officer; money once for each (F.3). A splash hurts nobody. */
  private hitOfficer(nid: number, damage: number, out: boolean): void {
    const fresh = damage > 0 && this.tally.add(nid, out);
    this.game.chaos.add(CHAOS.hit, 'Hit a cop', fresh ? EARN.person : 0);
  }

  // --- vehicle damage (M.12) ----------------------------------------------------------------

  /**
   * Damage a traffic vehicle or cop we run. `ours`: our own attack (chaos points, heat);
   * false for a friend's hit sent to us (Phase S) or a wreck burning out. `from`: where the hit
   * came from, to dent that side.
   */
  damageAgent(a: Agent, n: number, cop: boolean, ours = true, from: { x: number; z: number } | null = null): void {
    if (n <= 0 || a.blown) return;
    if (a === this.bossCar && a.wreck <= 0) {
      if (from) addDent(a.mesh, hitSide(a.mesh, from.x, from.z));
      this.gang!.hitSuv(n * SUV_ARMOUR);
      setDamageLook(a.mesh, a.hp);
      if (ours) this.game.chaos.add(CHAOS.hit, `Hit ${BOSS_NAME}`);
      return;
    }
    if (a.wreck > 0) {
      // Already wrecked: one more hit and it blows up.
      a.blown = true;
      setDamageLook(a.mesh, 0, true);
      this.blast(a.x, a.y, a.z, WRECK_BLAST.radius, WRECK_BLAST.damage, WRECK_BLAST.damage, 'wreck');
      return;
    }
    a.hp = Math.max(0, a.hp - n * copArmour(a.type, cop));
    if (from) addDent(a.mesh, hitSide(a.mesh, from.x, from.z));
    setDamageLook(a.mesh, a.hp);
    if (a.hp <= 0) {
      a.wreck = 0.001;
      if (!ours) return;
      this.game.chaos.add(CHAOS.wreck, cop ? 'Cop car wrecked' : 'Wrecked', EARN.smash);
      this.game.life.crime(cop ? 'wreckPolice' : 'wreck', a);
    }
  }

  /** Damage a friend's traffic or cop: their phone applies it. */
  damageGhost(c: GhostCar, n: number): void {
    this.report({ k: 'damage', id: c.nid, n: Math.min(100, n) });
    if (this.isBossSuv(c)) {
      this.game.chaos.add(CHAOS.hit, `Hit ${BOSS_NAME}`);
      return;
    }
    // Points for the wreck here, as for our own traffic (its phone gives none).
    c.dmgSent += n * copArmour(c.type, c.info.cop);
    if (!c.info.wreck && !c.info.blown && !c.wreckedByUs && c.info.hp - c.dmgSent <= 0) {
      c.wreckedByUs = true;
      this.game.chaos.add(CHAOS.wreck, c.info.cop ? 'Cop car wrecked' : 'Wrecked', EARN.smash);
      this.game.life.crime(c.info.cop ? 'wreckPolice' : 'wreck', c);
    }
  }

  /** Damage a drivable vehicle (yours, parked, borrowed). `byUs`: our attack (not a crash). */
  damageVehicle(t: Target, n: number, byUs: boolean, from: { x: number; z: number } | null = null): void {
    const g = this.game;
    const v = t.vehicle!;
    if (n <= 0 || v.blown) return;
    const i = g.shared.indexOf(v);
    if (v.wreck > 0) {
      if (!byUs && v !== g.car) return;
      if (v === g.car && v.wreck < WRECK_ESCAPE_S) return; // time to get out
      v.blown = true;
      setDamageLook(v.mesh, 0, true);
      this.blast(v.x, v.y, v.z, WRECK_BLAST.radius, WRECK_BLAST.damage, WRECK_BLAST.damage, 'wreck');
      if (i >= 0) this.onSharedWreck(i, true);
      if (v === g.car) g.ejectFromWreck();
      return;
    }
    v.hp = Math.max(0, v.hp - n);
    if (from) addDent(v.mesh, hitSide(v.mesh, from.x, from.z));
    setDamageLook(v.mesh, v.hp);
    if (v.hp <= 0) {
      v.wreck = 0.001;
      v.speed *= 0.5;
      g.chaos.add(CHAOS.wreck, 'Wrecked', byUs ? EARN.smash : 0);
      if (i >= 0) this.onSharedWreck(i, false);
      if (v === g.car) g.toast('Bandi poyindi, digu! Get out before it blows', 'bad');
    }
  }

  /** The crash going on: time left in it, and the damage it did so far. */
  private crashT = 0;
  private crashN = 0;

  /** Our own vehicle crashed: damage by how hard. Rolling into something never blows up a wreck. */
  crash(v: Vehicle): void {
    if (v.impact <= 0 || v.wreck > 0) return;
    // Ramming the boss's SUV is the way to stop him: your own vehicle takes much less from it.
    const n = crashDamage(v.impact, v.t.mass) * (v.bumped && this.isBossSuv(v.bumped) ? RAM_BACK : 1);
    // Several touches in one crash count once, as hard as the hardest.
    if (this.crashT <= 0) {
      this.crashN = 0;
      this.crashT = CRASH_ONCE_S;
    }
    const more = n - this.crashN;
    if (more <= 0.5) return;
    this.crashN = n;
    this.damageVehicle({ kind: 'parked', x: v.x, y: v.y, z: v.z, r: 1, vehicle: v }, more, false);
  }

  /** Smoke and fire from damaged vehicles near you; wrecked shared vehicles come home. */
  private updateVehicles(dt: number): void {
    const g = this.game;
    this.crashT -= dt;
    this.smokeT += dt;
    if (this.smokeT < (this.low ? 0.25 : 0.12)) return;
    const step = this.smokeT;
    this.smokeT = 0;
    const me = g.car ?? g.player;
    const puff = (b: { x: number; y: number; z: number; hp: number; wreck: number; blown: boolean; type: VehicleType }): void => {
      if (b.hp >= 50 || Math.abs(b.x - me.x) > 120 || Math.abs(b.z - me.z) > 120) return;
      const t = VEHICLES[b.type];
      const y = b.y + t.roof * 0.8;
      if (b.wreck > 0 && !b.blown) this.effects.puff(b.x, y, b.z, 'fire', 0.45);
      this.effects.puff(b.x + (Math.random() - 0.5), y + 0.2, b.z + (Math.random() - 0.5), b.blown || b.hp < 25 ? 'dark' : 'smoke', 0.4);
    };
    for (const v of g.vehicles) {
      if (v.wreck > 0) v.wreck += step;
      if (v.mesh.visible) puff(v);
    }
    const run: Agent[] = [...g.life.traffic.cars, ...g.life.cops.cops];
    if (this.bossCar) run.push(this.bossCar);
    run.push(...g.missions.cars);
    for (const c of run) puff(c);
    // Burning wrecks blow up by themselves after a while.
    for (const c of run) if (c.wreck > WRECK_BURN_S && !c.blown) this.damageAgent(c, 1, false);
    // Burnt-out traffic is cleared once you are far away (cops tidy their own).
    for (const c of [...g.life.traffic.cars]) if (c.blown && c.wreck > 25 && Math.hypot(c.x - me.x, c.z - me.z) > 120) g.life.traffic.remove(c);
    for (const v of g.vehicles) {
      if (v.wreck > WRECK_BURN_S && !v.blown) this.damageVehicle({ kind: 'parked', x: v.x, y: v.y, z: v.z, r: 1, vehicle: v }, 1, true);
    }
    // Wrecked shared vehicles come back where they live (on every screen, from the same timer).
    for (const v of g.shared) if (v.wreck * 1000 > WRECK_BACK_MS && v !== g.car) g.repairHome(v);
  }

  // --- cops on foot (M.11) ------------------------------------------------------------------

  private updateOfficers(dt: number): void {
    const g = this.game;
    const p = g.player;
    if (g.life.cops.heat === 0) this.tally.clear();
    const res = this.officers.update(dt, g.life.cops, {
      x: (g.car ?? p).x,
      y: p.y,
      z: (g.car ?? p).z,
      speed: g.car ? g.car.speed : p.speed,
      onFoot: !g.car && !g.ride && !this.down,
      crouched: p.crouched,
      rolling: p.rolling,
      home: this.home,
    });
    for (const s of res.shots) {
      if (s.lathi) {
        sound.thud(0.35);
        if (!s.hit) continue;
        this.blame(POLICE);
        this.hurt(s.damage, s.from);
        continue;
      }
      const tx = p.x + (s.hit ? 0 : (Math.random() - 0.5) * 3), tz = p.z + (s.hit ? 0 : (Math.random() - 0.5) * 3);
      this.effects.flash(s.from.x, s.from.y, s.from.z, 0.14);
      this.effects.tracer(s.from.x, s.from.y, s.from.z, tx, p.y + 1.1, tz, 0xff8a7a);
      sound.thud(0.2);
      if (!s.hit) continue;
      this.blame(POLICE);
      this.hurt(s.damage, s.from);
    }
    if (res.busted) g.bustedOnFoot();
  }

  // --- the Old City boss and his guards (task A.7a) -----------------------------------------

  /** Who they can see: us (not while down, just respawned, riding along or in a round) and friends. */
  private foes(): Foe[] {
    const me = this.meFoe(), out: Foe[] = me ? [me] : [];
    for (const f of this.friends()) {
      if (f.id.startsWith('bot:')) continue; // the gang leaves a fight alone
      const v = Math.abs(f.v ?? 0), driving = f.type !== 'foot';
      out.push({ id: f.id, x: f.x, y: f.y, z: f.z, crouched: !!f.crouched, rolling: !!f.rolling, driving, loud: driving ? v > 5 : v > 7 });
    }
    return out;
  }

  private meFoe(): Foe | null {
    const g = this.game, p = g.player, c = g.car;
    if (this.down || this.health.safe > 0 || g.ride || g.life.calm) return null;
    const at = c ?? p;
    return { id: '', x: at.x, y: at.y, z: at.z, crouched: !c && p.crouched, rolling: !c && (p.rolling || p.tumbling), driving: !!c, loud: c ? Math.abs(c.speed) > 5 : p.speed > 7 };
  }

  private updateGang(dt: number): void {
    const g = this.game, gang = this.gang;
    if (!gang) return;
    const me = g.car ?? g.player, away = gang.away(me.x, me.z);
    this.gangEvents(gang.decide(dt, away, this.friends().some((f) => !f.id.startsWith('bot:') && gang.away(f.x, f.z) < gang.reach), performance.now()));
    const on = gang.suvHp !== null && away < WATCH_SUV_M;
    g.minimap.chase = on ? this.bossSuv : null;
    if (gang.mode === 'off') return;
    this.gangEvents(gang.update(dt, this.foes(), gang.suvHp === null ? [] : this.inHisWay()));
    this.updateSuv(dt);
    for (const o of gang.list) {
      if (o.up) this.runInto(o.fig, (n, from, force) => this.hitGuard(o, n, from, force));
      else if (o.down) this.takeGun(o);
    }
  }

  /** Our vehicle into one of the gang. */
  runInto(f: OnFootPlayer, hit: (damage: number, from: { x: number; z: number }, force: number) => void): void {
    const c = this.game.car;
    if (!c || Math.abs(c.speed) < 5) return;
    const back = c.speed < 0 ? -1 : 1;
    if (f.tumbling || Math.abs(f.y - c.y) > 2 || Math.abs(f.x - c.x) > 9 || Math.abs(f.z - c.z) > 9 || hullDistance(c, f.x, f.z).d > 0.45) return;
    if ((Math.sin(c.a) * (f.x - c.x) + Math.cos(c.a) * (f.z - c.z)) * back < 0) return;
    sound.thud(0.7);
    this.effects.blood(f.x, f.y + 1, f.z, f.y, Math.sin(c.a) * back, Math.cos(c.a) * back);
    hit(runOverDamage(c.speed, c.t.mass), { x: f.x - Math.sin(c.a) * back * 3, z: f.z - Math.cos(c.a) * back * 3 }, Math.min(13, 4 + Math.abs(c.speed) * 0.45));
  }

  /** Take the gun of one you put down: walk up to him. */
  private takeGun(o: { fig: OnFootPlayer; looted: boolean }): void {
    const g = this.game, p = g.player;
    if (g.car || g.ride || this.down || this.fight || o.looted || Math.hypot(o.fig.x - p.x, o.fig.z - p.z) > 1.7 || Math.abs(o.fig.y - p.y) > 1.5) return;
    o.looted = true;
    const gun = o.fig.acts().weapon;
    const got = gun === 'pistol' || gun === 'shotgun' ? pickUp(this.inv, gun) : null;
    if (!got) return;
    g.toast(`Picked up: ${got}`);
    sound.cue('getIn');
    buzz(25);
  }

  // --- his men in the streets (task A.7c) ---------------------------------------------------

  private updateStreet(dt: number): void {
    const g = this.game, street = this.street, c = g.car, p = g.player, me = this.meFoe();
    const calm = this.won || g.life.calm || g.life.cops.heat > 0 || this.home;
    const events = street.update(dt, { me, at: c ?? p, way: c ? c.a : null, speed: c ? Math.abs(c.speed) : 0, calm, visible: (x, z) => g.life.traffic.visible?.(x, z) ?? true });
    for (const e of events) {
      if (e.k === 'say') {
        g.toast(`Gang: ${e.text}`, 'bad');
        continue;
      }
      if (e.k === 'shot') {
        const at = c ?? p, off = e.hit ? 0 : 2.4;
        this.effects.flash(e.from.x, e.from.y, e.from.z, 0.14);
        this.effects.tracer(e.from.x, e.from.y, e.from.z, at.x + (Math.random() - 0.5) * off, at.y + 1.1, at.z + (Math.random() - 0.5) * off, 0xff8a7a);
      }
      sound.thud(e.k === 'shot' ? 0.2 : 0.15);
      if (e.k === 'shot' && !e.hit) continue;
      this.blame(GANG);
      this.hurt(e.damage, e.from);
    }
    for (const o of street.list) {
      if (o.downT < 0) this.runInto(o.fig, (n, from, force) => this.hitThug(o, n, from, force));
      else this.takeGun(o);
    }
  }

  /** We hit one of them. No police stars for it, as with the guards. */
  private hitThug(o: Thug, damage: number, from: { x: number; z: number }, force: number): void {
    if (damage <= 0) return;
    const out = this.street.hit(o, damage, from, force);
    this.game.chaos.add(CHAOS.hit, out ? 'Gang man down' : HIT_THUG, out ? EARN.guard : 0);
  }

  /** His SUV when this phone runs it. */
  get bossCar(): Agent | null {
    return this.gang?.suv?.car ?? null;
  }

  /** The same, or a friend's copy of it. */
  get bossSuv(): Agent | GhostCar | null {
    return this.bossCar ?? this.ghosts().find((c) => this.isBossSuv(c)) ?? null;
  }

  isBossSuv(b: object): boolean {
    const gang = this.gang;
    if (!gang || gang.mode === 'off') return false;
    return b === this.bossCar || (gang.suvId >= 0 && !gang.suv && (b as { nid?: number }).nid === gang.suvId);
  }

  private inHisWay(): Bumper[] {
    const g = this.game;
    return [...g.life.solid(), ...this.ghosts(), ...g.vehicles.filter((v) => v !== g.car && v.mesh.visible)];
  }

  private ramCd = 0;
  /** last frame's speeds: a hit has already slowed us when we look at it */
  private ramV = { x: 0, z: 0 };
  private readonly dressed = new WeakSet<object>();

  /** Our vehicle into his SUV, or his SUV into us on foot; and a friend's copy gets its flags. */
  private updateSuv(dt: number): void {
    const g = this.game, b = this.bossSuv, c = g.car, p = g.player;
    this.ramCd = Math.max(0, this.ramCd - dt);
    if (!b) return;
    if (b !== this.bossCar && b.mesh && !this.dressed.has(b.mesh)) {
      this.dressed.add(b.mesh);
      dressSuv(b.mesh);
    }
    const bx = Math.sin(b.a) * b.speed, bz = Math.cos(b.a) * b.speed;
    if (!c) {
      if (b.speed < 5 || this.down || g.ride || p.tumbling || this.health.safe > 0 || Math.abs(p.y - b.y) > 1.2 || hullDistance(b, p.x, p.z).d > 0.55) return;
      if ((p.x - b.x) * bx + (p.z - b.z) * bz < 0) return;
      sound.thud(0.8);
      this.blame(GANG);
      this.hurt(runOverDamage(b.speed, VEHICLES.suv.mass) * 0.6, { x: p.x - bx * 0.2, z: p.z - bz * 0.2 }, null, Math.min(11, 3 + b.speed * 0.35));
      return;
    }
    const was = this.ramV;
    this.ramV = { x: Math.sin(c.va) * c.speed - bx, z: Math.cos(c.va) * c.speed - bz };
    if (this.gang!.suvHp === null || this.ramCd > 0 || c.wreck > 0 || Math.hypot(b.x - c.x, b.z - c.z) > 12) return;
    // A hard one has thrown us back by now, so the crash itself says so (`bumped`); a light one still touches.
    let gap = Infinity, dx = 0, dz = 0;
    for (const o of c.t.circles) {
      const px = c.x + Math.sin(c.a) * o, pz = c.z + Math.cos(c.a) * o, h = hullDistance(b, px, pz);
      if (h.d >= gap) continue;
      gap = h.d;
      dx = h.cx - px;
      dz = h.cz - pz;
    }
    if (gap - c.t.radius > 0.3 && c.bumped !== b) return;
    const l = Math.hypot(dx, dz) || 1, closing = (was.x * dx + was.z * dz) / l;
    if (closing < RAM_MIN) return;
    this.ramCd = RAM_EVERY_S;
    // Weapons go through the armour, a ram is worth what it is: sent the same way, so made up for here.
    const n = Math.min(RAM_MOST, 5 + closing * 1.4 * Math.sqrt(c.t.mass)) / SUV_ARMOUR;
    sound.thud(Math.min(1.5, closing / 8));
    g.shake(Math.min(0.5, closing / 25));
    if (b === this.bossCar) this.damageAgent(b, n, false, true, c);
    else this.damageGhost(b as GhostCar, n);
  }

  /** What they did: shots and sticks that reach us, shouts, and the end of the boss. */
  private gangEvents(list: readonly GangEvent[]): void {
    const g = this.game, gang = this.gang!, p = g.player, me = this.meFoe();
    for (const e of list) {
      if (e.k === 'seen') g.toast('Chusesaru ra! The guards saw you', 'bad');
      else if (e.k === 'say') {
        if (gang.away(p.x, p.z) < 45) g.toast(e.text, 'bad');
      } else if (e.k === 'beaten') this.bossBeaten();
      else if (e.k === 'flee') {
        if (gang.away(p.x, p.z) < 60) g.toast(`${BOSS_NAME} is running to his SUV. Get a vehicle!`, 'bad');
      } else if (e.k === 'drive') {
        if (!this.down && gang.away(p.x, p.z) < WATCH_SUV_M) g.toast(`Pattuko ra! Stop ${BOSS_NAME}'s SUV`, 'bad');
      } else if (e.k === 'losing') g.toast(`${BOSS_NAME} is getting away!`, 'bad');
      else if (e.k === 'escaped') {
        g.toast(`Thappinchukunnadu! ${BOSS_NAME} got away. He will be back at his palace`, 'bad');
        sound.radio.news.note('boss-away');
      }
      else if (e.k === 'crash') {
        for (const o of e.into) this.knockedByHim(o);
      } else if (e.k === 'shot' || e.k === 'swing') {
        const lands = e.foe === '' ? e.k === 'swing' || e.hit : e.foe === '?' && !!me && gang.landsOnUs(e, me);
        if (e.k === 'shot') {
          const at = e.foe === '' || lands ? me : this.friends().find((f) => f.id === e.foe) ?? null;
          const off = lands || (at !== me && e.hit) ? 0 : 2.4;
          const tx = (at?.x ?? e.from.x + Math.sin(e.a) * 14) + (Math.random() - 0.5) * off, tz = (at?.z ?? e.from.z + Math.cos(e.a) * 14) + (Math.random() - 0.5) * off;
          this.effects.flash(e.from.x, e.from.y, e.from.z, e.boss ? 0.2 : 0.14);
          this.effects.tracer(e.from.x, e.from.y, e.from.z, tx, (at?.y ?? e.from.y - 1.1) + 1.1, tz, e.boss ? 0xffc27a : 0xff8a7a);
        }
        if (Math.hypot(e.from.x - p.x, e.from.z - p.z) < 50) sound.thud(e.k === 'shot' ? (e.boss ? 0.4 : 0.2) : 0.15);
        if (!lands || !me) continue;
        this.blame(GANG);
        this.hurt(e.damage, e.from, null, e.k === 'swing' ? e.knock : 0);
      }
    }
  }

  /** His SUV went through something: a parked vehicle is pushed off the road and dented; it costs him too. */
  private knockedByHim(o: Bumper): void {
    const g = this.game, b = this.bossCar, me = g.car ?? g.player;
    if (!b) return;
    if (Math.hypot(b.x - me.x, b.z - me.z) < 60) sound.thud(0.7);
    if (g.life.isTraffic(o)) addDent(o.mesh, hitSide(o.mesh, b.x, b.z));
    if (!(o instanceof Vehicle)) return;
    const push = overlap(o, b);
    if (push) {
      o.x += push.x * 1.3;
      o.z += push.z * 1.3;
      o.pushOut(g.world);
      o.settle(g.world);
      o.sync();
    }
    addDent(o.mesh, hitSide(o.mesh, b.x, b.z));
    // A vehicle left across the road for him is a ram too.
    this.damageAgent(b, Math.min(RAM_MOST, 4 + b.speed * 0.5 * Math.sqrt(o.t.mass)) / SUV_ARMOUR, false, false, o);
  }

  /** The gang's part of a friend's message. */
  gangFrom(from: string, w: WireGang | undefined, t: number, recvMs: number, theirs: boolean): void {
    if (!this.gang) return;
    const me = this.game.netState();
    this.gangEvents(this.gang.receive(from, w, t, recvMs, theirs, this.gang.awayIn(w, me.x, me.z) < (w?.drive ? WATCH_SUV_M : GANG_VIEW_M)));
  }

  /** We hit one of them: points and money are ours; if a friend's phone runs him, it is told. */
  private hitGuard(o: Guard, damage: number, from: { x: number; z: number }, force: number): void {
    const gang = this.gang!, g = this.game;
    if (damage <= 0) return;
    const watching = gang.mode === 'watch';
    const out = gang.hit(o.id, damage, from, force);
    if (watching) this.report({ k: 'guard', id: o.id, n: Math.min(100, damage), x: from.x, z: from.z, f: Math.min(20, force) });
    if (o.boss) g.chaos.add(CHAOS.hit, `Hit ${BOSS_NAME}`);
    else g.chaos.add(CHAOS.hit, out ? 'Guard down' : 'Hit a guard', out ? EARN.guard : 0);
  }

  /** A friend hit one we run. */
  gangHitByFriend(id: number, damage: number, from: { x: number; z: number }, force: number): void {
    this.gang?.hit(id, damage, from, force);
  }

  /** For the music: his men fight you here, or you chase his SUV. */
  get gangMoment(): 'fight' | 'chase' | null {
    const gang = this.gang, me = this.game.car ?? this.game.player;
    if (!gang || this.down || gang.mode === 'off') return null;
    if (gang.suvHp !== null) return gang.away(me.x, me.z) < WATCH_SUV_M ? 'chase' : null;
    return (gang.alarmed || gang.bossFight) && gang.away(me.x, me.z) < NEAR_M ? 'fight' : null;
  }

  /** The bar on top: the boss's name and health (0 to 1) in his fight, or his SUV's and how far it is. */
  bossBar(): { name: string; hp: number } | null {
    const gang = this.gang, me = this.game.car ?? this.game.player;
    const suv = gang?.suvHp ?? null;
    if (gang && suv !== null) {
      const d = gang.away(me.x, me.z);
      return this.down || d > WATCH_SUV_M ? null : { name: `${BOSS_NAME}'s SUV · ${Math.round(d / 10) * 10} m`, hp: suv };
    }
    if (!gang?.bossFight || this.down || gang.away(me.x, me.z) > 45) return null;
    return { name: BOSS_NAME, hp: Math.max(0, gang.boss.hp - gang.boss.sent) / BOSS_HP };
  }

  /** His SUV is stopped: everyone in the chase gets the win, the first time worth more. Kept on this phone. */
  private bossBeaten(): void {
    const g = this.game, me = g.car ?? g.player;
    if (this.down || this.gang!.away(me.x, me.z) > CHASE_M) return;
    const { first, saved } = saveWin(OLD_CITY);
    this.won = true;
    sound.radio.news.note('boss-beaten');
    const n = first ? EARN.boss : EARN.bossAgain;
    g.chaos.add(CHAOS.wreck * 4, `${BOSS_NAME} beaten`, n);
    g.bigHit(1);
    sound.cue('boost');
    g.toast(saved ? `Gelichav ra! ${BOSS_NAME} is beaten: ${price(n)}` : `Gelichav ra! ${BOSS_NAME} is beaten. This browser could not save the win`, saved ? undefined : 'bad');
  }

  /** A friend's hit arrived (from their state message). */
  takeFriendHit(from: { x: number; z: number } | null, d: number, k: string, by = ''): void {
    const splash = k === 'balloon' || k === 'tomato' ? (k as WeaponId) : null;
    const dmg = splash ? 0 : Math.min(60, Math.max(0, d));
    // The knock-out is theirs if this really hurts: not a splash, a dodge, or safe as a rider.
    const g = this.game;
    if (dmg > 0 && !g.ride && (g.car || this.health.shield <= 0)) this.blame(by);
    // F.2: thrown as hard as the weapon would throw a person (a blast: like a firecracker).
    const w = k in WEAPONS ? WEAPONS[k as WeaponId] : k === 'blast' ? WEAPONS.cracker : null;
    const knock = w && !splash ? knockForce(w.knock, dmg, w.damage) : 0;
    this.hurt(dmg, from, splash, knock);
  }

  /** A friend fired: draw their tracer from their hand (no hit; their screen decides hits). */
  friendShot(x: number, y: number, z: number, a: number): void {
    this.gang?.noise(x, y, z, GUN_HEARD_M);
    const mx = x + Math.sin(a) * 0.6, mz = z + Math.cos(a) * 0.6;
    this.effects.flash(mx, y + 1.35, mz, 0.15);
    this.effects.tracer(mx, y + 1.35, mz, x + Math.sin(a) * 30, y + 1.3, z + Math.cos(a) * 30);
  }
}

function angDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
