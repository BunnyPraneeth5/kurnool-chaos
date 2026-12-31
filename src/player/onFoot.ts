import * as THREE from 'three';
import { solid } from '../world/surfaces';
import { softRound } from '../world/soft';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CollisionWorld } from '../map/collision';
import { shoeLift } from '../map/standing';
import type { MoveInput } from './input';
import { playerMaterial as vertexMat } from './playerModels';
import { Person, playerLook, type Look } from '../people/figure';
import type { Doing, Hold } from '../people/motion';
import { NO_ACTS, type Acts, type EmoteId } from '../net/acts';
import { WEAPONS, type WeaponId } from '../combat/weapons';
import { Tumble } from '../combat/tumble';

// On-foot player ported from the demo: a person (src/people), tank-style controls
// (forward/back walks, left/right turns), Shift to run. Task M.6 adds jumping (onto vehicle
// roofs and over low walls), crouching, a dodge roll and emotes; M.7 to M.9 falling down,
// swings and a weapon in hand. Friends' figures use the same class (setActs).
// Heading convention: forward = (sin a, cos a).

const WALK = 5; // m/s
const RUN = 9; // m/s
const CROUCH = 2; // m/s
const TURN = 2.8; // rad/s
export const PLAYER_RADIUS = 0.5;
export const DEFAULT_PLAYER_SHIRT = 0x357e84;
/** Jump: up speed and gravity give a peak of about 1.4 m and 0.75 s in the air. */
const JUMP_V = 7.4;
const GRAVITY = 20;
const ROLL_S = 0.45;
const ROLL_SPEED = 10;
const EMOTE_S = 3;
/** The body pivots at the waist (rolls and falls turn round it). */
const HIP = 0.9;
/** F.2: after a knock that did not knock you out, lie this long before getting up. */
const GET_UP_S = 0.9;
const UP = new THREE.Vector3(0, 1, 0);
const axis = new THREE.Vector3();
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();

// Draw calls: a person is one mesh (words on clothes one more), a held weapon one mesh. Geometries are cached.
/** F.6 natukodi pulusu: the same colours, flushed red. */
const redMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: 0xff5a46, emissive: 0x3a0800 });
const shadowGeo = new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ map: softRound(), color: 0x140f1c, transparent: true, opacity: 0.75, depthWrite: false });
const geoCache = new Map<string, THREE.BufferGeometry>();

/** A box with one colour baked in, moved to (x, y, z). */
function colouredBox(w: number, h: number, d: number, x: number, y: number, z: number, colour: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const c = new THREE.Color(colour);
  const n = g.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

/** Several coloured boxes as one cached geometry. */
function merged(key: string, parts: () => THREE.BufferGeometry[]): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    const list = parts();
    g = mergeGeometries(list) ?? list[0];
    for (const p of list) if (p !== g) p.dispose();
    geoCache.set(key, g);
  }
  return g;
}

