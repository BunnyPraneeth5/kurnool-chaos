import type { Game } from '../game';
import { HEARTBEAT_MS, sendHz, type NetState } from './interp';
import type { Room } from './room';
import type { SharedWorld } from './sharedWorld';
import type { LeftVehicles } from './leftVehicles';
import { packWorld } from './worldWire';
import { dentMask } from '../vehicles/models';

// Sends our state (ARCHITECTURE: Multiplayer): at the adaptive rate while moving,
// a heartbeat every 2 s while standing still, nothing when alone in the room.

const MOVE_EPS = 0.05; // m
const TURN_EPS = 0.01; // rad
const SPEED_EPS = 0.1; // m/s

type Body = ReturnType<Game['netState']> & { m?: number; fr?: string; ev?: string; vm?: number };

function round(n: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export class NetSync {
  private last: Body | null = null;
  private lastAt = -Infinity;
  private idle = true;
  private force = true;
  /** The last message carried a world: the next one must too (or say it is empty). */
  private wasBusy = false;
  /** Messages sent, for checks in dev tools. */
  sent = 0;

  /** More that rides on our message (the bots of a fight we run): null while there is nothing. */
  extra: (() => Record<string, unknown>) | null = null;
  /** That message went out. */
  onSent: () => void = () => {};

  /** Bytes of the last message sent (task S.8: checked in dev tools). */
  lastBytes = 0;
  /** Bytes sent since the page opened. */
  bytes = 0;

  constructor(
    private readonly room: Room,
    private readonly game: Game,
    /** the shared world we run and report on (Phase S) */
    private readonly world: SharedWorld | null = null,
    /** vehicles left standing that we look after */
    private readonly left: LeftVehicles | null = null,
  ) {
    room.onNeedState = () => (this.force = true);
    // Background tabs get no animation frames; timers still run about once a second,
    // so friends keep seeing a standing figure instead of it timing out.
    window.setInterval(() => this.update(performance.now()), 1000);
  }

  update(nowMs: number): void {
    const hz = sendHz(this.room.players.length);
    if (hz === 0) {
      this.force = true; // whoever joins next gets our state at once
      this.game.combat.pendingHits.length = 0; // nobody to hit
      this.game.combat.pendingThrows.length = 0; // nobody to see them (a later friend must not get old throws)
      return;
    }
    const s: Body = this.game.netState();
    const leftNews = !!this.left?.due(nowMs);
    // Our vehicle's dents ride along (0 on foot); game.netState() need not fill them.
    if (s.vm === undefined) s.vm = s.mode !== 'foot' && s.mode !== 'ride' && this.game.car ? dentMask(this.game.car.mesh) : 0;
    // The shared world (Phase S): only while it has something in it; it moves, so it counts as a change.
    const busy = !!this.world && this.world.busy();
    const l = this.last;
    const changed =
      !l ||
      l.mode !== s.mode ||
      l.car !== s.car ||
      l.ride?.seat !== s.ride?.seat ||
      l.ride?.driver !== s.ride?.driver ||
      Math.hypot(s.x - l.x, s.z - l.z) > MOVE_EPS ||
      Math.abs(s.h - l.h) > TURN_EPS ||
      Math.abs(s.v - l.v) > SPEED_EPS ||
      l.a !== s.a ||
      l.vd !== s.vd ||
      (l.vm ?? 0) !== (s.vm ?? 0) ||
      (l.sn ?? 0) !== (s.sn ?? 0) ||
      (l.c ?? -1) !== (s.c ?? -1) ||
      leftNews ||
      busy ||
      this.wasBusy ||
      this.game.econ.busy ||
      l.m !== this.game.econ.wallet.own ||
      l.fr !== this.game.freeRound.sig ||
      this.game.freeRound.busy ||
      l.ev !== this.game.events.sig ||
      this.game.events.busy ||
      !!this.extra ||
      this.game.combat.pendingHits.length > 0;
    const since = nowMs - this.lastAt;
    let send = false;
    if (this.force) send = true;
    else if (changed) send = this.idle || since >= 1000 / hz; // starting to move goes out at once
    else send = since >= HEARTBEAT_MS;
    if (!send) return;

    const msg: NetState = {
      id: this.room.myId,
      t: Date.now(),
      x: round(s.x, 2),
      z: round(s.z, 2),
      y: round(s.y, 2),
      h: round(s.h, 3),
      v: round(s.v, 2),
      mode: s.mode,
      car: s.car,
    };
    if (s.ride) {
      msg.ride = s.ride.driver;
      msg.seat = s.ride.seat;
    }
    if (s.a !== undefined && s.a !== 0) msg.a = s.a;
    if (s.vd !== undefined && s.vd !== 100) msg.vd = s.vd;
    if (s.vm) msg.vm = s.vm;
    if (s.sn === 1) msg.sn = 1;
    if (s.c !== undefined) msg.c = s.c;
    const lv = this.left?.pack(nowMs, this.force) ?? null;
    // Hits on friends ride on this message: no extra messages (task M.11).
    const pending = this.game.combat.pendingHits;
    if (pending.length) msg.hits = pending.slice(0, 8).map((h) => [h.to, h.d, h.k]);
    // So does the shared world: what we run near friends, and what we did to theirs.
    if (this.force) this.world?.resend();
    const fields = this.world ? this.world.pack() : null;
    // Money, riders, robs and hand-overs (F.5).
    const econ = this.game.econ.pack();
    // The free roam round: score, knock-downs, the host's clock (F.8).
    const fround = this.game.freeRound.pack();
    // Random city events (F.10): the host's event, its payouts, our claims.
    const events = this.game.events.pack();
    const payload = { ...msg, ...econ, ...fround, ...events, ...this.extra?.(), ...(lv ? { lv } : {}), ...(fields ? packWorld(fields) : {}) };
    if (!this.room.send(payload)) {
      if (fields) this.world!.unpack(fields); // reconnecting: keep reports for the next try
      return;
    }
    this.lastBytes = JSON.stringify(payload).length;
    this.bytes += this.lastBytes;
    this.room.sentBytes = this.bytes;
    this.wasBusy = busy;
    if (lv) this.left!.sent(nowMs);
    if (pending.length) pending.splice(0, 8);
    this.sent++;
    this.onSent();
    this.force = false;
    this.idle = !changed;
    this.last = { ...s, m: econ.m, fr: this.game.freeRound.sig, ev: this.game.events.sig };
    this.lastAt = nowMs;
  }
}
