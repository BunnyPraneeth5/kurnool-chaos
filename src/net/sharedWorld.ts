import type * as THREE from 'three';
import type { Game } from '../game';
import type { Agent } from '../ai/agent';
import { addPassengers } from '../ai/traffic';
import { buildVehicleMesh, setDamageLook, setRider } from '../vehicles/models';
import { vehicleColour, type VehicleType } from '../vehicles/params';
import type { Bumper } from '../vehicles/hull';
import { setPoliceLook } from '../modes/visuals';
import {
  PEOPLE_BUBBLE_M, PEOPLE_DESPAWN_M, SEND_RANGE_M, VEHICLE_BUBBLE_M, VEHICLE_DESPAWN_M, anyFriendNear, keeper, ownerFor, planOwned, shouldAdopt, type Member,
} from './owners';
import { MAX_HANDOVERS, type Report, type WireCar, type WireOfficer, type WirePed, type WireThrow, type WorldFields } from './worldWire';
import { OnFootPlayer } from '../player/onFoot';
import { NO_ACTS } from './acts';
import type { DrawnPed, Ped } from '../ai/pedestrians';
import { Track } from './track';

// The shared world in a room (Phase S, ARCHITECTURE: Shared world). Each phone runs the
// life around its own player; this packs what we run into our state message, draws
// friends' copies (interpolated in their clock, like players), and passes on what we do
// to their things (a shove, a hit) for their phone to apply.

/** A friend's copy is dropped when its owner has not mentioned it for this long. */
const GHOST_STALE_MS = 2000;
const MAX_KNOCK = 2.5;
/** A friend silent this long is gone: the nearest player adopts what they ran (task S.7). */
const ORPHAN_MS = 1200;
/** An offer of a thing to a nearer friend lapses after this long if they do not take it. */
const HANDOVER_WAIT_MS = 3000;
const KNOCK_RETURN = 1.5;

/** A friend's traffic vehicle or cop as drawn here. Solid; a shove goes to its owner. */
export class GhostCar implements Bumper {
  readonly track = new Track();
  x = 0;
  z = 0;
  y = 0;
  a = 0;
  speed = 0;
  /** last time (local ms) its owner mentioned it */
  seen = 0;
  mesh: THREE.Object3D | null = null;
  info!: WireCar;
  private kx = 0;
  private kz = 0;
  /** shoves not yet sent to the owner */
  sx = 0;
  sz = 0;

  constructor(
    /** network id (not `id`: on a Bumper that names a friend you can ride with) */
    readonly nid: number,
    public from: string,
  ) {}

  get type(): VehicleType {
    return this.info.type;
  }

  get ghost(): 'cop' | 'traffic' {
    return this.info.cop ? 'cop' : 'traffic';
  }

  shove(dx: number, dz: number): void {
    // Moves our copy at once (it feels solid) and tells the owner, who moves the real one.
    this.kx += dx;
    this.kz += dz;
    const d = Math.hypot(this.kx, this.kz);
    if (d > MAX_KNOCK) {
      this.kx *= MAX_KNOCK / d;
      this.kz *= MAX_KNOCK / d;
    }
    this.x += dx;
    this.z += dz;
    this.sx += dx;
    this.sz += dz;
  }

  /** Put it where its owner had it, `delayMs` ago, plus our fading knock. */
  place(dt: number, senderNow: number | null, delayMs: number): void {
    const s = senderNow === null ? null : this.track.sample(senderNow - delayMs);
    if (!s) return;
    const back = Math.min(1, KNOCK_RETURN * dt);
    this.kx -= this.kx * back;
    this.kz -= this.kz * back;
    this.x = s.x + this.kx;
    this.z = s.z + this.kz;
    this.y = s.y;
    this.a = s.h;
    this.speed = s.v;
    if (this.mesh) {
      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.y = this.a;
    }
  }
}

/** A friend's pedestrian as drawn here (task S.4). */
export class GhostPed implements DrawnPed {
  readonly track = new Track();
  x = 0;
  y = 0;
  z = 0;
  a = 0;
  phase = 0;
  down = false;
  shirt = 0;
  seen = 0;
  info!: WirePed;
  /** knocked over on our screen just now: lie down before the owner's message says so */
  localDown = 0;

