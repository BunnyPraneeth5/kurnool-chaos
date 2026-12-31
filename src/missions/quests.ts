import type { Game } from '../game';
import type { Agent } from '../ai/agent';
import { Getaway, type Runaway } from '../combat/getaway';
import type { Pt } from '../map/types';
import { OnFootPlayer } from '../player/onFoot';
import type { Look } from '../people/figure';
import { customerLook, THIEF as THIEF_LOOK } from '../people/cast';
import { setRider } from '../vehicles/models';
import { VEHICLES, vehicleColour } from '../vehicles/params';
import { price } from '../economy/wallet';
import { sound } from '../audio/sound';
import type { MissionCard } from '../ui/missionCard';
import { MEALS, MISSION_PAY, RESCUE_S, leftOn, mealPay, mealStops, raceCourse, rivalPace, roadWay, type MealStop, type MissionId } from './rules';
import type { Rival } from './rival';

// The four missions as they are played (task A.7c). Each says every frame what to show, or how it ended.

export interface Spot {
  x: number;
  z: number;
}

/** What to show now: the goal, the number on the right, where to go and the road there. */
export interface Going {
  k: 'on';
  goal: string;
  right: string;
  to: Spot | null;
  way: readonly Pt[] | null;
  /** a light in the world over `to` (not for somebody who moves) */
  beacon: boolean;
}
export type Step = Going | { k: 'done'; pay: number; big: string; small: string } | { k: 'lost'; big: string; small: string };

/** Somebody or something left standing when a mission ends: gone when you do not look. */
export type Left = { fig: OnFootPlayer } | { car: Agent };

export interface Quest {
  readonly id: MissionId;
  readonly icon: string;
  readonly title: string;
  /** its vehicles in the world: solid, heard, and can be hit */
  readonly cars: readonly Agent[];
  update(dt: number): Step;
  end(): Left[];
}

const me = (g: Game): { x: number; y: number; z: number; a: number } => g.car ?? g.player;
const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
export const time = (s: number): string => `${Math.floor(Math.max(0, Math.ceil(s)) / 60)}:${String(Math.max(0, Math.ceil(s)) % 60).padStart(2, '0')}`;

export const RIVAL_NAME = 'Speed Seenu';
export const DRIVER_NAME = 'Auto Ramana';

const COUNT_S = 3, FLAG_M = 14;

/** First to the flag, against the racer who honked beside you. */
export class RaceQuest implements Quest {
  readonly id = 'race';
  readonly icon = '🏁';
  readonly title = `Race with ${RIVAL_NAME}`;
  readonly cars: readonly Agent[];
  private t = -COUNT_S;
  private shown = COUNT_S + 1;
  private readonly top: number;
  /** metres left to the flag: ours and his (Infinity: he is out) */
  togo: { mine: number; his: number } | null = null;

  private constructor(private readonly g: Game, private readonly rival: Rival, private readonly line: Pt[], private readonly card: MissionCard) {
    this.cars = [rival.car];
    this.top = VEHICLES[g.car!.type].top;
    g.locked = true;
  }

  /** Null when no road from here is right for a race. */
  static start(g: Game, rival: Rival, card: MissionCard): RaceQuest | null {
    const c = g.car;
    const line = c && raceCourse(g.life.graph, c.x, c.z, c.a, Math.random);
    return line ? new RaceQuest(g, rival, line, card) : null;
  }

  update(dt: number): Step {
    const { g, rival } = this, was = this.t;
    this.t += dt;
    const flag = { x: this.line[this.line.length - 1][0], z: this.line[this.line.length - 1][1] };
    if (this.t < 0) {
      const n = Math.ceil(-this.t);
      if (n !== this.shown) {
        this.shown = n;
        this.card.say(String(n), 'Follow the blue line on the map to the flag');
        sound.cue('getIn');
      }
      rival.drive(dt, 0, []);
      return { k: 'on', goal: 'Get ready', right: '', to: flag, way: this.line, beacon: true };
    }
    if (was < 0) {
      g.locked = false;
      this.card.say('Po po po!', `First to the flag gets ${price(MISSION_PAY.race)}`);
      sound.cue('boost');
      rival.follow(this.line);
    }
    const mine = leftOn(this.line, me(g).x, me(g).z), his = rival.car.wreck > 0 ? Infinity : rival.car.path.length ? leftOn(this.line, rival.car.px, rival.car.pz).left : 0;
    // Off the line (another road): the straight way still left counts.
    const left = mine.off > 60 ? Math.max(mine.left, far(me(g), flag)) : mine.left;
    this.togo = { mine: left, his };
    if (far(me(g), flag) < FLAG_M) return { k: 'done', pay: MISSION_PAY.race, big: 'Nuvve gelichav!', small: `${RIVAL_NAME} is behind you` };
    if (his < 6) return { k: 'lost', big: 'Seenu gelichadu', small: 'He got to the flag first. He will be back' };
    rival.drive(dt, rivalPace(this.top, his === Infinity ? 0 : his - left), g.inTheWay(rival.car));
    const gap = Math.round(Math.abs(his - left));
    return { k: 'on', goal: his === Infinity ? 'Seenu is out. Get to the flag' : left <= his ? `1st · ${gap} m ahead` : `2nd · ${gap} m behind`, right: `${Math.round(left)} m`, to: flag, way: this.line, beacon: true };
  }

