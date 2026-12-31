import type * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import type { Pt } from '../map/types';
import type { RoadGraph } from '../ai/graph';
import { OnFootPlayer } from '../player/onFoot';
import { STREET } from '../people/cast';
import { decodeActs, encodeActs } from '../net/acts';
import { Track } from '../net/track';
import type { BotRow } from '../net/botWire';
import { hullDistance, type Bumper } from '../vehicles/hull';
import type { WeaponId } from './weapons';
import { WEAPONS } from './weapons';
import { MAX_HP, REGEN_AFTER, REGEN_PER_S } from './health';
import type { Level } from '../modes/fight';

// The bots of Brawl and Team Deathmatch (Bunny, 2026-12-31): fighters with a player's body, health
// and weapons. One phone runs them (the host's); the others draw the rows it sends. A harder level
// makes them sharper (eyes, aim, footwork), never tougher. Tested in tests/bots.test.ts.

export interface Skill {
  /** seconds of seeing somebody before they attack */
  react: number;
  /** chance to hit at point blank */
  aim: number;
  /** time between attacks, times this */
  pace: number;
  /** part of the time they side-step while shooting */
  strafe: number;
  /** chance to roll away when hit */
  dodge: number;
  /** how far they notice people */
  sight: number;
  /** seconds between decisions */
  think: number;
  /** metres closer somebody seems for each one already after them (below 0: they pick on one together) */
  crowd: number;
}

export const SKILLS: Record<Level, Skill> = {
  normal: { react: 0.9, aim: 0.32, pace: 1.7, strafe: 0.15, dodge: 0, sight: 40, think: 0.35, crowd: 9 },
  high: { react: 0.5, aim: 0.46, pace: 1.25, strafe: 0.6, dodge: 0.25, sight: 50, think: 0.25, crowd: 6 },
  brutal: { react: 0.22, aim: 0.62, pace: 1, strafe: 0.9, dodge: 0.55, sight: 62, think: 0.18, crowd: 3 },
};
/** Brutal bots in teams go for the same enemy. */
const TOGETHER = -5;

interface Gun {
  range: number;
  /** they like to stand between these */
  near: number;
  far: number;
  every: number;
  /** shots in a row and the rest after them */
  burst: number;
  rest: number;
  damage: number;
}
/** What bots do with a weapon. A little under a player's damage: nine of them shoot at once. */
const GUNS: Partial<Record<WeaponId, Gun>> = {
  pistol: { range: 36, near: 7, far: 16, every: 0.8, burst: 1, rest: 0, damage: 11 },
  shotgun: { range: 15, near: 3, far: 8, every: 1.5, burst: 1, rest: 0, damage: 32 },
  rifle: { range: 50, near: 10, far: 24, every: 0.28, burst: 4, rest: 1.1, damage: 11 },
};
const STICKS: Partial<Record<WeaponId, { every: number; damage: number }>> = { bat: { every: 1.15, damage: 20 }, lathi: { every: 0.95, damage: 16 } };
/** The best first, for the ones who choose well. */
const BEST: readonly WeaponId[] = ['rifle', 'shotgun', 'pistol', 'lathi', 'bat'];

const RUN = 6.6;
const LOSE_S = 4;
/** Nowhere in this long: he comes back somewhere else, if nobody is looking. */
const LOST_S = 7;
/** A friend's phone shows somebody it knocked out lying down at once, for this long at most. */
const GUESS_S = 1.6;

/** Somebody a bot may fight: a player as this phone sees them. */
export interface Rival {
  id: string;
  x: number;
  y: number;
  z: number;
  speed: number;
  crouched: boolean;
  rolling: boolean;
  driving: boolean;
}