  constructor(
    readonly nid: number,
    public from: string,
  ) {}

  place(dt: number, senderNow: number | null, delayMs: number): void {
    const s = senderNow === null ? null : this.track.sample(senderNow - delayMs);
    if (!s) return;
    const moved = Math.hypot(s.x - this.x, s.z - this.z);
    if (moved < 5) this.phase += moved * (this.info.run ? 9 : 6);
    this.x = s.x;
    this.z = s.z;
    this.y = s.y;
    this.a = s.h;
    this.localDown = Math.max(0, this.localDown - dt);
    this.down = this.info.down || this.localDown > 0;
    this.shirt = this.info.shirt;
  }
}

const KHAKI = 0xc8a165;

/** A cop on foot from a friend's chase, as drawn here (task S.5). */
export class GhostOfficer {
  readonly track = new Track();
  readonly fig: OnFootPlayer;
  seen = 0;
  info!: WireOfficer;
  private firing = false;

  constructor(
    readonly nid: number,
    public from: string,
    scene: THREE.Scene,
  ) {
    this.fig = new OnFootPlayer(0, 0, 0, KHAKI);
    this.fig.setWeapon('pistol');
    scene.add(this.fig.figure);
  }

  /** Place and animate; true when it just fired (draw a tracer). */
  place(dt: number, senderNow: number | null, delayMs: number): boolean {
    const s = senderNow === null ? null : this.track.sample(senderNow - delayMs);
    if (!s) return false;
    const f = this.fig;
    f.x = s.x;
    f.z = s.z;
    f.y = s.y;
    f.a = s.h;
    f.setActs({ ...NO_ACTS, weapon: 'pistol', down: this.info.down, fire: this.info.fire });
    f.animate(dt, this.info.down ? 0 : s.v);
    f.sync();
    const shot = this.info.fire && !this.firing;
    this.firing = this.info.fire;
    return shot;
  }
}

export interface WorldHooks {
  /** Everyone in the room as this phone sees them (us included). */
  members: () => Member[];
  /** A friend's clock at our local time, or null. */
  senderTime: (id: string, nowMs: number) => number | null;
  /** How far in the past friends are drawn (ms). */
  delayMs: () => number;
  /** When a player joined the room (the earlier joiner keeps a thing two phones run), null if gone. */
  joinedAt: (id: string) => number | null;
}

