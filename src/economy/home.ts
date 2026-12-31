import type { Game } from '../game';
import { MAX_HP } from '../combat/health';
import type { WeaponId } from '../combat/weapons';
import { HOME_LOT } from '../map/villaHome';
import { HOUSE_NAMES } from '../map/villaHouses';
import { LOTS, homeBays, homeSpot } from '../map/villas';
import { Vehicle } from '../vehicles/vehicle';
import { setDamageLook } from '../vehicles/models';
import { emptyHome, fits, parkIn, putAway, readHome, takeOut, writeHome, type Cupboard, type HomeSave } from './homeSave';

// Your home, tied to the game (task A.7b): the bed, the weapon cupboard and the garage of your villa.
// Alone that is Raja Bhavanam, and it keeps things when you close the game (homeSave.ts). In a room
// each player has the villa of their number: its cupboard keeps weapons until you leave the room and
// its garage repairs. The cards you see are in ui/homeCard.ts.

/** How near to the middle of a bay a vehicle counts as parked in it (across, along). */
const IN_BAY_A = 1.1, IN_BAY_B = 2.2;
/** You see the garage's card this near to it (m). */
const GARAGE_NEAR = 9;
/** Changes are written at most this often (s), and when you leave. */
const SAVE_EVERY = 1;

/** `guest`: at the bed or the cupboard of a villa that is not yours. */
export type HomeSpot = 'bed' | 'cupboard' | 'garage' | 'guest';

export class Home {
  /** Playing alone: the home keeps things, and the bed changes the time of day. */
  alone = false;
  /** Set by main.ts when you play alone: jump to a time of day. */
  skipTo: (phase: number) => void = () => {};
  private slot = HOME_LOT;
  private save: HomeSave | null = null;
  /** the cupboard in a room: only until you leave */
  private readonly roomCupboard: Cupboard = emptyHome().cupboard;
  /** the vehicle of each bay, wherever it is now */
  private cars: (Vehicle | null)[] = [];
  private bays: { x: number; z: number; a: number }[];
  private readonly spots: { id: 'bed' | 'cupboard'; slot: number; x: number; y: number; z: number; r: number }[] = [];
  private dirty = false;
  private savedMoney = 0;
  private t = 0;
  private told = false;

  constructor(private readonly game: Game) {
    this.bays = homeBays(game.map);
    if (this.bays.length) LOTS.forEach((_, slot) => (['bed', 'cupboard'] as const).forEach((id) => this.spots.push({ id, slot, ...homeSpot(game.map, id, slot) })));
  }

  /** You are in a room: the villa of your number is yours. */
  inRoom(slot: number): void {
    this.slot = slot % LOTS.length;
    this.bays = homeBays(this.game.map, this.slot);
  }

  /** Your villa's number on its gate and its name. */
  get name(): string {
    return `villa ${this.slot + 1}, ${HOUSE_NAMES[this.slot]}`;
  }

  /** You play alone: bring back your money, your cupboard and your vehicles, and keep them from now on. */
  start(): void {
    const g = this.game, { home, lost } = readHome();
    this.alone = true;
    this.save = home;
    if (lost) g.toast('Your saved home cannot be read, so it starts new', 'bad');
    g.econ.wallet.add(home.money - g.econ.wallet.money);
    this.savedMoney = home.money;
    this.cars = this.bays.map((b, i) => {
      const c = home.cars[i];
      if (!c) return null;
      const v = new Vehicle(c.type, c.colour, b.x, b.z, b.a);
      v.settle(g.world);
      v.sync();
      g.vehicles.push(v);
      g.scene.add(v.mesh);
      g.econ.garage.push(v);
      return v;
    });
    const now = (): void => this.write();
    window.addEventListener('pagehide', now);
    document.addEventListener('visibilitychange', () => document.hidden && now());
  }

  /** What you stand at, on foot; the garage also from inside a vehicle. */
  spot(): HomeSpot | null {
    const g = this.game, me = g.car ?? g.player;
    if (!this.bays.length || g.ride || g.combat.down) return null;
    if (!g.car) for (const s of this.spots) if (Math.hypot(me.x - s.x, me.z - s.z) < s.r && Math.abs(g.player.y - s.y) < 1) return s.slot === this.slot || (this.alone && s.id === 'bed') ? s.id : 'guest';
    const mid = this.bays[1], dx = me.x - mid.x, dz = me.z - mid.z, s = Math.sin(mid.a), c = Math.cos(mid.a);
    const across = dx * c - dz * s, ahead = dx * s + dz * c;
    return Math.abs(across) < 5.4 && ahead > -4 && ahead < GARAGE_NEAR ? 'garage' : null;
  }