export interface Bot {
  readonly n: number;
  readonly id: string;
  readonly name: string;
  readonly fig: OnFootPlayer;
  hp: number;
  /** seconds on the ground, -1 while standing */
  downT: number;
  /** seconds nobody can hurt him (just back) */
  safeT: number;
  weapon: WeaponId;
  ammo: number;
  cd: number;
  shots: number;
  thinkT: number;
  target: string;
  sees: boolean;
  /** seconds he has been seeing his target, or (below 0) has not */
  seenT: number;
  known: { x: number; y: number; z: number } | null;
  /** who hurt him last: he turns on them */
  angry: string;
  since: number;
  side: number;
  sideT: number;
  roundT: number;
  stuckT: number;
  path: Pt[];
  pathT: number;
  mark: { x: number; z: number; t: number };
  dodge: boolean;
  /** fired or swung since the last message (friends get a few a second, a shot is shorter) */
  fired: boolean;
  swung: boolean;
  // on a friend's phone
  readonly track: Track;
  acts: number;
  sent: number;
  guessT: number;
  firing: boolean;
}

export interface BotEvent {
  k: 'shot' | 'swing';
  bot: Bot;
  to: string;
  at: { x: number; y: number; z: number };
  hit: boolean;
  damage: number;
  weapon: WeaponId;
}

export interface BotView {
  level: Level;
  /** real players who can be fought now */
  rivals: readonly Rival[];
  /** weapons they may use besides the bat, and how much ammo they get for each */
  weapons: readonly WeaponId[];
  ammoTimes: number;
  enemies: (a: string, b: string) => boolean;
  teams: boolean;
  /** seconds on the ground, and safe after it */
  comebackS: number;
  safeS: number;
  comeback: (id: string) => { x: number; z: number; heading: number };
  /** vehicles to go round */
  cars: readonly Bumper[];
  visible: (x: number, z: number) => boolean;
}

export class Bots {
  readonly list: Bot[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly world: CollisionWorld,
    private readonly graph: RoadGraph,
    /** their own row of random numbers: the city's must not change because of them */
    private readonly random: () => number,
  ) {}

  /** Put them down, holding still until the first `update`. */
  start(who: readonly { id: string; name: string; look: number }[], at: (id: string) => { x: number; z: number; heading: number }): void {
    this.clear();
    who.forEach((w, n) => {
      const p = at(w.id), fig = new OnFootPlayer(p.x, p.z, p.heading, STREET[w.look % STREET.length]);
      fig.y = this.world.heightAt(p.x, p.z);
      fig.setWeapon('bat');
      fig.sync();
      this.scene.add(fig.figure);
      this.list.push({
        n, id: w.id, name: w.name, fig, hp: MAX_HP, downT: -1, safeT: 0, weapon: 'bat', ammo: 0, cd: 0.6 + this.random() * 0.8, shots: 0, thinkT: this.random() * 0.3,
        target: '', sees: false, seenT: 0, known: null, angry: '', since: 99, side: this.random() < 0.5 ? 1 : -1, sideT: 0, roundT: 0, stuckT: 0, path: [], pathT: 0,
        mark: { x: p.x, z: p.z, t: 0 }, dodge: false, fired: false, swung: false, track: new Track(), acts: 0, sent: 0, guessT: 0, firing: false,
      });
    });
  }

  clear(): void {
    for (const b of this.list) this.scene.remove(b.fig.figure);
    this.list.length = 0;
  }

  /** On the ground, or about to be (a friend's phone, waiting for the host to say so). */
  static down(b: Bot): boolean {
    return b.downT >= 0 || b.guessT > 0;
  }

  /** Everyone takes a weapon for this life. */
  arm(b: Bot, v: BotView): void {
    const can = BEST.filter((w) => w === 'bat' || v.weapons.includes(w));
    const well = v.level === 'brutal' ? 0.75 : v.level === 'high' ? 0.4 : 0;
    b.weapon = this.random() < well ? can[0] : can[Math.floor(this.random() * can.length)];
    b.ammo = (WEAPONS[b.weapon].ammo ?? 0) * v.ammoTimes;
    b.shots = 0;
    b.fig.setWeapon(b.weapon);
  }

  /** Standing about: before Go, and cheering when it is over. */
  idle(dt: number, cheer = false): void {
    for (const b of this.list) {
      if (cheer && b.downT >= 0) {
        b.downT = -1;
        b.fig.setDown(false);
      }
      if (cheer && !b.fig.acts().emote) b.fig.startEmote('dance');
      b.fig.update(dt, STILL, this.world);
    }
  }

  // --- the phone that runs them --------------------------------------------------------------