export class SharedWorld {
  private readonly cars = new Map<number, GhostCar>();
  private readonly peds = new Map<number, GhostPed>();
  /** Friends' people drawn this frame (task S.4). */
  readonly pedList: GhostPed[] = [];
  private readonly offs = new Map<number, GhostOfficer>();
  /** Friends' cops on foot drawn this frame (task S.5). */
  readonly officerList: GhostOfficer[] = [];
  /** A friend's police stars changed (their name tag shows them). */
  onHeat: (from: string, stars: number) => void = () => {};
  /** A friend's officer fired (draw the tracer). */
  onOfficerShot: (x: number, y: number, z: number, a: number) => void = () => {};
  private readonly heat = new Map<string, number>();
  /** Friends' throws waiting to fly: started when their figure, drawn in the past, throws. */
  private readonly throwQueue: { at: number; th: WireThrow }[] = [];
  private readonly reports: Report[] = [];
  /** Copies drawn this frame that our vehicle bumps into and traffic stops for. */
  readonly carBumpers: GhostCar[] = [];
  /** Things we offered to a nearer friend (task S.7): we run them until their message shows they took them. */
  private readonly handTo = new Map<number, { to: string; since: number }>();
  /** When each friend's last message arrived (local ms): silence means they are gone. */
  private readonly lastFrom = new Map<string, number>();
  private planT = 0;
  private wasHidden = false;
  /** Things we just took over: we say so for 3 s, so the old phone lets go. `from`: who offered it ('' for an orphan). */
  private readonly took = new Map<number, { at: number; from: string }>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly game: Game,
    readonly myId: string,
    private readonly hooks: WorldHooks,
    private readonly shadows: boolean,
  ) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.wasHidden = true;
    });
  }

  // --- sending ------------------------------------------------------------------------------

  /** What would go on our next message, without using up reports (to decide whether to send). */
  peek(): WorldFields {
    return this.build(false);
  }

  /** What goes on our next state message: the things we run near a friend, and our reports. */
  pack(): WorldFields {
    return this.build(true);
  }

  /** The message was not sent (reconnecting): keep its reports for the next one. */
  unpack(f: WorldFields): void {
    const throws = this.game.combat.pendingThrows;
    if (f.th) throws.unshift(...f.th.slice(0, Math.max(0, 4 - throws.length)));
    if (f.rep) this.reports.unshift(...f.rep);
    this.reports.length = Math.min(this.reports.length, 32);
  }

  private build(consume: boolean): WorldFields {
    const out: WorldFields = {};
    // Shoves on friends' things, summed since the last message.
    const rep: Report[] = [];
    for (const g of this.cars.values()) {
      if (Math.abs(g.sx) + Math.abs(g.sz) < 0.05) continue;
      rep.push({ k: 'shove', id: g.nid, dx: clamp(g.sx, 5), dz: clamp(g.sz, 5) });
      if (consume) g.sx = g.sz = 0;
    }
    const queued = this.reports.slice(0, Math.max(0, 16 - rep.length));
    if (consume) this.reports.splice(0, queued.length);
    rep.push(...queued);
    if (rep.length) out.rep = rep;
    // Our stars go to everyone (their name tag for us), near or not.
    if (this.game.life.cops.heat > 0) out.heat = this.game.life.cops.heat;
    const members = this.hooks.members();
    const throws = this.game.combat.pendingThrows;
    // Our throws (task S.6): friends near enough to see them fly the same arc from the same start.
    if (throws.length && anyFriendNear(members, this.myId)) out.th = throws.slice(0, 4);
    if (consume) throws.length = 0;
    const friends = members.filter((m) => m.id !== this.myId);
    if (!friends.length) return out;
    // Hand-overs: [id, friend] offers a thing to that friend; [id, us] says we took it over.
    const ho: [number, string][] = [];
    const now = performance.now();
    for (const [id, tk] of this.took) {
      if (now - tk.at > HANDOVER_WAIT_MS) this.took.delete(id);
      else ho.push([id, this.myId]);
    }
    if (document.hidden) {
      // A hidden page runs nothing (timers still send about once a second): hand
      // everything to the nearest friend so the world carries on (task S.7).
      const offerAll = (nid: number, x: number, z: number): void => {
        const to = ownerFor(friends, x, z, null);
        if (!to) return;
        ho.push([nid, to]);
        // Remembered as an offer, so their "taken" lets ours go.
        const h = this.handTo.get(nid);
        if (!h || h.to !== to) this.handTo.set(nid, { to, since: now });
      };
      for (const c of this.game.life.traffic.cars) offerAll(c.nid, c.x, c.z);
      for (const p of this.game.life.peds.peds) offerAll(p.nid, p.x, p.z);
    } else for (const [id, h] of this.handTo) ho.push([id, h.to]);
    if (ho.length) out.ho = ho.slice(0, MAX_HANDOVERS);
    const seen = (x: number, z: number): boolean => friends.some((f) => Math.abs(f.x - x) < SEND_RANGE_M && Math.abs(f.z - z) < SEND_RANGE_M && Math.hypot(f.x - x, f.z - z) <= SEND_RANGE_M);
    const cars: WireCar[] = [];
    for (const c of this.game.life.traffic.cars) if (seen(c.x, c.z)) cars.push(wireCar(c, false, false));
    if (cars.length) out.cars = cars;
    // Our cops, roadblocks and officers (task S.5): friends near the chase see it.
    for (const c of this.game.life.cops.cops) if (seen(c.x, c.z) && c.nid >= 0) cars.push(wireCar(c, true, c.block));
    if (cars.length) out.cars = cars;
    const offs: WireOfficer[] = [];
    for (const o of this.game.combat.officers.list) {
      const f = o.fig;
      if (o.nid >= 0 && seen(f.x, f.z)) offs.push({ id: o.nid, x: f.x, z: f.z, y: f.y, a: f.a, v: f.speed, down: o.hp.isDown, fire: f.acts().fire });
    }
    if (offs.length) out.offs = offs;
    const peds: WirePed[] = [];
    const inRoad = new Set(this.game.life.peds.inRoadPeds);
    for (const p of this.game.life.peds.peds) if (seen(p.x, p.z)) peds.push(wirePed(p, inRoad.has(p)));
    if (peds.length) out.peds = peds;
    return out;
  }

  /** Something we did to a friend's thing, sent with our next message. */
  report(r: Report): void {
    if (this.reports.length < 32) this.reports.push(r);
  }

  // --- receiving ----------------------------------------------------------------------------

  /** A state message from a friend: their things, and what they did to ours. */
  receive(from: string, t: number, world: WorldFields | undefined, recvMs: number): void {
    this.lastFrom.set(from, recvMs);
    const toMe = new Set<number>();
    for (const [id, to] of world?.ho ?? []) {
      if (to === this.myId) toMe.add(id);
      else if (to === from && this.handTo.get(id)?.to === from) {
        // They took over something we offered them: let ours go (their copy comes from their messages).
        this.handTo.delete(id);
        const c = this.game.life.traffic.cars.find((q) => q.nid === id);
        if (c) this.game.life.traffic.remove(c);
        const p = this.game.life.peds.peds.find((q) => q.nid === id);
        if (p) this.game.life.peds.remove(p);
      }
    }
    const cars = world?.cars ?? [];
    const here = new Set<number>();
    for (const c of cars) {
      const mine = this.game.life.traffic.cars.find((q) => q.nid === c.id);
      if (mine) {
        // Both of us run it: we handed it to them and they took it, or two phones adopted it.
        if (!this.yieldTo(c.id, from)) continue;
        this.game.life.traffic.remove(mine);
      } else if (this.game.life.cops.cops.some((q) => q.nid === c.id)) continue;
      if (toMe.has(c.id) && !c.cop) {
        // Offered to us: run it here from now on (same id, so friends see no change).
        this.dropCar(c.id);
        if (this.game.life.traffic.adopt(c)) this.took.set(c.id, { at: performance.now(), from });
        continue;
      }
      here.add(c.id);
      let g = this.cars.get(c.id);
      if (!g) {
        g = new GhostCar(c.id, from);
        this.cars.set(c.id, g);
      } else if (g.from !== from) {
        g.from = from;
        g.track.clear();
      }
      this.setLook(g, c);
      g.track.push({ t, x: c.x, z: c.z, y: c.y, h: c.h, v: c.v });
      g.seen = recvMs;
    }
    // Whatever this friend ran and no longer sends is gone (driven off, handed on).
    for (const [id, g] of this.cars) if (g.from === from && !here.has(id)) this.dropCar(id);
    const peds = world?.peds ?? [];
    const herePeds = new Set<number>();
    for (const p of peds) {
      const mine = this.game.life.peds.peds.find((q) => q.nid === p.id);
      if (mine) {
        if (!this.yieldTo(p.id, from)) continue;
        this.game.life.peds.remove(mine);
      }
      if (toMe.has(p.id)) {
        this.peds.delete(p.id);
        if (this.game.life.peds.adopt(p)) this.took.set(p.id, { at: performance.now(), from });
        continue;
      }
      herePeds.add(p.id);
      let g = this.peds.get(p.id);
      if (!g) {
        g = new GhostPed(p.id, from);
        g.x = p.x;
        g.z = p.z;
        g.phase = Math.random() * 6;
        this.peds.set(p.id, g);
      } else if (g.from !== from) {
        g.from = from;
        g.track.clear();
      }
      g.info = p;
      g.track.push({ t, x: p.x, z: p.z, y: p.y, h: p.a, v: 0 });
      g.seen = recvMs;
    }
    for (const [id, g] of this.peds) if (g.from === from && !herePeds.has(id)) this.peds.delete(id);
    const hereOffs = new Set<number>();
    for (const o of world?.offs ?? []) {
      if (this.game.combat.officers.list.some((q) => q.nid === o.id)) continue;
      hereOffs.add(o.id);
      let g = this.offs.get(o.id);
      if (!g) {
        g = new GhostOfficer(o.id, from, this.scene);
        this.offs.set(o.id, g);
      } else if (g.from !== from) {
        g.from = from;
        g.track.clear();
      }
      g.info = o;
      g.track.push({ t, x: o.x, z: o.z, y: o.y, h: o.a, v: o.v });
      g.seen = recvMs;
    }
    for (const [id, g] of this.offs) if (g.from === from && !hereOffs.has(id)) this.dropOfficer(id);
    const stars = world?.heat ?? 0;
    if ((this.heat.get(from) ?? 0) !== stars) {
      this.heat.set(from, stars);
      this.onHeat(from, stars);
    }
    if (world?.rep) for (const r of world.rep) this.apply(r);
    if (world?.th) for (const th of world.th) this.throwQueue.push({ at: recvMs + this.hooks.delayMs() * 0.8, th });
  }

  /** A friend left the room: their copies go (task S.7 lets the nearest player carry on). */
  forget(from: string): void {
    // Their traffic and people carry on with the nearest player left (adopted in plan);
    // their cops chased them, so those go.
    this.lastFrom.delete(from);
    for (const [id, g] of this.offs) if (g.from === from) this.dropOfficer(id);
    this.heat.delete(from);
  }

  /** Two phones run the same thing: true if we give ours up to the sender. */
  private yieldTo(id: number, from: string): boolean {
    // They offered it to us and still send it until they see our answer: ours now.
    if (this.took.get(id)?.from === from) return false;
    const h = this.handTo.get(id);
    if (h && h.to === from) {
      this.handTo.delete(id); // they took it
      return true;
    }
    const mine = this.hooks.joinedAt(this.myId);
    const theirs = this.hooks.joinedAt(from);
    if (mine === null || theirs === null) return theirs !== null;
    const keep = keeper({ id: this.myId, joinedAt: mine }, { id: from, joinedAt: theirs });
    if (keep !== from) return false;
    this.handTo.delete(id);
    return true;
  }

  // --- drawing ------------------------------------------------------------------------------

  update(dt: number, nowMs: number): void {
    const delay = this.hooks.delayMs();
    while (this.throwQueue.length && this.throwQueue[0].at <= nowMs) this.game.combat.remoteThrow(this.throwQueue.shift()!.th);
    this.planT -= dt;
    if (this.planT <= 0) {
      this.planT = 0.5;
      this.plan(nowMs);
    }
    this.carBumpers.length = 0;
    for (const [id, g] of this.cars) {
      if (nowMs - g.seen > GHOST_STALE_MS) {
        this.dropCar(id);
        continue;
      }
      g.place(dt, this.hooks.senderTime(g.from, nowMs), delay);
      this.carBumpers.push(g); // burnt-out shells are still in the way
    }
    this.pedList.length = 0;
    const inRoad = this.game.life.ghostInRoad;
    inRoad.length = 0;
    for (const [id, g] of this.peds) {
      if (nowMs - g.seen > GHOST_STALE_MS) {
        this.peds.delete(id);
        continue;
      }
      g.place(dt, this.hooks.senderTime(g.from, nowMs), delay);
      this.pedList.push(g);
      // Our traffic stops for friends' people in the road, as for ours.
      if (g.info.road || g.down) inRoad.push({ x: g.x, z: g.z, a: g.a, type: 'bike' });
    }
    this.game.life.peds.extra = this.pedList;
    this.officerList.length = 0;
    for (const [id, g] of this.offs) {
      if (nowMs - g.seen > GHOST_STALE_MS) {
        this.dropOfficer(id);
        continue;
      }
      const f = g.fig;
      if (g.place(dt, this.hooks.senderTime(g.from, nowMs), delay)) this.onOfficerShot(f.x, f.y, f.z, f.a);
      this.officerList.push(g);
    }
  }

  /** Friends' cop cars drawn here (sirens, minimap). */
  copCars(): GhostCar[] {
    return this.carBumpers.filter((c) => c.info.cop);
  }

  /**
   * Who runs what (task S.7), twice a second: offer our things to clearly nearer friends,
   * adopt things whose phone went quiet or left, count friends' things in our bubble so
   * merged bubbles keep one bubble's worth, and keep our things while a friend is near them.
   */
  private plan(nowMs: number): void {
    const life = this.game.life;
    const members = this.hooks.members();
    const me = members.find((m) => m.id === this.myId);
    const friends = members.filter((m) => m.id !== this.myId);
    life.traffic.others = friends;
    life.peds.others = friends;
    // Back from a hidden page (phone locked, app switched): friends carried on with our
    // things, so start again from theirs (we spawn only what the bubble lacks).
    if (this.wasHidden && !document.hidden) {
      this.wasHidden = false;
      if (friends.length && anyFriendNear(members, this.myId)) {
        for (const c of [...life.traffic.cars]) life.traffic.remove(c);
        for (const p of [...life.peds.peds]) life.peds.remove(p);
        this.handTo.clear();
        this.took.clear();
      }
    }
    if (!me) return;
    // Friends' things in our bubble count towards ours.
    let nearCars = 0, nearPeds = 0;
    for (const g of this.cars.values()) if (!g.info.cop && Math.hypot(g.x - me.x, g.z - me.z) < VEHICLE_BUBBLE_M) nearCars++;
    for (const g of this.peds.values()) if (Math.hypot(g.x - me.x, g.z - me.z) < PEOPLE_BUBBLE_M) nearPeds++;
    life.traffic.extraNear = nearCars;
    life.peds.extraNear = nearPeds;
    // Offer ours to a clearly nearer friend; an offer nobody takes lapses after 3 s (and is made again).
    const live = new Set<number>();
    const offer = (nid: number, x: number, z: number, despawn: number): void => {
      live.add(nid);
      const step = planOwned(members, this.myId, x, z, despawn);
      const h = this.handTo.get(nid);
      if (step.k !== 'hand') this.handTo.delete(nid);
      else if (!h || h.to !== step.to || nowMs - h.since > HANDOVER_WAIT_MS) this.handTo.set(nid, { to: step.to, since: nowMs });
    };
    if (friends.length) {
      for (const c of life.traffic.cars) offer(c.nid, c.x, c.z, VEHICLE_DESPAWN_M);
      for (const p of life.peds.peds) offer(p.nid, p.x, p.z, PEOPLE_DESPAWN_M);
    }
    for (const id of [...this.handTo.keys()]) if (!live.has(id)) this.handTo.delete(id);
    // Things whose phone left or went quiet: the nearest player left takes them.
    const gone = (from: string): boolean => this.hooks.joinedAt(from) === null || nowMs - (this.lastFrom.get(from) ?? -Infinity) > ORPHAN_MS;
    for (const [id, g] of this.cars) {
      if (g.info.cop || !gone(g.from)) continue;
      const left = members.filter((m) => m.id !== g.from);
      if (!shouldAdopt(left, this.myId, g.x, g.z, g.from, null)) continue;
      const info = { ...g.info, x: g.x, z: g.z, y: g.y, h: g.a, v: g.speed };
      this.dropCar(id);
      if (life.traffic.adopt(info)) this.took.set(id, { at: nowMs, from: '' });
    }
    for (const [id, g] of this.peds) {
      if (!gone(g.from)) continue;
      const left = members.filter((m) => m.id !== g.from);
      if (!shouldAdopt(left, this.myId, g.x, g.z, g.from, null)) continue;
      this.peds.delete(id);
      if (life.peds.adopt({ ...g.info, x: g.x, z: g.z, y: g.y, a: g.a })) this.took.set(id, { at: nowMs, from: '' });
    }
  }

  /** We knocked a friend's person over: they lie down here at once, their phone does the rest. */
  knockPed(g: GhostPed, fromX: number, fromZ: number): void {
    g.localDown = 2.5;
    g.down = true;
    this.report({ k: 'knock', id: g.nid, x: fromX, z: fromZ });
  }

  /** Is this one of the copies we draw (a friend's traffic or cop)? */
  isGhost(b: unknown): b is GhostCar {
    return b instanceof GhostCar;
  }

  /** Friends' vehicles near (x, z) that can be hit (task S.3). */
  ghostCars(): readonly GhostCar[] {
    return this.carBumpers;
  }

  clear(): void {
    for (const id of [...this.cars.keys()]) this.dropCar(id);
    this.peds.clear();
    this.pedList.length = 0;
    for (const id of [...this.offs.keys()]) this.dropOfficer(id);
    this.game.life.peds.extra = [];
  }

  // --- internals ----------------------------------------------------------------------------

  /** A friend did something to a thing we run: do it to the real one. */
  private apply(r: Report): void {
    const life = this.game.life;
    if (r.k === 'shove' || r.k === 'damage') {
      const a: Agent | undefined = life.traffic.cars.find((c) => c.nid === r.id) ?? life.cops.cops.find((c) => c.nid === r.id);
      if (!a) return;
      if (r.k === 'shove') a.shove(r.dx, r.dz);
      else this.game.combat.damageAgent(a, r.n, life.isCop(a), false);
    } else if (r.k === 'knock') {
      const p = life.peds.peds.find((q) => q.nid === r.id);
      if (p) life.peds.knock(p, r.x, r.z);
    } else if (r.k === 'officer') {
      const o = this.game.combat.officers.list.find((q) => q.nid === r.id);
      if (o && !o.hp.isDown) this.game.combat.officers.hit(o, r.n);
    }
  }

  private setLook(g: GhostCar, c: WireCar): void {
    const old = g.info;
    if (!g.mesh || !old || old.type !== c.type || old.ci !== c.ci || old.cop !== c.cop || old.people !== c.people) {
      if (g.mesh) this.scene.remove(g.mesh);
      const mesh = buildVehicleMesh(c.type, c.cop ? 0xf4f1ea : vehicleColour(c.type, c.ci), this.shadows);
      setRider(mesh, 0x6c7a99);
      if (c.cop) setPoliceLook(mesh, true);
      else addPassengers({ mesh, type: c.type, people: 0 }, c.people);
      this.scene.add(mesh);
      g.mesh = mesh;
      if (g.track.empty) {
        g.x = c.x;
        g.z = c.z;
        g.y = c.y;
        g.a = c.h;
        mesh.position.set(c.x, c.y, c.z);
        mesh.rotation.y = c.h;
      }
      g.info = c;
      setDamageLook(mesh, c.hp, c.blown);
      return;
    }
    if (old.hp !== c.hp || old.blown !== c.blown) setDamageLook(g.mesh, c.hp, c.blown);
    // It blew up on its phone: show the blast here too (the damage was done there).
    if (c.blown && !old.blown) this.game.combat.effects.blast(g.x, g.y, g.z, 5);
    g.info = c;
  }

  private dropOfficer(id: number): void {
    const g = this.offs.get(id);
    if (!g) return;
    this.scene.remove(g.fig.figure);
    this.offs.delete(id);
  }

  private dropCar(id: number): void {
    const g = this.cars.get(id);
    if (!g) return;
    if (g.mesh) {
      this.scene.remove(g.mesh);
      disposeShadow(g.mesh);
    }
    this.cars.delete(id);
  }
}

function clamp(n: number, m: number): number {
  return Math.max(-m, Math.min(m, n));
}

/** One of our vehicles for the wire. */
export function wireCar(c: Agent, cop: boolean, block: boolean): WireCar {
  return { id: c.nid, type: c.type, ci: c.ci, cop, block, x: c.x, z: c.z, y: c.y, h: c.a, v: c.speed, hp: c.hp, wreck: c.wreck > 0, blown: c.blown, people: c.people };
}

/** One of our people for the wire. */
export function wirePed(p: Ped, road: boolean): WirePed {
  return { id: p.nid, x: p.x, z: p.z, y: p.y, a: p.a, shirt: p.shirt, down: p.down > 0, run: p.flee > 0, road };
}

/** The shadow plane is the only geometry a vehicle owns (bodies and figures are cached). */
function disposeShadow(mesh: THREE.Object3D): void {
  for (const child of mesh.children) {
    const m = child as THREE.Mesh;
    if (m.geometry?.type === 'PlaneGeometry') m.geometry.dispose();
  }
}
