import type * as THREE from 'three';
import type { Game } from '../game';
import type { Agent } from '../ai/agent';
import { addPassengers } from '../ai/traffic';
import { addDent, buildVehicleMesh, dentMask, hitSide, setDamageLook, setDentMask, setRider } from '../vehicles/models';
import { updateBrakeLights } from './lights';
import { setAmbulanceLights } from '../modes/visuals';
import { vehicleColour, type VehicleType } from '../vehicles/params';
import type { Bumper } from '../vehicles/hull';
import { setCopLook } from '../police/look';
import {
  PEOPLE_BUBBLE_M, PEOPLE_DESPAWN_M, SEND_RANGE_M, VEHICLE_BUBBLE_M, VEHICLE_DESPAWN_M, anyFriendNear, keeper, ownerFor, planOwned, shouldAdopt, type Member,
} from './owners';
import { MAX_CARS, MAX_HANDOVERS, MAX_OFF, MAX_PEDS, type Report, type WireCar, type WireOfficer, type WirePed, type WireThrow, type WorldFields } from './worldWire';
import { GANG_LOOK, OFFICER_KINDS, officerLook, riderLook } from '../people/cast';
import { OnFootPlayer } from '../player/onFoot';
import { NO_ACTS } from './acts';
import type { DrawnPed, Ped } from '../ai/pedestrians';
import { Track } from './track';
import { SendPlan, walkSpeed, type Moving } from './sendPlan';

// The shared world in a room (Phase S, ARCHITECTURE: Shared world). Each phone runs the
// life around its own player; this packs what we run into our state message, draws
// friends' copies (interpolated in their clock, like players), and passes on what we do
// to their things (a shove, a hit) for their phone to apply.

/** A friend's copy is dropped when its owner has not mentioned it for this long (longer than ORPHAN_MS + one plan). */
const GHOST_STALE_MS = 4000;
const MAX_KNOCK = 2.5;
/**
 * A friend silent this long is gone: the nearest player adopts what they ran (task S.7).
 * Long enough to ride out a short drop on mobile data; leaving the room is noticed at once.
 */
const ORPHAN_MS = 3000;
/** An offer of a thing to a nearer friend lapses after this long if they do not take it. */
const HANDOVER_WAIT_MS = 3000;
/** After the hold, our knock on a friend's copy fades this fast (per second): their phone's echo has arrived. */
const KNOCK_FADE = 6;
/** A copy that changed phones slides from where it was drawn to its new track (per second). */
const BLEND_RATE = 4;
/** Farther apart than this, a copy just jumps (it really is somewhere else). */
const BLEND_MAX_M = 25;
/** Friends' things farther than this from us get no copy (nothing to draw in the fog); kept to +60 m once drawn. */
const VIEW_CARS_M = 500;
const VIEW_PEDS_M = 300;
const VIEW_KEEP_M = 60;
/** A vehicle someone took is ignored this long if a phone still sends it (its report is on the way). */
const GONE_MS = 5000;
/** Two players taking the same vehicle this close together: the earlier joiner keeps it. */
const TAKE_RACE_MS = 2000;
/** We keep sending a thing a friend already has until it is this much past the send range (no flicker at the edge). */
const SEND_KEEP_M = 50;

/** Fade an offset by `rate` per second. */
function fade(v: number, rate: number, dt: number): number {
  return v - v * Math.min(1, rate * dt);
}

