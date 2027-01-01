import { VEHICLE_TYPES, type VehicleType } from '../vehicles/params';
import type { EconomyFields } from '../economy/economy';
import { GIVE_MAX } from '../economy/shop';
import { parseFreeRoam, type FreeRoamFields } from '../modes/freeRoam';
import { parseEvents, type EventFields } from '../events/events';
import { parseWorld, type WorldFields } from './worldWire';
import { parseBots, type BotFields } from './botWire';

// Send rate and interpolation of remote players (ARCHITECTURE: Multiplayer).
//
// Message budget: on the Supabase free plan one broadcast costs 1 message plus 1 per
// player who receives it, so N players all moving at f Hz use f * N^2 messages per
// second. The plan allows 100/s; we aim for 80 to leave room for presence and
// heartbeats. That gives 5 Hz up to 4 players, then slower (2.2 Hz with 6, the room limit).

export const MAX_HZ = 5;
export const MSG_BUDGET = 80;
export const HEARTBEAT_MS = 2000;
/** Remote players with no message for this long are hidden. */
export const STALE_MS = 5000;
/** Extra delay on top of one send interval, to absorb network jitter. */
const JITTER_MS = 100;
/** How far past the newest snapshot we keep moving a remote player. */
const MAX_EXTRAPOLATE_MS = 300;
/** A jump bigger than this between snapshots is a teleport (unstuck), not driving. */
const TELEPORT_M = 40;
const KEEP_MS = 4000;

/** Rooms on Cloudflare pay only for what comes in, so everyone can send this often. */
export const CLOUD_HZ = 10;
let cloud = false;

/** Set once when joining, before anything is sent. */
export function setCloudRooms(on: boolean): void {
  cloud = on;
}

export function sendHz(players: number): number {
  if (players <= 1) return 0; // nobody to send to
  if (cloud) return CLOUD_HZ;
  return Math.min(MAX_HZ, MSG_BUDGET / (players * players));
}

/** How far in the past remote players are drawn: one send interval plus jitter. */
export function interpDelayMs(players: number): number {
  const hz = sendHz(Math.max(2, players));
  return 1000 / hz + JITTER_MS;
}

/** On foot, driving a vehicle type, or riding in a friend's vehicle (task H.4). */
export type Mode = 'foot' | VehicleType | 'ride';

/** Broadcast event `s`. t is the sender's own clock in ms; only differences matter. */
export interface NetState {
  id: string;
  t: number;
  x: number;
  z: number;
  y: number;
  h: number;
  v: number;
  mode: Mode;
  /**
   * index of the parked vehicle being driven (same spots on every screen), -2 for any
   * other vehicle (one taken from your own traffic), -1 on foot
   */
  car: number;
  /** riding: the driver's player id and the seat (1 and up) */
  ride?: string;
  seat?: number;
  /** on foot: what they are doing, packed (src/net/acts.ts, tasks M.6 to M.11) */
  a?: number;
  /** driving: vehicle health 0..100, -1 blown up (task M.12) */
  vd?: number;
  /** driving: dents by side, bitmask 0..15 (1 front, 2 back, 4 left, 8 right); missing = 0 */
  vm?: number;
  /** driving an ambulance: siren on; an SUV: the police's black one (only 1 is accepted; missing = off) */
  sn?: 1;
  /** hits on friends since the last message: [victim id, damage, weapon] (task M.11) */
  hits?: [string, number, string][];
  /** the shared world this player runs and what they did to friends' things (Phase S) */
  world?: WorldFields;
  /** money, delivery riders, robs and hand-overs (task F.5) */
  econ?: EconomyFields;
  /** free roam round, knock-down reports and the host's round clock (task F.8) */
  fround?: FreeRoamFields;
  /** Random city events (F.10). */
  events?: EventFields;
  /** the bots of a fight mode, from the host */
  bots?: BotFields;
}

export interface Pose {
  x: number;
  z: number;
  y: number;
  h: number;
  v: number;
  mode: Mode;
  car: number;
  ride?: string;
  seat?: number;
  a?: number;
  vd?: number;
  vm?: number;
  sn?: 1;
}

function angLerp(a: number, b: number, f: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * f;
}

