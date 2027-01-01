import type { Game } from '../game';
import { parseFreeRoam } from '../modes/freeRoam';
import { parseEvents } from '../events/events';
import type { RoundController } from '../modes/round';
import type { Room } from './room';
import type { LeftVehicles } from './leftVehicles';
import { parseMySave, parseRoomSave, type MySave, type RoomSave } from './memory';
import { packWorld, parseWorld } from './worldWire';

// Rooms on Cloudflare: this phone has the room remember its player, and the host's phone the
// round, the events and broken things; whoever drops or reloads carries on from there
// (ARCHITECTURE: What the room remembers). The live game never waits for any of this.

const SAVE_MS = 3000;
/** News about the round or an event is remembered sooner. */
const NEWS_MS = 400;

const r2 = (n: number): number => Math.round(n * 100) / 100;

export class ComeBack {
  private mineAt = -Infinity;
  private mine = '';
  private roomAt = -Infinity;
  private news = '';
  private line: unknown = null;

  constructor(
    private readonly room: Room,
    private readonly game: Game,
    private readonly rounds: RoundController,
    private readonly left: LeftVehicles,
  ) {
    room.onAway = () => this.save(performance.now(), true);
  }

  // --- remembering --------------------------------------------------------------------------

  /** Per frame. */
  save(now: number, all = false): void {
    const cloud = this.room.cloud;
    if (!cloud || cloud.state !== 'joined') return;
    if (cloud !== this.line) {
      this.line = cloud; // connected again: the room may have forgotten us
      this.mine = '';
    }
    if (all || now - this.mineAt >= SAVE_MS) {
      this.mineAt = now;
      const save = this.mySave(), text = JSON.stringify(save);
      if (text !== this.mine) cloud.remember('me', save);
      this.mine = text;
    }
    if (this.room.hostId !== this.room.myId) return;
    const s = this.rounds.state, news = `${s.round}|${s.rev}|${s.phase}|${this.game.events.sig}|${this.game.freeRound.roundId}`;
    if (all || now - this.roomAt >= (news === this.news ? SAVE_MS : NEWS_MS)) {
      this.roomAt = now;
      this.news = news;
      cloud.remember('room', this.roomSave());
    }
  }

  private mySave(): MySave {
    const g = this.game, at = g.netState(), c = g.combat, fr = g.freeRound, m = fr.me, gang = c.gang, own = c.own;
    const wire = gang?.wire() ?? null;
    return {
      slot: this.room.self.slot,
      x: r2(at.x), y: r2(at.y), z: r2(at.z), h: r2(at.h),
      money: g.econ.wallet.own,
      hp: c.down ? 100 : Math.round(c.health.hp),
      stars: g.life.cops.heat,
      inv: { have: [...own.have], ammo: { ...own.ammo }, current: own.current },
      points: g.chaos.total,
      round: fr.roundId,
      stats: [m.score, m.kos, m.deaths, m.streak, m.crash, Math.round(m.chase)],
      left: this.left.toRemember(),
      seat: g.car ? this.left.nameOf(g.car) : '',
      made: this.left.made,
      gang: wire && { ...packWorld({ gang: wire }) },
      beaten: gang ? Math.round(gang.beatenFor) : -1,
    };
  }

  private roomSave(): RoomSave {
    return { round: this.rounds.snapshot(), free: this.game.freeRound.clock(), event: this.game.events.clock(), breaks: this.game.world.openBreaks().slice(0, 400) };
  }

  // --- carrying on --------------------------------------------------------------------------

  /** Once, when we have joined: what the room remembers. True if we are back as ourselves. */
  restore(): boolean {
    const mem = this.room.memory;
    if (!mem) return false;
    const g = this.game;
    const all = parseRoomSave(mem.room?.v), ago = mem.room?.ago ?? 0;
    if (all) {
      const frh = parseFreeRoam({ frh: all.free }).frh, ev = parseEvents({ ev: all.event }).ev;
      if (frh) g.freeRound.carryOn(frh, ago);
      if (ev) g.events.carryOn(ev, ago);
      this.rounds.restore(all.round, ago);
      for (const [id, ms] of all.breaks) if (ms > ago) g.world.breakPieces([id], ms - ago);
    }
    for (const [id, save] of Object.entries(mem.gone)) {
      const s = parseMySave(save.v);
      if (s && id !== this.room.myId) this.left.restore(id, s.left);
    }
    const me = parseMySave(mem.me?.v);
    if (!me) return false;
    this.left.restore(this.room.myId, me.left, me.made);
    this.comeBack(me, (mem.me?.ago ?? 0) / 1000);
    return true;
  }

  private comeBack(me: MySave, agoS: number): void {
    const g = this.game, s = this.rounds.state;
    g.econ.wallet.money = me.money;
    g.econ.wallet.onChange(me.money, 0);
    Object.assign(g.combat.inv, me.inv);
    g.combat.select(me.inv.current);
    g.combat.health.hp = me.hp;
    g.chaos.total = me.points;
    if (me.round === g.freeRound.roundId) g.freeRound.carryOnMine(me.stats);
    const gang = me.gang ? (parseWorld(me.gang).gang ?? null) : null;
    g.combat.gang?.carryOn(gang, me.beaten < 0 ? -1 : me.beaten + agoS);
    g.player.y = me.y; // on the same level of a bridge
    if (this.rounds.inRound && s.phase === 'countdown') return; // at the start already
    if (this.rounds.inRound && s.phase === 'playing') {
      const mode = this.rounds.mode, type = mode.vehicle?.(s);
      if (mode.onFoot) g.toFoot(me.x, me.z, me.h);
      else if (type) g.driveRoundCar(type, me.slot, me.x, me.z, me.h);
      else g.driveCar(me.slot, me.x, me.z, me.h);
      g.startRound(s.mode);
      return;
    }
    const v = me.seat ? this.left.named(me.seat) : null;
    if (v && !v.blown) g.sitAgain(v, me.x, me.z, me.h);
    else g.placeAt(me.x, me.z, me.h);
    if (me.stars > 0) g.life.cops.add(me.stars, g.car ?? g.player);
  }
}