/** An offset that takes a copy from `from` to `to` smoothly, or none if too far apart. */
function blendFrom(from: { x: number; z: number }, to: { x: number; z: number }): [number, number] {
  const dx = from.x - to.x, dz = from.z - to.z;
  return Math.hypot(dx, dz) < BLEND_MAX_M ? [dx, dz] : [0, 0];
}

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
  private lampOn = false;
  private lampMesh: THREE.Object3D | null = null;
  info!: WireCar;
  private kx = 0;
  private kz = 0;
  /** shoves not yet sent to the owner */
  sx = 0;
  sz = 0;
  /** seconds our knock stays put: until the owner's phone has applied it and we see that */
  private holdLeft = 0;
  /** How long to hold a knock (set each frame from the drawing delay). */
  static holdS = 0.6;
  /** slide from where it was drawn before it changed phones */
  private bx = 0;
  private bz = 0;
  /** where it was drawn before it changed phones: the next place() slides from there */
  seed: { x: number; z: number } | null = null;
  /** damage we sent since its owner last told us its health (chaos points for a wreck, here) */
  dmgSent = 0;
  wreckedByUs = false;
  /** a ram not yet sent to the owner */
  flung: { vx: number; vz: number } | null = null;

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
    this.holdLeft = GhostCar.holdS;
  }

  /** Rammed away by us (F.7): a first shove here at once, the real slide comes from its owner. */
  fling(vx: number, vz: number): void {
    this.kx += vx * 0.12;
    this.kz += vz * 0.12;
    this.holdLeft = GhostCar.holdS;
    this.flung = { vx, vz };
  }

  /** Put it where its owner had it, `delayMs` ago, plus our fading knock. */
  place(dt: number, senderNow: number | null, delayMs: number): void {
    const s = senderNow === null ? null : this.track.draw(senderNow - delayMs);
    if (!s) return;
    // Our knock holds until the owner's echo shows it, then fades (no slide back and forth).
    if (this.holdLeft > 0) this.holdLeft -= dt;
    else {
      this.kx = fade(this.kx, KNOCK_FADE, dt);
      this.kz = fade(this.kz, KNOCK_FADE, dt);
    }
    if (this.seed) {
      [this.bx, this.bz] = blendFrom(this.seed, s);
      this.seed = null;
    }
    this.bx = fade(this.bx, BLEND_RATE, dt);
    this.bz = fade(this.bz, BLEND_RATE, dt);
    this.x = s.x + this.kx + this.bx;
    this.z = s.z + this.kz + this.bz;
    this.y = s.y;
    this.a = s.h;
    this.speed = s.v;
    if (this.mesh) {
      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.y = this.a;
      updateBrakeLights(this.mesh, this.speed, dt);
      if (this.info.type === 'ambulance') {
        const on = !this.info.wreck && !this.info.blown;
        if (this.lampOn !== on || this.lampMesh !== this.mesh) {
          this.lampOn = on;
          this.lampMesh = this.mesh;
          setAmbulanceLights(this.mesh, on);
        }
      }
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
  down = false;
  shirt = 0;
  seen = 0;
  info!: WirePed;
  /** knocked over on our screen just now: lie down before the owner's message says so */
  localDown = 0;
  /** slide from where it was drawn before it changed phones (see GhostCar) */
  private bx = 0;
  private bz = 0;
  seed: { x: number; z: number } | null = null;

  constructor(
    readonly nid: number,
    public from: string,
  ) {}

  place(dt: number, senderNow: number | null, delayMs: number): void {
    const s = senderNow === null ? null : this.track.draw(senderNow - delayMs);
    if (!s) return;
    if (this.seed) {
      [this.bx, this.bz] = blendFrom(this.seed, s);
      this.seed = null;
    }
    this.bx = fade(this.bx, BLEND_RATE, dt);
    this.bz = fade(this.bz, BLEND_RATE, dt);
    const x = s.x + this.bx, z = s.z + this.bz;
    this.x = x;
    this.z = z;
    this.y = s.y;
    this.a = s.h;
    this.localDown = Math.max(0, this.localDown - dt);
    this.down = this.info.down || this.localDown > 0;
    this.shirt = this.info.shirt;
  }
}


/** A cop on foot from a friend's chase (task S.5), or one of the gang near them (A.7c), as drawn here. */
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
    first: WireOfficer,
  ) {
    this.fig = new OnFootPlayer(0, 0, 0, first.gang ? GANG_LOOK : officerLook(OFFICER_KINDS[first.kind ?? 0] ?? 'constable'));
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
    f.setActs({ ...NO_ACTS, weapon: !this.info.gun ? 'lathi' : !this.info.gang && OFFICER_KINDS[this.info.kind ?? 0] === 'black' ? 'rifle' : 'pistol', down: this.info.down, fire: this.info.fire, swing: !!this.info.swing });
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
  delayMs: (from?: string) => number;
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
  private readonly throwQueue: { at: number; th: WireThrow; from: string }[] = [];
  private readonly reports: Report[] = [];
  /** Copies drawn this frame that our vehicle bumps into and traffic stops for. */
  readonly carBumpers: GhostCar[] = [];
  /** Things we offered to a nearer friend (task S.7): we run them until their message shows they took them. */
  private readonly handTo = new Map<number, { to: string; since: number }>();
  /** When each friend's last message arrived (local ms): silence means they are gone. */
  private readonly lastFrom = new Map<string, number>();
  private planT = 0;
  /** Things on our last message: kept on until a bit past the send range. */
  private sentIds = new Set<number>();
  /** Which of them go on which message. */
  private readonly plans = new SendPlan();
  /** Ids friends should drop, said on a few messages in a row (one may be lost). */
  private dropped: { id: number; left: number }[] = [];
  /** Traffic a player took (borrowed or carjacked): ignored if a phone still sends it a moment longer. */
  private readonly gone = new Map<number, number>();
  /** Friends' vehicles we took just now (local ms): a friend taking one at the same moment may win it. */
  private readonly myTakes = new Map<number, number>();
  private lastScare = { at: -Infinity, x: 0, z: 0 };
  /** A friend took the same vehicle as us at the same moment and keeps it. */
  onLostTake: (nid: number) => void = () => {};
  /** Things we just took over: we say so for 3 s, so the old phone lets go. `from`: who offered it ('' for an orphan). */
  private readonly took = new Map<number, { at: number; from: string }>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly game: Game,
    readonly myId: string,
    private readonly hooks: WorldHooks,
  ) {}

  // --- sending ------------------------------------------------------------------------------

  /**
   * Does our next message need world fields? A cheap check run every frame (task S.8: no
   * building the whole message just to decide); true may still pack to nothing.
   */
  busy(): boolean {
    const life = this.game.life;
    if (this.reports.length || this.game.combat.pendingThrows.length || this.took.size || this.handTo.size || life.cops.heat > 0) return true;
    if (this.game.combat.gang?.mode === 'run') return true;
    for (const g of this.cars.values()) if (g.sx !== 0 || g.sz !== 0) return true;
    if (!life.traffic.cars.length && !life.peds.peds.length && !life.cops.cops.length) return false;
    // Our things are within VEHICLE_DESPAWN_M of us; a friend farther than that plus the send range sees none.
    return anyFriendNear(this.hooks.members(), this.myId, SEND_RANGE_M + SEND_KEEP_M + VEHICLE_DESPAWN_M);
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
    this.resend();
  }

  /** Someone needs to hear of everything we run: it all goes on the next message. */
  resend(): void {
    this.plans.reset();
  }

  private build(consume: boolean): WorldFields {
    const out: WorldFields = {};
    // Shoves on friends' things, summed since the last message.
    const rep: Report[] = [];
    for (const g of this.cars.values()) {
      if (g.flung) {
        rep.push({ k: 'fling', id: g.nid, ...g.flung });
        if (consume) g.flung = null;
      }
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
    // Within the send range of a friend; a thing they already have stays on a bit past it.
    const sent = new Set<number>();
    const seen = (id: number, x: number, z: number): boolean => {
      const r = this.sentIds.has(id) ? SEND_RANGE_M + SEND_KEEP_M : SEND_RANGE_M;
      const ok = friends.some((f) => Math.abs(f.x - x) < r && Math.abs(f.z - z) < r && Math.hypot(f.x - x, f.z - z) <= r);
      if (ok) sent.add(id);
      return ok;
    };
    // Traffic and people take turns (sendPlan.ts), what is near a friend first. Anything that
    // changes phones goes on every message: both sides need its row.
    const plans = this.plans;
    plans.begin(now);
    const moving = new Set(ho.map((h) => h[0]));
    const due = <T extends { id: number; x: number; z: number }>(all: T[], as: (w: T) => Moving, max: number): T[] => {
      const list: { w: T; m: Moving; n: number }[] = [];
      for (const w of all) {
        const m = as(w);
        const n = moving.has(w.id) ? 4 : plans.need(w.id, m, Math.min(...friends.map((f) => Math.hypot(f.x - w.x, f.z - w.z))), now);
        if (n > 0) list.push({ w, m, n });
      }
      if (list.length > max) list.sort((a, b) => b.n - a.n);
      return list.slice(0, max).map(({ w, m }) => {
        if (consume) plans.sent(w.id, m, now);
        return w;
      });
    };
    const traffic: WireCar[] = [];
    for (const c of this.game.life.traffic.cars) if (seen(c.nid, c.x, c.z)) traffic.push(wireCar(c, false, false));
    const cars: WireCar[] = [];
    // Our cops, roadblocks and officers (task S.5): friends near the chase see it.
    for (const c of this.game.life.cops.cops) if (c.nid >= 0 && seen(c.nid, c.x, c.z)) cars.push(wireCar(c, true, c.block));
    // The boss's SUV travels like any vehicle (task A.7a).
    const suv = this.game.combat.bossCar;
    if (suv && suv.nid >= 0 && !document.hidden && seen(suv.nid, suv.x, suv.z)) cars.push(wireCar(suv, false, false));
    // Cops and the boss's SUV are on every message.
    for (const c of cars) moving.add(c.id);
    cars.push(...due(traffic, (c) => ({ x: c.x, z: c.z, h: c.h, v: c.v, look: Math.round(c.hp) | (c.wreck ? 128 : 0) | (c.blown ? 256 : 0) | (c.people << 9) | (c.dents << 11) }), Math.max(0, MAX_CARS - cars.length)));
    if (cars.length) out.cars = cars;
    const offs: WireOfficer[] = [];
    for (const o of this.game.combat.officers.list) {
      const f = o.fig;
      if (o.nid >= 0 && seen(o.nid, f.x, f.z)) offs.push({ id: o.nid, x: f.x, z: f.z, y: f.y, a: f.a, v: f.speed, down: o.hp.isDown, fire: f.acts().fire, swing: f.acts().swing, gun: f.acts().weapon !== 'lathi', kind: OFFICER_KINDS.indexOf(o.kind) });
    }
    for (const o of this.game.combat.street.list) {
      const f = o.fig;
      if (o.nid >= 0 && seen(o.nid, f.x, f.z)) offs.push({ id: o.nid, x: f.x, z: f.z, y: f.y, a: f.a, v: f.speed, down: o.downT >= 0, fire: f.acts().fire, gang: true, gun: o.gun === 'pistol' });
    }
    if (offs.length) out.offs = offs;
    // The Old City boss and his guards (task A.7a), if this phone runs them and a friend is near enough.
    const gang = this.game.combat.gang;
    if (gang && document.hidden) gang.hide();
    else if (gang?.mode === 'run' && friends.some((f) => gang.away(f.x, f.z) < SEND_RANGE_M)) out.gang = gang.wire() ?? undefined;
    const people: WirePed[] = [];
    const inRoad = new Set(this.game.life.peds.inRoadPeds);
    for (const p of this.game.life.peds.peds) if (seen(p.nid, p.x, p.z)) people.push(wirePed(p, inRoad.has(p)));
    const peds = due(people, (p) => {
      // Friends work out how fast they walk from the last two places.
      const l = plans.lastOf(p.id);
      return { x: p.x, z: p.z, h: p.a, v: l && !p.down ? walkSpeed(l, p, now - l.at) : 0, look: (p.down ? 1 : 0) | (p.run ? 2 : 0) | (p.road ? 4 : 0) };
    }, MAX_PEDS);
    if (peds.length) out.peds = peds;
    if (sent.size) out.part = true; // else: nothing of ours is there any more
    if (consume) {
      for (const id of this.sentIds) if (!sent.has(id)) this.dropped.push({ id, left: 3 });
      this.dropped = this.dropped.filter((d) => d.left > 0 && !sent.has(d.id)).slice(-MAX_OFF);
      if (this.dropped.length) out.off = this.dropped.map((d) => (d.left--, d.id));
      plans.keep(sent);
      this.sentIds = sent;
    }
    return out;
  }

  /** Something we did to a friend's thing, sent with our next message. */
  /** A friend wrecked one of our cops (F.9: friends fight together). */
  onFriendCop: (from: string) => void = () => {};

  report(r: Report): void {
    if (r.k === 'damage' && r.side === undefined) {
      // Which side of the vehicle was hit: the combat code gives no hit point, so we use where we
      // are (our body or our vehicle). The copy dents at once; its owner's phone dents the real one.
      const g = this.cars.get(r.id);
      if (g?.mesh) {
        const me = this.game.netState();
        const side = hitSide(g.mesh, me.x, me.z);
        if (side) {
          r = { ...r, side };
          addDent(g.mesh, side);
        }
      }
    }
    if (this.reports.length < 32) this.reports.push(r);
  }

  // --- receiving ----------------------------------------------------------------------------

  /** A state message from a friend: their things, and what they did to ours. */
  receive(from: string, t: number, world: WorldFields | undefined, recvMs: number): void {
    this.lastFrom.set(from, recvMs);
    // Things we just let go of: their copy slides on from where ours was (no jump back).
    const letGo = new Map<number, { x: number; z: number }>();
    const toMe = new Set<number>();
    /** Ids the sender says it took over: our copy follows them, not the phone that let go. */
    const claims = new Set<number>();
    for (const [id, to] of world?.ho ?? []) {
      if (to === this.myId) toMe.add(id);
      if (to === from) claims.add(id);
      if (to === from && this.handTo.get(id)?.to === from) {
        // They took over something we offered them: let ours go (their copy comes from their messages).
        this.handTo.delete(id);
        const c = this.game.life.traffic.cars.find((q) => q.nid === id);
        if (c) {
          letGo.set(id, { x: c.x, z: c.z });
          this.game.life.traffic.remove(c);
        }
        const p = this.game.life.peds.peds.find((q) => q.nid === id);
        if (p) {
          letGo.set(id, { x: p.x, z: p.z });
          this.game.life.peds.remove(p);
        }
      }
    }
    // Copies only for what we could see (friends far off send things near other friends).
    const me = this.hooks.members().find((m) => m.id === this.myId);
    const inView = (x: number, z: number, range: number, drawn: boolean): boolean =>
      !me || Math.hypot(x - me.x, z - me.z) <= range + (drawn ? VIEW_KEEP_M : 0);
    // A copy changes phones only when the new one says it took it, or the old one went quiet;
    // until the old phone sees that answer both send it, and we ignore the old one.
    const switchTo = (id: number, seen: number): boolean => claims.has(id) || recvMs - seen > ORPHAN_MS;
    const cars = world?.cars ?? [];
    const here = new Set<number>();
    /** Copies of this friend's things to let go: not on a full message, or named as gone, or out of our view. */
    const off = new Set(world?.off), far = new Set<number>();
    const over = (id: number, named: ReadonlySet<number>): boolean => (world?.part ? off.has(id) || far.has(id) : !named.has(id));
    for (const c of cars) {
      if (this.gone.has(c.id)) continue; // someone took it: its phone lets go in a moment
      const mine = this.game.life.traffic.cars.find((q) => q.nid === c.id);
      if (mine) {
        // Both of us run it: we handed it to them and they took it, or two phones adopted it.
        if (!this.yieldTo(c.id, from)) continue;
        letGo.set(c.id, { x: mine.x, z: mine.z });
        this.game.life.traffic.remove(mine);
      } else if (this.game.life.cops.cops.some((q) => q.nid === c.id) || this.game.combat.bossCar?.nid === c.id) continue;
      if (toMe.has(c.id) && !c.cop) {
        // Offered to us: run it here from now on (same id, so friends see no change). It
        // starts from their latest state and slides there from where we drew it.
        const was = this.cars.get(c.id);
        const drawn = was ? { x: was.x, z: was.z } : null;
        this.dropCar(c.id);
        const a = this.game.life.traffic.adopt(c);
        if (a) {
          this.took.set(c.id, { at: performance.now(), from });
          if (drawn) a.nudge(...blendFrom(drawn, a));
        }
        continue;
      }
      let g = this.cars.get(c.id);
      if (g && g.from !== from && !switchTo(c.id, g.seen)) continue;
      if (!inView(c.x, c.z, VIEW_CARS_M, !!g)) {
        far.add(c.id);
        continue;
      }
      here.add(c.id);
      const seed = letGo.get(c.id);
      if (!g) {
        g = new GhostCar(c.id, from);
        this.cars.set(c.id, g);
      } else if (g.from !== from) {
        // Changed phones: slide from where we drew it to its new owner's track.
        g.from = from;
        g.track.clear();
        g.seed = { x: g.x, z: g.z };
      }
      this.setLook(g, c);
      if (seed) {
        g.seed = seed;
        g.x = seed.x;
        g.z = seed.z;
        g.mesh?.position.set(seed.x, g.y, seed.z);
      }
      g.track.push({ t, x: c.x, z: c.z, y: c.y, h: c.h, v: c.v });
      g.seen = recvMs;
    }
    // Whatever this friend ran and no longer sends is gone (driven off, handed on).
    for (const [id, g] of this.cars) if (g.from === from && over(id, here)) this.dropCar(id);
    const peds = world?.peds ?? [];
    const herePeds = new Set<number>();
    for (const p of peds) {
      const mine = this.game.life.peds.peds.find((q) => q.nid === p.id);
      if (mine) {
        if (!this.yieldTo(p.id, from)) continue;
        letGo.set(p.id, { x: mine.x, z: mine.z });
        this.game.life.peds.remove(mine);
      }
      if (toMe.has(p.id)) {
        this.peds.delete(p.id);
        if (this.game.life.peds.adopt(p)) this.took.set(p.id, { at: performance.now(), from });
        continue;
      }
      let g = this.peds.get(p.id);
      if (g && g.from !== from && !switchTo(p.id, g.seen)) continue;
      if (!inView(p.x, p.z, VIEW_PEDS_M, !!g)) {
        far.add(p.id);
        continue;
      }
      herePeds.add(p.id);
      const seed = letGo.get(p.id);
      if (!g) {
        g = new GhostPed(p.id, from);
        g.x = seed?.x ?? p.x;
        g.z = seed?.z ?? p.z;
        g.seed = seed ?? null;
        this.peds.set(p.id, g);
      } else if (g.from !== from) {
        g.from = from;
        g.track.clear();
        g.seed = { x: g.x, z: g.z };
      }
      g.info = p;
      const l = g.track.last;
      g.track.push({ t, x: p.x, z: p.z, y: p.y, h: p.a, v: l && !p.down ? walkSpeed(l, p, t - l.t) : 0 });
      g.seen = recvMs;
    }
    for (const [id, g] of this.peds) if (g.from === from && over(id, herePeds)) this.peds.delete(id);
    const hereOffs = new Set<number>();
    for (const o of world?.offs ?? []) {
      if (this.game.combat.officers.list.some((q) => q.nid === o.id)) continue;
      let g = this.offs.get(o.id);
      if (!inView(o.x, o.z, VIEW_CARS_M, !!g)) continue;
      hereOffs.add(o.id);
      if (!g) {
        g = new GhostOfficer(o.id, from, this.scene, o);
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
    this.game.combat.gangFrom(from, world?.gang, t, recvMs, this.earlier(from));
    const stars = world?.heat ?? 0;
    if ((this.heat.get(from) ?? 0) !== stars) {
      this.heat.set(from, stars);
      this.onHeat(from, stars);
    }
    if (world?.rep) for (const r of world.rep) this.apply(r, from, recvMs);
    if (world?.th) for (const th of world.th) this.throwQueue.push({ at: recvMs + this.hooks.delayMs(from) * 0.8, th, from });
  }

  /** A friend left the room: their copies go (task S.7 lets the nearest player carry on). */
  forget(from: string): void {
    // Their traffic and people carry on with the nearest player left (adopted in plan);
    // their cops chased them, so those go.
    this.lastFrom.delete(from);
    for (const [id, g] of this.offs) if (g.from === from) this.dropOfficer(id);
    this.heat.delete(from);
  }

  /** Did this friend join the room before us? */
  private earlier(from: string): boolean {
    const mine = this.hooks.joinedAt(this.myId), theirs = this.hooks.joinedAt(from);
    return mine !== null && theirs !== null && keeper({ id: this.myId, joinedAt: mine }, { id: from, joinedAt: theirs }) === from;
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
    // A knock's echo comes back after about one send interval each way plus the drawing delay.
    GhostCar.holdS = (2 * delay) / 1000;
    while (this.throwQueue.length && this.throwQueue[0].at <= nowMs) {
      const q = this.throwQueue.shift()!;
      this.game.combat.remoteThrow(q.th, q.from);
    }
    this.planT -= dt;
    if (this.planT <= 0) {
      this.planT = 0.5;
      this.plan(nowMs);
    }
    this.carBumpers.length = 0;
    for (const [id, g] of this.cars) {
      // Gone quiet, or the boss's SUV that this phone took over.
      if (nowMs - g.seen > GHOST_STALE_MS || id === this.game.combat.bossCar?.nid) {
        this.dropCar(id);
        continue;
      }
      g.place(dt, this.hooks.senderTime(g.from, nowMs), this.hooks.delayMs(g.from));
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
      g.place(dt, this.hooks.senderTime(g.from, nowMs), this.hooks.delayMs(g.from));
      this.pedList.push(g);
      // Our traffic stops for friends' people in the road, as for ours.
      if (g.info.road) inRoad.push({ body: { x: g.x, z: g.z, a: g.a, type: 'bike' }, down: g.down });
    }
    this.game.life.peds.extra = this.pedList;
    const gang = this.game.combat.gang;
    if (gang?.mode === 'watch') gang.watch(dt, this.hooks.senderTime(gang.from, nowMs), this.hooks.delayMs(gang.from));
    this.officerList.length = 0;
    for (const [id, g] of this.offs) {
      if (nowMs - g.seen > GHOST_STALE_MS) {
        this.dropOfficer(id);
        continue;
      }
      const f = g.fig;
      if (g.place(dt, this.hooks.senderTime(g.from, nowMs), this.hooks.delayMs(g.from))) this.onOfficerShot(f.x, f.y, f.z, f.a);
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
    for (const [id, at] of this.gone) if (nowMs - at > GONE_MS) this.gone.delete(id);
    for (const [id, at] of this.myTakes) if (nowMs - at > TAKE_RACE_MS) this.myTakes.delete(id);
    // Back from a hidden page we keep what we still run: what friends took while we were
    // away was let go when their answer came (receive), even while hidden.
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
      if (g.info.cop || this.game.combat.isBossSuv(g) || !gone(g.from)) continue;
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

  /** We took a friend's traffic vehicle (borrowed or carjacked): their phone lets it go. */
  take(g: GhostCar): void {
    const now = performance.now();
    this.report({ k: 'take', id: g.nid });
    this.gone.set(g.nid, now);
    this.myTakes.set(g.nid, now);
    this.dropCar(g.nid);
  }

  /** People near (x, z) run on friends' screens too; at most one report per spot every 0.5 s. */
  scare(x: number, z: number, r: number): void {
    const now = performance.now();
    const l = this.lastScare;
    if (now - l.at < 500 && Math.hypot(x - l.x, z - l.z) < 15) return;
    this.lastScare = { at: now, x, z };
    this.report({ k: 'scare', x, z, r });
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
  private apply(r: Report, from: string, recvMs: number): void {
    const life = this.game.life;
    if (r.k === 'scare') {
      life.peds.scare(r.x, r.z, r.r); // our people run; friends' phones scare theirs
      return;
    }
    if (r.k === 'take') {
      // A friend took this traffic vehicle: whoever runs it lets it go, copies go too.
      this.gone.set(r.id, recvMs);
      const a = life.traffic.cars.find((c) => c.nid === r.id);
      if (a) life.traffic.remove(a);
      this.handTo.delete(r.id);
      this.took.delete(r.id);
      this.dropCar(r.id);
      // We took it too, at the same moment: the earlier joiner keeps it (every phone agrees).
      const at = this.myTakes.get(r.id);
      if (at !== undefined && recvMs - at < TAKE_RACE_MS) {
        const mine = this.hooks.joinedAt(this.myId);
        const theirs = this.hooks.joinedAt(from);
        if (mine !== null && theirs !== null && keeper({ id: this.myId, joinedAt: mine }, { id: from, joinedAt: theirs }) === from) {
          this.myTakes.delete(r.id);
          this.onLostTake(r.id);
        }
      }
      return;
    }
    if (r.k === 'shove' || r.k === 'damage' || r.k === 'fling') {
      const boss = this.game.combat.bossCar;
      const a: Agent | undefined = life.traffic.cars.find((c) => c.nid === r.id) ?? life.cops.cops.find((c) => c.nid === r.id) ?? (boss?.nid === r.id ? boss : undefined);
      if (!a) return;
      if (r.k === 'shove') a.shove(r.dx, r.dz);
      else if (r.k === 'fling') a.fling(r.vx, r.vz);
      else {
        const cop = life.isCop(a);
        const was = a.wreck;
        if (r.side) addDent(a.mesh, r.side); // the side the friend hit, before the damage look
        this.game.combat.damageAgent(a, r.n, cop, false);
        // F.9: a friend wrecked a cop that was hunting us.
        if (cop && was <= 0 && a.wreck > 0) this.onFriendCop(from);
      }
    } else if (r.k === 'knock') {
      const p = life.peds.peds.find((q) => q.nid === r.id);
      if (p) life.peds.knock(p, r.x, r.z);
    } else if (r.k === 'guard') {
      const gang = this.game.combat.gang;
      if (gang?.mode === 'run') this.game.combat.gangHitByFriend(r.id, r.n, { x: r.x, z: r.z }, r.f);
    } else if (r.k === 'officer') {
      const o = this.game.combat.officers.list.find((q) => q.nid === r.id);
      if (o && !o.hp.isDown) this.game.combat.officers.hit(o, r.n);
      const man = this.game.combat.street.list.find((q) => q.nid === r.id);
      if (man) this.game.combat.street.hit(man, r.n, null, 0);
    }
  }

  private setLook(g: GhostCar, c: WireCar): void {
    const old = g.info;
    if (!g.mesh || !old || old.type !== c.type || old.ci !== c.ci || old.cop !== c.cop || old.people !== c.people) {
      if (g.mesh) this.scene.remove(g.mesh);
      const colour = c.cop ? 0xf4f1ea : vehicleColour(c.type, c.ci), mesh = buildVehicleMesh(c.type, colour);
      setRider(mesh, riderLook(colour, c.type));
      if (c.cop) setCopLook(mesh, c.block, c.people > 0);
      else addPassengers({ mesh, type: c.type, colour, people: 0 }, c.people);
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
      setDentMask(mesh, c.dents);
      return;
    }
    const looked = old.hp !== c.hp || old.blown !== c.blown;
    if (looked) setDamageLook(g.mesh, c.hp, c.blown); // (at full health this clears the dents)
    if (looked || old.dents !== c.dents) setDentMask(g.mesh, c.dents);
    if (old.hp !== c.hp) g.dmgSent = 0; // its phone has counted our hits so far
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
    if (g.mesh) this.scene.remove(g.mesh); // bodies are shared: nothing to free
    this.cars.delete(id);
  }
}

function clamp(n: number, m: number): number {
  return Math.max(-m, Math.min(m, n));
}

/** One of our vehicles for the wire. */
export function wireCar(c: Agent, cop: boolean, block: boolean): WireCar {
  return { id: c.nid, type: c.type, ci: c.ci, cop, block, x: c.x, z: c.z, y: c.y, h: c.a, v: c.speed, hp: c.hp, wreck: c.wreck > 0, blown: c.blown, people: c.people, dents: dentMask(c.mesh) };
}

/** One of our people for the wire. */
export function wirePed(p: Ped, road: boolean): WirePed {
  return { id: p.nid, x: p.x, z: p.z, y: p.y, a: p.a, shirt: p.shirt, down: p.down > 0, run: p.flee > 0, road };
}