  end(): Left[] {
    this.g.locked = false;
    return [];
  }
}

/** On foot this near, or in a vehicle this near and nearly stopped. */
const HAND_M = 4, STOP_M = 9, STOP_V = 3;

/** Hot meals to three people who wave at their doors. */
export class DeliveryQuest implements Quest {
  readonly id = 'delivery';
  readonly icon = '🍛';
  readonly title = 'Meals delivery';
  readonly cars: readonly Agent[] = [];
  private k = 0;
  private left: number;
  private earned = 0;
  private way: Pt[] | null = null;
  private lookT = 0;
  private who: OnFootPlayer | null = null;
  private readonly gone: OnFootPlayer[] = [];

  private constructor(private readonly g: Game, private readonly stops: readonly MealStop[]) {
    this.left = stops[0].time;
    this.call();
  }

  static start(g: Game): DeliveryQuest | null {
    const stops = mealStops(g.map, g.life.graph, g.world, me(g).x, me(g).z, Math.random);
    return stops && new DeliveryQuest(g, stops);
  }

  /** The next customer comes out and waves. */
  private call(): void {
    const s = this.stops[this.k], road = this.g.life.graph.nearest(s.x, s.z, 60);
    this.who = standing(this.g, s.x, s.z, road ? Math.atan2(road.x - s.x, road.z - s.z) : 0, customerLook(this.k));
    this.way = roadWay(this.g.life.graph, me(this.g).x, me(this.g).z, s.x, s.z);
  }

  update(dt: number): Step {
    const { g } = this, s = this.stops[this.k], at = me(g), d = far(at, s);
    this.left -= dt;
    waving(this.who!, dt, g, 'wave');
    for (const f of this.gone) waving(f, dt, g, null);
    if (g.car ? d < STOP_M && Math.abs(g.car.speed) < STOP_V : !g.ride && d < HAND_M) {
      const n = mealPay(this.left / s.time);
      this.earned += n;
      this.who!.startEmote('namaste');
      this.gone.push(this.who!);
      this.k++;
      if (this.k === MEALS) return { k: 'done', pay: n, big: 'Delivery ayipoyindi!', small: `${MEALS} hot meals, ${price(this.earned)} in all. The last one` };
      g.chaos.add(Math.round(n / 2), `Meal ${this.k} of ${MEALS}`, n);
      sound.cue('star');
      this.left = this.stops[this.k].time;
      this.call();
    } else if (this.left <= 0) return { k: 'lost', big: 'Challaripoyindi!', small: this.k ? `The meal is cold. You keep ${price(this.earned)}` : 'The meal is cold' };
    this.lookT -= dt;
    if (this.lookT <= 0) {
      this.lookT = 1;
      const to = this.stops[this.k];
      if (!this.way || leftOn(this.way, at.x, at.z).off > 45) this.way = roadWay(g.life.graph, at.x, at.z, to.x, to.z);
    }
    return { k: 'on', goal: `Meal ${this.k + 1} of ${MEALS}: before it is cold`, right: time(this.left), to: this.stops[this.k], way: this.way, beacon: true };
  }

  end(): Left[] {
    return [...new Set([...this.gone, this.who!])].map((fig) => ({ fig }));
  }
}

/** The gang wants an auto driver's money. */
export class RescueQuest implements Quest {
  readonly id = 'rescue';
  readonly icon = '🛺';
  readonly title = `Save ${DRIVER_NAME}`;
  readonly cars: readonly Agent[] = [];
  private left = RESCUE_S;