  /** The name of what each bay keeps, and whether it stands there now. */
  garage(): { name: string; here: boolean }[] {
    return this.cars.flatMap((v, i) => (v ? [{ name: v.t.name, here: this.inBay(v, i) }] : []));
  }

  get cupboard(): Cupboard {
    return this.save?.cupboard ?? this.roomCupboard;
  }

  put(id: WeaponId): void {
    if (putAway(this.game.combat.own, this.cupboard, id)) this.dirty = true;
  }

  take(id: WeaponId): void {
    if (takeOut(this.game.combat.own, this.cupboard, id)) this.dirty = true;
    else this.game.toast('You cannot carry more of those');
  }

  /** Why you cannot sleep now, or null. */
  cannotSleep(): string | null {
    const g = this.game;
    if (g.life.cops.heat > 0) return 'Police unnaru! Lose the police first';
    if (!this.alone && g.combat.health.hp >= MAX_HP) return 'You are not tired: health is full';
    return null;
  }

  /** Full health and, alone, another time of day. */
  sleep(phase: number | null): void {
    this.game.combat.health.reset();
    if (this.alone && phase !== null) this.skipTo(phase);
  }

  /** Per frame. */
  update(dt: number): void {
    const g = this.game;
    if (!this.save) return this.repairInRoom();
    for (let i = 0; i < this.cars.length; i++) {
      const v = this.cars[i];
      if (!v?.blown) continue;
      this.cars[i] = null;
      this.dirty = true;
      g.toast(`Your ${v.t.name} is gone, so its place in your garage is free`, 'bad');
    }
    for (const v of g.vehicles) {
      if (v === g.car || v.blown || v.wreck > 0 || Math.abs(v.speed) > 0.3 || !v.mesh.visible) continue;
      const i = this.bays.findIndex((_, k) => this.inBay(v, k));
      if (i < 0 || this.cars[i] === v || !fits(v.type) || v.blackTeam) continue;
      this.park(v, i);
    }
    this.t += dt;
    if (this.t < SAVE_EVERY) return;
    this.t = 0;
    if (this.dirty || g.econ.wallet.own !== this.savedMoney) this.write();
  }

  /** In a room a vehicle is repaired while you still sit in it: that way everyone sees it. */
  private repairInRoom(): void {
    const v = this.game.car;
    if (this.alone || !v || v.blown || v.wreck > 0 || v.hp >= 100 || Math.abs(v.speed) > 0.3 || !this.bays.some((_, i) => this.inBay(v, i))) return;
    v.hp = 100;
    setDamageLook(v.mesh, 100);
    this.game.toast(`Your ${v.t.name} is repaired`);
  }

  /** Left standing in a bay: repaired, and yours to keep. */
  private park(v: Vehicle, i: number): void {
    const g = this.game, out = parkIn(this.cars, i, v);
    v.hp = 100;
    setDamageLook(v.mesh, 100);
    if (!g.shared.includes(v) && !g.econ.garage.includes(v)) g.econ.garage.push(v);
    this.dirty = true;
    g.toast(`Garage lo pettesav! Your ${v.t.name} is repaired and stays here${out ? `, in place of your ${out.t.name}` : ''}`);
  }

  private inBay(v: Vehicle, i: number): boolean {
    const b = this.bays[i], dx = v.x - b.x, dz = v.z - b.z, s = Math.sin(b.a), c = Math.cos(b.a);
    return Math.abs(dx * c - dz * s) < IN_BAY_A && Math.abs(dx * s + dz * c) < IN_BAY_B;
  }

  private write(): void {
    if (!this.save) return;
    this.dirty = false;
    this.save.money = this.savedMoney = this.game.econ.wallet.own;
    this.save.cars = this.cars.map((v) => v && { type: v.type, colour: v.colour });
    if (writeHome(this.save) || this.told) return;
    this.told = true;
    this.game.toast('This browser cannot save your home: money, weapons and vehicles last until you close the game', 'bad');
  }
}