/** A small model of a weapon held in the right hand (null for fists): one mesh. */
function weaponModel(id: WeaponId, material: THREE.Material): THREE.Mesh | null {
  const parts: THREE.BufferGeometry[] = [];
  const part = (w: number, h: number, d: number, c: number, z: number, y = 0): void => {
    parts.push(colouredBox(w, h, d, 0, y, z, c));
  };
  switch (id) {
    case 'bat':
      part(0.07, 0.07, 0.3, 0x3b2a1a, 0.08);
      part(0.12, 0.05, 0.62, 0xd9b97a, 0.52);
      break;
    case 'lathi':
      part(0.06, 0.06, 1.5, 0xa77b3f, 0.45);
      break;
    case 'pistol':
      part(0.08, 0.13, 0.12, 0x232833, 0);
      part(0.07, 0.07, 0.3, 0xf2b33d, 0.14, 0.06);
      break;
    case 'shotgun':
      part(0.08, 0.12, 0.3, 0x5b3a22, -0.05);
      part(0.07, 0.07, 0.6, 0x2c66c4, 0.38, 0.03);
      break;
    case 'balloon':
      part(0.2, 0.22, 0.2, 0x4fa8e8, 0.05);
      break;
    case 'tomato':
      part(0.16, 0.14, 0.16, 0xd8342c, 0.05);
      break;
    case 'cracker':
      part(0.07, 0.07, 0.26, 0xd13b32, 0.08);
      part(0.02, 0.02, 0.08, 0xf2e3a0, 0.24);
      break;
    // F.6
    case 'rifle':
      part(0.08, 0.14, 0.34, 0x6b4a2a, -0.08);
      part(0.07, 0.08, 0.7, 0x2e3a26, 0.42, 0.03);
      part(0.04, 0.06, 0.14, 0x1a1a1a, 0.2, 0.09);
      break;
    case 'rocket':
      part(0.16, 0.16, 1.0, 0x5a6b4a, 0.2, 0.08);
      part(0.12, 0.12, 0.12, 0xd8342c, 0.74, 0.08);
      part(0.06, 0.14, 0.08, 0x232833, 0.05, -0.04);
      break;
    case 'slipper':
      part(0.11, 0.03, 0.26, 0x3d8fd6, 0.08);
      part(0.1, 0.04, 0.03, 0xf2f2f2, 0.12, 0.03);
      break;
    case 'coconut':
      part(0.22, 0.22, 0.24, 0x7a5a32, 0.06);
      break;
    case 'grease':
      part(0.16, 0.2, 0.16, 0x1a1a1a, 0.05);
      part(0.17, 0.04, 0.17, 0xffd21f, 0.05, 0.06);
      break;
    case 'karam':
      part(0.17, 0.17, 0.17, 0xc8201c, 0.05);
      part(0.05, 0.06, 0.05, 0x2f7a2a, 0.05, 0.11);
      break;
    case 'grenade':
      part(0.14, 0.17, 0.14, 0x3f5a2a, 0.05);
      part(0.05, 0.05, 0.06, 0x9a9a9a, 0.05, 0.1);
      break;
    default:
      return null;
  }
  const key = `weapon:${id}`;
  const cached = geoCache.get(key);
  if (cached) for (const p of parts) p.dispose();
  return solid(new THREE.Mesh(cached ?? merged(key, () => parts), material));
}

/** How each weapon sits in the hand. */
function holdOf(id: WeaponId): Hold {
  if (id === 'fists') return 'none';
  if (id === 'bat') return 'bat';
  if (id === 'lathi') return 'stick';
  if (id === 'pistol' || id === 'rocket') return id;
  return WEAPONS[id].kind === 'gun' ? 'long' : 'throw';
}

export interface FootExtras {
  /** Jump pressed this frame. */
  jump: boolean;
  /** Crouch pressed this frame (toggles; while running it rolls instead). */
  crouch: boolean;
  /** Top of a vehicle under (x, z) that someone at feet height y could stand on, or null. */
  roofAt?: (x: number, z: number, y: number) => number | null;
}

export class OnFootPlayer {
  x: number;
  z: number;
  y = 0;
  a: number;
  speed = 0;
  /** up speed while in the air (m/s) */
  vy = 0;
  air = false;
  crouched = false;
  private rollT = 0;
  private emote: EmoteId | null = null;
  private emoteT = 0;
  /** lying down (health ran out, task M.7) */
  down = false;
  private downAnim = 0;
  /** how far the body is down in a dodge roll, 0 to 1 */
  private tuck = 0;
  /** height of the shoes above the ground (roads are drawn a little above it) */
  private lift = 0.12;
  /** F.2: thrown by a hit: flying, bouncing, lying (floppy body). */
  readonly tumble = new Tumble();
  /** F.6: walking and running speed multiplier (natukodi pulusu). */
  speedMul = 1;
  private red = false;
  /** F.11 low gravity cheat: less than 1 jumps higher and floats (hits too). */
  gravityMul = 1;
  private bigHead = false;
  private swingT = 0;
  private fireT = 0;
  /** every third punch is a kick */
  private combo = 0;
  private weapon: WeaponId = 'fists';
  private held: THREE.Mesh | null = null;
  private readonly person: Person;
  private readonly doing: Doing = { speed: 0 };
  readonly figure = new THREE.Group();
  private readonly body = new THREE.Group();

