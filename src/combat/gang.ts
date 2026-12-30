import type * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import type { MapData } from '../map/types';
import { F0, F1, palacePlanAt, yardY } from '../map/palace';
import { PalaceNav, type Level, type NavName } from '../map/palaceNav';
import { OnFootPlayer } from '../player/onFoot';
import { NO_ACTS } from '../net/acts';
import { Track } from '../net/track';
import type { WireGang } from '../net/worldWire';
import { dressBoss } from './bossLook';

// The boss's guards and his fight (task A.7a part 2): twelve guards and Sultan Bhai inside his
// palace. They stand and patrol until they see or hear you: the front gate is loud, the back gate
// is quiet, and crouching keeps you out of sight. A few fight at a time, the rest hold their places.
// In a room one phone runs them all (the first one there) and the others watch the same twelve;
// when that phone goes, a friend at the palace carries on from what it last saw (ARCHITECTURE).

export const BOSS_NAME = 'Sultan Bhai';
export const BOSS = 12;
export const BOSS_HP = 300;
export const GUARD_HP = 42;
/** They are there while someone is this close to the middle of the palace; gone again past the second. */
export const NEAR_M = 130;
const FAR_M = 170;
/** A guard you put down stays down this long, even if you leave and come back. */
export const GUARD_BACK_S = 180;
/** After a win the palace stays empty this long. */
export const WON_S = 300;

const RUN = 5.4, STROLL = 1.6;
const SEE = 24, SEE_ALERT = 34, SEE_CROUCHED = 7, SEE_VEHICLE = 32;
/** Not alerted yet: they only see what is in front of them (half the angle). */
const CONE = 1.25;
const SHOUT_M = 20;
const LOSE_S = 6, SEARCH_S = 7;
/** This many come for you at a time; the others hold their places. */
export const MAX_FIGHT = 6;
/** While the boss himself fights, only this many help him. */
export const MAX_WITH_BOSS = 2;
const GUN_M = 26, GUN_STAND = 13, GUN_EVERY = 2.4, GUN_DAMAGE = 5, GUN_CHANCE = 0.45, SHOTS_APART = 0.45;
const STICK_M = 1.9, STICK_EVERY = 1.4, STICK_DAMAGE = 8;
const BOSS_RUN = 6.4, BOSS_SEE = 20, BOSS_GUN_EVERY = 2, BOSS_GUN_DAMAGE = 12, BOSS_CHANCE = 0.55;
const BOSS_STICK_EVERY = 2.1, BOSS_STICK_DAMAGE = 10, BOSS_KNOCK = 6;
const BOSS_HEAL_AFTER = 20, BOSS_HEAL = 10;
/** Only a hit this hard throws the boss over. */
const BOSS_HEAVY = 10;
const FRIEND_QUIET_MS = 3000;
const SHIRT = 0x6b2026, BOSS_SHIRT = 0xefe4cb;

type Mood = 'post' | 'look' | 'fight' | 'gone';
type Gun = 'pistol' | 'lathi' | 'shotgun';

/** Where each guard stands or walks, which way he looks when he stands (0 out of the gate, + to the left), and what he holds. */
const POSTS: readonly { way: readonly NavName[]; at?: readonly [number, number]; face: number; gun: Gun }[] = [
  { way: ['gate'], at: [-1.4, 18.6], face: 0.2, gun: 'lathi' },
  { way: ['gate'], at: [1.4, 18.6], face: -0.2, gun: 'pistol' },
  { way: ['porchL', 'cornerL', 'sideL', 'midL'], face: 0, gun: 'lathi' },
  { way: ['porchR', 'cornerR', 'sideR', 'midR'], face: 0, gun: 'pistol' },
  { way: ['laneR', 'lane', 'laneL'], face: 0, gun: 'lathi' },
  { way: ['hallL'], face: 0.4, gun: 'pistol' },
  { way: ['hallR'], face: -0.4, gun: 'lathi' },
  { way: ['courtF', 'courtFL', 'courtL', 'courtBL', 'courtB', 'courtBR', 'courtR', 'courtFR', 'courtF'], face: 0, gun: 'pistol' },
  { way: ['throne'], face: 0, gun: 'lathi' },
  { way: ['guardM'], face: 0.9, gun: 'lathi' },
  { way: ['landingB', 'landingM'], face: 1.4, gun: 'pistol' },
  { way: ['ante'], face: Math.PI, gun: 'pistol' },
  { way: ['boss'], face: 0, gun: 'shotgun' },
];

/** What the boss shouts: when he sees you, when he calls guards, and near the end. */
const LINES = ['Naa intike vachava? Nee pani ayipoyindi ra!', 'Rey, randi ra! Veedini pattukondi!', 'Inka chalu! Ippudu nenu chupista!'];

/** Somebody they can see and fight. */
export interface Foe {
  /** '' is this phone's player */
  id: string;
  x: number;
  y: number;
  z: number;
  crouched: boolean;
  /** rolling out of the way, or lying where a hit threw them: nobody hits them then */
  rolling: boolean;
  driving: boolean;
  /** making noise: a fast vehicle or a runner */
  loud: boolean;
}

