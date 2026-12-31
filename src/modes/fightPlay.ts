import type * as THREE from 'three';
import type { Game } from '../game';
import { Bots, type Bot, type BotEvent, type Rival } from '../combat/bots';
import type { FriendBody, HitOut } from '../combat/combat';
import { knockForce } from '../combat/tumble';
import { WEAPONS, type WeaponId } from '../combat/weapons';
import { BOT_HIT_MAX, packBots, type BotFields, type BotHit } from '../net/botWire';
import { placeNameTag } from '../net/remotePlayers';
import { sound } from '../audio/sound';
import { makeRng } from '../util/rng';
import type { RoundController } from './round';
import { AMMO, COMEBACK_S, FIGHT_SAFE_S, TEAM_COLOURS, areEnemies, botId, botNumber, comebackSpot, fightData, fighterName, fightWeapons, isFight, startOf, type FightCity } from './fight';

// Brawl and Team Deathmatch in the game: puts the bots in the city, lends us the fight's weapons,
// says who knocked whom out, and carries hits between phones. The host's phone runs the bots and
// decides what hits them; everyone decides about themselves, as in free roam. If the host leaves,
// the next host's phone carries on with the bots from where it sees them.

const TAG_M = 70, HEAR_M = 55, SEE_M = 140;
/** A friend's hit on a bot is only believed from this near (a rifle's reach, and lag). */
const HIT_REACH_M = 130;
const BOT_DOT = '#ff8f6b';

/** What the fight needs to know about the room (or about playing alone). */
export interface FightNet {
  myId: string;
  isHost: () => boolean;
  hostId: () => string;
  nickOf: (id: string) => string;
  /** friends drawn here, standing or driving */
  friends: () => FriendBody[];
  /** where a friend is, for checking their hits */
  posOf: (id: string) => { x: number; z: number } | null;
  senderTime: (id: string, now: number) => number | null;
  delayMs: () => number;
}

export class FightPlay {
  readonly bots: Bots;
  private round = -1;
  private running = false;
  private armed = false;
  private hits: BotHit[] = [];
  private lastT = -Infinity;
  private score = 0;
  private readonly tags: { tag: HTMLDivElement; nick: HTMLSpanElement }[] = [];
  private readonly random = makeRng((Date.now() & 0x7fffffff) ^ 0x51ed);

  constructor(
    private readonly game: Game,
    scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly rounds: RoundController,
    private readonly city: FightCity,
    private readonly net: FightNet,
  ) {
    this.bots = new Bots(scene, game.world, game.life.graph, this.random);
    game.combat.hitBot = (id, damage, kind, from, force) => this.weHit(id, damage, kind, from, force);
  }

  /** A fight's bots are in the city now. */
  get on(): boolean {
    return this.round >= 0;
  }

  private get playing(): boolean {
    return this.on && this.rounds.state.phase === 'playing';
  }

  private spotFor(id: string): { x: number; z: number; heading: number } {
    const s = this.rounds.state, foes: { x: number; z: number }[] = [], all: { x: number; z: number }[] = [];
    const see = (o: string, p: { x: number; z: number }): void => {
      if (o === id) return;
      all.push(p);
      if (areEnemies(s, id, o)) foes.push(p);
    };
    if (this.rounds.inRound) see(this.net.myId, this.game.car ?? this.game.player);
    for (const f of this.net.friends()) see(f.id, f);
    for (const b of this.bots.list) if (!Bots.down(b)) see(b.id, b.fig);
    return comebackSpot(this.city.spots(fightData(s).area), foes, all, this.random);
  }

  // --- start and end -----------------------------------------------------------------------------