  update(dt: number, v: BotView): BotEvent[] {
    const out: BotEvent[] = [], skill = SKILLS[v.level];
    const all: Rival[] = [...v.rivals];
    for (const b of this.list) if (b.downT < 0 && b.safeT <= 0) all.push({ id: b.id, x: b.fig.x, y: b.fig.y, z: b.fig.z, speed: b.fig.speed, crouched: b.fig.crouched, rolling: b.fig.rolling || b.fig.tumbling, driving: false });
    for (const b of this.list) {
      const f = b.fig;
      if (b.downT >= 0) {
        b.downT += dt;
        f.update(dt, STILL, this.world);
        if (b.downT >= v.comebackS) this.back(b, v);
        continue;
      }
      b.safeT = Math.max(0, b.safeT - dt);
      b.cd = Math.max(0, b.cd - dt);
      b.since += dt;
      if (b.since > REGEN_AFTER) b.hp = Math.min(MAX_HP, b.hp + REGEN_PER_S * dt);
      if (f.tumbling) {
        f.update(dt, STILL, this.world);
        continue;
      }
      b.thinkT -= dt;
      if (b.thinkT <= 0) {
        b.thinkT = skill.think * (0.8 + this.random() * 0.4);
        this.think(b, all, v, skill);
      }
      const t = all.find((r) => r.id === b.target) ?? null;
      b.seenT = t && b.sees ? Math.max(0, b.seenT) + dt : Math.min(0, b.seenT) - dt;
      if (t && b.sees) b.known = { x: t.x, y: t.y, z: t.z };
      this.act(b, t, dt, v, skill, out);
    }
    this.apart(dt);
    for (const b of this.list) if (b.downT < 0) this.offCars(b, v.cars);
    return out;
  }

  /** Whom to go for: near, in sight, whoever hurt him, and not where everybody already is. */
  private think(b: Bot, all: readonly Rival[], v: BotView, skill: Skill): void {
    const f = b.fig;
    const near = all.filter((r) => v.enemies(b.id, r.id)).map((r) => ({ r, d: Math.hypot(r.x - f.x, r.z - f.z) })).sort((p, q) => p.d - q.d).slice(0, 5);
    const crowd = v.teams && v.level === 'brutal' ? TOGETHER : skill.crowd;
    let best: Rival | null = null, bs = Infinity, sees = false;
    for (const { r, d } of near) {
      const see = this.canSee(f, r, d, skill.sight);
      const others = this.list.reduce((n, o) => n + (o !== b && o.downT < 0 && o.target === r.id ? 1 : 0), 0);
      const score = d * (see ? 1 : 1.8) + (see ? 0 : 14) + others * crowd - (r.id === b.target ? 6 : 0) - (r.id === b.angry ? 14 : 0);
      if (score < bs) {
        bs = score;
        best = r;
        sees = see;
      }
    }
    if (!best) {
      b.target = '';
      b.sees = false;
      return;
    }
    if (best.id !== b.target) {
      b.target = best.id;
      b.seenT = 0;
      b.path = [];
      b.pathT = 0;
    }
    b.sees = sees;
    // Out of sight he still has a good idea where the fight is.
    if (!sees && (!b.known || b.seenT < -LOSE_S)) b.known = { x: best.x, y: best.y, z: best.z };
  }

  private canSee(f: OnFootPlayer, r: Rival, d: number, sight: number): boolean {
    if (d > sight || (r.crouched && d > sight * 0.5) || Math.abs(r.y - f.y) > 7) return false;
    const n = Math.max(2, Math.ceil(d / 1.6));
    for (let k = 1; k < n; k++) if (this.world.collide(f.x + ((r.x - f.x) * k) / n, f.z + ((r.z - f.z) * k) / n, 0.2, f.y + 1.3 + ((r.y - f.y) * k) / n).hit) return false;
    return true;
  }