export type GangEvent =
  /** fired at `foe` ('' is us) */
  | { k: 'shot'; from: { x: number; y: number; z: number }; a: number; foe: string; hit: boolean; damage: number; boss: boolean }
  | { k: 'swing'; from: { x: number; z: number }; foe: string; damage: number; knock: number }
  /** they noticed somebody for the first time */
  | { k: 'seen' }
  | { k: 'say'; text: string }
  | { k: 'beaten' };

export class Guard {
  readonly fig: OnFootPlayer;
  readonly boss: boolean;
  hp: number;
  mood: Mood = 'post';
  /** clock time he was put down (-1 on his feet) */
  downAt = -1;
  /** his pistol was taken from the floor (on this phone) */
  looted = false;
  /** damage we sent to the phone that runs him, not yet in its messages */
  sent = 0;
  readonly track = new Track();
  /** seconds since he last saw who he is after */
  lostT = 0;
  foe = '';
  sees = false;
  noticeT = 0;
  thinkT = Math.random() * 0.25;
  cd = 1;
  waitT = 1;
  leg = 0;
  back = false;
  /** where he is going: the point he walks to now (-1 straight there), and the last plan */
  to = -1;
  direct = false;
  planT = 0;
  stuckT = 0;
  goalX = 0;
  goalY = 0;
  goalZ = 0;
  /** the point nearest to where he is going, from the last plan */
  goal = -1;
  holds = false;
  flash = 0;

  constructor(
    readonly id: number,
    x: number,
    z: number,
  ) {
    this.boss = id === BOSS;
    this.hp = this.boss ? BOSS_HP : GUARD_HP;
    this.fig = new OnFootPlayer(x, z, 0, this.boss ? BOSS_SHIRT : SHIRT);
    if (this.boss) dressBoss(this.fig);
    this.fig.setWeapon(POSTS[id].gun);
  }

  get down(): boolean {
    return this.downAt >= 0;
  }

  /** On his feet and here: can be seen, hit and fought. */
  get up(): boolean {
    return !this.down && this.mood !== 'gone';
  }
}