/**
 * Snapshots of one remote player. Sender timestamps are mapped onto our clock with
 * an offset learned from local receive times (the fastest message seen, creeping up
 * slowly), so jitter and 2 s idle gaps do not make players jump.
 */
export class SnapshotBuffer {
  private readonly snaps: NetState[] = [];
  private offset = Number.POSITIVE_INFINITY;
  private late = 0;
  lastRecv = 0;

  push(s: NetState, recvMs: number): void {
    const last = this.snaps[this.snaps.length - 1];
    if (last && s.t <= last.t) return; // duplicate or out of order
    const o = recvMs - s.t;
    if (o < this.offset) this.offset = o;
    else this.offset += (o - this.offset) * 0.005;
    // Several messages in a row over a second "late": a clock jumped (phone slept,
    // our page was frozen). Start over from the current delay.
    this.late = o - this.offset > 1000 ? this.late + 1 : 0;
    if (this.late >= 3) {
      this.offset = o;
      this.late = 0;
    }
    this.lastRecv = recvMs;
    this.snaps.push(s);
    const cutoff = s.t - KEEP_MS;
    while (this.snaps.length > 2 && this.snaps[1].t < cutoff) this.snaps.shift();
  }

  get size(): number {
    return this.snaps.length;
  }

  /** The sender's clock at our local time `nowMs` (as learned from their messages), or null before any. */
  senderNow(nowMs: number): number | null {
    return Number.isFinite(this.offset) ? nowMs - this.offset : null;
  }

  clear(): void {
    this.snaps.length = 0;
    this.offset = Number.POSITIVE_INFINITY;
  }

  /** Pose to draw at local time `nowMs`, `delayMs` in the past. Null before any snapshot. */
  sample(nowMs: number, delayMs: number): Pose | null {
    const n = this.snaps.length;
    if (n === 0) return null;
    const target = nowMs - this.offset - delayMs; // in sender time
    const first = this.snaps[0];
    if (target <= first.t) return { ...first };
    const last = this.snaps[n - 1];
    if (target >= last.t) {
      const dt = Math.min(target - last.t, MAX_EXTRAPOLATE_MS) / 1000;
      return {
        x: last.x + Math.sin(last.h) * last.v * dt,
        z: last.z + Math.cos(last.h) * last.v * dt,
        y: last.y,
        h: last.h,
        v: last.v,
        mode: last.mode,
        car: last.car,
        ride: last.ride,
        seat: last.seat,
        a: last.a,
        vd: last.vd,
        vm: last.vm,
        sn: last.sn,
      };
    }
    let i = n - 2;
    while (i > 0 && this.snaps[i].t > target) i--;
    const a = this.snaps[i];
    const b = this.snaps[i + 1];
    const f = (target - a.t) / (b.t - a.t);
    if (Math.hypot(b.x - a.x, b.z - a.z) > TELEPORT_M || a.mode !== b.mode || a.car !== b.car || a.ride !== b.ride || a.seat !== b.seat) {
      return { ...(f < 0.5 ? a : b) };
    }
    return {
      x: a.x + (b.x - a.x) * f,
      z: a.z + (b.z - a.z) * f,
      y: a.y + (b.y - a.y) * f,
      h: angLerp(a.h, b.h, f),
      v: a.v + (b.v - a.v) * f,
      mode: a.mode,
      car: a.car,
      ride: a.ride,
      seat: a.seat,
      // Discrete states come from the nearer snapshot.
      a: (f < 0.5 ? a : b).a,
      vd: (f < 0.5 ? a : b).vd,
      vm: (f < 0.5 ? a : b).vm,
      sn: (f < 0.5 ? a : b).sn,
    };
  }
}