  constructor(x: number, z: number, heading: number, look: Look = playerLook(DEFAULT_PLAYER_SHIRT)) {
    this.x = x;
    this.z = z;
    this.a = heading;
    const b = this.body;
    b.position.y = HIP;
    this.figure.add(b);
    this.person = new Person(look);
    this.person.mesh.position.y = -HIP;
    b.add(this.person.mesh);
    // Officers and gang men come and go: hand back what their bones use on the graphics chip.
    this.figure.addEventListener('removed', () => this.person.rest());
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.2; // above the highest road layer
    shadow.name = 'shadow';
    this.figure.add(shadow);
    this.sync();
  }

  /** Leave the body out of the picture while the camera is squeezed right behind it (the shadow stays). */
  showBody(on: boolean): void {
    this.body.visible = on;
  }

  get rolling(): boolean {
    return this.rollT > 0;
  }

  /** F.2: flying or lying after a hit (no control until back up). */
  get tumbling(): boolean {
    return this.tumble.active;
  }

  /** F.2: thrown along (dirX, dirZ) at `force` m/s by a hit, a blast or a vehicle. */
  knock(dirX: number, dirZ: number, force: number): void {
    if (force <= 0) return;
    this.tumble.launch(dirX, dirZ, force);
    this.crouched = false;
    this.emote = null;
    this.rollT = 0;
    this.air = false;
    this.vy = 0;
  }

  /** F.11 big heads. */
  setBigHead(on: boolean): void {
    if (on === this.bigHead) return;
    this.bigHead = on;
    this.person.setBigHead(on);
  }

  /** F.6: turn the whole figure red (natukodi pulusu) or back. */
  setRed(on: boolean): void {
    if (on === this.red) return;
    this.red = on;
    this.person.setRed(on);
    if (this.held) this.held.material = on ? redMat : vertexMat;
  }

  update(dt: number, inp: MoveInput, world: CollisionWorld, ex: FootExtras = { jump: false, crouch: false }): void {
    this.swingT = Math.max(0, this.swingT - dt);
    this.fireT = Math.max(0, this.fireT - dt);
    this.tumble.gravityMul = this.gravityMul;
    if (this.tumble.active) {
      this.updateTumble(dt, world);
      return;
    }
    if (this.down) {
      inp = { thr: 0, steer: 0, hand: false };
      ex = { ...ex, jump: false, crouch: false };
    }
    // Crouch toggles; pressed while running forward it is a dodge roll instead.
    if (ex.crouch && !this.air && this.rollT <= 0) {
      if (inp.hand && inp.thr > 0.3) {
        this.rollT = ROLL_S;
        this.crouched = false;
      } else this.crouched = !this.crouched;
      this.emote = null;
    }
    if (ex.jump && !this.air && this.rollT <= 0) {
      this.crouched = false;
      this.air = true;
      this.vy = JUMP_V;
      this.emote = null;
    }
    let sp: number;
    if (this.rollT > 0) {
      this.rollT = Math.max(0, this.rollT - dt);
      sp = ROLL_SPEED;
    } else {
      sp = (this.crouched ? CROUCH : inp.hand ? RUN : WALK) * inp.thr * this.speedMul;
      if (sp < 0) sp *= 0.5;
      this.a -= inp.steer * TURN * dt;
    }
    if (Math.abs(inp.thr) > 0.1 && this.emote) this.emote = null;
    if (this.emote && this.emote !== 'dance') {
      this.emoteT -= dt;
      if (this.emoteT <= 0) this.emote = null;
    }
    this.x += Math.sin(this.a) * sp * dt;
    this.z += Math.cos(this.a) * sp * dt;
    // Feet this far above the ground clear low walls, dividers and railings.
    const groundHere = world.heightAt(this.x, this.z, this.y, true);
    const r = world.collide(this.x, this.z, PLAYER_RADIUS, this.y + 0.3, undefined, this.y - groundHere);
    this.x = r.x;
    this.z = r.z;
    this.speed = sp;
    // Ground: the terrain, a deck, or a vehicle roof we came down on.
    let surface = world.heightAt(this.x, this.z, this.y, true);
    const roof = ex.roofAt?.(this.x, this.z, this.y);
    if (roof != null && roof > surface) surface = roof;
    if (this.air) {
      this.vy -= GRAVITY * this.gravityMul * dt;
      this.y += this.vy * dt;
      if (this.y <= surface) {
        this.y = surface;
        this.vy = 0;
        this.air = false;
      }
    } else if (surface < this.y - 0.6 && surface > this.y - 8) {
      // Walked off a roof or a ledge: fall.
      this.air = true;
      this.vy = 0;
    } else if (Math.abs(surface - this.y) > 3) {
      // Big jumps (unstuck, teleports, map changes) snap straight to the ground; small steps blend.
      this.y = surface;
    } else this.y += (surface - this.y) * Math.min(1, dt * 12);
    this.pose(dt, sp);
    this.sync();
  }