  private open(): void {
    const s = this.rounds.state, d = fightData(s), spots = this.city.spots(d.area);
    this.close();
    this.round = s.round;
    this.running = this.net.isHost();
    this.armed = false;
    this.score = s.scores[this.net.myId] ?? 0;
    this.lastT = -Infinity;
    this.bots.start(d.bots.map((b, i) => ({ id: botId(i), ...b })), (id) => startOf(s, id, spots));
    for (const b of this.bots.list) {
      const tag = document.createElement('div'), nick = document.createElement('span');
      tag.className = 'nametag';
      nick.className = 'nick';
      nick.textContent = b.name;
      nick.style.borderLeft = `2px solid ${this.colourOf(b.id) ?? BOT_DOT}`;
      tag.append(nick);
      tag.hidden = true;
      document.body.append(tag);
      this.tags.push({ tag, nick });
    }
  }

  private close(): void {
    this.leave();
    this.round = -1;
    this.running = false;
    this.hits = [];
    this.bots.clear();
    for (const t of this.tags) t.tag.remove();
    this.tags.length = 0;
  }

  private enter(): void {
    const g = this.game, d = fightData(this.rounds.state), mode = this.rounds.state.mode === 'tdm' ? 'tdm' : 'brawl';
    g.life.forget();
    g.econ.wallet.frozen = true;
    g.combat.beginFight({
      downS: COMEBACK_S[mode],
      safeS: FIGHT_SAFE_S,
      weapons: () => fightWeapons(d),
      comeback: () => this.spotFor(this.net.myId),
      out: (by) => {
        this.rounds.claim({ kind: 'ko', by });
        const who = by ? fighterName(this.rounds.state, by, this.net.nickOf) : '';
        g.toast(`${who ? `Poyav ra! ${who} knocked you out` : 'Poyav ra! Knocked out'}. Back in ${COMEBACK_S[mode]} s`, 'bad');
      },
    });
  }

  /** Our own weapons and money back. */
  private leave(): void {
    this.game.combat.endFight();
    this.game.econ.wallet.frozen = false;
  }

  // --- one frame, before the game's own ------------------------------------------------------------

  update(dt: number, now = performance.now()): void {
    const s = this.rounds.state, g = this.game;
    if (!isFight(s.mode) || s.phase === 'lobby') {
      if (this.on) this.close();
      return;
    }
    if (s.round !== this.round) this.open();
    const mine = this.rounds.inRound;
    if (mine && !g.combat.fight) this.enter();
    else if (!mine && g.combat.fight) this.leave();

    if (this.net.isHost()) {
      if (!this.running) {
        this.running = true;
        this.bots.adopt();
      }
      this.run(dt);
    } else {
      this.running = false;
      for (const b of this.bots.watch(dt, this.net.senderTime(this.net.hostId(), now), this.net.delayMs())) g.combat.friendShot(b.fig.x, b.fig.y, b.fig.z, b.fig.a);
    }
    if (this.playing && mine && g.car) {
      for (const b of this.bots.list) if (!Bots.down(b)) g.combat.runInto(b.fig, (n, from, force) => this.weHit(b.id, n, 'car', from, force));
    }
    this.news();
    this.drawTags();
  }

  private run(dt: number): void {
    const s = this.rounds.state, g = this.game, d = fightData(s);
    if (s.phase !== 'playing') {
      this.bots.idle(dt, s.phase === 'results');
      return;
    }
    const mode = s.mode === 'tdm' ? 'tdm' : 'brawl';
    const view = {
      level: d.level,
      rivals: this.rivals(),
      weapons: d.weapons,
      ammoTimes: AMMO[d.ammo].times,
      enemies: (a: string, b: string) => areEnemies(s, a, b),
      teams: mode === 'tdm',
      comebackS: COMEBACK_S[mode],
      safeS: FIGHT_SAFE_S,
      comeback: (id: string) => this.spotFor(id),
      cars: [...g.life.solid(), ...g.extraCars, ...g.vehicles.filter((v) => v.mesh.visible)],
      visible: (x: number, z: number) => g.life.traffic.visible?.(x, z) ?? true,
    };
    if (!this.armed) {
      this.armed = true;
      for (const b of this.bots.list) if (b.weapon === 'bat') this.bots.arm(b, view);
    }
    for (const e of this.bots.update(dt, view)) this.botDid(e);
  }