  private act(b: Bot, t: Rival | null, dt: number, v: BotView, skill: Skill, out: BotEvent[]): void {
    const f = b.fig, at = t && b.sees ? t : b.known;
    if (!at) {
      f.update(dt, STILL, this.world);
      return;
    }
    const d = Math.hypot(at.x - f.x, at.z - f.z), gun = GUNS[b.weapon];
    if (b.dodge || f.rolling) {
      if (b.dodge) f.a = Math.atan2(at.x - f.x, at.z - f.z) + b.side * 1.4;
      f.update(dt, FAST, this.world, { jump: false, crouch: b.dodge });
      b.dodge = false;
      return;
    }
    if (!t || !b.sees) this.travel(b, dt, at, d, v);
    else if (!gun) {
      if (d > 1.7) this.run(b, dt, at, d);
      else this.face(b, dt, at);
    } else this.footwork(b, dt, at, d, gun, skill);
    if (!t || !b.sees || b.seenT < skill.react || b.cd > 0) return;
    if (gun) {
      if (d > gun.range) return;
      f.a = Math.atan2(t.x - f.x, t.z - f.z);
      f.fired();
      f.sync();
      b.fired = true;
      b.safeT = 0;
      b.shots++;
      const rest = b.shots % gun.burst === 0;
      b.cd = (gun.every + (rest ? gun.rest : 0)) * skill.pace * (0.85 + this.random() * 0.3);
      const chance = t.rolling ? 0 : skill.aim * (1 - (0.55 * d) / gun.range) * (t.crouched ? 0.7 : 1) * (t.speed > 7 ? 0.75 : 1) * (t.driving ? 0.8 : 1);
      const far = b.weapon === 'shotgun' ? Math.max(0.35, 1 - Math.max(0, d - 4) / 14) : 1;
      out.push({ k: 'shot', bot: b, to: t.id, at: { x: t.x, y: t.y + 1.1, z: t.z }, hit: this.random() < chance, damage: gun.damage * far, weapon: b.weapon });
      if (--b.ammo <= 0) {
        b.weapon = 'bat';
        f.setWeapon('bat');
      }
      return;
    }
    if (d > 2.2 + (t.driving ? 1 : 0) || Math.abs(t.y - f.y) > 1.5) return;
    const stick = STICKS[b.weapon] ?? STICKS.bat!;
    f.a = Math.atan2(t.x - f.x, t.z - f.z);
    f.swing();
    b.swung = true;
    b.safeT = 0;
    b.cd = stick.every * skill.pace * (0.85 + this.random() * 0.3);
    out.push({ k: 'swing', bot: b, to: t.id, at: { x: t.x, y: t.y + 1.1, z: t.z }, hit: !t.rolling && this.random() < 0.45 + skill.aim * 0.7, damage: stick.damage, weapon: b.weapon });
  }

  private face(b: Bot, dt: number, at: { x: number; z: number }): void {
    const f = b.fig;
    if (Math.hypot(at.x - f.x, at.z - f.z) > 0.2) f.a = Math.atan2(at.x - f.x, at.z - f.z);
    f.update(dt, STILL, this.world);
    b.stuckT = b.roundT = 0;
  }

  /** With a gun: closer, further away, or to the side, always looking at them. */
  private footwork(b: Bot, dt: number, at: { x: number; z: number }, d: number, gun: Gun, skill: Skill): void {
    const f = b.fig;
    if (d > gun.far) return this.run(b, dt, at, d);
    b.sideT -= dt;
    if (b.sideT <= 0) {
      b.sideT = 0.7 + this.random() * 1.1;
      b.side = this.random() < skill.strafe ? (this.random() < 0.5 ? 1 : -1) : 0;
    }
    const to = Math.atan2(at.x - f.x, at.z - f.z);
    if (d >= gun.near && !b.side) return this.face(b, dt, at);
    // Steps back or sideways: moved with his body turned, then shown looking at them.
    f.a = d < gun.near ? to + Math.PI - b.side * 0.7 : to + b.side * 1.5;
    f.update(dt, { thr: 0.55, steer: 0, hand: true }, this.world);
    f.a = to;
    f.sync();
  }