export class Gang {
  readonly list: Guard[];
  readonly nav: PalaceNav;
  /** 'run': this phone moves them; 'watch': a friend's phone does; 'off': nobody is near */
  mode: 'off' | 'run' | 'watch' = 'off';
  /** who runs them while we watch */
  from = '';
  beaten = false;
  private wonAt = 0;
  /** seconds this gang has been going, on whichever phone (the longer one wins when two start) */
  private age = 0;
  /** our clock (s): keeps running while they are off */
  private now = 0;
  private heard = -Infinity;
  private waitT = 0;
  private alarm = false;
  private shotCd = 0;
  private slotT = 0;
  private bossSeenT = 99;
  private bossStage = 1;
  private bossStyleT = 0;
  private bossRush = false;
  private readonly mid: { x: number; z: number };
  private readonly known = new Map<string, { x: number; y: number; z: number; at: number }>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly world: CollisionWorld,
    private readonly map: MapData,
    private readonly random: () => number = Math.random,
  ) {
    if (!map.palace) throw new Error('This map has no palace');
    this.mid = map.palace;
    this.nav = new PalaceNav(map);
    this.list = POSTS.map((p, i) => new Guard(i, this.nav.at(p.way[0]).x, this.nav.at(p.way[0]).z));
    for (const g of this.list) this.toPost(g);
  }

  get boss(): Guard {
    return this.list[BOSS];
  }

  /** The boss is fighting (his health bar shows). */
  get bossFight(): boolean {
    return this.mode !== 'off' && this.boss.up && this.boss.mood === 'fight';
  }

  get alarmed(): boolean {
    return this.alarm;
  }

  /** Distance from the middle of the palace. */
  away(x: number, z: number): number {
    return Math.hypot(x - this.mid.x, z - this.mid.z);
  }

  // --- who runs them ------------------------------------------------------------------------

  /**
   * One frame of deciding: `d` is how far our player is from the palace, `friendNear` that a friend
   * is close enough to be running them already (then we wait a moment for their message).
   */
  decide(dt: number, d: number, friendNear: boolean, nowMs: number): void {
    this.now += dt;
    if (this.mode !== 'off') this.age += dt;
    if (this.mode === 'watch') {
      if (nowMs - this.heard < FRIEND_QUIET_MS) return;
      this.letGo(d < FAR_M);
      return;
    }
    if (this.mode === 'run') {
      if (d > FAR_M) this.letGo(false);
      return;
    }
    if (d > NEAR_M) {
      this.waitT = 0;
      return;
    }
    this.waitT += dt;
    if (friendNear && this.waitT < 1.5) return;
    this.start();
  }

  private show(on: boolean): void {
    for (const g of this.list) {
      if (on) this.scene.add(g.fig.figure);
      else this.scene.remove(g.fig.figure);
    }
  }

  /** Someone came near: who was put down a while ago is back, the others are at their posts. */
  private start(): void {
    this.mode = 'run';
    this.age = 0;
    const fresh = this.beaten && this.now - this.wonAt > WON_S;
    if (fresh) this.beaten = false;
    for (const g of this.list) {
      if (this.beaten) {
        g.mood = 'gone';
        continue;
      }
      if (g.down && !fresh && this.now - g.downAt < GUARD_BACK_S && !g.boss) continue;
      this.standUp(g);
      this.toPost(g);
    }
    this.calm();
    this.show(true);
    this.draw();
  }

  /** Stop running or watching; `keep` leaves them standing for this phone to run from here on. */
  private letGo(keep: boolean): void {
    this.from = '';
    if (keep) {
      this.mode = 'run';
      for (const g of this.list) {
        g.track.clear();
        g.sent = 0;
        g.to = -1;
        g.planT = 0;
      }
      return;
    }
    this.mode = 'off';
    this.waitT = 0;
    this.show(false);
  }

  /** This phone's page is hidden: it cannot move them, a friend does. */
  hide(): void {
    if (this.mode === 'run') this.letGo(false);
  }

  private calm(): void {
    this.alarm = false;
    this.known.clear();
    this.bossStage = 1;
    this.bossRush = false;
    this.bossSeenT = 99;
  }

  private standUp(g: Guard): void {
    g.hp = g.boss ? BOSS_HP : GUARD_HP;
    g.downAt = -1;
    g.looted = false;
    g.sent = 0;
    g.mood = 'post';
    g.fig.setDown(false);
    g.fig.setWeapon(POSTS[g.id].gun);
  }

  private toPost(g: Guard): void {
    const p = this.postOf(g);
    g.fig.x = p.x;
    g.fig.z = p.z;
    g.fig.y = this.world.heightAt(p.x, p.z, p.y, true);
    g.fig.a = this.mapHeading + POSTS[g.id].face;
    g.leg = 0;
    g.back = false;
    g.to = -1;
    g.mood = 'post';
    g.fig.sync();
  }

  private get mapHeading(): number {
    return this.map.palace!.heading;
  }

  private postOf(g: Guard): { x: number; y: number; z: number } {
    const p = POSTS[g.id], n = this.nav.at(p.way[Math.min(g.leg, p.way.length - 1)]);
    if (!p.at) return n;
    const h = this.mapHeading, s = Math.sin(h), c = Math.cos(h), m = this.mid;
    return { x: m.x + p.at[0] * c + p.at[1] * s, z: m.z - p.at[0] * s + p.at[1] * c, y: n.y };
  }

  // --- the wire -----------------------------------------------------------------------------

  /** What friends need to see them; null when we do not run them. */
  wire(): WireGang | null {
    if (this.mode !== 'run') return null;
    return {
      alarm: this.alarm,
      beaten: this.beaten,
      age: this.age,
      rows: this.list.map((g) => {
        const f = g.fig, acts = f.acts();
        return { id: g.id, x: f.x, z: f.z, y: f.y, a: f.a, v: f.speed, hp: g.hp, down: g.down, fire: acts.fire, swing: acts.swing, fight: g.mood === 'fight', gone: g.mood === 'gone', gun: acts.weapon !== 'lathi' };
      }),
    };
  }

  /**
   * A friend's message (`w` missing: they do not run the gang). `theirs` breaks a tie when both of
   * us run it: true if the friend joined the room before us. Returns what we should show.
   */
  receive(from: string, w: WireGang | undefined, t: number, recvMs: number, theirs: boolean, nearUs: boolean): GangEvent[] {
    const out: GangEvent[] = [];
    if (!w) {
      if (this.mode === 'watch' && this.from === from) this.heard = -Infinity; // they let go: we carry on at once
      return out;
    }
    if (!nearUs) {
      if (this.mode === 'watch' && this.from === from) this.letGo(false);
      return out;
    }
    if (this.mode === 'run' || (this.mode === 'watch' && this.from !== from)) {
      // Two phones run it: the longer one goes on, everyone agrees on the earlier joiner at a tie.
      const d = w.age - this.age;
      if (d < -2 || (d <= 2 && !theirs)) return out;
    }
    const first = this.mode !== 'watch' || this.from !== from;
    if (this.mode === 'off') this.show(true);
    this.mode = 'watch';
    this.from = from;
    this.heard = recvMs;
    this.age = w.age;
    if (w.alarm && !this.alarm && !first) out.push({ k: 'seen' });
    this.alarm = w.alarm;
    const fought = this.boss.mood === 'fight';
    for (const r of w.rows) {
      const g = this.list[r.id];
      if (!g) continue;
      if (first) g.track.clear();
      g.track.push({ t, x: r.x, z: r.z, y: r.y, h: r.a, v: r.v });
      if (r.hp !== g.hp) g.sent = 0; // their phone has counted our hits so far
      g.hp = r.hp;
      if (r.down && !g.down) g.downAt = this.now;
      if (!r.down && g.down) {
        g.downAt = -1;
        g.looted = false;
      }
      g.mood = r.gone ? 'gone' : r.fight ? 'fight' : 'post';
      g.fig.setActs({ ...NO_ACTS, weapon: r.gun ? (g.boss ? 'shotgun' : 'pistol') : 'lathi', down: r.down, fire: r.fire, swing: r.swing });
      // A new shot or swing: the one it was meant for works out on their own phone if it landed.
      const act = r.fire ? 1 : r.swing ? 2 : 0;
      if (!first && act && act !== g.flash) {
        const f = g.fig;
        if (act === 1) out.push({ k: 'shot', from: { x: r.x, y: r.y + 1.35, z: r.z }, a: r.a, foe: '?', hit: false, damage: g.boss ? BOSS_GUN_DAMAGE : GUN_DAMAGE, boss: g.boss });
        else out.push({ k: 'swing', from: { x: f.x, z: f.z }, foe: '?', damage: g.boss ? BOSS_STICK_DAMAGE : STICK_DAMAGE, knock: g.boss ? BOSS_KNOCK : 0 });
      }
      g.flash = act;
    }
    const b = this.boss, stage = stageOf(b.hp);
    if (!first && b.up && b.mood === 'fight' && (!fought || stage > this.bossStage)) out.push({ k: 'say', text: `${BOSS_NAME}: ${LINES[fought ? stage - 1 : 0]}` });
    this.bossStage = stage;
    if (w.beaten && !this.beaten) {
      this.wonAt = this.now;
      if (!first) out.push({ k: 'beaten' });
    }
    this.beaten = w.beaten;
    return out;
  }

  /** A watched guard fired or swung: was it at us, and did it land? */
  landsOnUs(e: GangEvent, me: Foe): boolean {
    if (e.k !== 'shot' && e.k !== 'swing') return false;
    const d = Math.hypot(me.x - e.from.x, me.z - e.from.z);
    if (me.rolling) return false;
    if (e.k === 'swing') return d < STICK_M + 0.8;
    const off = Math.abs(turn(Math.atan2(me.x - e.from.x, me.z - e.from.z), e.a));
    if (d > GUN_M || off > Math.atan2(1.6, Math.max(1, d)) + 0.1 || !this.open(e.from, { x: me.x, y: me.y + 1.2, z: me.z })) return false;
    return this.random() < this.chance(me, e.boss);
  }

  /** Watching: put them where their phone had them. */
  watch(dt: number, senderNow: number | null, delayMs: number): void {
    if (this.mode !== 'watch') return;
    for (const g of this.list) {
      const s = senderNow === null ? null : g.track.sample(senderNow - delayMs), f = g.fig;
      if (s) {
        f.x = s.x;
        f.z = s.z;
        f.y = s.y;
        f.a = s.h;
        f.speed = s.v;
      }
      f.animate(dt, g.down ? 0 : f.speed);
      f.sync();
    }
    this.draw();
  }

  // --- the fight ----------------------------------------------------------------------------

  /** One frame of running them. */
  update(dt: number, foes: readonly Foe[]): GangEvent[] {
    const out: GangEvent[] = [];
    if (this.mode !== 'run') return out;
    this.shotCd = Math.max(0, this.shotCd - dt);
    if (!this.beaten) {
      for (const f of foes) if (f.loud && this.away(f.x, f.z) < 60) this.noise(f.x, f.y, f.z, f.driving ? 16 : 7);
      this.pickFighters(dt, foes);
    }
    for (const g of this.list) {
      if (g.mood === 'gone') continue;
      const f = g.fig;
      if (g.down || f.tumbling) {
        f.update(dt, { thr: 0, steer: 0, hand: false }, this.world);
        g.to = -1;
        continue;
      }
      g.cd = Math.max(0, g.cd - dt);
      if (!this.beaten) this.look(g, dt, foes, out);
      if (this.beaten) this.leave(g, dt);
      else if (g.boss) this.bossTurn(g, dt, foes, out);
      else if (g.mood === 'fight') this.fight(g, dt, foes, out);
      else if (g.mood === 'look') this.search(g, dt);
      else this.stroll(g, dt);
    }
    this.apart(dt);
    if (this.alarm && !this.list.some((g) => g.up && g.mood !== 'post')) this.alarm = false;
    this.draw();
    return out;
  }

  private draw(): void {
    for (const g of this.list) g.fig.figure.visible = g.mood !== 'gone';
  }

  /** The nearest of them come for you, the rest hold where they are. */
  private pickFighters(dt: number, foes: readonly Foe[]): void {
    this.slotT -= dt;
    if (this.slotT > 0) return;
    this.slotT = 0.5;
    const far = (g: Guard): number => {
      const t = foes.find((f) => f.id === g.foe);
      return t ? Math.hypot(t.x - g.fig.x, t.z - g.fig.z) + Math.abs(t.y - g.fig.y) * 3 : 999;
    };
    const most = this.bossFight ? MAX_WITH_BOSS : MAX_FIGHT;
    this.list
      .filter((g) => !g.boss && g.up && g.mood === 'fight')
      .sort((p, q) => far(p) - far(q))
      .forEach((g, i) => (g.holds = i >= most));
  }

  /** Four times a second: does he see anybody? */
  private look(g: Guard, dt: number, foes: readonly Foe[], out: GangEvent[]): void {
    g.lostT += dt;
    g.thinkT -= dt;
    if (g.thinkT > 0) return;
    g.thinkT = 0.25;
    const f = g.fig, alert = g.mood !== 'post';
    let best: Foe | null = null;
    let bd = Infinity;
    for (const t of foes) {
      const d = Math.hypot(t.x - f.x, t.z - f.z);
      const range = g.boss ? BOSS_SEE : t.driving ? SEE_VEHICLE : t.crouched && !(alert && d < 14) ? SEE_CROUCHED : g.mood === 'fight' ? SEE_ALERT : SEE;
      if (d > range || d >= bd) continue;
      // Who is upstairs does not fight people below (the balcony and the courtyard would never end).
      if (Math.abs(t.y - f.y) > (g.mood === 'fight' ? 5.5 : 2.6)) continue;
      if (!alert && d > 1.8 && Math.abs(turn(Math.atan2(t.x - f.x, t.z - f.z), f.a)) > CONE) continue;
      if (!this.open({ x: f.x, y: f.y + 1.5, z: f.z }, { x: t.x, y: t.y + (t.crouched ? 0.8 : 1.3), z: t.z })) continue;
      best = t;
      bd = d;
    }
    g.sees = !!best;
    if (!best) {
      g.noticeT = 0;
      return;
    }
    g.noticeT += 0.25;
    if (g.mood !== 'fight' && g.noticeT < (bd < 7 ? 0.25 : 0.5)) return;
    this.known.set(best.id, { x: best.x, y: best.y, z: best.z, at: this.now });
    g.lostT = 0;
    if (g.boss) this.bossSeenT = 0;
    const fresh = g.mood !== 'fight';
    g.foe = best.id;
    if (!fresh) return;
    this.turnOn(g, best.id);
    // He shouts: who is near and on the same floor comes too.
    for (const o of this.list) if (o !== g && !o.boss && o.up && o.mood !== 'fight' && Math.hypot(o.fig.x - f.x, o.fig.z - f.z) < SHOUT_M && Math.abs(o.fig.y - f.y) < 2.6) this.turnOn(o, best.id);
    if (g.boss) out.push({ k: 'say', text: `${BOSS_NAME}: ${LINES[0]}` });
    if (!this.alarm) {
      this.alarm = true;
      if (!g.boss) out.push({ k: 'seen' });
    }
  }

  private turnOn(g: Guard, foe: string): void {
    g.mood = 'fight';
    g.holds = true; // until his turn is worked out (within half a second)
    g.foe = foe;
    g.lostT = 0;
    g.to = -1;
    g.planT = 0;
    g.cd = Math.max(g.cd, 0.5 + this.random() * 0.8);
  }

  /** A noise (a shot, a blast, an engine): who hears it goes to look. */
  noise(x: number, y: number, z: number, r: number): void {
    if (this.mode !== 'run' || this.beaten) return;
    for (const g of this.list) {
      if (g.boss || !g.up || g.mood === 'fight') continue;
      const f = g.fig;
      if (Math.hypot(f.x - x, f.z - z) + Math.abs(f.y - y) * 3 > r) continue;
      if (g.mood === 'post') {
        g.to = -1;
        g.planT = 0;
      }
      g.mood = 'look';
      g.goalX = x;
      g.goalY = y;
      g.goalZ = z;
      g.waitT = SEARCH_S;
    }
  }

  private stroll(g: Guard, dt: number): void {
    const way = POSTS[g.id].way, p = this.postOf(g);
    if (!this.goTo(g, p.x, p.y, p.z, Math.hypot(p.x - g.fig.x, p.z - g.fig.z) > 12 ? RUN * 0.6 : STROLL, dt)) return;
    if (way.length === 1) {
      g.fig.a += turn(this.mapHeading + POSTS[g.id].face, g.fig.a) * Math.min(1, dt * 4);
      return;
    }
    g.waitT -= dt;
    if (g.waitT > 0) return;
    g.waitT = 1 + this.random() * 3;
    if (g.back ? g.leg === 0 : g.leg === way.length - 1) g.back = !g.back;
    g.leg += g.back ? -1 : 1;
  }

  private search(g: Guard, dt: number): void {
    if (this.goTo(g, g.goalX, g.goalY, g.goalZ, RUN * 0.7, dt, 2.5)) g.fig.a += dt * 1.1; // looks round
    g.waitT -= dt;
    if (g.waitT <= 0) this.toCalm(g);
  }

  private toCalm(g: Guard): void {
    g.mood = 'post';
    g.to = -1;
    g.waitT = 1;
  }

  private fight(g: Guard, dt: number, foes: readonly Foe[], out: GangEvent[]): void {
    const f = g.fig, t = foes.find((q) => q.id === g.foe), k = this.known.get(g.foe);
    // Nobody has seen them for a while (or they are knocked out or gone): look round, then go back.
    if (!t || !k || this.now - k.at > LOSE_S) {
      g.mood = 'look';
      g.goalX = k?.x ?? f.x;
      g.goalY = k?.y ?? f.y;
      g.goalZ = k?.z ?? f.z;
      g.waitT = SEARCH_S;
      return;
    }
    const at = g.sees ? t : k, d = Math.hypot(at.x - f.x, at.z - f.z), level = Math.abs(at.y - f.y) < 1.4;
    const gun = POSTS[g.id].gun === 'pistol';
    if (gun ? g.sees && d < GUN_STAND : g.sees && d < STICK_M - 0.3 && level) this.stand(g, dt, at);
    else if (g.holds) this.stand(g, dt, at);
    else this.goTo(g, at.x, at.y, at.z, RUN, dt, gun ? 3 : 0.6);
    if (!g.sees || t.rolling || g.cd > 0 || (g.holds && d > 8)) return;
    if (gun && d < GUN_M && this.shotCd <= 0) this.shoot(g, t, GUN_DAMAGE, GUN_EVERY, out);
    else if (!gun && d < STICK_M && level) this.swing(g, t, STICK_DAMAGE, STICK_EVERY, 0, out);
  }

  private stand(g: Guard, dt: number, at: { x: number; z: number }): void {
    const f = g.fig;
    f.a = Math.atan2(at.x - f.x, at.z - f.z);
    f.update(dt, { thr: 0, steer: 0, hand: false }, this.world);
  }

  private chance(t: Foe, boss: boolean): number {
    return t.rolling ? 0 : (boss ? BOSS_CHANCE : GUN_CHANCE) * (t.crouched ? 0.6 : 1);
  }

  private shoot(g: Guard, t: Foe, damage: number, every: number, out: GangEvent[]): void {
    const f = g.fig;
    f.a = Math.atan2(t.x - f.x, t.z - f.z);
    f.fired();
    g.cd = every * (0.8 + this.random() * 0.4);
    this.shotCd = SHOTS_APART;
    out.push({ k: 'shot', from: { x: f.x, y: f.y + 1.35, z: f.z }, a: f.a, foe: t.id, hit: this.random() < this.chance(t, g.boss), damage, boss: g.boss });
    this.noise(f.x, f.y, f.z, 24);
  }

  private swing(g: Guard, t: Foe, damage: number, every: number, knock: number, out: GangEvent[]): void {
    const f = g.fig;
    f.a = Math.atan2(t.x - f.x, t.z - f.z);
    f.swing();
    g.cd = every;
    out.push({ k: 'swing', from: { x: f.x, z: f.z }, foe: t.id, damage, knock });
  }

  // --- the boss -----------------------------------------------------------------------------

  /** His own rooms: he does not follow you out of them. */
  private inSuite(p: { x: number; y: number; z: number }): boolean {
    const [a, b] = palacePlanAt(this.map, p.x, p.z);
    return b > -2 && b < 9 && Math.abs(a) < 16 && p.y > yardY(this.map) + F1 - 1;
  }

  /**
   * Three stages: he shoots from his desk; below two thirds he calls two guards and comes at you
   * with a stick; below one third he does both in turns, faster, and shoots from the balcony.
   */
  private bossTurn(g: Guard, dt: number, foes: readonly Foe[], out: GangEvent[]): void {
    const f = g.fig;
    this.bossSeenT += dt;
    const t = foes.find((q) => q.id === g.foe), k = this.known.get(g.foe);
    if (g.mood !== 'fight' || !t || !k || this.bossSeenT > LOSE_S || !this.inSuite(t)) {
      const home = this.nav.at('boss');
      f.setWeapon('shotgun');
      if (this.goTo(g, home.x, home.y, home.z, STROLL * 1.5, dt)) f.a += turn(this.mapHeading, f.a) * Math.min(1, dt * 4);
      if (this.bossSeenT > BOSS_HEAL_AFTER && g.hp < BOSS_HP) {
        g.hp = Math.min(BOSS_HP, g.hp + BOSS_HEAL * dt);
        if (g.hp >= BOSS_HP) this.bossStage = 1;
      }
      if (this.bossSeenT > LOSE_S) g.mood = 'post';
      // Someone who is out of his rooms but in his sight still gets shot at.
      if (t && g.sees && g.cd <= 0 && g.mood === 'fight') this.shoot(g, t, BOSS_GUN_DAMAGE, BOSS_GUN_EVERY, out);
      return;
    }
    const stage = stageOf(g.hp);
    if (stage > this.bossStage) {
      this.bossStage = stage;
      this.bossStyleT = 0;
      this.bossRush = stage === 2;
      out.push({ k: 'say', text: `${BOSS_NAME}: ${LINES[stage - 1]}` });
      if (stage === 2) this.callTwo(g.foe);
    }
    this.bossStyleT += dt;
    // On the balcony with a wall between you he does not wait: he comes back in.
    if (stage === 3 && this.bossStyleT > (this.bossRush || g.sees ? 6 : 2.5)) {
      this.bossStyleT = 0;
      this.bossRush = !this.bossRush;
    }
    const rush = stage === 1 ? false : stage === 2 ? true : this.bossRush;
    f.setWeapon(rush ? 'lathi' : 'shotgun');
    const at = g.sees ? t : k, d = Math.hypot(at.x - f.x, at.z - f.z);
    if (rush) {
      if (g.sees && d < STICK_M - 0.2) this.stand(g, dt, at);
      else this.goTo(g, at.x, at.y, at.z, stage === 3 ? BOSS_RUN * 1.1 : BOSS_RUN, dt, 0.8);
      if (g.sees && d < STICK_M + 0.2 && g.cd <= 0 && !t.rolling) this.swing(g, t, BOSS_STICK_DAMAGE, BOSS_STICK_EVERY, BOSS_KNOCK, out);
      return;
    }
    const spot = this.nav.at(stage === 3 ? 'balcony' : 'boss');
    if (Math.hypot(spot.x - f.x, spot.z - f.z) > 0.8 && (stage === 3 || !g.sees)) this.goTo(g, spot.x, spot.y, spot.z, BOSS_RUN, dt, 0.7);
    else this.stand(g, dt, at);
    if (g.sees && g.cd <= 0 && !t.rolling) this.shoot(g, t, d < 6 ? BOSS_GUN_DAMAGE + 4 : BOSS_GUN_DAMAGE, stage === 3 ? BOSS_GUN_EVERY * 0.8 : BOSS_GUN_EVERY, out);
  }

  /** The two nearest guards still standing run to him; if you put them all down, one gets up at the landing. */
  private callTwo(foe: string): void {
    const pick = this.list.filter((g) => !g.boss && g.up);
    const b = this.boss.fig, far = (g: Guard): number => Math.hypot(g.fig.x - b.x, g.fig.z - b.z) + Math.abs(g.fig.y - b.y) * 4;
    pick.sort((p, q) => far(p) - far(q)).splice(2);
    if (!pick.length) pick.push(...this.list.filter((g) => !g.boss && g.down).sort((p, q) => p.downAt - q.downAt).slice(0, 1));
    pick.forEach((g) => {
      if (g.down) {
        const p = this.nav.at('landing');
        this.standUp(g);
        g.fig.x = p.x;
        g.fig.z = p.z;
        g.fig.y = p.y;
      }
      this.turnOn(g, foe);
    });
  }

  /** The boss is beaten: they run out of the gate and are gone. */
  private leave(g: Guard, dt: number): void {
    const p = this.nav.at('ramp');
    if (this.goTo(g, p.x, p.y, p.z, RUN, dt, 3)) g.mood = 'gone';
  }

  /**
   * A hit on one of them; true when this put him down. Watching: we show it, `sent` counts it, and
   * the caller reports it to the phone that runs them.
   */
  hit(id: number, damage: number, from: { x: number; z: number } | null, force: number): boolean {
    const g = this.list[id];
    if (!g || !g.up || damage <= 0) return false;
    const f = g.fig;
    if (this.mode === 'watch') {
      const was = g.hp - g.sent;
      g.sent += damage;
      return was > 0 && was - damage <= 0;
    }
    g.hp = Math.max(0, g.hp - damage);
    const out = g.hp <= 0;
    if (from && (out || force >= (g.boss ? BOSS_HEAVY : 5))) f.knock(f.x - from.x, f.z - from.z, Math.max(force, 5));
    if (out) {
      g.downAt = this.now;
      f.setDown(true);
      if (g.boss) {
        this.beaten = true;
        this.wonAt = this.now;
        this.alarm = false;
      }
      return true;
    }
    // He knows where that came from.
    if (g.mood !== 'fight' && from) {
      g.mood = 'look';
      g.goalX = from.x;
      g.goalY = f.y;
      g.goalZ = from.z;
      g.waitT = SEARCH_S;
      g.to = -1;
      f.a = Math.atan2(from.x - f.x, from.z - f.z);
      g.thinkT = 0;
    }
    return false;
  }

  // --- moving -------------------------------------------------------------------------------

  /** Walk towards a place, round walls and up the stairs. True once within `close` m of it. */
  private goTo(g: Guard, x: number, y: number, z: number, speed: number, dt: number, close = 0.5): boolean {
    const f = g.fig;
    if (Math.hypot(x - f.x, z - f.z) < close && Math.abs(y - f.y) < 1.5) {
      f.update(dt, { thr: 0, steer: 0, hand: false }, this.world);
      return true;
    }
    g.planT -= dt;
    if (g.planT <= 0) {
      g.planT = 0.35 + this.random() * 0.2;
      g.direct = Math.hypot(x - f.x, z - f.z) < 22 && Math.abs(y - f.y) < 1.5 && this.walkable(f, { x, y, z });
      if (!g.direct) g.goal = this.nearest({ x, y, z });
    }
    let tx = x, tz = z;
    if (g.direct) g.to = -1;
    else {
      const pts = this.nav.points;
      const there = (i: number): boolean => Math.hypot(pts[i].x - f.x, pts[i].z - f.z) < 0.6 && Math.abs(pts[i].y - f.y) < 1.5;
      if (g.to < 0) g.to = this.nearest(f);
      // On the way: the next point, and straight past ones we stand on already.
      if (g.goal < 0) g.goal = this.nearest({ x, y, z });
      const goal = g.goal;
      for (let n = 0; n < 3 && there(g.to) && g.to !== goal; n++) g.to = this.nav.step(g.to, goal);
      if (!(g.to === goal && there(g.to))) {
        tx = pts[g.to].x;
        tz = pts[g.to].z;
      }
    }
    f.a = Math.atan2(tx - f.x, tz - f.z);
    const bx = f.x, bz = f.z;
    f.update(dt, { thr: speed / 9, steer: 0, hand: true }, this.world);
    // Walking against something: plan again from the nearest point.
    if (Math.hypot(f.x - bx, f.z - bz) < speed * dt * 0.3) g.stuckT += dt;
    else g.stuckT = 0;
    if (g.stuckT > 0.8) {
      g.stuckT = 0;
      g.to = -1;
      g.direct = false;
      g.planT = 1.5;
    }
    return false;
  }

  /** The point to join the ways at: the nearest one with a clear walk to it. */
  private nearest(p: { x: number; y: number; z: number }): number {
    const near = this.nav.near(p.x, p.z, p.y, 5);
    for (const i of near) if (this.walkable(p, this.nav.points[i])) return i;
    if (near.length) return near[0];
    // On the stairs: neither floor is close, so whichever point is nearest in the air.
    let best = 0, bd = Infinity;
    this.nav.points.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, q.z - p.z, (q.y - p.y) * 1.5);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  /** Can a person walk straight from one place to the other? */
  walkable(p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.45));
    let y = p.y;
    for (let i = 1; i <= n; i++) {
      const x = p.x + ((q.x - p.x) * i) / n, z = p.z + ((q.z - p.z) * i) / n, h = this.world.heightAt(x, z, y, true);
      if (Math.abs(h - y) > 0.8 || (i < n && this.world.collide(x, z, 0.45, h + 0.3).hit)) return false;
      y = h;
    }
    return Math.abs(y - q.y) < 1.5;
  }

  /** Nothing in between: no wall (looked for often enough that a thin one is never stepped over), and no floor or ceiling. */
  open(p: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }): boolean {
    const n = Math.max(2, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 0.35));
    let y0 = p.y;
    for (let i = 1; i <= n; i++) {
      const x = p.x + ((q.x - p.x) * i) / n, z = p.z + ((q.z - p.z) * i) / n, y = p.y + ((q.y - p.y) * i) / n;
      if (i < n && this.world.collide(x, z, 0.18, y).hit) return false;
      const c = Math.abs(y - y0) > 0.01 ? this.world.ceilingAt(x, z, Math.min(y, y0) - 1) : null; // y is at the chest, rooms go by the feet
      if (c !== null && c < Math.max(y, y0)) return false;
      y0 = y;
    }
    return true;
  }

  /** Two guards never stand in each other. */
  private apart(dt: number): void {
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) {
      const p = this.list[i], q = this.list[j];
      if (!p.up || !q.up || p.fig.tumbling || q.fig.tumbling || Math.abs(p.fig.y - q.fig.y) > 1.5) continue;
      const dx = q.fig.x - p.fig.x, dz = q.fig.z - p.fig.z, d = Math.hypot(dx, dz);
      if (d >= 1.1) continue;
      const k = ((1.1 - d) * Math.min(1, dt * 5)) / 2, nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
      for (const [g, s] of [[p, -1], [q, 1]] as const) {
        const r = this.world.collide(g.fig.x + nx * k * s, g.fig.z + nz * k * s, 0.5, g.fig.y + 0.3);
        g.fig.x = r.x;
        g.fig.z = r.z;
      }
    }
  }

  /** The floor a height is on, for the map and tests. */
  level(y: number): Level {
    const d = y - yardY(this.map);
    return d > F1 - 1 ? 2 : d > F0 / 2 ? 1 : 0;
  }
}

/** 1 to 3: how far the boss's fight has got. */
function stageOf(hp: number): number {
  return hp > (BOSS_HP * 2) / 3 ? 1 : hp > BOSS_HP / 3 ? 2 : 3;
}

function turn(to: number, from: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
