import type * as THREE from 'three';
import type { Game } from '../game';
import { dentMask, setCopBody, setCopLamps, setDamageLook, setDentMask } from '../vehicles/models';
import { Vehicle } from '../vehicles/vehicle';
import type { VehicleType } from '../vehicles/params';
import { MAX_LEFT, beats, originOf, packLeft, parseLeft, sharedId, sharedIndex, type LeftVehicle } from './leftWire';

// Vehicles that somebody drove and left (ARCHITECTURE: Left vehicles). One phone is in charge
// of each: whoever last sat in it, hit it or pushed it. That phone sends it when it changes and
// every 2 s; the others keep a real Vehicle of their own standing there, so it is solid, can be
// hit and can be taken like any other. Parked vehicles nobody touched are never sent.

const KEEPALIVE_MS = 2000;
/** News about a vehicle that is no more is repeated this long. */
const GONE_MS = 10000;
/** Lists in a row without it, from the phone in charge: it is no more. */
const MISSED_MAX = 3;
const MOVED_M = 0.6;
/** Both of us drive it and we are this close: we took the same one at the same moment. */
const SAME_ONE_M = 15;
/** Standing nearer than this to any player, it is not tidied away. */
const KEEP_M = 400;

interface Rec {
  id: string;
  ver: number;
  by: string;
  driven: boolean;
  own: boolean;
  black: boolean;
  /** our Vehicle; null while a friend drives one that is not a parked one */
  v: Vehicle | null;
  /** as last agreed: a difference on our Vehicle means we did something to it */
  x: number;
  z: number;
  hp: number;
  /** the last report we applied, to apply only changes */
  seen: string;
  missed: number;
  goneAt: number;
  /** a friend drives it far away while we do too (a round put us in it): leave them be */
  both: boolean;
  type: VehicleType;
  colour: number;
  /** a friend drives it: where we last saw it, so it can stay there if they drop out */
  at: { x: number; z: number; y: number; h: number; hp: number } | null;
}

export interface LeftHooks {
  /** players in the room, the host first */
  players: () => readonly { id: string; nick: string }[];
  /** where a friend is, null if not seen */
  posOf: (id: string) => { x: number; z: number } | null;
  /** the moment of this friend's clock that is on our screen now, null if unknown */
  shownTime: (id: string, nowMs: number) => number | null;
  /** is a friend drawn driving this parked vehicle? */
  drivenHere: (index: number) => boolean;
  /** are we the host? */
  isHost: () => boolean;
  /** the name of a player who dropped and may still come back */
  held: (id: string) => string | undefined;
  /** a friend as drawn here, null if not seen */
  poseOf: (id: string) => { x: number; z: number; y: number; h: number; mode: string; vd?: number } | null;
  /** in a game round now: its vehicles go with the players */
  inRound: (id: string) => boolean;
  /** our vehicle for this round only */
  forRound: (v: Vehicle) => boolean;
}

