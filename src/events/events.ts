// Random city events (task F.10, docs/design/free-roam.md section 4). Every few minutes the
// host starts one event for the whole room: a weapon drop somewhere near the players, a race to the railway
// station, a most-wanted bounty on one player, a festival night, a gang convoy to stop, a
// rice lorry to take to the market, or cows on Bellary Road to drive through. Rules only (no Three.js): the host decides and keeps the
// state, players claim (first claim wins), the host pays out, and everything rides on the
// regular state messages (fields ev, evp, evc). Times on the wire are durations, never clocks.

import type { MapData } from '../map/types';

// New kinds go at the end: the wire sends the index.
export const EVENT_KINDS = ['drop', 'race', 'wanted', 'festival', 'convoy', 'rice', 'cows'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
const DROP_MIN_M = 300;
const DROP_MAX_M = 1200;

/** Weapon drop (Bunny, 2026-12-11): a random road spot 300 to 1200 m from a random player, never the same place twice in a row. */
export function dropNode(map: MapData, rand: () => number, players: Player[], not = -1): number {
  if (!players.length) return -1;
  const p = players[Math.floor(rand() * players.length)];
  const nodes = map.graph.nodes;
  const ok: number[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const d = Math.hypot(nodes[i][0] - p.x, nodes[i][1] - p.z);
    if (d >= DROP_MIN_M && d <= DROP_MAX_M && i !== not) ok.push(i);
  }
  return ok.length ? ok[Math.floor(rand() * ok.length)] : -1;
}

/** Kinds kept out of the random rotation for now (Bunny, 2026-12-11): no night sky yet for the festival. */
export const HELD_KINDS: readonly EventKind[] = ['festival'];

/** How long each event runs. */
export const EVENT_MS: Record<EventKind, number> = {
  drop: 150_000,
  race: 150_000,
  wanted: 150_000,
  festival: 120_000,
  convoy: 180_000,
  rice: 210_000,
  cows: 150_000,
};

/** What a win pays (convoy: per vehicle stopped). Festival pays everyone who saw it. */
export const EVENT_PAY = { drop: 100, race: 150, wanted: 200, survive: 150, festival: 100, convoy: 100, rice: 250, cows: 120 } as const;

export const FIRST_GAP_MS = 90_000;
export const GAP_MS: readonly [number, number] = [150_000, 270_000];
/** The result stays on screen this long before the next gap starts. */
export const SHOW_MS = 8000;
const CLAIM_KEEP_MS = 6000;
const PAY_KEEP_MS = 15_000;

/** Convoy vehicles stopped: bits 0-2. */
export const CONVOY_SIZE = 3;
/** Rice lorry: it has been stopped or taken (no longer drives on its own). */
export const TAKEN = 8;

/** Our id in solo play, where there is no room id. */
export const SOLO_ID = '@me';

/** Why a payout was made: an event kind, or a most-wanted who got away. */
export type PayWhy = EventKind | 'survive';
const WHY: readonly PayWhy[] = [...EVENT_KINDS, 'survive'];

export type ClaimWhat = 'got' | 'ko' | 'down' | 'stop' | 'hold' | 'free';
const WHAT: readonly ClaimWhat[] = ['got', 'ko', 'down', 'stop', 'hold', 'free'];

export interface LiveEvent {
  n: number;
  kind: EventKind;
  /** When it ends (or, once over, when the result goes away), by this screen's clock. */
  endsAt: number;
  seed: number;
  /** Road graph node where a convoy or the rice lorry starts (-1: none). */
  at: number;
  /** Most wanted: the player with the bounty. */
  who: string;
  /** Rice lorry: who drives it now. */
  holder: string;
  /** Convoy vehicles stopped (bits) and TAKEN for the lorry. */
  done: number;
  winner: string;
  over: boolean;
  /** Rice lorry: where it stands once stopped and nobody drives it. */
  lx: number;
  lz: number;
}

export interface Payout {
  n: number;
  seq: number;
  id: string;
  money: number;
  why: PayWhy;
}

export interface EventFields {
  /** host: [n, kind (-1 idle), msLeft, seed, at, who, holder, done, winner, over, lx, lz, msToNext] */
  ev?: [number, number, number, number, number, string, string, number, string, number, number, number, number];
  /** host: recent payouts [n, seq, id, money, why] */
  evp?: [number, number, string, number, number][];
  /** anyone: claims [n, seq, what, idx, x, z] */
  evc?: [number, number, number, number, number, number][];
}

interface Claim {
  n: number;
  seq: number;
  what: ClaimWhat;
  idx: number;
  x: number;
  z: number;
  at: number;
}

export interface Player {
  id: string;
  x: number;
  z: number;
}

export function nextGap(rand: () => number): number {
  return GAP_MS[0] + rand() * (GAP_MS[1] - GAP_MS[0]);
}

export class EventDirector {
  live: LiveEvent | null = null;
  /** When the next event starts (host: decided here; others: from the host), 0 = not known. */
  nextAt = 0;
  /** Off in rooms where the host has switched events off (not used yet) and in tests. */
  enabled = true;

  myId = '';
  isHost: () => boolean = () => true;
  hostId: () => string = () => '';
  /** Everyone who can take part, with where they are (us included). */
  players: () => Player[] = () => [];
  /** Host: can this kind start now? -1 = no; for a convoy or the lorry, the road node it starts from. */
  pickStart: (kind: EventKind, rand: () => number, players: Player[]) => number = () => 0;
  rand: () => number = Math.random;

  onStart: (e: LiveEvent) => void = () => {};
  onOver: (e: LiveEvent) => void = () => {};
  /** Money for us. */
  onPaid: (p: Payout) => void = () => {};
  /** The host's state changed something (holder, stopped vehicles). */
  onChange: (e: LiveEvent) => void = () => {};

  private n = 0;
  private last: EventKind | null = null;
  private payouts: (Payout & { at: number })[] = [];
  private paySeq = 0;
  private claims: Claim[] = [];
  private claimSeq = 0;
  private readonly seenPay = new Set<string>();
  private readonly seenClaim = new Set<string>();

  get self(): string {
    return this.myId || SOLO_ID;
  }

  /** The event on our screen that is still running (not over). */
  get running(): LiveEvent | null {
    return this.live && !this.live.over ? this.live : null;
  }

  left(now = Date.now()): number {
    return this.live ? Math.max(0, this.live.endsAt - now) : 0;
  }

  /** Time since the event started. */
  elapsed(now = Date.now()): number {
    const e = this.live;
    return e && !e.over ? Math.max(0, EVENT_MS[e.kind] - (e.endsAt - now)) : 0;
  }

  isWanted(id: string): boolean {
    const e = this.running;
    return !!e && e.kind === 'wanted' && e.who === id;
  }

  update(now = Date.now()): void {
    this.claims = this.claims.filter((c) => now - c.at < CLAIM_KEEP_MS);
    this.payouts = this.payouts.filter((p) => now - p.at < PAY_KEEP_MS);
    if (!this.isHost()) return;
    const e = this.live;
    if (!e) {
      if (!this.nextAt) this.nextAt = now + FIRST_GAP_MS;
      else if (now >= this.nextAt && this.enabled) this.begin(now);
      return;
    }
    if (now < e.endsAt) return;
    if (!e.over) {
      // Time up. A most-wanted who is still standing gets away with it.
      if (e.kind === 'wanted' && !e.winner && this.players().some((p) => p.id === e.who)) {
        e.winner = e.who;
        this.payout(e.who, EVENT_PAY.survive, 'survive', now);
      }
      this.end(e, now);
    } else {
      this.live = null;
      this.nextAt = now + nextGap(this.rand);
    }
  }

  /** Host (tests and the cheat-free dev hook): start this kind now. */
  begin(now = Date.now(), want?: EventKind): boolean {
    if (!this.isHost()) return false;
    const players = this.players();
    if (!players.length) return false;
    const kinds = want ? [want] : EVENT_KINDS.filter((k) => k !== this.last && !HELD_KINDS.includes(k));
    // Shuffled, so a kind that cannot start here (no road for a convoy) lets another go.
    const order = [...kinds].sort(() => this.rand() - 0.5);
    for (const kind of order) {
      const at = this.pickStart(kind, this.rand, players);
      if (at < 0) continue;
      let who = '';
      if (kind === 'wanted') who = players[Math.floor(this.rand() * players.length)].id;
      this.n = Math.max(this.n, this.live?.n ?? 0) + 1;
      const e: LiveEvent = { n: this.n, kind, endsAt: now + EVENT_MS[kind], seed: Math.floor(this.rand() * 0x7fffffff), at, who, holder: '', done: 0, winner: '', over: false, lx: 0, lz: 0 };
      this.live = e;
      this.last = kind;
      this.nextAt = 0;
      this.onStart(e);
      return true;
    }
    this.nextAt = now + 30_000; // try again soon
    return false;
  }

  /** We did something that counts (reached the crate, stopped a vehicle). The host decides. */
  claim(what: ClaimWhat, idx = 0, x = 0, z = 0, now = Date.now()): void {
    const e = this.running;
    if (!e) return;
    if (this.isHost()) {
      this.handle(this.self, { n: e.n, seq: 0, what, idx, x, z, at: now }, now);
      return;
    }
    this.claims.push({ n: e.n, seq: ++this.claimSeq, what, idx, x, z, at: now });
  }

  /** We were knocked out (by a friend's id, the police, or nobody) or busted. */
  down(by: string | null): void {
    const e = this.running;
    if (!e || e.kind !== 'wanted' || e.who !== this.self) return;
    // A friend who knocks us out claims the bounty from their phone.
    if (by && this.players().some((p) => p.id === by && p.id !== this.self)) return;
    this.claim('down');
  }

  /** We knocked a friend out. */
  koed(victim: string): void {
    const e = this.running;
    if (e && e.kind === 'wanted' && e.who === victim) this.claim('ko');
  }

  // --- host ----------------------------------------------------------------------------------

  private handle(from: string, c: Claim, now: number): void {
    const e = this.live;
    if (!e || e.over || c.n !== e.n) return;
    let changed = false;
    switch (c.what) {
      case 'got':
        if (e.kind === 'drop' || e.kind === 'race' || e.kind === 'cows' || (e.kind === 'rice' && e.holder === from)) {
          e.winner = from;
          this.payout(from, EVENT_PAY[e.kind], e.kind, now);
          this.end(e, now);
        }
        return;
      case 'ko':
        if (e.kind === 'wanted' && from !== e.who) {
          e.winner = from;
          this.payout(from, EVENT_PAY.wanted, 'wanted', now);
          this.end(e, now);
        }
        return;
      case 'down':
        if (e.kind === 'wanted' && from === e.who) this.end(e, now);
        return;
      case 'stop':
        if (e.kind === 'convoy' && c.idx >= 0 && c.idx < CONVOY_SIZE && !(e.done & (1 << c.idx))) {
          e.done |= 1 << c.idx;
          this.payout(from, EVENT_PAY.convoy, 'convoy', now);
          if ((e.done & 7) === 7) {
            e.winner = from;
            this.end(e, now);
            return;
          }
          changed = true;
        } else if (e.kind === 'rice' && !(e.done & TAKEN)) {
          e.done |= TAKEN;
          e.lx = c.x;
          e.lz = c.z;
          changed = true;
        }
        break;
      case 'hold':
        if (e.kind === 'rice' && !e.holder) {
          e.done |= TAKEN;
          e.holder = from;
          changed = true;
        }
        break;
      case 'free':
        if (e.kind === 'rice' && e.holder === from) {
          e.holder = '';
          e.lx = c.x;
          e.lz = c.z;
          changed = true;
        }
        break;
    }
    if (changed) this.onChange(e);
  }

  private end(e: LiveEvent, now: number): void {
    e.over = true;
    e.endsAt = now + SHOW_MS;
    this.onOver(e);
  }

  private payout(id: string, money: number, why: PayWhy, now: number): void {
    const p = { n: this.live?.n ?? 0, seq: ++this.paySeq, id, money, why, at: now };
    this.payouts.push(p);
    if (id === this.self) this.take(this.self, p);
  }

  private take(from: string, p: Payout): void {
    const key = `${from}:${p.n}:${p.seq}`;
    if (this.seenPay.has(key)) return;
    this.seenPay.add(key);
    this.onPaid(p);
  }

  // --- rooms ---------------------------------------------------------------------------------

  pack(now = Date.now()): EventFields {
    const out: EventFields = {};
    if (this.isHost() && (this.live || this.nextAt)) {
      const e = this.live;
      const r1 = (n: number): number => Math.round(n * 10) / 10;
      out.ev = e
        ? [e.n, EVENT_KINDS.indexOf(e.kind), Math.round(this.left(now)), e.seed, e.at, e.who, e.holder, e.done, e.winner, e.over ? 1 : 0, r1(e.lx), r1(e.lz), 0]
        : [this.n, -1, 0, 0, -1, '', '', 0, '', 0, 0, 0, Math.round(Math.max(0, this.nextAt - now))];
      if (this.payouts.length) out.evp = this.payouts.slice(-6).map((p) => [p.n, p.seq, p.id, p.money, WHY.indexOf(p.why)]);
    }
    if (this.claims.length) out.evc = this.claims.slice(-3).map((c) => [c.n, c.seq, WHAT.indexOf(c.what), c.idx, Math.round(c.x * 10) / 10, Math.round(c.z * 10) / 10]);
    return out;
  }

  /** Changes worth a message now. */
  get sig(): string {
    const e = this.live;
    return e ? `${e.n}|${e.kind}|${e.over ? 1 : 0}|${e.holder}|${e.done}|${e.winner}|${this.paySeq}|${this.claimSeq}` : `-|${this.n}|${this.claimSeq}`;
  }

  /** Claims waiting for the host: send them now. */
  get busy(): boolean {
    return this.claims.length > 0;
  }

  receive(from: string, f: EventFields, now = Date.now()): void {
    if (f.evc && this.isHost()) {
      for (const [n, seq, what, idx, x, z] of f.evc) {
        const key = `${from}:${n}:${seq}`;
        if (this.seenClaim.has(key)) continue;
        this.seenClaim.add(key);
        this.handle(from, { n, seq, what: WHAT[what], idx, x, z, at: now }, now);
      }
    }
    if (from !== this.hostId() || this.isHost()) return;
    if (f.ev) this.follow(f.ev, now);
    if (f.evp) for (const [n, seq, id, money, why] of f.evp) if (id === this.self) this.take(from, { n, seq, id, money, why: WHY[why] });
  }

  /** The host's event state. */
  private follow(w: NonNullable<EventFields['ev']>, now: number): void {
    const [n, k, left, seed, at, who, holder, done, winner, over, lx, lz, toNext] = w;
    this.n = Math.max(this.n, n);
    const prev = this.live;
    if (k < 0) {
      if (prev && !prev.over) this.end(prev, now);
      this.live = null;
      this.nextAt = now + toNext;
      return;
    }
    const kind = EVENT_KINDS[k];
    if (!prev || prev.n !== n) {
      // A new event (or one already running when we joined).
      if (prev && !prev.over) this.end(prev, now);
      const e: LiveEvent = { n, kind, endsAt: now + left, seed, at, who, holder, done, winner, over: false, lx, lz };
      this.live = e;
      this.last = kind;
      this.nextAt = 0;
      if (over) {
        e.over = true;
        return;
      }
      this.onStart(e);
      return;
    }
    const changed = prev.holder !== holder || prev.done !== done || prev.lx !== lx || prev.lz !== lz;
    Object.assign(prev, { endsAt: now + left, holder, done, winner, lx, lz });
    if (over && !prev.over) {
      prev.over = true;
      this.onOver(prev);
    } else if (changed) this.onChange(prev);
  }
}

const fin = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi;
const str = (s: unknown): s is string => typeof s === 'string' && s.length <= 64;

/** The event fields of a state message, checked; anything malformed is dropped. */
export function parseEvents(o: Record<string, unknown>): EventFields {
  const out: EventFields = {};
  const ev = o.ev;
  if (
    Array.isArray(ev) && ev.length === 13 &&
    fin(ev[0], 0, 1e9) && Number.isInteger(ev[1]) && fin(ev[1], -1, EVENT_KINDS.length - 1) && fin(ev[2], 0, 3_600_000) &&
    fin(ev[3], 0, 0x7fffffff) && Number.isInteger(ev[4]) && fin(ev[4], -1, 1e7) && str(ev[5]) && str(ev[6]) && fin(ev[7], 0, 255) &&
    str(ev[8]) && fin(ev[9], 0, 1) && fin(ev[10], -1e5, 1e5) && fin(ev[11], -1e5, 1e5) && fin(ev[12], 0, 3_600_000)
  ) {
    out.ev = ev as NonNullable<EventFields['ev']>;
  }
  if (Array.isArray(o.evp)) {
    const list = o.evp.slice(0, 8).filter(
      (p): p is [number, number, string, number, number] =>
        Array.isArray(p) && fin(p[0], 0, 1e9) && fin(p[1], 0, 1e9) && str(p[2]) && fin(p[3], 0, 1000) && Number.isInteger(p[4]) && fin(p[4], 0, WHY.length - 1),
    );
    if (list.length) out.evp = list;
  }
  if (Array.isArray(o.evc)) {
    const list = o.evc.slice(0, 4).filter(
      (c): c is [number, number, number, number, number, number] =>
        Array.isArray(c) && fin(c[0], 0, 1e9) && fin(c[1], 0, 1e9) && Number.isInteger(c[2]) && fin(c[2], 0, WHAT.length - 1) && fin(c[3], 0, 8) && fin(c[4], -1e5, 1e5) && fin(c[5], -1e5, 1e5),
    );
    if (list.length) out.evc = list;
  }
  return out;
}
