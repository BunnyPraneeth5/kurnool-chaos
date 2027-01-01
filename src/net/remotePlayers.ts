import * as THREE from 'three';
import { OnFootPlayer } from '../player/onFoot';
import { playerLook } from '../people/figure';
import { buildVehicleMesh, isOpen, setCopBody, setCopLamps, seatedFigure, dentMask, setDamageLook, setDentMask, setRider } from '../vehicles/models';
import { decodeActs } from './acts';
import { VEHICLES, type VehicleType } from '../vehicles/params';
import type { Bumper } from '../vehicles/hull';
import type { Vehicle } from '../vehicles/vehicle';
import type { BodyId } from '../vehicles/models';
import { setPoliceLook } from '../modes/visuals';
import { SnapshotBuffer, STALE_MS, interpDelayMs, type NetState, type Pose } from './interp';
import { updateBrakeLights } from './lights';
import { pickupEdge } from './pickupLink';
import { setAmbulanceLights } from '../modes/visuals';
import type { FriendBody } from '../combat/combat';
import { setBodyHook, startPickup, stopPickup } from '../combat/pickup';
import type { Siren } from '../vehicles/ambulance';
import type { CollisionWorld } from '../map/collision';
import { cssColour, playerColour, type PlayerInfo } from './roomTypes';

// Friends in the room: interpolated car or on-foot figure plus a name tag.
// Parked cars sit on the same spots on every screen, so when a friend drives
// parked car k we hide our copy of it, draw theirs in its colour, and leave it
// where they park it.

const TAG_RANGE = 300; // m
const TAG_HEIGHT_FOOT = 2.5;
const TAG_ABOVE_ROOF = 0.65;
const TAG_ROW = 15; // px: people in one vehicle, name over name
const BUBBLE_MS = 4500;

/** Names get smaller and fainter with distance, so a friend far away does not cover the road. */
export function tagLook(dist: number): { scale: number; alpha: number } {
  const k = Math.min(1, Math.max(0, (dist - 15) / 85));
  return { scale: 1 - 0.22 * k, alpha: 0.95 - 0.35 * k };
}

const at = new THREE.Vector3();
/** A name over somebody's head, `up` px higher for people sharing a vehicle; hidden when out of the picture. */
export function placeNameTag(tag: HTMLElement, nick: HTMLElement, camera: THREE.Camera, p: { x: number; y: number; z: number }, w: number, h: number, range: number, up = 0): void {
  at.set(p.x, p.y, p.z);
  const dist = at.distanceTo(camera.position);
  at.project(camera);
  if (at.z > 1 || dist > range || Math.abs(at.x) > 1.2 || Math.abs(at.y) > 1.2) {
    tag.hidden = true;
    return;
  }
  tag.hidden = false;
  const { scale, alpha } = tagLook(dist);
  tag.style.transform = `translate(${(((at.x + 1) / 2) * w).toFixed(1)}px, ${(((1 - at.y) / 2) * h - up * scale).toFixed(1)}px) translate(-50%, -100%) scale(${scale.toFixed(2)})`;
  nick.style.opacity = alpha.toFixed(2);
}

/** Stand our copy of a vehicle where a friend left it: on the ground, or on the bridge they were on. */
export function standAt(c: Vehicle, at: { x: number; y: number; z: number; h: number }, world: CollisionWorld): void {
  c.x = at.x;
  c.y = at.y;
  c.z = at.z;
  c.a = c.va = at.h;
  c.settle(world);
  c.sync();
}

/** Someone sitting in a vehicle, and which one. */
interface Seated {
  obj: THREE.Object3D;
  host: THREE.Object3D;
  type: VehicleType;
  seat: number;
  slot: number;
}

interface View {
  info: PlayerInfo;
  buf: SnapshotBuffer;
  figure: OnFootPlayer;
  car: THREE.Object3D | null;
  /** -1 on foot, k = driving our parked vehicle k, -2 = another vehicle */
  carIndex: number;
  carType: VehicleType | null;
  /** the colour it is drawn in */
  carColour: number;
  tag: HTMLDivElement;
  nick: HTMLSpanElement;
  bubble: HTMLSpanElement;
  /** their police stars (Phase S): ★ over the name */
  stars: HTMLSpanElement;
  bubbleUntil: number;
  blocked: boolean;
  police: boolean;
  last: Pose | null;
  /** Riding: the seated figure in the driver's vehicle. */
  seated: Seated | null;
  /** Their gun was firing in the last pose (draw a tracer when it starts again). */
  firing: boolean;
  /** Knocked out in the last pose (the pick-up ambulance runs while true). */
  down: boolean;
  /** The pick-up ambulance has the body: hide the figure. */
  bodyHidden: boolean;
  /** Ambulance lights as last set, and on which mesh. */
  lampMesh: THREE.Object3D | null;
  lampOn: boolean;
}