  /** The real players in the fight who can be hurt now. */
  private rivals(): Rival[] {
    const s = this.rounds.state, g = this.game, c = g.combat, out: Rival[] = [];
    if (this.rounds.inRound && !c.down && c.health.safe <= 0) {
      const at = g.car ?? g.ride ? g.netState() : g.player;
      out.push({ id: this.net.myId, x: at.x, y: at.y, z: at.z, speed: Math.abs(g.car?.speed ?? g.player.speed), crouched: !g.car && g.player.crouched, rolling: !g.car && (g.player.rolling || g.player.tumbling), driving: !!g.car || !!g.ride });
    }
    for (const f of this.net.friends()) {
      if (s.players.includes(f.id)) out.push({ id: f.id, x: f.x, y: f.y, z: f.z, speed: Math.abs(f.v ?? 0), crouched: !!f.crouched, rolling: !!f.rolling, driving: f.type !== 'foot' });
    }
    return out;
  }

  // --- hits ----------------------------------------------------------------------------------------

  /** Host: a bot attacked somebody. */
  private botDid(e: BotEvent): void {
    const g = this.game, f = e.bot.fig, me = this.net.myId, at = this.camera.position;
    const near = Math.hypot(f.x - at.x, f.z - at.z);
    if (near < HEAR_M) sound.thud(e.k === 'shot' ? 0.18 : 0.14);
    if (e.k === 'shot' && near < SEE_M) {
      const off = e.hit ? 0 : 2.2, fx = g.combat.effects, mx = f.x + Math.sin(f.a) * 0.6, mz = f.z + Math.cos(f.a) * 0.6;
      fx.flash(mx, f.y + 1.35, mz, 0.14);
      fx.tracer(mx, f.y + 1.35, mz, e.at.x + (Math.random() - 0.5) * off, e.at.y + (Math.random() - 0.5) * off * 0.4, e.at.z + (Math.random() - 0.5) * off, 0xffc98a);
    }
    if (!e.hit) return;
    const from = { x: f.x, z: f.z }, n = botNumber(e.to);
    if (n >= 0) {
      this.struck(n, e.damage, from, knockForce(WEAPONS[e.weapon].knock, 1, 1), e.bot.id);
      if (near < SEE_M) g.combat.effects.blood(e.at.x, e.at.y, e.at.z, e.at.y - 1.1, e.at.x - f.x, e.at.z - f.z);
    } else if (e.to === me) this.weAreHit(e.bot, e.damage, e.weapon);
    else {
      const same = this.hits.find((h) => h.to === e.to && h.n === e.bot.n && h.w === e.weapon);
      if (same) same.d = Math.min(BOT_HIT_MAX, same.d + e.damage);
      else this.hits.push({ to: e.to, d: Math.min(BOT_HIT_MAX, e.damage), w: e.weapon, n: e.bot.n });
    }
  }

  private weAreHit(b: Bot, damage: number, weapon: WeaponId): void {
    const c = this.game.combat;
    c.blame(b.id);
    // Not every swing throws us: with nine of them about we would never stand.
    c.hurt(damage, { x: b.fig.x, z: b.fig.z }, null, WEAPONS[weapon].kind === 'melee' && this.random() < 0.25 ? 6 : 0);
  }

  /** Host: somebody hit a bot. */
  private struck(n: number, damage: number, from: { x: number; z: number } | null, force: number, by: string): void {
    if (this.bots.hit(n, damage, from, force, by, fightData(this.rounds.state).level)) this.rounds.claim({ kind: 'bot', who: botId(n), by });
  }