  constructor(private readonly g: Game, private readonly driver: OnFootPlayer) {
    g.combat.street.fight(me(g));
  }

  update(dt: number): Step {
    const { g, driver } = this, street = g.combat.street, d = far(me(g), driver);
    this.left -= dt;
    if (!street.up) return { k: 'done', pay: MISSION_PAY.rescue, big: 'Kapadavu!', small: `${DRIVER_NAME} is safe, and so is his auto` };
    if (this.left <= 0) return { k: 'lost', big: 'Ayyo!', small: `They took ${DRIVER_NAME}'s money and left` };
    if (street.mood !== 'fight' && d < 30) street.fight(me(g));
    return { k: 'on', goal: `${street.up} gang men left`, right: time(this.left), to: driver, way: null, beacon: false };
  }

  end(): Left[] {
    this.g.combat.street.staged = false;
    return [];
  }
}

const THIEF: Runaway = { type: 'bike', colour: vehicleColour('bike', 1), ci: 1, fast: 18, cruise: 15.5, waits: 10 };
/** One ram takes at most this much of his 100: about three good ones. */
const RAM_MOST = 40;
const LOST_M = 220, LOST_S = 10, BAG_M = 6;

/** Stop the thief on the bike and take the bag back. Held back until the SP's call has a voice (rules.ts). */
export class ThiefQuest implements Quest {
  readonly id = 'thief';
  readonly icon = '🏍️';
  readonly title = 'Catch the thief';
  readonly cars: readonly Agent[];
  private lostT = 0;
  private ramCd = 0;

  private constructor(private readonly g: Game, private readonly run: Getaway) {
    this.cars = [run.car];
    setRider(run.car.mesh, THIEF_LOOK);
    g.scene.add(run.car.mesh);
  }

  static start(g: Game): ThiefQuest | null {
    const at = me(g), graph = g.life.graph;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 60;
      const p = graph.nearest(at.x + Math.sin(a) * d, at.z + Math.cos(a) * d, 40);
      if (!p || far(p, at) < 60) continue;
      return new ThiefQuest(g, new Getaway(graph, g.world, g.map, g.life.newId(), Math.random, { x: p.x, y: g.world.heightAt(p.x, p.z), z: p.z, a, v: 8, hp: 100 }, THIEF));
    }
    return null;
  }

  update(dt: number): Step {
    const { g, run } = this, c = run.car, d = far(me(g), c);
    this.ramCd -= dt;
    run.update(dt, me(g), g.inTheWay(c));
    if (c.wreck > 0) {
      if (d < BAG_M) return { k: 'done', pay: MISSION_PAY.thief, big: 'Donga dorikadu!', small: 'You have the bag back' };
      return { k: 'on', goal: 'He is down. Get the bag', right: `${Math.round(d)} m`, to: c, way: null, beacon: true };
    }
    this.lostT = d > LOST_M ? this.lostT + dt : 0;
    if (this.lostT > LOST_S) return { k: 'lost', big: 'Donga vellipoyadu', small: 'The thief got away' };
    return { k: 'on', goal: d > LOST_M ? 'He is getting away!' : 'Ram his bike', right: `${Math.round(d)} m`, to: c, way: null, beacon: false };
  }

  /** Our vehicle hit him this hard (m/s). */
  rammed(v: number): void {
    if (this.ramCd > 0) return;
    this.ramCd = 0.8;
    this.run.rammed(v * 4);
    this.g.combat.damageAgent(this.run.car, Math.min(RAM_MOST, 12 + v * 2.5), false, true, me(this.g));
  }

  end(): Left[] {
    return [{ car: this.run.car }];
  }
}

/** Somebody who stands there. */
export function standing(g: Game, x: number, z: number, a: number, look: Look): OnFootPlayer {
  const f = new OnFootPlayer(x, z, a, look);
  f.y = g.world.heightAt(x, z);
  f.sync();
  g.scene.add(f.figure);
  return f;
}

/** They turn to you when you are near, and wave. */
export function waving(f: OnFootPlayer, dt: number, g: Game, emote: 'wave' | null): void {
  const at = me(g), d = far(at, f);
  if (d > 160) return;
  if (d < 40 && d > 0.5) f.a = Math.atan2(at.x - f.x, at.z - f.z);
  if (emote && !f.acts().emote) f.startEmote(emote);
  f.update(dt, { thr: 0, steer: 0, hand: false }, g.world);
}