export class RemotePlayers {
  private readonly views = new Map<string, View>();
  /** Snapshots that arrived before the sender's presence did. */
  private readonly early = new Map<string, SnapshotBuffer>();
  /** Where friends' vehicles are drawn this frame; you bounce off these. */
  readonly carColliders: Bumper[] = [];
  private readonly v3 = new THREE.Vector3();
  /** A friend fired a gun (task M.9): draw their tracer. */
  onShot: (x: number, y: number, z: number, a: number) => void = () => {};

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    private readonly myId: string,
    private readonly parked: readonly Vehicle[],
    private readonly myCar: () => Vehicle | null,
    /** the friend we ride with, and our seat */
    private readonly myRide: () => { driver: string; seat: number } | null,
    private readonly world: CollisionWorld,
  ) {
    // The pick-up ambulance hides and shows a friend's knocked-out body through this.
    setBodyHook((key, hidden) => {
      const v = this.views.get(key);
      if (!v) return;
      v.bodyHidden = hidden;
      if (hidden) v.figure.figure.visible = false;
    });
  }

  /** Friends driving an ambulance with the siren on, as drawn this frame (Game copies them; objects reused). */
  readonly sirens: Siren[] = [];
  private readonly sirenPool: Siren[] = [];

  private mySlot = 0;

  setPlayers(list: PlayerInfo[]): void {
    const ids = new Set<string>();
    for (const p of list) {
      if (p.id === this.myId) {
        this.mySlot = p.slot;
        continue;
      }
      ids.add(p.id);
      const v = this.views.get(p.id);
      if (v) {
        v.info = p;
        v.nick.textContent = p.nick;
        v.nick.style.borderLeft = `2px solid ${cssColour(playerColour(p.slot))}`;
      } else {
        this.views.set(p.id, this.makeView(p));
      }
    }
    for (const [id, v] of this.views) if (!ids.has(id)) this.remove(id, v);
  }

  push(s: NetState, recvMs: number): void {
    const v = this.views.get(s.id);
    if (v) {
      v.buf.push(s, recvMs);
      return;
    }
    let b = this.early.get(s.id);
    if (!b) {
      if (this.early.size > 16) this.early.clear();
      this.early.set(s.id, (b = new SnapshotBuffer()));
    }
    b.push(s, recvMs);
  }

  /** Hide a player on this screen only: no model, no tag, not solid. */
  setBlocked(id: string, blocked: boolean): void {
    const v = this.views.get(id);
    if (!v) return;
    v.blocked = blocked;
    if (blocked) {
      this.setCar(v, -1, null);
      this.hide(v);
    }
  }

  /** Speech bubble over a friend's name tag (chat line or emote). */
  say(id: string, text: string, nowMs: number): void {
    const v = this.views.get(id);
    if (!v || v.blocked) return;
    v.bubble.textContent = text;
    v.bubbleUntil = nowMs + BUBBLE_MS;
  }

  /** A friend's police stars over their name (task S.5). */
  setStars(id: string, n: number): void {
    const v = this.views.get(id);
    if (!v) return;
    v.stars.textContent = '★'.repeat(Math.max(0, Math.min(5, n)));
    v.stars.hidden = n <= 0;
  }

  /** Game rounds: police light bar on their car and a police name tag. */
  setPolice(id: string, on: boolean): void {
    const v = this.views.get(id);
    if (!v || v.police === on) return;
    v.police = on;
    setPoliceLook(v.car, on);
    v.nick.classList.toggle('police', on);
  }

  /** Team games: their name on their team's colour (null: as always). */
  setTeam(id: string, colour: string | null): void {
    const v = this.views.get(id);
    if (v && v.nick.dataset.team !== (colour ?? '')) {
      v.nick.dataset.team = colour ?? '';
      v.nick.style.background = colour ?? '';
    }
  }

  /** Where a friend is (even if blocked), for game rules; null if not seen for a while. */
  posOf(id: string): { x: number; z: number } | null {
    const v = this.views.get(id);
    if (!v || !v.last || performance.now() - v.buf.lastRecv > STALE_MS) return null;
    return { x: v.last.x, z: v.last.z };
  }

  /** Friends drawn on this screen, on foot or driving (not riding): what you can hit. */
  bodies(): FriendBody[] {
    const out: FriendBody[] = [];
    const now = performance.now();
    for (const v of this.views.values()) {
      const p = v.last;
      if (v.blocked || !p || p.mode === 'ride' || now - v.buf.lastRecv > STALE_MS) continue;
      const acts = decodeActs(p.mode === 'foot' ? (p.a ?? 0) : 0);
      if (acts.down) continue;
      out.push({ id: v.info.id, x: p.x, y: p.y, z: p.z, type: p.mode, a: p.h, v: p.v, crouched: acts.crouch, rolling: acts.roll });
    }
    return out;
  }

  /** A friend's clock at our local time (for drawing the things they run), or null. */
  senderTime(id: string, nowMs: number): number | null {
    return this.views.get(id)?.buf.senderNow(nowMs) ?? this.early.get(id)?.senderNow(nowMs) ?? null;
  }

  /** How far in the past this friend is drawn, ms; null if not drawn yet. */
  delayOf(id: string): number | null {
    return this.views.get(id)?.buf.delayMs || null;
  }

  /** The moment of a friend's clock that is on the screen, or null. */
  shownTime(id: string, nowMs: number): number | null {
    const t = this.senderTime(id, nowMs), d = this.delayOf(id);
    return t === null || d === null ? null : t - d;
  }

  /** Is a friend drawn driving parked vehicle `index`? */
  drivenHere(index: number): boolean {
    for (const v of this.views.values()) if (v.carIndex === index && v.car) return true;
    return false;
  }

  /** Where a friend is drawn right now, or null if we cannot see them. */
  poseOf(id: string): Pose | null {
    const v = this.views.get(id);
    if (!v || v.blocked || performance.now() - v.buf.lastRecv > STALE_MS) return null;
    return v.last;
  }

  /** Ourselves in a friend's open vehicle, as we see it. */
  private mySeat: Seated | null = null;

  update(dt: number, nowMs: number, playerCount: number): void {
    const start = interpDelayMs(playerCount);
    this.carColliders.length = 0;
    this.sirens.length = 0;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const ride = this.myRide();
    for (const v of this.views.values()) {
      if (v.blocked) continue;
      v.bubble.hidden = nowMs > v.bubbleUntil;
      const stale = nowMs - v.buf.lastRecv > STALE_MS;
      const pose = stale ? null : v.buf.sample(nowMs, v.buf.drawDelay(nowMs, start));
      if (!pose) {
        this.hide(v);
        continue;
      }
      this.trackDown(v, pose.mode === 'foot' && decodeActs(pose.a ?? 0).down, pose);
      if (pose.mode === 'ride') {
        // Sitting in a friend's vehicle (or ours): drawn in its seat, tag above it.
        this.setCar(v, -1, null);
        v.figure.figure.visible = false;
        const host = this.vehicleOf(pose.ride ?? '');
        v.seated = this.sit(v.seated, host, pose.seat ?? 1, v.info.slot);
        v.last = pose;
        if (host) {
          host.mesh.getWorldPosition(this.v3);
          // In the same vehicle as us no name is needed: it would stand in front of the road.
          this.mate(v, pose.ride === (ride?.driver ?? this.myId));
          this.placeTag(v, { ...pose, x: this.v3.x, y: this.v3.y, z: this.v3.z }, w, h, VEHICLES[host.type].roof + TAG_ABOVE_ROOF, pose.seat ?? 1);
        } else v.tag.hidden = true;
        continue;
      }
      v.seated = this.sit(v.seated, null);
      this.mate(v, ride?.driver === v.info.id);
      // -1 on foot, k = our parked vehicle k, -2 = some other vehicle.
      this.setCar(v, pose.mode === 'foot' ? -1 : pose.car >= 0 ? pose.car : -2, pose);
      if (pose.mode !== 'foot' && v.car) {
        v.figure.figure.visible = false;
        v.car.visible = true;
        v.car.position.set(pose.x, pose.y, pose.z);
        v.car.rotation.y = pose.h;
        // Their vehicle's damage (task M.12).
        const vd = pose.vd ?? 100;
        setDamageLook(v.car, vd, vd < 0);
        if (dentMask(v.car) !== (pose.vm ?? 0)) setDentMask(v.car, pose.vm ?? 0); // after the look: full health clears dents
        updateBrakeLights(v.car, pose.v, dt);
        if (pose.mode === 'ambulance') {
          const on = pose.sn === 1 && vd > 0;
          if (v.lampMesh !== v.car || v.lampOn !== on) {
            v.lampMesh = v.car;
            v.lampOn = on;
            setAmbulanceLights(v.car, on);
          }
          if (on) {
            const s = this.sirenPool[this.sirens.length] ?? (this.sirenPool[this.sirens.length] = { x: 0, z: 0, a: 0, speed: 0 });
            s.x = pose.x;
            s.z = pose.z;
            s.a = pose.h;
            s.speed = pose.v;
            s.of = v.info.id;
            this.sirens.push(s);
          }
        }
        this.carColliders.push({ x: pose.x, z: pose.z, a: pose.h, type: pose.mode, id: v.info.id, speed: pose.v });
      } else {
        if (v.car) v.car.visible = false;
        const f = v.figure;
        f.figure.visible = !v.bodyHidden;
        f.x = pose.x;
        f.z = pose.z;
        f.y = pose.y;
        f.a = pose.h;
        const acts = decodeActs(pose.a ?? 0);
        f.setActs(acts);
        f.animate(dt, pose.v);
        f.sync();
        if (acts.fire && !v.firing) this.onShot(f.x, f.y, f.z, f.a);
        v.firing = acts.fire;
      }
      v.last = pose;
      this.placeTag(v, pose, w, h);
    }
    const host = ride && this.vehicleOf(ride.driver);
    this.mySeat = this.sit(this.mySeat, host && isOpen(host.type, host.mesh.userData.model as BodyId | undefined) ? host : null, ride?.seat, this.mySlot);
  }

  // --- internals ---

  /** The vehicle a player is driving as drawn here: our own, or a friend's model. */
  private vehicleOf(id: string): { mesh: THREE.Object3D; type: VehicleType } | null {
    if (id === this.myId) {
      const c = this.myCar();
      return c ? { mesh: c.mesh, type: c.type } : null;
    }
    const d = this.views.get(id);
    return d && d.car && d.carType && d.car.visible ? { mesh: d.car, type: d.carType } : null;
  }

  /** Put the player of this slot in a seat (or take them out with host null); returns who sits there now. */
  private sit(s: Seated | null, host: { mesh: THREE.Object3D; type: VehicleType } | null, seat = 1, slot = 0): Seated | null {
    if (s && host && s.host === host.mesh && s.type === host.type && s.seat === seat && s.slot === slot && s.obj.parent === host.mesh) return s;
    s?.obj.removeFromParent();
    if (!host) return null;
    const obj = seatedFigure(host.type, seat, playerColour(slot), host.mesh.userData.model as BodyId | undefined);
    host.mesh.add(obj);
    return { obj, host: host.mesh, type: host.type, seat, slot };
  }

  /** Riders in a player's vehicle as seen here (seat numbers). */
  seatsTaken(driver: string, except: string): number[] {
    const out: number[] = [];
    for (const v of this.views.values()) {
      if (v.info.id === except || !v.last || v.last.mode !== 'ride' || v.last.ride !== driver) continue;
      if (performance.now() - v.buf.lastRecv > STALE_MS) continue;
      out.push(v.last.seat ?? 1);
    }
    return out;
  }

  /** F.11 big heads cheat: on every friend's figure too. */
  setBigHeads(on: boolean): void {
    for (const v of this.views.values()) v.figure.setBigHead(on);
  }

  /** Who else claims this seat, and when they joined (the earlier joiner keeps it). */
  seatRivals(driver: string, seat: number, except: string): PlayerInfo[] {
    const out: PlayerInfo[] = [];
    for (const v of this.views.values()) {
      if (v.info.id !== except && v.last?.mode === 'ride' && v.last.ride === driver && v.last.seat === seat && performance.now() - v.buf.lastRecv < STALE_MS) out.push(v.info);
    }
    return out;
  }

  private makeView(p: PlayerInfo): View {
    const figure = new OnFootPlayer(0, 0, 0, playerLook(playerColour(p.slot)));
    figure.figure.visible = false;
    this.scene.add(figure.figure);
    const tag = document.createElement('div');
    tag.className = 'nametag';
    const bubble = document.createElement('span');
    bubble.className = 'bubble';
    bubble.hidden = true;
    const stars = document.createElement('span');
    stars.className = 'stars';
    stars.hidden = true;
    const nick = document.createElement('span');
    nick.className = 'nick';
    nick.textContent = p.nick;
    nick.style.borderLeft = `2px solid ${cssColour(playerColour(p.slot))}`;
    tag.append(bubble, stars, nick);
    tag.hidden = true;
    document.body.append(tag);
    const buf = this.early.get(p.id) ?? new SnapshotBuffer();
    this.early.delete(p.id);
    return { info: p, buf, figure, car: null, carIndex: -1, carType: null, carColour: -1, tag, nick, bubble, stars, bubbleUntil: 0, blocked: false, police: false, last: null, seated: null, firing: false, down: false, bodyHidden: false, lampMesh: null, lampOn: false };
  }

  /** Switch which parked car (if any) this friend is driving. */
  private setCar(v: View, index: number, pose: Pose | null): void {
    const type = index === -1 || !pose || pose.mode === 'foot' || pose.mode === 'ride' ? null : pose.mode;
    const black = type === 'suv' && pose?.sn === 1; // a stolen black SUV of the police (A.15b)
    // A parked vehicle has its own colour; any other one's colour comes with the message.
    const shared = this.parked[index];
    const colour = type ? (shared ? shared.colour : (pose?.c ?? playerColour(v.info.slot))) : -1;
    if (index === v.carIndex && type === v.carType && colour === v.carColour && black === (v.car?.userData.model === 'blackSuv')) return;
    // Leaving car k: our copy of it now stands where they left it.
    const old = this.parked[v.carIndex];
    if (old) {
      if (old !== this.myCar() && v.last && v.last.mode !== 'foot') {
        standAt(old, v.last, this.world);
        const vd = v.last.vd ?? 100;
        old.hp = Math.max(0, vd);
        old.blown = vd < 0;
        if (old.hp <= 0 && old.wreck <= 0) old.wreck = 0.001;
        setDamageLook(old.mesh, old.hp, old.blown);
        setDentMask(old.mesh, v.last.vm ?? 0); // the dents stay on the vehicle they leave
      }
      old.mesh.visible = true;
    }
    if (v.car) {
      this.scene.remove(v.car);
      v.car = null;
    }
    v.carIndex = index;
    v.carType = type;
    v.carColour = colour;
    if (!type) return;
    v.car = buildVehicleMesh(type, colour);
    setRider(v.car, playerColour(v.info.slot));
    setPoliceLook(v.car, v.police);
    if (black) {
      setCopBody(v.car);
      setCopLamps(v.car, false);
    }
    this.scene.add(v.car);
    if (shared && shared !== this.myCar()) shared.mesh.visible = false;
  }

  private hide(v: View): void {
    v.seated = this.sit(v.seated, null);
    v.figure.figure.visible = false;
    if (v.car) v.car.visible = false;
    v.tag.hidden = true;
  }

  /** An ambulance comes for a knocked-out friend (not in a fight mode: they are back at once). */
  ambulances = true;

  /** Knock-out start and end of a friend: runs the pick-up ambulance on this phone. */
  private trackDown(v: View, down: boolean, pose: Pose): void {
    const edge = pickupEdge(v.down, down);
    if (!edge) return;
    v.down = down;
    if (edge === 'start' && this.ambulances) startPickup(v.info.id, pose.x, pose.z, this.camera.position);
    else stopPickup(v.info.id);
  }

  private remove(id: string, v: View): void {
    if (v.down) stopPickup(id); // their figure must never stay hidden
    v.bodyHidden = false;
    v.seated = this.sit(v.seated, null);
    this.setCar(v, -1, null);
    this.scene.remove(v.figure.figure);
    v.tag.remove();
    this.views.delete(id);
  }

  /** In our vehicle: only what they say shows, not their name. */
  private mate(v: View, on: boolean): void {
    if (v.nick.hidden !== on) v.nick.hidden = on;
  }

  /** `row`: how many names up, for the people riding in one vehicle. */
  private placeTag(v: View, pose: Pose, w: number, h: number, above?: number, row = 0): void {
    const lift = above ?? (pose.mode === 'foot' || pose.mode === 'ride' ? TAG_HEIGHT_FOOT : VEHICLES[pose.mode].roof + TAG_ABOVE_ROOF);
    placeNameTag(v.tag, v.nick, this.camera, { x: pose.x, y: pose.y + lift, z: pose.z }, w, h, TAG_RANGE, row * TAG_ROW);
  }
}