  /** Our own hit on a bot (with anything, also our vehicle). */
  private weHit(id: string, damage: number, kind: WeaponId | 'blast' | 'car', from: { x: number; z: number }, force: number): boolean {
    const n = botNumber(id);
    if (n < 0) return false;
    if (!this.playing || damage <= 0 || !areEnemies(this.rounds.state, this.net.myId, id)) return true;
    if (this.net.isHost()) this.struck(n, damage, from, force, this.net.myId);
    else {
      this.bots.guess(n, damage);
      const out: HitOut[] = this.game.combat.pendingHits, same = out.find((h) => h.to === id && h.k === kind && h.d + damage <= 60);
      if (same) same.d = Math.round(same.d + damage);
      else out.push({ to: id, d: Math.round(Math.min(60, damage)), k: kind });
    }
    return true;
  }

  /** Host: a friend's message says they hit a bot. */
  friendHit(from: string, to: string, d: number, k: string): void {
    const n = botNumber(to), at = this.net.posOf(from), b = this.bots.list[n];
    if (!this.net.isHost() || !this.playing || !b || !at || !(d > 0) || !areEnemies(this.rounds.state, from, to)) return;
    if (Math.hypot(at.x - b.fig.x, at.z - b.fig.z) > HIT_REACH_M) return;
    const w = Object.hasOwn(WEAPONS, k) ? WEAPONS[k as WeaponId] : null, hurt = Math.min(60, d);
    this.struck(n, hurt, at, w ? knockForce(w.knock, Math.min(hurt, w.damage), w.damage) : 8, from);
  }

  /** The host's bots, from its message sent at `t` by its clock. */
  receive(from: string, f: BotFields, t: number): void {
    if (from !== this.net.hostId() || this.net.isHost() || !this.on || f.round !== this.round || t <= this.lastT) return;
    this.lastT = t;
    this.bots.follow(f.rows, t);
    if (!this.playing || !this.rounds.inRound) return;
    for (const h of f.hits) {
      const b = this.bots.list[h.n];
      if (h.to === this.net.myId && b && areEnemies(this.rounds.state, b.id, h.to)) this.weAreHit(b, h.d, h.w);
    }
  }

  /** Our message: the bots, if we run them. */
  get wire(): (() => Record<string, unknown>) | null {
    return this.on && this.running ? () => packBots({ round: this.round, rows: this.bots.rows(), hits: this.hits }) : null;
  }

  sent(): void {
    this.hits.length = 0;
  }

  // --- what we see ---------------------------------------------------------------------------------

  /** Bots as the people they stand in for: to aim at, and to bump into. */
  bodies(): FriendBody[] {
    if (!this.on) return [];
    return this.bots.list.filter((b) => !Bots.down(b)).map((b) => ({ id: b.id, x: b.fig.x, y: b.fig.y, z: b.fig.z, type: 'foot' as const, a: b.fig.a, v: b.fig.speed, crouched: b.fig.crouched, rolling: b.fig.rolling }));
  }

  /** The team's colour in Team Deathmatch, else null. */
  colourOf(id: string): string | null {
    const s = this.rounds.state;
    return this.on && s.mode === 'tdm' ? (TEAM_COLOURS[s.roles[id]] ?? null) : null;
  }

  dots(): { x: number; z: number; colour: string }[] {
    return this.on ? this.bots.list.filter((b) => !Bots.down(b)).map((b) => ({ x: b.fig.x, z: b.fig.z, colour: this.colourOf(b.id) ?? BOT_DOT })) : [];
  }

  /** Our own knock-outs, as they are counted. */
  private news(): void {
    const s = this.rounds.state, now = s.scores[this.net.myId] ?? 0;
    if (now > this.score && this.playing) {
      const last = fightData(s).last;
      this.game.toast(last?.by === this.net.myId ? `Kottav ra! ${fighterName(s, last.who, this.net.nickOf)} is out` : `Kottav ra! ${now} knock-outs`);
      sound.cue('star');
    }
    this.score = now;
  }

  private drawTags(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.bots.list.forEach((b, i) => {
      const { tag, nick } = this.tags[i];
      if (Bots.down(b)) tag.hidden = true;
      else placeNameTag(tag, nick, this.camera, { x: b.fig.x, y: b.fig.y + 2.5, z: b.fig.z }, w, h, TAG_M);
    });
  }
}