  /** F.2: fly, bounce and slide with the tumble, then get up (unless knocked out). */
  private updateTumble(dt: number, world: CollisionWorld): void {
    const d = this.tumble.step(dt);
    if (d.dx !== 0 || d.dz !== 0) {
      const wx = this.x + d.dx, wz = this.z + d.dz;
      const r = world.collide(wx, wz, PLAYER_RADIUS, this.y + 0.3);
      if (Math.abs(r.x - wx) > 1e-3 || Math.abs(r.z - wz) > 1e-3) this.tumble.stopSliding();
      this.x = r.x;
      this.z = r.z;
    }
    const ground = world.heightAt(this.x, this.z, this.y, true);
    if (Math.abs(ground - this.y) > 3) this.y = ground;
    else this.y += (ground - this.y) * Math.min(1, dt * 12);
    this.speed = 0;
    if (!this.down && this.tumble.rest > GET_UP_S) this.tumble.end();
    this.pose(dt, 0);
    this.sync();
  }

  /** Start an emote (stops when you move). */
  startEmote(id: EmoteId): void {
    if (this.down || this.air) return;
    this.emote = id;
    this.emoteT = EMOTE_S;
    this.crouched = false;
  }

  /** Swing (melee or throw). Returns true when this swing is a kick (every third punch). */
  swing(): boolean {
    this.swingT = 0.32;
    this.emote = null;
    this.combo = (this.combo + 1) % 3;
    const kick = this.weapon === 'fists' && this.combo === 0;
    this.person.motion.hit(this.weapon !== 'fists' ? 'swing' : kick ? 'kick' : 'punch', -1);
    return kick;
  }

  /** A gun went off (arm kicks up, friends see a flash). */
  fired(): void {
    this.fireT = 0.25;
    this.emote = null;
  }

  setWeapon(id: WeaponId): void {
    if (id === this.weapon && (this.held !== null) === (id !== 'fists')) return;
    this.weapon = id;
    this.held?.removeFromParent();
    this.held = weaponModel(id, this.red ? redMat : vertexMat);
    if (this.held) {
      // Throwables big in the hand, so you can see what you are about to throw (P.1).
      if (id === 'balloon' || id === 'tomato' || id === 'cracker') this.held.scale.setScalar(1.9);
      this.person.rig.right.item.add(this.held);
    }
  }

  /** Fall down (task M.7) or get back up. */
  setDown(down: boolean): void {
    if (down === this.down) return;
    this.down = down;
    if (!down) this.tumble.end();
    this.crouched = false;
    this.emote = null;
    this.rollT = 0;
  }