export class LeftVehicles {
  private readonly recs = new Map<string, Rec>();
  private readonly of = new Map<Vehicle, Rec>();
  private readonly queue: { from: string; t: number; list: LeftVehicle[] }[] = [];
  /** vehicles we have given a name so far */
  made = 0;
  private sig = '';
  private sentAt = -Infinity;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly game: Game,
    private readonly myId: string,
    private readonly hooks: LeftHooks,
  ) {
    game.shared.forEach((v, i) => this.add({ id: sharedId(i), ver: 0, by: '', v }));
    game.keepVehicle = (v) => this.keep(v);
  }

  private add(o: Pick<Rec, 'id' | 'ver' | 'by' | 'v'> & Partial<Rec>): Rec {
    const rec: Rec = { driven: false, own: false, black: false, x: o.v?.x ?? 0, z: o.v?.z ?? 0, hp: o.v ? health(o.v) : 100, seen: '', missed: 0, goneAt: 0, both: false, type: o.v?.type ?? 'car', colour: o.v?.colour ?? 0, at: null, ...o };
    this.recs.set(rec.id, rec);
    if (rec.v) this.of.set(rec.v, rec);
    return rec;
  }

  // --- what we did ------------------------------------------------------------------------

  /** Notice what changed on this phone since the last look. Call before sending. */
  private look(nowMs: number): void {
    const g = this.game;
    for (const v of g.vehicles) {
      let rec = this.of.get(v);
      if (!rec) {
        rec = this.add({ id: `${this.myId}.${++this.made}`, ver: 1, by: this.myId, v });
        rec.black = v.blackTeam;
      }
      const inIt = v === g.car;
      if (rec.by === this.myId) {
        rec.driven = inIt;
        if (!rec.own && originOf(rec.id) === this.myId && g.econ.garage.includes(v)) rec.own = true;
      } else if (inIt) {
        if (!rec.both) this.claim(rec, true);
      } else if (rec.both) this.claim(rec, false); // out again: it stands where we left it
      // A friend drives it: their phone says how it is.
      else if (!rec.driven && v.mesh.visible && (health(v) < rec.hp - 0.5 || Math.hypot(v.x - rec.x, v.z - rec.z) > MOVED_M)) this.claim(rec, false);
      if (rec.by === this.myId) {
        rec.x = v.x;
        rec.z = v.z;
        rec.hp = health(v);
      }
    }
    for (const rec of this.recs.values()) {
      if (rec.v && !rec.goneAt && !g.vehicles.includes(rec.v)) {
        // Taken out of the game here: tell the others.
        if (rec.by !== this.myId) this.claim(rec, false);
        this.end(rec, nowMs);
      }
      if (rec.goneAt && nowMs - rec.goneAt > GONE_MS * 3) this.recs.delete(rec.id);
    }
  }

  private claim(rec: Rec, driven: boolean): void {
    rec.ver++;
    rec.by = this.myId;
    rec.driven = driven;
    rec.both = false;
    rec.missed = 0;
    rec.seen = '';
  }

  private end(rec: Rec, nowMs: number): void {
    if (rec.v) this.of.delete(rec.v);
    rec.v = null;
    rec.driven = false;
    rec.goneAt = nowMs;
  }

  // --- sending ----------------------------------------------------------------------------

  private list(nowMs: number): unknown[][] {
    const out: Rec[] = [];
    for (const r of this.recs.values()) if (r.by === this.myId && r.ver > 0 && (r.v || (r.goneAt && nowMs - r.goneAt < GONE_MS))) out.push(r);
    // Too many: what others notice first. Parked ones simply stay where they were last seen.
    const rank = (r: Rec): number => (r.driven ? 0 : r.goneAt ? 1 : sharedIndex(r.id) < 0 ? 2 : 3);
    if (out.length > MAX_LEFT) out.sort((a, b) => rank(a) - rank(b));
    return out.slice(0, MAX_LEFT).map((r) => this.row(r));
  }

  private row(r: Rec): unknown[] {
    const v = r.v;
    return packLeft({
      id: r.id, ver: r.ver, driven: r.driven, own: r.own, black: r.black, gone: !!r.goneAt,
      type: v?.type ?? 'car', colour: v?.colour ?? 0, x: v?.x ?? 0, z: v?.z ?? 0, y: v?.y ?? 0, a: v?.a ?? 0, hp: v ? health(v) : 0, dents: v ? dentMask(v.mesh) : 0,
    });
  }

  private next: unknown[][] = [];

  /** Something to tell now: a change, or the 2 s reminder (which also serves late joiners). */
  due(nowMs: number): boolean {
    this.look(nowMs);
    this.next = this.list(nowMs);
    return JSON.stringify(this.next) !== this.sig;
  }

  /** The `lv` field for a message that goes out now, or null. Call after due(). */
  pack(nowMs: number, force: boolean): unknown[][] | null {
    const sig = JSON.stringify(this.next);
    if (!force && sig === this.sig && (nowMs - this.sentAt < KEEPALIVE_MS || !this.next.length)) return null;
    return this.next;
  }

  /** That field went out. */
  sent(nowMs: number): void {
    this.sig = JSON.stringify(this.next);
    this.sentAt = nowMs;
  }

  // --- what friends say -------------------------------------------------------------------

  receive(from: string, t: number, list: LeftVehicle[] | undefined): void {
    if (list) this.queue.push({ from, t, list });
  }

  /** Per frame: reports count when their moment is on the screen, so nothing shows twice or blinks. */
  update(nowMs: number): void {
    const here = this.hooks.players();
    for (let i = 0; i < this.queue.length; ) {
      const q = this.queue[i];
      const shown = this.hooks.shownTime(q.from, nowMs);
      if (shown !== null && shown < q.t) {
        i++;
        continue;
      }
      this.queue.splice(i, 1);
      if (here.some((p) => p.id === q.from)) this.apply(q.from, q.list, nowMs);
    }
    const host = this.hooks.isHost();
    for (const rec of this.recs.values()) {
      if (!rec.by || rec.goneAt) continue;
      if (rec.by === this.myId) {
        // Whoever bought it is not coming back: anybody may take it.
        if (rec.own && rec.v && !this.owned(rec, here)) {
          rec.own = false;
          rec.v.lentBy = null;
        }
        continue;
      }
      if (here.some((p) => p.id === rec.by)) {
        if (!rec.driven) continue;
        const p = this.hooks.poseOf(rec.by);
        if (this.hooks.inRound(rec.by)) rec.at = null;
        else if (p?.mode === rec.type) rec.at = { x: p.x, z: p.z, y: p.y, h: p.h, hp: p.vd ?? 100 };
        continue;
      }
      // Whoever was in charge left the room or dropped: the host looks after what stands there,
      // and what they drove stays where it was last seen.
      if (!host || rec.both) continue;
      if (rec.driven && rec.at) {
        const at = rec.at;
        this.claim(rec, false);
        rec.own = this.owned(rec, here);
        this.stand(rec, { id: rec.id, ver: rec.ver, driven: false, own: rec.own, black: rec.black, gone: false, type: rec.type, colour: rec.colour, x: at.x, z: at.z, y: at.y, a: at.h, hp: at.hp, dents: 0 });
      } else if (rec.v) {
        this.claim(rec, false);
        rec.own = this.owned(rec, here);
        rec.v.lentBy = rec.own ? this.lender(rec.id) : null;
      } else this.recs.delete(rec.id); // it went with its driver
    }
  }

  /** Still somebody's own: bought, and its buyer is here or may come back. */
  private owned(rec: Rec, here: readonly { id: string }[]): boolean {
    const o = originOf(rec.id);
    return rec.own && (o === this.myId || here.some((p) => p.id === o) || this.hooks.held(o) !== undefined);
  }

  private lender(id: string): string | null {
    const o = originOf(id);
    return o === this.myId ? null : (this.hooks.players().find((p) => p.id === o)?.nick ?? this.hooks.held(o) ?? 'a friend');
  }

  // --- what the room remembers (comeBack.ts) --------------------------------------------------

  /** Everything we look after, as standing; the one we sit in first. */
  toRemember(): unknown[][] {
    const mine = [...this.recs.values()].filter((r) => r.by === this.myId && r.ver > 0 && r.v && !r.goneAt && !this.hooks.forRound(r.v));
    mine.sort((a, b) => Number(b.driven) - Number(a.driven));
    return mine.slice(0, MAX_LEFT).map((r) => this.row({ ...r, driven: false }));
  }

  /** What this player looked after (we ourselves before a reload, or someone who dropped). */
  restore(by: string, rows: unknown[], made = 0): void {
    this.made = Math.max(this.made, made);
    const list = parseLeft(rows) ?? [];
    if (by !== this.myId) {
      this.apply(by, list, performance.now());
      return;
    }
    for (const e of list) {
      if (e.gone) continue;
      const rec = this.recs.get(e.id) ?? (sharedIndex(e.id) < 0 ? this.add({ id: e.id, ver: 0, by: '', v: null }) : null);
      if (!rec) continue;
      Object.assign(rec, { ver: e.ver, by, own: e.own, black: e.black, type: e.type, colour: e.colour });
      this.stand(rec, e);
      // A name given after the last save must not be given again.
      if (originOf(e.id) === by) this.made = Math.max(this.made, Number(e.id.split('.')[1]));
    }
    this.made += 50;
  }

  nameOf(v: Vehicle): string {
    return this.of.get(v)?.id ?? '';
  }

  named(id: string): Vehicle | null {
    return this.recs.get(id)?.v ?? null;
  }

  private apply(from: string, list: LeftVehicle[], nowMs: number): void {
    const g = this.game;
    const named = new Set<string>();
    for (const e of list) {
      named.add(e.id);
      const index = sharedIndex(e.id);
      let rec = this.recs.get(e.id);
      if (!rec) {
        if (index >= 0 || e.gone) continue; // not a vehicle of this map
        rec = this.add({ id: e.id, ver: 0, by: '', v: null });
      }
      if (!beats({ ver: e.ver, driven: e.driven, by: from }, rec)) continue;
      const wasMine = rec.by === this.myId;
      if (rec.v && rec.v === g.car) {
        if (!e.driven) {
          // They touched it as we got in: we are in it, so it is ours.
          rec.ver = e.ver;
          this.claim(rec, true);
          continue;
        }
        const p = this.hooks.posOf(from);
        if (index >= 0 && !(p && Math.hypot(p.x - rec.v.x, p.z - rec.v.z) < SAME_ONE_M)) {
          rec.ver = e.ver;
          rec.by = from;
          rec.driven = true;
          rec.both = true;
          continue;
        }
        g.yieldVehicle(rec.v);
      }
      rec.ver = e.ver;
      rec.by = from;
      rec.driven = e.driven;
      rec.own = e.own;
      rec.black = e.black;
      if (!e.gone) {
        rec.type = e.type;
        rec.colour = e.colour;
      }
      rec.at = null;
      rec.missed = 0;
      rec.both = false;
      const now = JSON.stringify(e);
      if (!wasMine && rec.seen === now) continue;
      rec.seen = now;
      if (e.gone) {
        this.remove(rec);
        this.end(rec, nowMs);
      } else if (e.driven) {
        // Drawn with its driver. A parked one is hidden by remotePlayers.ts.
        if (index < 0) this.remove(rec);
      } else this.stand(rec, e);
    }
    // In charge of it, but no longer names it.
    for (const rec of this.recs.values()) {
      if (rec.by !== from || rec.goneAt || sharedIndex(rec.id) >= 0 || named.has(rec.id)) continue;
      if (++rec.missed < MISSED_MAX || rec.v === g.car) continue;
      this.remove(rec);
      this.end(rec, nowMs);
    }
  }

  /** It stands there, in this state. */
  private stand(rec: Rec, e: LeftVehicle): void {
    const g = this.game;
    let v = rec.v;
    if (!v) {
      v = new Vehicle(e.type, e.colour, e.x, e.z, e.a);
      if (e.black) {
        v.blackTeam = true;
        setCopBody(v.mesh);
        setCopLamps(v.mesh, false);
      }
      this.scene.add(v.mesh);
      g.vehicles.push(v);
      rec.v = v;
      this.of.set(v, rec);
    } else if (sharedIndex(rec.id) >= 0 && !this.hooks.drivenHere(sharedIndex(rec.id))) v.mesh.visible = true;
    v.lentBy = e.own ? this.lender(rec.id) : null;
    // Ours, looked after by a friend while we were away.
    if (e.own && originOf(rec.id) === this.myId && !g.econ.garage.includes(v)) g.econ.garage.push(v);
    v.x = e.x;
    v.z = e.z;
    v.y = e.y;
    v.a = v.va = e.a;
    v.speed = 0;
    v.settle(g.world);
    v.sync();
    const blown = e.hp < 0;
    if (blown && !v.blown && v.mesh.visible && v.wreck > 0) g.combat.effects.blast(v.x, v.y, v.z, 5);
    v.hp = Math.max(0, e.hp);
    v.blown = blown;
    v.wreck = e.hp > 0 ? 0 : Math.max(v.wreck, 0.001);
    setDamageLook(v.mesh, v.hp, blown);
    setDentMask(v.mesh, e.dents);
    rec.x = v.x;
    rec.z = v.z;
    rec.hp = health(v);
  }

  /** Our copy goes (never a parked vehicle: those exist on every screen). */
  private remove(rec: Rec): void {
    const v = rec.v;
    if (!v || sharedIndex(rec.id) >= 0) return;
    const list = this.game.vehicles, i = list.indexOf(v);
    if (i >= 0) list.splice(i, 1);
    this.scene.remove(v.mesh);
    this.of.delete(v);
    rec.v = null;
  }

  /** Not to be tidied away by this phone: a friend looks after it, or stands near it. */
  private keep(v: Vehicle): boolean {
    const rec = this.of.get(v);
    if (rec && rec.by !== this.myId) return true;
    return this.hooks.players().some((p) => {
      const at = p.id === this.myId ? null : this.hooks.posOf(p.id);
      return !!at && Math.hypot(at.x - v.x, at.z - v.z) < KEEP_M;
    });
  }
}

const health = (v: Vehicle): number => (v.blown ? -1 : v.hp);