  /** Nobody in sight: along the roads towards where they are, straight when it is close. */
  private travel(b: Bot, dt: number, at: { x: number; z: number }, d: number, v: BotView): void {
    const f = b.fig;
    b.pathT -= dt;
    if (d > 18 && b.pathT <= 0) {
      b.pathT = 3 + this.random() * 1.5;
      const a = this.graph.nearest(f.x, f.z, 60), z = this.graph.nearest(at.x, at.z, 60);
      b.path = (a && z ? this.graph.path(a, z, 900) : null)?.slice() ?? [];
    }
    while (b.path.length && Math.hypot(b.path[0][0] - f.x, b.path[0][1] - f.z) < 5) b.path.shift();
    const next = d > 18 && b.path.length ? { x: b.path[0][0], z: b.path[0][1] } : at;
    const left = Math.hypot(next.x - f.x, next.z - f.z);
    if (left > 1.5) this.run(b, dt, next, left);
    else {
      this.face(b, dt, at);
      b.known = null;
    }
    // Shut in somewhere: he comes back into the place while nobody is looking.
    b.mark.t += dt;
    if (Math.hypot(f.x - b.mark.x, f.z - b.mark.z) > 6) b.mark = { x: f.x, z: f.z, t: 0 };
    else if (b.mark.t > LOST_S && !v.visible(f.x, f.z)) this.put(b, v);
  }

  /** Straight at them; against a wall he goes round it for a moment. */
  private run(b: Bot, dt: number, at: { x: number; z: number }, d: number): void {
    const f = b.fig, x = f.x, z = f.z;
    b.roundT -= dt;
    f.a = Math.atan2(at.x - x, at.z - z) + (b.roundT > 0 ? (b.side || 1) * 1.25 : 0);
    f.update(dt, { thr: RUN / 9, steer: 0, hand: true }, this.world);
    if (b.roundT > 0) return;
    b.stuckT = d > 2 && Math.hypot(f.x - x, f.z - z) < RUN * dt * 0.45 ? b.stuckT + dt : 0;
    if (b.stuckT < 0.3) return;
    b.stuckT = 0;
    b.side = -(b.side || 1);
    b.roundT = 0.7 + this.random() * 0.7;
  }