/** The optional fighting and shared-world fields of a state message, checked (tasks M.6 to M.12, Phase S). */
function extras(o: Record<string, unknown>): Pick<NetState, 'a' | 'vd' | 'vm' | 'sn' | 'hits' | 'world' | 'econ' | 'fround' | 'events' | 'bots'> {
  const out: Pick<NetState, 'a' | 'vd' | 'vm' | 'sn' | 'hits' | 'world' | 'econ' | 'fround' | 'events' | 'bots'> = {};
  const bots = parseBots(o);
  if (bots) out.bots = bots;
  const econ = parseEconomy(o);
  if (Object.keys(econ).length) out.econ = econ;
  const fround = parseFreeRoam(o);
  if (Object.keys(fround).length) out.fround = fround;
  const events = parseEvents(o);
  if (Object.keys(events).length) out.events = events;
  const world = parseWorld(o);
  if (Object.keys(world).length) out.world = world;
  if (typeof o.a === 'number' && Number.isInteger(o.a) && o.a >= 0 && o.a <= 0xffff) out.a = o.a;
  if (typeof o.vd === 'number' && Number.isFinite(o.vd) && o.vd >= -1 && o.vd <= 100) out.vd = o.vd;
  if (typeof o.vm === 'number' && Number.isInteger(o.vm) && o.vm >= 0 && o.vm <= 15) out.vm = o.vm;
  if (o.sn === 1) out.sn = 1;
  if (Array.isArray(o.hits)) {
    const hits: [string, number, string][] = [];
    for (const h of o.hits.slice(0, 8)) {
      if (Array.isArray(h) && typeof h[0] === 'string' && typeof h[1] === 'number' && Number.isFinite(h[1]) && typeof h[2] === 'string') {
        hits.push([h[0].slice(0, 32), Math.max(0, Math.min(100, h[1])), h[2].slice(0, 12)]);
      }
    }
    if (hits.length) out.hits = hits;
  }
  return out;
}

const fin = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= max;

/** The shop fields of a state message (task F.5), checked; anything malformed is dropped. */
export function parseEconomy(o: Record<string, unknown>): EconomyFields {
  const out: EconomyFields = {};
  if (fin(o.m, 1e7) && o.m >= 0) out.m = Math.round(o.m);
  if (Array.isArray(o.dl)) {
    const dl: [number, number, number, number][] = [];
    for (const r of o.dl.slice(0, 3)) if (Array.isArray(r) && fin(r[0], 1e9) && fin(r[1], 1e5) && fin(r[2], 1e5) && fin(r[3], 100)) dl.push([r[0], r[1], r[2], r[3]]);
    if (dl.length) out.dl = dl;
  }
  if (Array.isArray(o.rob) && typeof o.rob[0] === 'string' && fin(o.rob[1], 1e9)) out.rob = [o.rob[0].slice(0, 32), o.rob[1]];
  if (Array.isArray(o.gv)) {
    const gv: [string, number, string, number][] = [];
    for (const r of o.gv.slice(0, GIVE_MAX)) {
      if (Array.isArray(r) && typeof r[0] === 'string' && fin(r[1], 1e9) && typeof r[2] === 'string' && fin(r[3], 99) && r[3] >= 0) gv.push([r[0].slice(0, 32), r[1], r[2].slice(0, 12), Math.round(r[3])]);
    }
    if (gv.length) out.gv = gv;
  }
  return out;
}

/** Validates an incoming broadcast payload; anything malformed is ignored. */
export function parseState(p: unknown): NetState | null {
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>;
  const num = (k: string): number | null => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : null);
  const t = num('t'), x = num('x'), z = num('z'), y = num('y'), h = num('h'), v = num('v');
  if (typeof o.id !== 'string' || t === null || x === null || z === null || y === null || h === null || v === null) return null;
  const mode = o.mode === 'foot' || o.mode === 'ride' ? o.mode : VEHICLE_TYPES.find((t) => t === o.mode);
  if (!mode) return null;
  if (mode === 'ride') {
    const seat = o.seat;
    if (typeof o.ride !== 'string' || typeof seat !== 'number' || !Number.isInteger(seat) || seat < 1 || seat > 7) return null;
    if (Math.abs(x) > 1e5 || Math.abs(z) > 1e5 || Math.abs(y) > 1e3 || Math.abs(v) > 200) return null;
    return { id: o.id.slice(0, 32), t, x, z, y, h, v, mode, car: -1, ride: o.ride.slice(0, 32), seat, ...extras(o) };
  }
  if (Math.abs(x) > 1e5 || Math.abs(z) > 1e5 || Math.abs(y) > 1e3 || Math.abs(v) > 200) return null;
  const car = typeof o.car === 'number' && Number.isInteger(o.car) && o.car >= 0 && o.car < 64 ? o.car : -2;
  return { id: o.id.slice(0, 32), t, x, z, y, h, v, mode, car: mode === 'foot' ? -1 : car, ...extras(o) };
}