  /** What friends need to draw us (state field `a`). */
  acts(): Acts {
    return {
      crouch: this.crouched,
      roll: this.rollT > 0,
      down: this.down || this.tumble.active,
      emote: this.emote,
      weapon: this.weapon,
      swing: this.swingT > 0,
      fire: this.fireT > 0,
    };
  }

  /** A friend's figure: copy what they are doing from their state. */
  setActs(a: Acts = NO_ACTS): void {
    this.crouched = a.crouch;
    if (a.roll && this.rollT <= 0) this.rollT = ROLL_S;
    if (!a.roll && this.rollT > 0.1) this.rollT = 0.1;
    // F.2: a friend going down tumbles here too (their position carries the flight).
    if (a.down && !this.down && !this.tumble.active) this.tumble.launch(-Math.sin(this.a), -Math.cos(this.a), 6);
    this.setDown(a.down);
    if (a.emote !== this.emote) {
      this.emote = a.emote;
      this.emoteT = 99; // the sender ends it
    }
    this.setWeapon(a.weapon);
    if (a.swing && this.swingT <= 0) this.swing();
    if (a.fire && this.fireT <= 0) this.fireT = 0.25;
  }

  /** Friends' figures (no update()): advance the timers, then pose for `speed` m/s. */
  animate(dt: number, speed: number): void {
    if (dt > 0) this.tick(dt);
    this.pose(dt, speed);
  }

  private pose(dt: number, speed: number): void {
    const b = this.body, d = this.doing;
    b.position.y = HIP;
    b.rotation.set(0, 0, 0);
    d.speed = speed;
    d.air = this.air;
    d.crouched = this.crouched;
    d.emote = this.emote;
    d.hold = holdOf(this.weapon);
    d.kick = this.fireT / 0.25;
    d.limp = null;
    if (!this.tumble.active) this.downAnim = this.down ? Math.min(1, this.downAnim + dt * 3) : Math.max(0, this.downAnim - dt * 2);
    if (this.tumble.active) {
      // F.2: thrown by a hit: spin round the axis across the throw, limbs flailing in the air.
      const tb = this.tumble;
      const rh = tb.heading - this.a;
      qa.setFromAxisAngle(axis.set(Math.cos(rh), 0, -Math.sin(rh)), tb.flip);
      qb.setFromAxisAngle(UP, tb.twist);
      b.quaternion.copy(qa).multiply(qb);
      b.position.y = tb.hipHeight(HIP);
      d.limp = tb.rest > 0 ? 'lie' : 'fly';
    } else if (this.downAnim > 0) {
      // Falling down and lying there, or getting up again.
      const k = this.downAnim;
      b.rotation.x = (-Math.PI / 2) * k;
      b.position.y = HIP - (HIP - 0.25) * k;
      if (this.down) d.limp = 'lie';
    } else if (this.rollT > 0) {
      // Tuck and spin forward round the waist.
      b.rotation.x = (1 - this.rollT / ROLL_S) * Math.PI * 2;
      d.limp = 'roll';
    }
    // Into the tuck and back up on the feet, as fast as the legs fold and stretch.
    this.tuck = THREE.MathUtils.clamp(this.tuck + (d.limp === 'roll' ? dt : -dt) / 0.14, 0, 1);
    if (d.limp !== 'lie' && d.limp !== 'fly') b.position.y -= (b.position.y - 0.46) * this.tuck;
    this.lift += (shoeLift(this.x, this.y, this.z) - this.lift) * Math.min(1, dt * 14);
    b.position.y += this.lift;
    this.person.motion.update(dt, d);
  }

  /** Friends' figures do not run update(): advance their timers here. */
  private tick(dt: number): void {
    // F.2: friends' tumbles play in place (their position comes over the network).
    if (this.tumble.active) this.tumble.step(dt);
    if (this.rollT > 0) this.rollT = Math.max(0, this.rollT - dt);
    this.swingT = Math.max(0, this.swingT - dt);
    this.fireT = Math.max(0, this.fireT - dt);
  }

  sync(): void {
    this.figure.position.set(this.x, this.y, this.z);
    this.figure.rotation.y = this.a;
  }
}