  /** They do not stand in each other. */
  private apart(dt: number): void {
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) {
      const p = this.list[i], q = this.list[j];
      if (p.downT >= 0 || q.downT >= 0 || p.fig.tumbling || q.fig.tumbling) continue;
      const dx = q.fig.x - p.fig.x, dz = q.fig.z - p.fig.z, d = Math.hypot(dx, dz);
      if (d >= 1) continue;
      const k = ((1 - d) * Math.min(1, dt * 5)) / 2, nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
      this.shift(p, -nx * k, -nz * k);
      this.shift(q, nx * k, nz * k);
    }
  }

  private shift(b: Bot, dx: number, dz: number): void {
    const f = b.fig, r = this.world.collide(f.x + dx, f.z + dz, 0.5, f.y + 0.3);
    f.x = r.x;
    f.z = r.z;
    f.sync();
  }

  /** Nor in vehicles. */
  private offCars(b: Bot, cars: readonly Bumper[]): void {
    const f = b.fig;
    for (const c of cars) {
      if (Math.abs(c.x - f.x) > 7 || Math.abs(c.z - f.z) > 7) continue;
      const h = hullDistance(c, f.x, f.z);
      if (h.d >= 0.6 || Math.abs(((c as { y?: number }).y ?? f.y) - f.y) > 2.5) continue;
      const dx = f.x - h.cx, dz = f.z - h.cz, l = Math.hypot(dx, dz) || 1;
      this.shift(b, (dx / l) * (0.6 - h.d), (dz / l) * (0.6 - h.d));
      if (b.roundT <= 0) b.stuckT += 0.02;
    }
  }

  private put(b: Bot, v: BotView): void {
    const p = v.comeback(b.id), f = b.fig;
    f.x = p.x;
    f.z = p.z;
    f.a = p.heading;
    f.y = this.world.heightAt(p.x, p.z);
    f.sync();
    b.path = [];
    b.pathT = 0;
    b.known = null;
    b.mark = { x: p.x, z: p.z, t: 0 };
  }

  private back(b: Bot, v: BotView): void {
    b.hp = MAX_HP;
    b.downT = -1;
    b.safeT = v.safeS;
    b.since = 99;
    b.target = b.angry = '';
    b.sees = false;
    b.seenT = 0;
    b.cd = 0.5 + this.random() * 0.6;
    b.fig.setDown(false);
    this.put(b, v);
    this.arm(b, v);
  }

  /** Somebody hit him: true when this put him down. Only on the phone that runs him. */
  hit(n: number, damage: number, from: { x: number; z: number } | null, force: number, by: string, level: Level): boolean {
    const b = this.list[n];
    if (!b || b.downT >= 0 || b.safeT > 0 || b.fig.rolling || damage <= 0) return false;
    const f = b.fig;
    b.hp -= damage;
    b.since = 0;
    b.angry = by;
    const down = b.hp <= 0;
    if (down || force >= 5) f.knock(from ? f.x - from.x : -Math.sin(f.a), from ? f.z - from.z : -Math.cos(f.a), Math.max(force, 5));
    else if (this.random() < SKILLS[level].dodge) {
      b.dodge = true;
      b.side = this.random() < 0.5 ? 1 : -1;
    }
    if (down) {
      b.downT = 0;
      f.setDown(true);
    }
    return down;
  }

  // --- friends' phones -----------------------------------------------------------------------

  /** What friends need to draw them, for the next message. */
  rows(): BotRow[] {
    return this.list.map((b) => {
      const f = b.fig, a = f.acts();
      const acts = encodeActs({ ...a, down: b.downT >= 0 || a.down, fire: b.fired || a.fire, swing: b.swung || a.swing });
      b.fired = b.swung = false;
      return { n: b.n, x: f.x, z: f.z, y: f.y, a: f.a, v: b.downT >= 0 || f.tumbling ? 0 : Math.abs(f.speed), hp: Math.max(0, b.hp), out: b.downT >= 0, acts };
    });
  }

  /** Rows from the phone that runs them, `t` by its clock. */
  follow(rows: readonly BotRow[], t: number): void {
    for (const r of rows) {
      const b = this.list[r.n];
      if (!b) continue;
      b.track.push({ t, x: r.x, z: r.z, y: r.y, h: r.a, v: r.v });
      b.sent = Math.max(0, b.sent - Math.max(0, b.hp - r.hp));
      b.hp = r.hp;
      b.acts = r.acts;
      if (r.out) b.guessT = 0;
      else if (b.downT >= 0) b.sent = 0;
      b.downT = r.out ? Math.max(0, b.downT) : -1;
    }
  }

  /** Draw them a little in the past, like friends; returns who just fired. */
  watch(dt: number, senderNow: number | null, delayMs: number): Bot[] {
    const shots: Bot[] = [];
    for (const b of this.list) {
      const s = senderNow === null ? null : b.track.sample(senderNow - delayMs), f = b.fig;
      b.guessT = Math.max(0, b.guessT - dt);
      if (b.guessT <= 0 && b.sent >= MAX_HP) b.sent = 0;
      if (!s) {
        f.animate(dt, 0);
        continue;
      }
      f.x = s.x;
      f.z = s.z;
      f.y = s.y;
      f.a = s.h;
      const a = decodeActs(b.acts), down = a.down || b.guessT > 0;
      f.setActs({ ...a, down });
      f.animate(dt, down ? 0 : s.v);
      f.sync();
      if (a.fire && !b.firing) shots.push(b);
      b.firing = a.fire;
    }
    return shots;
  }

  /** We hit one that another phone runs: he falls here at once if that should be enough. */
  guess(n: number, damage: number): void {
    const b = this.list[n];
    if (!b || Bots.down(b)) return;
    b.sent += damage;
    if (b.sent >= b.hp) {
      b.guessT = GUESS_S;
      b.sent = 0;
    }
  }

  /** The phone that ran them is gone: we carry on from where we see them. */
  adopt(): void {
    for (const b of this.list) {
      b.track.clear();
      b.sent = b.guessT = 0;
      b.weapon = decodeActs(b.acts).weapon;
      b.ammo = WEAPONS[b.weapon].ammo ?? 0;
      b.fig.setDown(b.downT >= 0);
      b.known = null;
      b.target = '';
    }
  }
}

const STILL = { thr: 0, steer: 0, hand: false } as const;
const FAST = { thr: 1, steer: 0, hand: true } as const;
