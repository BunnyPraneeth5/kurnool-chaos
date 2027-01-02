import { EARN, POLICE, StarPay, arrestBill, stuntMoney, toPay, type Bill } from './economy/rules';
import { MAX_HP, SAFE_S } from './combat/health';
import { showBill } from './ui/bill';
import * as THREE from 'three';
import { setKeyHint } from './ui/keyhint';
import type { MapData, Pt } from './map/types';
import { groundY } from './map/terrain';
import { pointInRing } from './util/rng';
import { CollisionWorld } from './map/collision';
import { RoadIndex } from './map/roadIndex';
import { Keyboard, type MoveInput } from './player/input';
import { moveFrom, type Action } from './player/actions';
import { Tilt } from './player/tilt';
import { LookControl } from './player/look';
import { buzz } from './ui/haptics';
import { Combat } from './combat/combat';
import { WEAPONS } from './combat/weapons';
import type { P3 } from './combat/aim';
import { MouseAim } from './player/mouseAim';
import { Crosshair } from './ui/crosshair';
import { GasHold } from './player/gasHold';
import { Wheel } from './ui/wheel';
import { EMOTE_WHEEL, encodeActs } from './net/acts';
import { DriveFx } from './vehicles/driveFx';
import { WayArrows } from './world/wayArrows';
import { CallSign } from './world/callSign';
import { CALL_S } from './ai/policeCase';
import grounds from './map/transportGrounds.json';
import { addDent, hitSide, sameWords, setDamageLook, setLightsOn, updateVehicleShade } from './vehicles/models';
import { setAmbulanceLights } from './modes/visuals';
import { AMBU_SIREN_M, healInAmbulance, sirenActive, type Siren } from './vehicles/ambulance';
import { pickupSiren } from './combat/pickup';
import { bodyPush, type Body } from './player/crowd';
import { DEFAULT_PLAYER_SHIRT, OnFootPlayer, PLAYER_RADIUS } from './player/onFoot';
import { playerLook } from './people/figure';
import { ChaseCamera } from './player/chaseCamera';
import { FreeCamera } from './player/freeCamera';
import { Vehicle } from './vehicles/vehicle';
import { inVillas } from './map/villas';
import { inPalace } from './map/palace';
import { RIDE_NEAR_M, hospitalRide } from './vehicles/hospitalRide';
import type { ComebackSpot } from './map/hospitals';
import { spawnParkedVehicles } from './vehicles/parked';
import { setCopBody, setCopLamps, setRider } from './vehicles/models';
import { Cop } from './ai/cops';
import type { Moving } from './world/speedBlur';
import { hullDistance, type Bumper } from './vehicles/hull';
import { COLLECTOR_WHITE, OFFICER_WHITE, VEHICLES, vehicleColour, type VehicleType } from './vehicles/params';
import { GhostCar } from './net/sharedWorld';
import type { Pose } from './net/interp';
import { Life, type LawNews } from './ai/life';
import type { Ped } from './ai/pedestrians';
import type { TrafficCar } from './ai/traffic';
import { Minimap } from './ui/minimap';
import { distText } from './ui/wayTo';
import { PlaceTracker } from './ui/places';
import { nearestStation } from './map/police';
import { settings, STEER_SCALE } from './ui/settings';
import { stats } from './ui/stats';
import { engineOf } from './audio/clips';
import { sound } from './audio/sound';
import { ChaosPoints, CHAOS } from './modes/chaosPoints';
import type { ModeId } from './modes/types';
import { BOOSTS } from './modes/chorPolice';
import { TouchControls } from './ui/touch';
import { Hud } from './ui/hud';
import { Economy } from './economy/economy';
import { Missions } from './missions/missions';
import { StallCard } from './ui/stallCard';
import { CampusFun } from './ui/campusFun';
import { Home } from './economy/home';
import { HomeCard } from './ui/homeCard';
import { FreeRoam } from './modes/freeRoam';
import { EventDirector } from './events/events';
import { Cheats } from './modes/cheats';

// Local game state: walking or driving, getting in and out, unstuck, map view.

/** What we say about the police (the first star has its own words below). */
const LAW_SAYS: Partial<Record<LawNews, [string, 'bad'?]>> = {
  shout: ['Police: Aagu! Memu chusam', 'bad'],
  ringing: ['Evaro chusaru! Call aapu leda parigettu', 'bad'],
  cut: ['Call cut! Police raru'],
  search: ['Police vastunnaru, dorakaku', 'bad'],
  gaveup: ['Police vellipoyaru'],
  lost: ['Thappinchukunnav! Cops lost'],
  cooler: ['Heat dropping'],
};
/** From this many stars the black team comes (A.15b), and stays while you drive their SUV. */
const BLACK_TEAM = 4;
const ENTER_RANGE = 3.2; // m from a vehicle's side to get in
const MAX_EXIT_SPEED = 4; // m/s
const PLAYER_GAP = 0.7; // m; on foot, you cannot walk into a vehicle
const NITRO_S = 2.5; // F.13: how long a burst lasts
const NITRO_FILL_S = 20; // an empty tank fills in this long; drifts and near misses help
const ABANDON_M = 400; // vehicles taken from traffic and left this far behind are tidied away
/** A standing vehicle is drawn within this many times its own width (on low graphics a bike about 90 m, a car 200 m, a bus 275 m). */
const SEEN_WIDTHS = { high: 170, low: 110 }, UNSEEN_LAYER = 5;
/** Parked vehicles further away than this matter to nobody: for traffic, and for what we bump into (m). */
const PARKED_M = 300, SOLID_M = 120;
const CLIMB_M = 3.4; // jump against a vehicle this much lower than its roof and you climb up (task M.6)
/** F.2: big hits slow the game to this speed for this long, at most once every few seconds. */
const SLOW_SCALE = 0.35;
const SLOW_S = 0.45;
const SLOW_EVERY = 4;
/** F.2: running someone over at this speed or more is a big hit. */
const BIG_RUN_OVER = 12;

export class Game {
  readonly world: CollisionWorld;
  readonly roads: RoadIndex;
  readonly player: OnFootPlayer;
  /** Every vehicle you can drive: the shared parked ones first, then any taken from traffic. */
  readonly vehicles: Vehicle[];
  /** The parked vehicles that exist on every screen, by the same number. */
  readonly shared: readonly Vehicle[];
  car: Vehicle | null = null;
  /** Friends' cop cars (Phase S, set by the room code): sirens and the minimap. */
  extraCops: () => readonly { x: number; z: number; type: VehicleType }[] = () => [];
  /** Friends' cars (set by the room code each frame): solid, cannot be pushed. */
  extraCars: readonly Bumper[] = [];
  /** Friends' traffic we can borrow or carjack (Phase S): their phone lets go when we take it. */
  ghostTraffic: () => readonly GhostCar[] = () => [];
  /** Tell friends we took one of their vehicles (set by the room). */
  takeGhost: (g: GhostCar) => void = () => {};
  /** Left standing for friends' sake, however far we are (set by the room, src/net/leftVehicles.ts). */
  keepVehicle: (v: Vehicle) => boolean = () => false;
  /** The friend's vehicle we took last: a friend taking it at the same moment may win it. */
  private takenGhost: { v: Vehicle; nid: number } | null = null;
  /**
   * Friends' ambulances with their siren on (set by the room code each frame from their `sn` key):
   * traffic gives way to them and their siren is heard. The list is only read.
   */
  private friendSirens: readonly Siren[] = [];
  /** this frame's sirens for traffic, built from pooled objects (no allocation per frame) */
  private readonly sirenList: Siren[] = [];
  private readonly sirenPool: Siren[] = [];
  /** distance to the nearest ambulance with its siren on, for the sound (Infinity = none) */
  private ambuNearM = Infinity;
  private ambuNear: object | string = '';
  /** ambulances (ours) whose wreck toast was shown */
  private readonly ambuToasted = new WeakSet<object>();
  /** vehicle types whose first-time toast was shown this session */
  private readonly toldType = new Set<VehicleType>();
  /** Held still (game-round countdown): no driving, getting in or out, or unstuck. */
  locked = false;
  /** The menu is open: stand still and ignore the controls (rooms keep running). */
  isHeld = false;
  /** SeemaFonu is out: you can still walk and drive, but not fight, jump or get in (Phase L). */
  phoneOut = false;
  private lastHeat = 0;
  /** Riding in a friend's vehicle (task H.4). */
  ride: { driver: string; seat: number; type: VehicleType } | null = null;
  /** Where a friend is drawn (set by the room code). */
  posePf: (id: string) => Pose | null = () => null;
  /** Ask for a seat in a friend's vehicle: the seat number, or why not (set by the room code). */
  askRide: (driver: string) => number | string = () => 'Riding along works in rooms';
  private rideLast: Pose | null = null;
  /** Pieces we broke, to tell friends (set by the room code). */
  onBreak: ((ids: number[]) => void) | null = null;
  /** Chaos points hook (H.10). */
  onRanRed: (() => void) | null = null;
  /** Chaos points (H.10). */
  readonly chaos = new ChaosPoints();
  private readonly nearMiss = new Map<TrafficCar, number>();
  private driftT = 0;
  private notDriftT = 0;
  /** Boosts left this round (Chor–Police). */
  boostsLeft = 0;
  /** Nitro tank, 0 to 1; full = ready (free roam, F.13). */
  nitro = 1;
  private nearFriend: Bumper | null = null;
  /** Traffic, cops and heat (local to this screen). */
  readonly life: Life;
  /** Money, the shop, delivery riders, the garage (task F.5). */
  readonly econ: Economy;
  /** Roadside food stalls: the card when you stand at one. */
  private readonly stallCard: StallCard;
  /** Hospital Side: the skeleton, drivers who shout, the area's name. */
  private readonly campus: CampusFun;
  /** Your home in the villas: bed, weapon cupboard, garage and what it saves (A.7b). */
  readonly home: Home;
  private readonly homeCard: HomeCard;
  /** The Old City's optional missions (A.7c). */
  readonly missions: Missions;
  /** Free roam rounds, scoreboard and rampage (task F.8). */
  readonly freeRound = new FreeRoam();
  /** Random city events (F.10). */
  readonly events = new EventDirector();
  /** Cheats typed into the phone (task F.11). */
  readonly cheats: Cheats = new Cheats(this);
  readonly minimap: Minimap;
  /** Announces the place you walk or drive into. */
  private readonly places: PlaceTracker;
  private mapView = false;
  private readonly keys = new Keyboard();
  readonly touch = new TouchControls();
  /** Tilt steering (task M.5); started from Settings or on the first tap. */
  readonly tilt = new Tilt();
  private tiltWarned = false;
  private readonly look: LookControl;
  /** Plan 11: the crosshair in the middle, the mouse held by the game on laptops, the Aim button. */
  private readonly crosshair = new Crosshair();
  private readonly gasHold = new GasHold();
  private riderGun = false;
  private readonly mouse: MouseAim;
  /** on foot with a gun or something to throw in hand */
  private armed = false;
  private aimOn = false;
  /** the closer aiming view is on */
  aimingClosely = false;
  private readonly coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  private readonly v3 = new THREE.Vector3();
  /** Is the ambulance we drive sounding its siren (the room sends it as the state key `sn`: 1 = on)? */
  get sirenOn(): boolean {
    const c = this.car;
    return !!c && sirenActive(c.type, c.siren, c.wreck, c.blown);
  }

  /** The room code gives us friends' ambulances with the siren on, each frame (their `sn` key). */
  setFriendSirens(list: readonly Siren[]): void {
    this.friendSirens = list;
  }

  /** Weapons, health, cops on foot, vehicle damage (tasks M.7 to M.12). */
  readonly combat: Combat;
  private readonly wheel = new Wheel();
  private lastLabels = '';
  private readonly hud = new Hud();
  private readonly chase: ChaseCamera;
  /** Skid marks, dust, tyre smoke and sparks. */
  readonly driveFx: DriveFx;
  readonly wayArrows: WayArrows;
  /** The phone over someone ringing the police. */
  private readonly callSign: CallSign;
  private readonly free: FreeCamera;
  private readonly hint = document.getElementById('hint');
  private nearCar: Vehicle | TrafficCar | GhostCar | Cop | null = null;
  readonly shirt: number;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly onFootBody: Bumper;
  /** Low quality (phones). */
  private readonly low: boolean;
  /** F.2: slow motion left (real seconds), and the wait before the next one. */
  private slowT = 0;
  /** F.3: seconds until a crash pays again */
  private crashPayT = 0;
  /** seconds until brushing past people scores again */
  private scareT = 0;
  /** What the camera sees, for traffic that may only squeeze through out of sight. */
  private readonly seen = new THREE.Frustum();
  private readonly seenM = new THREE.Matrix4();
  private readonly seenP = new THREE.Vector3();
  private readonly starPay = new StarPay();
  private slowCd = 0;

  constructor(
    readonly map: MapData,
    readonly scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
    shirt: number | undefined,
    opts: { traffic: number; pedestrians: number; low?: boolean },
  ) {
    this.rajvihar = map.landmarks.find((l) => l.id === 'rajvihar');
    this.world = new CollisionWorld(map);
    this.roads = new RoadIndex(map);
    this.low = !!opts.low;
    this.shirt = shirt ?? DEFAULT_PLAYER_SHIRT;
    this.player = new OnFootPlayer(map.spawn.x, map.spawn.z, map.spawn.heading, playerLook(this.shirt));
    scene.add(this.player.figure);
    this.vehicles = spawnParkedVehicles(map, this.roads, this.world);
    this.shared = this.vehicles.slice();
    for (const v of this.vehicles) {
      scene.add(v.mesh);
      v.home = { x: v.x, z: v.z, a: v.a };
    }
    this.camera = camera;
    const floors = Object.values(grounds).filter((g): g is number[][] => Array.isArray(g)) as Pt[][];
    this.driveFx = new DriveFx(
      scene,
      (x, z, y) => this.world.heightAt(x, z, y),
      (x, z, y) => {
        const r = this.roads.nearest(x, z, 0, 40);
        return (!!r && r.dist < r.hw + 0.4) || y > groundY(x, z) + 0.6 || inVillas(map, x, z) || inPalace(map, x, z) || floors.some((f) => pointInRing(x, z, f));
      },
      this.low,
    );
    this.chase = new ChaseCamera(camera);
    this.chase.snap(this.player, this.world);
    this.free = new FreeCamera(camera, canvas);
    this.free.enabled = false;
    this.look = new LookControl(canvas);
    this.mouse = new MouseAim(canvas, !this.coarse, () => this.hud.toast('This browser will not hold the mouse: drag to look, F to attack', 'bad'));
    if (settings().steerMode === 'tilt') {
      // iPhones only allow motion access from a tap, so start on the first one.
      const first = (): void => {
        window.removeEventListener('pointerdown', first);
        void this.startTilt();
      };
      window.addEventListener('pointerdown', first);
    }
    this.life = new Life(map, scene, this.world, opts.traffic, opts.pedestrians);
    this.life.traffic.onFlag = () => this.hud.toast('Bus stopping for you');
    this.life.traffic.onHonk = (c) => sound.honkAt(c);
    // Traffic stuck behind your vehicle or a parked one with no way round creeps up and shoves it,
    // denting the side it pushes (Bunny, 2026-12-15: no more driving through vehicles).
    this.life.traffic.onNudge = (c, blocker, push) => {
      const v = blocker === this.car ? this.car : this.vehicles.find((p) => p === blocker);
      if (!v) return; // cones, barricades and other event solids stay put
      v.x += push.x;
      v.z += push.z;
      v.settle(this.world);
      v.mesh.position.x = v.x;
      v.mesh.position.z = v.z;
      addDent(v.mesh, hitSide(v.mesh, c.x, c.z));
    };
    // Seen: close by, or on screen within 150 m.
    this.life.traffic.visible = (x, z) => {
      const me = this.car ?? this.player;
      const d = Math.hypot(x - me.x, z - me.z);
      if (d < 20) return true;
      if (d > 150) return false;
      return this.seen.containsPoint(this.seenP.set(x, this.world.heightAt(x, z) + 1, z));
    };
    // F.2: running someone over throws them (pedestrians.ts); points, heat and a splash here.
    this.life.peds.onRunOver = (p, speed) => {
      const c = this.car;
      if (c) this.combat.effects.blood(p.x, p.y + 0.9, p.z, p.y, Math.sin(c.a) * Math.sign(speed), Math.cos(c.a) * Math.sign(speed));
      this.chaos.add(CHAOS.hit, 'Run over', EARN.person);
      this.life.crime('hit', p, p);
      sound.thud(0.6);
      buzz(40);
      if (Math.abs(speed) >= BIG_RUN_OVER) this.bigHit(Math.min(1, Math.abs(speed) / 20));
      else this.chase.shake(0.2);
    };
    this.chaos.onChange = (d, label, money) => this.hud.chaosPop(d, label, money);
    this.econ = new Economy(this);
    this.stallCard = new StallCard(this);
    this.campus = new CampusFun(this);
    this.home = new Home(this);
    this.homeCard = new HomeCard(this);
    this.missions = new Missions(this);
    // F.8: chaos points are the round's score. F.3: some things pay money too.
    this.chaos.onPoints = (d, label, money) => {
      if (money) this.econ.wallet.add(money);
      this.freeRound.points(d, label);
    };
    this.econ.wallet.onChange = (m) => this.hud.money(m);
    this.hud.money(this.econ.wallet.money);
    this.onRanRed = () => this.chaos.add(CHAOS.redLight, 'Red light');
    this.minimap = new Minimap(map, camera, this.life.graph);
    this.callSign = new CallSign(scene);
    this.life.moreEyes = () => [...this.combat.officers.list.filter((o) => !o.hp.isDown).map((o) => o.fig), ...this.extraCops()];
    this.wayArrows = new WayArrows(scene, this.life.graph, (x, z, y) => this.world.heightAt(x, z, y));
    this.minimap.full.onWay = (what, name, m) => {
      if (what === 'go') this.hud.toast(`Padha! ${distText(m)}${name ? ` to ${name}` : ' to the pin'}`);
      else this.hud.toast(`Vachesam! ${name || 'You are there'}`);
    };
    this.places = new PlaceTracker(this.minimap.places);
    this.combat = new Combat(this, scene, !!opts.low);
    this.combat.onHurt = (ang, splash) => this.hud.hurt(ang === null ? null : ang - this.aimYaw(), splash);
    let ticked = 0;
    this.combat.onHitMark = (n) => {
      this.hud.hitMark(n);
      const now = performance.now();
      if (now - ticked < 60) return; // six pellets are one sound
      ticked = now;
      sound.cue('hit');
    };
    this.touch.onWeaponHold = () => this.openWeaponWheel();
    // Traffic stops for you when you walk in front of it.
    const p = this.player;
    this.onFootBody = {
      get x() { return p.x; },
      get z() { return p.z; },
      get a() { return p.a; },
      type: 'bike',
    };
    this.refreshLabels();
  }

  /** Held on the keyboard or a touch button. */
  private held(a: Action): boolean {
    return this.keys.held(a) || this.touch.held(a);
  }

  /** Pressed this frame (keyboard or touch); both are read so neither press is left over. */
  private pressed(a: Action): boolean {
    const k = this.keys.consume(a);
    const t = this.touch.consume(a);
    return k || t;
  }

  /** Start tilt steering; says why not when the device cannot. */
  async startTilt(): Promise<string | null> {
    const why = await this.tilt.start();
    if (why) this.hud.toast(why, 'bad');
    else if (this.car) this.tilt.calibrate();
    this.tiltWarned = !!why;
    return why;
  }

  /** One game step. `last`: the frame's last step (a slow frame runs a few); the minimap is drawn then. */
  update(dt: number, last = true): void {
    // F.2: slow motion after a big hit (the whole local game, briefly).
    this.slowCd = Math.max(0, this.slowCd - dt);
    if (this.slowT > 0) {
      this.slowT -= dt;
      dt *= SLOW_SCALE;
    }
    if (this.pressed('map')) this.toggleMapView();
    if (this.mapView) {
      this.mouse.update(false, false);
      this.free.update(dt);
      this.keys.endFrame();
      this.hud.update(dt);
      return;
    }

    const tiltOn = !!this.car && settings().steerMode === 'tilt';
    if (tiltOn && this.tilt.failed && !this.tiltWarned) {
      this.tiltWarned = true;
      this.hud.toast('Tilt steering gets no motion data here. Pick another in Phone → Settings → Steering', 'bad');
    }
    const raw: MoveInput = moveFrom({ held: (a) => this.held(a), stick: this.touch.stick, tilt: tiltOn ? this.tilt.steer() : 0 });
    const sideways = raw.steer;
    raw.steer *= STEER_SCALE[settings().steering];
    const stop = this.locked || this.isHeld || this.touch.editing;
    const still = stop || this.phoneOut;
    const down = this.combat.down;
    const inp: MoveInput = stop ? { thr: 0, steer: 0, hand: true } : raw;
    // Pedal buttons: one thumb goes from Gas to Shoot, so the gas stays on (plan 12).
    const pedals = !!this.car && !stop && settings().steerMode !== 'stick';
    if (this.gasHold.update(dt, pedals && this.touch.held('gas'), pedals && this.touch.held('attack')) && !this.held('brake')) inp.thr = 1;
    // Space is the handbrake in a vehicle and Jump on foot.
    if (this.car && !still && this.held('jump')) inp.hand = true;
    if (this.car && this.car.wreck > 0) {
      inp.thr = 0;
      inp.steer *= 0.3;
    }
    const act = this.pressed('act');
    // In an ambulance the Horn button is the siren (tap: on / off); it never honks.
    if (this.car?.type === 'ambulance' && !still && this.pressed('horn')) {
      this.car.siren = !this.car.siren;
      this.hud.toast(this.car.siren ? 'Siren on' : 'Siren off');
    }
    const unstuck = this.pressed('unstuck');
    const jump = this.pressed('jump');
    const crouch = this.pressed('crouch');
    // Plan 11: on foot with a gun or something to throw, the view aims and the body follows it.
    const kind = this.combat.weapon.kind;
    this.armed = !this.car && !this.ride && !down && kind !== 'melee';
    const gun = this.armed && kind === 'gun';
    // Riding along with a gun: the view aims, but the camera stays the riding one.
    this.riderGun = !!this.ride && !down && kind === 'gun';
    this.mouse.update(this.armed, !still && !this.wheel.isOpen);
    if (this.pressed('aim') && gun && !still) this.aimOn = !this.aimOn;
    if (!gun) this.aimOn = false;
    const close = this.aimingClosely = gun && !still && (this.aimOn || this.mouse.aiming);
    document.body.classList.toggle('aiming', this.armed || this.riderGun);
    const attack = this.pressed('attack') || this.mouse.pressed();
    const attackHeld = this.held('attack') || this.mouse.held;
    if (this.touch.takeCancel() || (this.mouse.takeRight() && this.combat.holding)) this.combat.cancelThrow();
    if (this.pressed('weapon') && !still && !down) this.combat.next();
    if (this.pressed('emote') && !still && !down && !this.car && !this.ride) this.openEmoteWheel();
    const digit = this.keys.consumeDigit();
    if (digit !== null && this.wheel.isOpen) this.wheel.pick(digit);
    if (act && !still && !down) this.action();
    if (unstuck && !still && !this.ride && !down) this.unstuck();
    const slide = this.touch.takeSlide();
    this.look.add(slide.dx, slide.dy);
    const lk = this.look.take();
    this.chase.setAim(this.armed ? (close ? 2 : 1) : 0, this.player);
    if (this.riderGun) {
      lk.yaw *= this.combat.lookSlow;
      lk.pitch *= this.combat.lookSlow;
    }
    if (this.armed) {
      // Calmer than looking round, and calmer still near an enemy (phones).
      const k = (this.coarse ? (close ? 0.4 : 0.65) : close ? 0.6 : 1) * this.combat.lookSlow;
      lk.yaw *= k;
      lk.pitch *= k;
    }
    this.chase.look(lk.yaw, lk.pitch, this.look.dragging);
    const boost = this.pressed('boost');
    if (boost && !still && this.car && this.boostsLeft > 0 && this.car.boostT <= 0) {
      this.boostsLeft--;
      this.car.boostT = 3;
      sound.cue('boost');
      this.hud.toast(`BOOST! (${this.boostsLeft} left)`);
      this.refreshLabels();
    } else if (boost && !still && this.hasNitro() && this.nitro >= 1 && this.car!.wreck <= 0) {
      this.nitro = 0;
      this.car!.boostT = NITRO_S;
      sound.cue('boost');
      buzz(40);
    }
    if (this.hasNitro() && this.car!.boostT <= 0) this.nitro = Math.min(1, this.nitro + dt / NITRO_FILL_S);
    const bx = (this.car ?? this.player).x, bz = (this.car ?? this.player).z;

    if (this.ride) {
      this.rideUpdate(dt);
    } else if (this.car) {
      const crash = this.car.drive(dt, inp, this.world, this.solidCars());
      // F.3: a crash with a friend or a cop: a knock-out from it is theirs (before its damage).
      const by = this.car.bumped as { id?: string; ghost?: unknown } | null;
      if (by) this.combat.blame(this.life.isCop(this.car.bumped!) || by.ghost === 'cop' ? POLICE : by.id ?? '');
      // F.7: what we rammed flies off, and is hurt too.
      for (const ram of this.car.rammed) {
        const n = ram.v * 2.4;
        const cop = this.life.isCop(ram.what);
        if (cop || this.life.isTraffic(ram.what)) this.combat.damageAgent(ram.what as TrafficCar, n, cop, true, this.car);
        else if (typeof (ram.what as { ghost?: unknown }).ghost === 'string' && !this.combat.isBossSuv(ram.what)) this.combat.damageGhost(ram.what as GhostCar, n);
        else this.missions.rammed(ram.what, ram.v);
      }
      this.combat.crash(this.car);
      if (!this.car) return this.keys.endFrame(); // it blew up under us
      if (crash > 0) {
        this.chase.shake(crash);
        buzz(Math.round(Math.min(90, 25 + crash * 80)));
        stats.crashes++;
        sound.radio.news.crash();
        sound.thud(crash * 2);
        const at = this.car.bumped, c = this.car;
        // Sparks where it hit: between the two vehicles, or at the end that was in front.
        const way = c.speed < 0 ? -1 : 1, reach = c.t.len * 0.45;
        if (c.impact > 0) this.driveFx.sparks(at ? (at.x + c.x) / 2 : c.x + Math.sin(c.va) * reach * way, c.y + 0.7, at ? (at.z + c.z) / 2 : c.z + Math.cos(c.va) * reach * way, Math.min(1, crash));
      }
      // Railings, fences and barricades we smashed (Phase R.1).
      if (this.car.broke.length) {
        const fresh = this.world.breakPieces(this.car.broke);
        this.car.broke.length = 0;
        if (fresh.length) {
          sound.thud(0.6);
          buzz(40);
          this.chase.shake(0.25);
          this.chaos.add(fresh.length * CHAOS.smash, 'Smash');
          this.onBreak?.(fresh);
        }
      }
      const hit = this.car.bumped;
      // A friend's traffic or cop counts like our own (Phase S: the shove goes to their phone).
      const g = hit ? (hit as { ghost?: unknown }).ghost : undefined;
      const ghost = typeof g === 'string' ? g : undefined; // a friend's copy ('cop' | 'traffic'); our traffic has a number here
      if (hit && !this.combat.isBossSuv(hit) && (this.life.isCop(hit) || this.life.isTraffic(hit) || ghost)) {
        const cop = this.life.isCop(hit) || ghost === 'cop';
        // The crash halved our speed; points for how fast we hit.
        this.chaos.add(CHAOS.crash + Math.abs(this.car.speed) / 0.45, cop ? 'Cop crash' : 'Crash', this.crashPayT <= 0 ? EARN.smash : 0);
        this.crashPayT = 1; // scraping along a vehicle is one crash
      }
      this.chaosDriving(dt, inp);
      this.player.x = this.car.x;
      this.player.z = this.car.z;
      this.player.a = this.car.a;
      this.chase.update(dt, this.car, this.world, true);
    } else {
      const foot = stop || down;
      if (this.armed) {
        inp.steer = foot ? 0 : sideways;
        inp.face = this.chase.heading;
        inp.slow = close;
      }
      this.player.update(dt, foot ? { thr: 0, steer: 0, hand: false, face: inp.face } : inp, this.world, {
        jump: jump && !foot && !still,
        crouch: crouch && !foot && !still,
        roofAt: (x, z, y) => this.roofAt(x, z, y),
      });
      if (!down) this.friendsRunOver();
      this.keepOffPeople(dt);
      this.keepOffCars();
      this.chase.update(dt, this.player, this.world);
      this.player.showBody(!this.chase.tooClose);
      this.findNearCar();
    }
    // Stats: distance (teleports do not count) and top speed.
    const me = this.car ?? this.player;
    const moved = Math.hypot(me.x - bx, me.z - bz);
    if (moved < 5) stats.distance[this.car ? this.car.type : 'foot'] += moved;
    if (this.car) stats.topSpeed = Math.max(stats.topSpeed, Math.abs(this.car.speed));
    this.combat.update(dt, attack, attackHeld, still);
    this.econ.update(dt);
    this.stallCard.update();
    this.home.update(dt);
    this.homeCard.update();
    this.missions.update(dt);
    const aim = this.combat.aim;
    // The driver's crosshair sits where the shot will land; the others in the middle.
    const ahead = this.car && aim && !still ? this.onScreen(aim.at) : null;
    if (ahead) this.crosshair.show(true, !!aim!.lock, aim!.blocked, '', ahead);
    else if (aim && (this.armed || this.riderGun) && !still) this.crosshair.show(gun || this.riderGun, !!aim.lock, aim.blocked, gun || this.riderGun ? '' : this.combat.throwLabel());
    else this.crosshair.hide();
    this.touch.showCancel(this.combat.holding);
    this.updateDriveFx(dt);
    this.world.updateBreaks();
    this.updateLife(dt, last);
    this.updateSound(inp, still, dt);
    this.hud.speed(this.car?.t.name ?? null, this.car ? this.car.speed : 0);
    this.hud.health(this.car ? null : this.combat.health.hp, this.car ? this.car.hp : null, this.combat.home ? Infinity : this.combat.health.safe);
    this.hud.boss(this.combat.bossBar());
    this.hud.weapon(this.combat.weapon, this.combat.inv.ammo[this.combat.weapon.id]);
    const here = this.places.update((this.car ?? this.player).x, (this.car ?? this.player).z);
    if (here) this.hud.place(here.en);
    this.campus.update(dt);
    this.hud.update(dt);
    updateVehicleShade(this.scene, this.camera); // one draw call for every vehicle
    for (const v of this.vehicles) setLightsOn(v.mesh, v === this.car); // parked: lights off
    // Labels that follow the weapon, its ammo and crouching.
    const lk2 = `${this.armed}|${this.aimOn}|${this.mouse.locked}|${this.combat.label()}|${this.player.crouched}|${down}|${this.combat.inv.current}|${this.hasNitro() ? Math.floor(this.nitro * 10) : ''}`;
    if (lk2 !== this.lastLabels) {
      this.lastLabels = lk2;
      this.refreshLabels();
    }
    this.keys.endFrame();
  }

  /** Marks, dust and smoke from your vehicle and your friends'. */
  private updateDriveFx(dt: number): void {
    const c = this.car;
    if (c) this.driveFx.track('me', c.type, c.x, c.y, c.z, c.a, c.speed, c.air, dt);
    const me = c ?? this.player;
    for (const f of this.extraCars) {
      if (!f.id || Math.abs(f.x - me.x) > 90 || Math.abs(f.z - me.z) > 90) continue;
      this.driveFx.track(f.id, f.type, f.x, this.world.heightAt(f.x, f.z, me.y) + 0.12, f.z, f.a, f.speed ?? 0, false, dt);
    }
    this.driveFx.update(dt, this.canvas.height, this.camera.fov);
  }

  /** Where a point shows on the screen (CSS px), or null when it is out of the picture. */
  onScreen(p: P3): { x: number; y: number } | null {
    this.camera.updateMatrixWorld();
    const v = this.v3.set(p.x, p.y, p.z).project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    const r = this.canvas.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }

  /** The ray from the camera through the crosshair, the middle of the screen. */
  aimRay(): { o: P3; d: P3 } {
    const o = this.camera.position, d = this.camera.getWorldDirection(this.v3);
    return { o: { x: o.x, y: o.y, z: o.z }, d: { x: d.x, y: d.y, z: d.z } };
  }

  /** The way the camera looks (forward = (sin, cos)): where you aim. */
  aimYaw(): number {
    const m = this.camera.matrixWorld.elements; // the camera looks down its -z axis
    return Math.atan2(-m[8], -m[10]);
  }

  shake(n: number): void {
    this.chase.shake(n);
  }

  /** F.2: a big hit near us (0..1): a strong shake and, for the biggest, a short slow motion. */
  bigHit(strength: number): void {
    this.chase.shake(0.3 + 0.5 * strength);
    if (strength >= 0.75 && this.slowCd <= 0) {
      this.slowT = SLOW_S;
      this.slowCd = SLOW_EVERY;
    }
  }

  /** Top of a vehicle under (x, z) that someone at height y could stand on (task M.6). */
  private roofAt(x: number, z: number, y: number): number | null {
    let best: number | null = null;
    for (const c of this.solidCars()) {
      if (Math.abs(c.x - x) > 6 || Math.abs(c.z - z) > 6) continue;
      if (hullDistance(c, x, z).d > -0.1) continue;
      const base = (c as { y?: number }).y ?? this.world.heightAt(c.x, c.z, y);
      const top = base + VEHICLES[c.type].roof;
      if (y >= top - 0.45 && (best === null || top > best)) best = top;
    }
    return best;
  }

  private openEmoteWheel(): void {
    this.wheel.open('Emote', EMOTE_WHEEL.map((e) => ({ label: e.label, symbol: e.symbol })), (i) => this.player.startEmote(EMOTE_WHEEL[i].id));
  }

  private openWeaponWheel(): void {
    if (this.combat.down) return;
    const inv = this.combat.inv;
    this.wheel.open(
      'Weapons',
      inv.have.map((id) => {
        const n = inv.ammo[id];
        return { label: n === undefined ? WEAPONS[id].name : `${WEAPONS[id].name} ${n}`, symbol: WEAPONS[id].symbol, off: n !== undefined && n <= 0 };
      }),
      (i) => this.combat.select(inv.have[i]),
    );
  }

  /** Pull a traffic driver out and take their vehicle (task M.8). */
  carjack(t: TrafficCar): void {
    const side = VEHICLES[t.type].w / 2 + 0.8;
    const driver = this.life.peds.addRunner(t.x - Math.cos(t.a) * side, t.z + Math.sin(t.a) * side, this.player.x, this.player.z);
    sound.thud(0.4);
    this.borrow(t, 'Carjacked!', driver);
    this.refreshLabels();
  }

  /** A black SUV of the police whose men are out: there to be taken (A.15b). */
  canSteal(c: Cop): boolean {
    return c.type === 'suv' && c.hold && !c.block && c.wreck <= 0;
  }

  /** Take it: they know their own SUV, so the stars stay at 4 or more while you drive it. */
  stealSuv(c: Cop): void {
    const v = new Vehicle(c.type, c.colour, c.x, c.z, c.a);
    v.blackTeam = true;
    setCopBody(v.mesh);
    setCopLamps(v.mesh, false);
    v.y = c.y;
    v.hp = c.hp;
    this.life.cops.remove(c);
    this.takeOver(v, 'Black team SUV nee chetilo! Stars taggavu', null);
    this.refreshLabels();
  }

  /** Busted by an officer on foot (task M.11). */
  bustedOnFoot(): void {
    stats.busted++;
    sound.cue('busted');
    this.chaos.busted();
    this.life.forget();
    this.busted();
  }

  /** Our vehicle blew up with us in it: thrown out beside it, hurt. */
  ejectFromWreck(): void {
    const c = this.car;
    if (!c) return;
    this.leave(c);
    const side = c.t.w / 2 + 1.5;
    const r = this.world.collide(c.x - Math.cos(c.a) * side, c.z + Math.sin(c.a) * side, 0.5, c.y + 0.3);
    this.player.x = r.x;
    this.player.z = r.z;
    this.player.a = c.a;
    this.player.figure.visible = true;
    this.car = null;
    this.chase.snap(this.player, this.world);
    this.combat.hurt(45, null);
    this.refreshLabels();
  }

  /** You got up at a hospital: an auto or a bike waits there, unless something you can drive already does. */
  rideWaiting(at: ComebackSpot): void {
    if (this.vehicles.some((v) => v.mesh.visible && !v.lentBy && !v.blown && v.wreck <= 0 && Math.hypot(v.x - at.x, v.z - at.z) < RIDE_NEAR_M)) return;
    const v = hospitalRide(this.map, this.world, at, this.vehicles);
    if (!v) return;
    this.scene.add(v.mesh);
    this.vehicles.push(v);
  }

  /** A wrecked shared vehicle is back where it lives, good as new (2 minutes after the wreck). */
  repairHome(v: Vehicle): void {
    v.hp = 100;
    v.wreck = 0;
    v.blown = false;
    setDamageLook(v.mesh, 100);
    if (v.home) {
      v.x = v.home.x;
      v.z = v.home.z;
      v.a = v.va = v.home.a;
    }
    v.speed = 0;
    v.settle(this.world);
    v.sync();
  }

  /** In a race now, for the music: a room's round. */
  readonly racing = { round: false };
  /** Live places of the room's race, best first: name and how far (set by the room session). */
  roomRace: () => readonly (readonly [string, string])[] = () => [];
  private readonly rajvihar: { x: number; z: number } | undefined;
  /** Where in the day it is, 0..1 (set by main.ts, from the sky). */
  dayPhase: () => number = () => 0.25;

  private updateSound(inp: MoveInput, still: boolean, dt: number): void {
    const cam = this.camera;
    const m = cam.matrixWorld.elements; // the camera looks down its -z axis
    const fx = -m[8], fz = -m[10];
    sound.setListener(cam.position.x, cam.position.z, Math.atan2(fx, fz));
    const c = this.car;
    sound.engine(c, c ? inp.thr : 0, dt);
    sound.tyres(c ? { type: c.type, speed: c.speed, throttle: inp.thr, hand: inp.hand, slip: this.driveFx.slipOf('me') } : null, dt);
    sound.others([...this.extraCars, ...this.life.solid(), ...this.bossCars()], dt);
    sound.horn(!!c && !still && c.type !== 'ambulance' && this.held('horn'), c);
    // The pick-up siren (a knock-out) is as loud as an ambulance that far away: the nearer of the two.
    const pl = pickupSiren(c ?? this.player);
    const pickupM = pl > 0 ? AMBU_SIREN_M * (1 - pl ** (2 / 3)) : Infinity;
    sound.ambulance(Math.min(this.ambuNearM, pickupM), this.sirenOn, this.sirenOn ? c! : pickupM < this.ambuNearM ? 'pickup' : this.ambuNear);
    const me = c ?? this.player;
    let near = Infinity, black = false;
    for (const cop of [...this.life.cops.cops, ...this.extraCops()]) {
      const d = Math.hypot(cop.x - me.x, cop.z - me.z);
      if (d >= near) continue;
      near = d;
      black = cop.type === 'suv' || cop.type === 'lorry';
    }
    sound.siren(near, black);
    sound.music.moment({ race: this.racing.round || this.missions.racing, gang: this.combat.gangMoment, stars: this.life.cops.heat }, dt);
    const type = c && c.wreck <= 0 && !c.blown ? c.type : this.ride?.type;
    const ev = this.events.running, raj = this.rajvihar;
    sound.radio.update({
      inside: !!type && !!engineOf(type, 0), // no radio on a bicycle or a bullock cart
      // Bunny, 2026-12-30: it talks on in police chases, races and games in a room.
      busy: this.combat.down || !!this.combat.gangMoment,
      chased: this.life.cops.heat > 0,
      speed: c?.speed ?? 0,
      event: ev,
      phase: this.dayPhase(),
      rajviharM: raj ? Math.hypot(raj.x - me.x, raj.z - me.z) : 0,
    }, dt);
    sound.music.duck(sound.radio.under);
    document.body.classList.toggle('driving', !!c);
  }

  private putSiren(x: number, z: number, a: number, speed: number, of: object | string): void {
    const n = this.sirenList.length;
    const s = this.sirenPool[n] ?? (this.sirenPool[n] = { x: 0, z: 0, a: 0, speed: 0 });
    s.x = x;
    s.z = z;
    s.a = a;
    s.speed = speed;
    s.of = of;
    this.sirenList.push(s);
  }

  /**
   * Ambulances (docs/design/ambulance-sports-car.md): the sirens traffic gives way to and the sound
   * hears, the roof lights of ours, healing inside one, and the wreck toast.
   */
  private updateAmbulances(dt: number, me: { x: number; z: number }): void {
    const c = this.car;
    this.sirenList.length = 0;
    if (c && this.sirenOn) this.putSiren(c.x, c.z, c.a, c.speed, c);
    for (const s of this.friendSirens) this.putSiren(s.x, s.z, s.a, s.speed, s.of ?? s);
    for (const g of this.ghostTraffic()) if (g.type === 'ambulance' && !g.info.wreck && !g.info.blown) this.putSiren(g.x, g.z, g.a, g.speed, g);
    this.life.traffic.sirens = this.sirenList;
    // Nearest siren for the sound: those above, and the ambulances in our own traffic.
    let near = Infinity;
    const nearer = (d: number, of: object | string): void => {
      if (d >= near) return;
      near = d;
      this.ambuNear = of;
    };
    for (const s of this.sirenList) nearer(Math.hypot(s.x - me.x, s.z - me.z), s.of!);
    for (const t of this.life.traffic.cars) {
      if (t.type !== 'ambulance') continue;
      const d = Math.hypot(t.x - me.x, t.z - me.z);
      if (t.wreck > 0) {
        // Wrecked: the lights are out; whoever is close gets the joke, once.
        if (!t.wreckToasted && d < 60) {
          t.wreckToasted = true;
          this.hud.toast('Ambulance ki ambulance kavali ra!');
        }
        continue;
      }
      nearer(d, t);
    }
    this.ambuNearM = near;
    // Our ambulances: lights follow the siren (off once we leave or it is wrecked).
    for (const v of this.vehicles) {
      if (v.type !== 'ambulance') continue;
      const on = v === c && sirenActive(v.type, v.siren, v.wreck, v.blown);
      if (v.lit !== on) {
        v.lit = on;
        setAmbulanceLights(v.mesh, on);
      }
      if (v === c && v.wreck > 0 && !this.ambuToasted.has(v)) {
        this.ambuToasted.add(v);
        this.hud.toast('Ambulance ki ambulance kavali ra!');
      }
    }
    // Everyone inside heals, no waiting first: the driver, or a rider in a friend's ambulance.
    const inside = (!!c && c.type === 'ambulance' && c.wreck <= 0 && !c.blown) || this.ride?.type === 'ambulance';
    const h = this.combat.health;
    if (inside && !this.combat.down && h.hp < MAX_HP) h.hp = healInAmbulance(h.hp, dt, MAX_HP);
  }

  /** Inside the villas' walls, and not in a game round (rounds have no safe place). */
  get inVillas(): boolean {
    const me = this.car ?? this.player;
    return !this.life.calm && inVillas(this.map, me.x, me.z);
  }

  /** Standing vehicles too far off to make out are not drawn (each costs a draw call). Their layer changes, never `visible`: that means a friend has it. */
  private dropFarVehicles(): void {
    const c = this.camera.position, k = this.low ? SEEN_WIDTHS.low : SEEN_WIDTHS.high;
    for (const v of this.vehicles) {
      const layer = v === this.car || Math.hypot(v.x - c.x, v.z - c.z) < v.t.w * k ? 0 : UNSEEN_LAYER;
      if (v.mesh.layers.isEnabled(layer)) continue;
      v.mesh.traverse((o) => o.layers.set(layer));
    }
  }

  private updateLife(dt: number, last: boolean): void {
    this.dropFarVehicles();
    const me = this.car ?? this.player;
    const focus = { x: me.x, z: me.z, a: me.a, speed: this.car ? this.car.speed : 0, driving: !!this.car, walk: this.player.speed, quiet: this.car?.type === 'bicycle', home: this.combat.home };
    const parked: Bumper[] = this.vehicles.filter((v) => v !== this.car && v.mesh.visible && Math.abs(v.x - me.x) < PARKED_M && Math.abs(v.z - me.z) < PARKED_M);
    const moving: Bumper[] = [...this.extraCars, ...this.bossCars(), this.car ?? this.onFootBody];
    this.seen.setFromProjectionMatrix(this.seenM.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    // Standing still on foot flags down a bus coming your way.
    const waiting = !this.car && !this.ride && Math.abs(this.player.speed) < 0.6;
    this.life.traffic.flagger = waiting ? { x: this.player.x, z: this.player.z } : null;
    this.updateAmbulances(dt, me);
    this.life.bounty = this.events.isWanted(this.events.self);
    // In the black team's own SUV they always find you (A.15b).
    const cops = this.life.cops;
    cops.floor = this.car?.blackTeam && this.car.wreck <= 0 && !this.life.calm ? BLACK_TEAM : 0;
    if (cops.heat < cops.floor) cops.add(cops.floor - cops.heat, focus);
    this.life.update(dt, focus, parked, moving);
    const news = this.life.news.splice(0);
    const busted = news.includes('busted'), lost = news.includes('lost');
    if (busted) stats.busted++;
    if (lost || news.includes('cooler')) {
      stats.copsEscaped++;
      this.chaos.add(CHAOS.escapePerStar, lost ? 'Cops lost' : 'Escaped a star');
      // F.9: a clean escape pays a bonus for the highest star of the chase.
      const peak = this.life.cops.lastPeak;
      if (lost && peak > 0) {
        this.chaos.add(CHAOS.escapeBonusPerStar * peak, `Escape bonus ${'★'.repeat(peak)}`, EARN.escapePerStar * peak + (peak >= BLACK_TEAM ? EARN.escapeBlackTeam : 0));
        sound.radio.news.note('escaped');
      }
    }
    this.chaos.heat(dt, this.life.cops.heat);
    this.crashPayT -= dt;
    this.scareT -= dt;
    const minute = this.starPay.tick(dt, this.life.cops.heat);
    if (minute) this.pay(minute, 'A minute with stars');
    this.freeRound.update(dt, this.life.cops.heat);
    this.cheats.update(dt);
    this.hud.chaos(this.chaos.total);
    if (busted) {
      sound.cue('busted');
      this.chaos.busted();
      this.combat.officers.clear();
      this.busted();
    }
    // Brushing past people at speed scares them and scores a near miss; only a real hit is a crime
    // (Bunny, 2026-12-15: a star with no contact felt unfair).
    if (this.life.peds.scared && this.scareT <= 0) {
      this.scareT = 5;
      this.chaos.add(CHAOS.nearMiss, 'Close shave');
    }
    if (this.life.ranRed) {
      if (!this.sirenOn) sound.radio.news.redLight();
      this.onRanRed?.();
    }
    for (const n of news) {
      const say = LAW_SAYS[n];
      if (say) this.hud.toast(say[0], say[1]);
    }
    if (this.life.cops.heat >= BLACK_TEAM && this.lastHeat < BLACK_TEAM) this.hud.toast('Black team vastundi!', 'bad');
    else if (this.life.cops.heat > 0 && this.lastHeat === 0) this.hud.toast('Police vacharu, parigettu! Run', 'bad');
    this.lastHeat = this.life.cops.heat;
    const call = this.life.law.call;
    this.callSign.update(this.life.caller(), call ? call.t / CALL_S : 0, this.camera);
    if (call) this.hud.law('Police ki call chestunnaru', call.t / CALL_S);
    else if (this.life.cops.searching) this.hud.law('Police vetukutunnaru, dorakaku', this.life.cops.searching);
    else this.hud.law(null);
    this.hud.heat(this.life.cops.heat, Math.max(this.life.cops.bustLevel, this.combat.officers.bustLevel), this.life.cops.hideLevel);
    // Vehicles taken from traffic and left far behind.
    for (let i = this.vehicles.length - 1; i >= this.shared.length; i--) {
      const v = this.vehicles[i];
      if (v !== this.car && !this.econ.garage.includes(v) && Math.hypot(v.x - me.x, v.z - me.z) > ABANDON_M && !this.keepVehicle(v)) {
        this.scene.remove(v.mesh);
        this.vehicles.splice(i, 1);
      }
    }
    if (!last) return;
    // Always fed: the full city map (M) works with the minimap switched off too.
    this.minimap.setVisible(settings().minimap);
    const friendCops = this.extraCops();
    this.minimap.draw(me.x, me.z, friendCops.length ? [...this.life.cops.cops, ...friendCops] : this.life.cops.cops, !this.car && !this.ride, this.car?.a);
    // A race or mission shows its own way instead.
    this.wayArrows.update(this.minimap.route ? null : this.minimap.full.guide, me.y);
  }

  /**
   * Busted (task H.5): on foot outside the nearest police station. The vehicle stays where
   * you were caught (on friends' screens too); one borrowed from traffic is taken away.
   */
  private busted(): void {
    const me = this.car ?? this.player;
    const st = nearestStation(this.map, me.x, me.z);
    const c = this.car;
    this.events.down(POLICE);
    this.missions.busted();
    this.settle(arrestBill(this.combat.tally.hurt, this.combat.tally.out), st?.name ?? null);
    this.combat.tally.clear();
    if (!st) {
      // A map without police stations: just stop.
      if (c) c.speed = 0;
      this.hud.toast('Dorikipoyav! Busted', 'bad');
      return;
    }
    sound.radio.news.note('caught');
    this.toFoot(st.x, st.z, st.a);
    this.combat.health.safe = SAFE_S;
    if (c && !this.shared.includes(c) && !this.econ.garage.includes(c)) {
      this.scene.remove(c.mesh);
      this.vehicles.splice(this.vehicles.indexOf(c), 1);
    }
    this.hud.toast(`Dorikipoyav! Busted, taken to ${st.name}`, 'bad');
  }

  /** Money that does not come with points (F.3). */
  pay(n: number, label: string): void {
    this.econ.wallet.add(n);
    this.hud.chaosPop(0, label, n);
  }

  /** Pay a bill as far as the money goes and show it (F.3). Returns what was paid. */
  settle(b: Bill, place: string | null, lost: string | null = null): number {
    const paid = -this.econ.wallet.add(-toPay(b.due, this.econ.wallet.money));
    showBill(b, paid, place, lost);
    return paid;
  }

  /** A bought vehicle (F.5), left on a road near you; null if there is no road close by. */
  spawnBought(type: VehicleType): Vehicle | null {
    const c = new Vehicle(type, vehicleColour(type, Math.floor(Math.random() * 8)), 0, 0, 0);
    if (!this.placeNearMe(c)) return null;
    this.vehicles.push(c);
    this.scene.add(c.mesh);
    return c;
  }

  /** Put a vehicle on the road 10 to 25 m ahead of you, by the kerb, stopped. */
  placeNearMe(c: Vehicle): boolean {
    const me = this.car ?? this.player;
    const fx = Math.sin(me.a), fz = Math.cos(me.a);
    let p = null as ReturnType<RoadIndex['nearest']>;
    for (const ahead of [14, 24, 6, -10]) {
      p = this.roads.nearest(me.x + fx * ahead, me.z + fz * ahead, me.a, 50);
      if (p) break;
    }
    if (!p) return false;
    // India drives on the left: the kerb on the left of the road's heading (-x is the right).
    const side = Math.max(0, p.hw - c.t.w / 2 - 0.4);
    c.x = p.x + Math.cos(p.heading) * side;
    c.z = p.z - Math.sin(p.heading) * side;
    c.a = c.va = p.heading;
    c.speed = 0;
    c.settle(this.world);
    c.sync();
    return true;
  }

  /** The name of an area you came into. */
  showPlace(name: string): void {
    this.hud.place(name);
  }

  toast(msg: string, kind?: 'bad'): void {
    this.hud.toast(msg, kind);
  }

  /** Put the player in parked car `index` at a spot, stopped (game-round start). */
  driveCar(index: number, x: number, z: number, heading: number): void {
    const c = this.shared[index];
    if (!c) return;
    this.endRide();
    this.life.traffic.clearNear(x, z, 25);
    if (this.car && this.car !== c) this.leave(this.car);
    c.mesh.visible = true;
    this.sit(c);
    this.nearCar = null;
    this.teleport(x, z, heading);
    this.refreshLabels();
  }

  /** The vehicle a round gave us (a race where the starter picked one for everybody). */
  private roundCar: Vehicle | null = null;

  /** Round start: a new vehicle of this type, in our slot's colour. */
  driveRoundCar(type: VehicleType, slot: number, x: number, z: number, heading: number): void {
    this.endRide();
    this.life.traffic.clearNear(x, z, 25);
    if (this.car) this.leave(this.car);
    this.dropRoundCar();
    const c = new Vehicle(type, vehicleColour(type, slot), x, z, heading);
    this.roundCar = c;
    this.vehicles.push(c);
    this.scene.add(c.mesh);
    this.sit(c);
    this.nearCar = null;
    this.teleport(x, z, heading);
    this.refreshLabels();
  }

  isRoundCar(v: Vehicle): boolean {
    return v === this.roundCar;
  }

  /** Back in the room after a drop: in the vehicle we sat in, where we were. */
  sitAgain(v: Vehicle, x: number, z: number, heading: number): void {
    v.mesh.visible = true;
    this.sit(v);
    this.teleport(x, z, heading);
    this.refreshLabels();
  }

  /** The round is over: its vehicle goes. */
  dropRoundCar(): void {
    const c = this.roundCar;
    this.roundCar = null;
    if (!c || !this.vehicles.includes(c)) return;
    if (this.car === c) {
      this.leave(c);
      this.car = null;
      this.player.figure.visible = true;
    }
    this.scene.remove(c.mesh);
    this.vehicles.splice(this.vehicles.indexOf(c), 1);
  }

  /** Put the player on foot at a spot; a car they were in stays parked where it is. */
  toFoot(x: number, z: number, heading: number): void {
    this.endRide();
    this.boostsLeft = 0;
    if (this.car) {
      this.leave(this.car);
      this.car = null;
      this.player.figure.visible = true;
    }
    this.teleport(x, z, heading);
    this.refreshLabels();
  }

  /** Put the on-foot player somewhere else (rooms spread players out at the start). */
  placeAt(x: number, z: number, heading: number): void {
    const r = this.world.collide(x, z, PLAYER_RADIUS);
    this.player.x = r.x;
    this.player.z = r.z;
    this.player.a = heading;
    // Straight onto the ground there (a teleport is not a fall).
    this.player.y = this.world.heightAt(r.x, r.z, this.player.y);
    this.player.air = false;
    this.player.vy = 0;
    this.player.update(0, { thr: 0, steer: 0, hand: false }, this.world);
    this.chase.snap(this.player, this.world);
  }

  private toggleMapView(): void {
    this.mapView = !this.mapView;
    this.free.enabled = this.mapView;
    this.look.enabled = !this.mapView;
    document.body.classList.toggle('mapview', this.mapView);
    const t = this.car ?? this.player;
    if (this.mapView) this.free.lookAt(t.x, t.z, 400, t.a + Math.PI);
    else this.chase.snap(t, this.world, !!this.car);
    this.refreshLabels();
  }

  private action(): void {
    if (this.ride) {
      this.leaveRide();
      return;
    }
    if (!this.car && this.nearFriend?.id && this.nearFriendIsClosest()) {
      const id = this.nearFriend.id;
      const seat = this.askRide(id);
      if (typeof seat === 'string') {
        this.hud.toast(seat);
        return;
      }
      this.ride = { driver: id, seat, type: this.nearFriend.type };
      this.rideLast = this.posePf(id);
      this.player.figure.visible = false;
      this.nearFriend = null;
      this.nearCar = null;
      stats.rides++;
      this.refreshLabels();
      return;
    }
    if (this.car) {
      const c = this.car;
      if (Math.abs(c.speed) > MAX_EXIT_SPEED) {
        this.hud.toast('Aagu ra! Slow down first');
        return;
      }
      this.leave(c);
      const r = this.besideCar(c);
      this.player.x = r.x;
      this.player.z = r.z;
      this.player.a = c.a;
      this.player.figure.visible = true;
      this.car = null;
      this.chase.snap(this.player, this.world);
    } else {
      this.findNearCar();
      const near = this.nearCar;
      if (!near) return;
      if (near instanceof Vehicle) {
        if (near.lentBy) {
          this.hud.toast(`This is ${near.lentBy}'s own vehicle`);
          return;
        }
        near.va = near.a;
        this.sit(near);
        this.tookOfficial(near);
        this.campus.took(near);
      } else if (near instanceof Cop) this.stealSuv(near);
      else if (isGhostCar(near)) this.borrowGhost(near, 'borrowed');
      else this.borrow(near, 'borrowed');
    }
    this.refreshLabels();
  }

  /** Where you get out: on the right (Indian cars are right-hand drive), or round the vehicle if a wall is there. */
  private besideCar(c: Vehicle): { x: number; z: number } {
    const side = c.t.w / 2 + 1.5, end = c.t.len / 2 + 0.9, s = Math.sin(c.a), k = Math.cos(c.a);
    const ways = [[-k * side, s * side], [k * side, -s * side], [-s * end, -k * end], [s * end, k * end]];
    const free = ways.find(([dx, dz], w) => {
      // In front or behind there must be room to walk on, or you stand shut in a garage.
      for (let i = 1, n = w < 2 ? 8 : 13; i <= n; i++) if (this.world.collide(c.x + (dx * i) / 8, c.z + (dz * i) / 8, 0.3, c.y + 0.3).hit) return false;
      return true;
    });
    const [dx, dz] = free ?? ways[0];
    return this.world.collide(c.x + dx, c.z + dz, 0.5, c.y + 0.3);
  }

  /** Take a vehicle out of traffic and sit in it: a crime, if anyone but the `driver` sees it. */
  private borrow(near: TrafficCar, how: string, driver: Ped | null = null): void {
    const c = new Vehicle(near.type, near.colour, near.x, near.z, near.a);
    c.y = near.y;
    c.hp = near.hp;
    c.wreck = near.wreck;
    sound.sameEngine(near, c);
    sameWords(near.mesh, c.mesh);
    this.life.traffic.remove(near);
    this.takeOver(c, how, driver);
  }

  /** Take a friend's traffic vehicle (Phase S): theirs goes when our report reaches their phone. */
  private borrowGhost(g: GhostCar, how: string, driver: Ped | null = null): void {
    const c = new Vehicle(g.type, vehicleColour(g.type, g.info.ci), g.x, g.z, g.a);
    c.y = g.y;
    c.hp = g.info.hp;
    sound.sameEngine(g, c);
    if (g.mesh) sameWords(g.mesh, c.mesh);
    this.takeGhost(g);
    this.takenGhost = { v: c, nid: g.nid };
    this.takeOver(c, how, driver);
  }

  /** Pull the driver out of a friend's traffic vehicle and take it (Phase S, like carjack). */
  carjackGhost(g: GhostCar): void {
    const side = VEHICLES[g.type].w / 2 + 0.8;
    const driver = this.life.peds.addRunner(g.x - Math.cos(g.a) * side, g.z + Math.sin(g.a) * side, this.player.x, this.player.z);
    sound.thud(0.4);
    this.borrowGhost(g, 'Carjacked!', driver);
    this.refreshLabels();
  }

  /** A friend took the same vehicle at the same moment and keeps it: out we get, ours goes. */
  lostTake(nid: number): void {
    const t = this.takenGhost;
    if (!t || t.nid !== nid) return;
    this.takenGhost = null;
    this.yieldVehicle(t.v);
    const i = this.vehicles.indexOf(t.v);
    if (i >= 0) {
      this.scene.remove(t.v.mesh);
      this.vehicles.splice(i, 1);
    }
  }

  /** A friend got into our vehicle at the same moment and keeps it: out we get, and our copy is hidden. */
  yieldVehicle(c: Vehicle): void {
    if (this.car === c) {
      const side = c.t.w / 2 + 1.5;
      this.toFoot(c.x - Math.cos(c.a) * side, c.z + Math.sin(c.a) * side, c.a);
    }
    c.mesh.visible = false;
    this.hud.toast('A friend got that one first');
    this.refreshLabels();
  }

  /** Sit in a vehicle just taken from traffic (ours or a friend's). */
  private takeOver(c: Vehicle, how: string, driver: Ped | null): void {
    setDamageLook(c.mesh, c.hp);
    c.settle(this.world);
    c.sync();
    this.vehicles.push(c);
    this.scene.add(c.mesh);
    stats.borrowed++;
    this.life.crime('steal', c, driver);
    this.hud.toast(how === 'borrowed' ? `${c.t.name} borrowed` : how);
    c.va = c.a;
    this.sit(c);
  }

  /** The vehicle we are in, for the blur at speed (src/world/speedBlur.ts); null on foot and on the map. */
  moving(): Moving | null {
    if (this.mapView) return null;
    const c = this.car, r = this.ride, p = this.rideLast;
    if (c) return { type: c.type, x: c.x, y: c.y, z: c.z, a: c.a, way: c.va, speed: c.speed };
    return r && p ? { type: r.type, x: p.x, y: p.y, z: p.z, a: p.h, way: p.h, speed: p.v } : null;
  }

  /** Riding: follow the friend's vehicle; get out when they do or when they are gone. */
  private rideUpdate(dt: number): void {
    const r = this.ride!;
    const pose = this.posePf(r.driver);
    if (!pose || pose.mode === 'foot' || pose.mode === 'ride') {
      // Out next to where the driver now stands (the vehicle is beside them).
      if (pose) this.rideLast = { ...pose, v: 0 };
      this.leaveRide(pose ? 'Your driver got out' : 'Your driver is gone');
      return;
    }
    if (pose.mode !== r.type) r.type = pose.mode; // they changed vehicle
    this.rideLast = pose;
    const p = this.player;
    p.x = pose.x;
    p.z = pose.z;
    p.y = pose.y;
    p.a = pose.h;
    const t = VEHICLES[r.type];
    this.chase.update(dt, { x: pose.x, y: pose.y, z: pose.z, a: pose.h, speed: pose.v, camDist: t.camDist, camHeight: t.camHeight, gunner: this.riderGun, holdView: this.riderGun && this.held('attack') }, this.world, true);
  }

  /** Get out of a friend's vehicle, on foot beside it. */
  private leaveRide(why?: string): void {
    const last = this.rideLast;
    const r = this.ride;
    if (!r) return;
    if (!why && last && Math.abs(last.v) > MAX_EXIT_SPEED) {
      this.hud.toast('Wait till it slows down');
      return;
    }
    this.ride = null;
    this.rideLast = null;
    this.player.figure.visible = true;
    if (last) {
      // Out on the side of the seat (left seats to the left).
      const seat = r.seat;
      const left = seat % 2 === 1;
      const side = (VEHICLES[r.type].w / 2 + 1.2) * (left ? 1 : -1);
      this.placeAt(last.x + Math.cos(last.h) * side, last.z - Math.sin(last.h) * side, last.h);
    }
    if (why) this.hud.toast(why);
    this.refreshLabels();
  }

  /** Get out of a friend's vehicle because of a rule (seat taken, team changed). */
  stopRiding(why: string): void {
    this.leaveRide(why);
  }

  /** Stop riding without a message (teleports, round starts). */
  private endRide(): void {
    if (!this.ride) return;
    this.ride = null;
    this.rideLast = null;
    this.player.figure.visible = true;
  }

  private nearFriendIsClosest(): boolean {
    const f = this.nearFriend;
    if (!f) return false;
    const df = hullDistance(f, this.player.x, this.player.z).d;
    return !this.nearCar || df <= hullDistance(this.nearCar, this.player.x, this.player.z).d;
  }

  /** Near misses with traffic at speed, and drifting (chaos points). */
  private chaosDriving(dt: number, inp: MoveInput): void {
    const c = this.car;
    if (!c) return;
    const fast = Math.abs(c.speed) > 15;
    const sa = Math.sin(c.a), ca = Math.cos(c.a);
    for (const t of this.life.traffic.cars) {
      const dx = t.x - c.x, dz = t.z - c.z;
      if (Math.abs(dx) > 12 || Math.abs(dz) > 12) {
        this.nearMiss.delete(t);
        continue;
      }
      const d = hullDistance(t, c.x, c.z).d - c.t.w / 2;
      const seen = this.nearMiss.get(t);
      if (fast && d < 1.2) this.nearMiss.set(t, Math.min(seen ?? Infinity, d));
      // Passed it: the closest we came counts if we never touched.
      if (seen !== undefined && dx * sa + dz * ca < -(c.t.len + VEHICLES[t.type].len) / 2) {
        this.nearMiss.delete(t);
        if (seen > 0.05 && !this.car?.bumped) this.chaos.add(CHAOS.nearMiss, 'Near miss', stuntMoney(1 - seen / 1.2));
        if (seen > 0.05) this.nitro = Math.min(1, this.nitro + 0.2);
      }
    }
    const slide = Math.abs(Math.atan2(Math.sin(c.a - c.va), Math.cos(c.a - c.va)));
    if (inp.hand && Math.abs(c.speed) > 10 && slide > 0.3) {
      this.driftT += dt;
      this.nitro = Math.min(1, this.nitro + dt * 0.15); // drifting fills the nitro
      this.notDriftT = 0;
    } else if (this.driftT > 0) {
      this.notDriftT += dt;
      if (this.notDriftT > 0.3) {
        if (this.driftT > 0.6) {
          this.chaos.add(this.driftT * CHAOS.driftPerS, 'Drift', stuntMoney(this.driftT / 4));
          sound.radio.news.drift(this.driftT);
        }
        this.driftT = 0;
      }
    }
  }

  /** A game round starts for us (chaos round points start from 0). */
  startRound(mode: ModeId): void {
    this.chaos.startRound();
    this.boostsLeft = mode === 'chor' ? BOOSTS : 0;
    this.refreshLabels();
  }

  /** Get into a vehicle (on a bike you can be seen riding it). */
  private sit(c: Vehicle): void {
    sound.cue('getIn');
    buzz(20);
    if (settings().steerMode === 'tilt') this.tilt.calibrate(); // the way you hold it now is straight
    c.kind = 'player';
    this.car = c;
    this.player.figure.visible = false;
    this.nearCar = null;
    setRider(c.mesh, this.shirt);
    // First time in this session: a hint for the new ones.
    if ((c.type === 'sports' || c.type === 'ambulance') && !this.toldType.has(c.type)) {
      this.toldType.add(c.type);
      this.hud.toast(c.type === 'sports' ? 'Sports car! Hand button tho drift cheyyi' : 'Ambulance! Horn button: siren on / off');
    }
  }

  /** An officer's car taken from its own place: a crime if somebody sees it; the Collector's is missed at once. */
  private tookOfficial(c: Vehicle): void {
    const own = c.colour === COLLECTOR_WHITE;
    if (c.type !== 'car' || (!own && c.colour !== OFFICER_WHITE) || !c.home || Math.hypot(c.x - c.home.x, c.z - c.home.z) > 3) return;
    this.hud.toast(own ? 'Collector car teesukunnav! Police vastunnaru' : 'Officer car teesukunnav!');
    this.life.crime('steal', c, null, own);
  }

  /** Leave a vehicle parked where it is. */
  private leave(c: Vehicle): void {
    sound.cue('getOut');
    buzz(20);
    setRider(c.mesh, null);
    c.park();
    if (c.y > this.world.heightAt(c.x, c.z, c.y) + 0.5) c.settle(this.world); // out in mid-air: it drops
  }

  /** Put the player (or their car) back on the nearest road, facing along it. */
  private unstuck(): void {
    const t = this.car ?? this.player;
    const p = this.roads.nearest(t.x, t.z, t.a);
    if (!p) {
      this.hud.toast('No road nearby');
      return;
    }
    this.teleport(p.x, p.z, p.heading);
    this.hud.toast('Malli road ekkav! Back on the road');
  }

  /** Move the player, or their car with them in it, stopped, pushed clear of walls. */
  teleport(x: number, z: number, heading: number): void {
    if (this.mapView) this.toggleMapView();
    this.endRide();
    const c = this.car;
    if (!c) {
      this.placeAt(x, z, heading);
      return;
    }
    c.x = x;
    c.z = z;
    c.a = c.va = heading;
    c.speed = 0;
    c.pushOut(this.world);
    c.settle(this.world); // straight onto the ground there (hills and valleys)
    c.sync();
    this.player.x = c.x;
    this.player.z = c.z;
    this.chase.snap(c, this.world, true);
  }

  /** Where this player is, for the network (ARCHITECTURE: broadcast event `s`). */
  netState(): { x: number; z: number; y: number; h: number; v: number; mode: 'foot' | VehicleType | 'ride'; car: number; ride?: { driver: string; seat: number }; a?: number; vd?: number; sn?: number; c?: number } {
    const r = this.ride;
    if (r) {
      const q = this.rideLast ?? this.player;
      const at = 'h' in q ? { x: q.x, z: q.z, y: q.y, h: q.h, v: q.v } : { x: q.x, z: q.z, y: q.y, h: q.a, v: 0 };
      return { ...at, mode: 'ride', car: -1, ride: { driver: r.driver, seat: r.seat } };
    }
    const c = this.car;
    if (c) {
      const i = this.shared.indexOf(c);
      return { x: c.x, z: c.z, y: c.y, h: c.a, v: c.speed, mode: c.type, car: i >= 0 ? i : -2, vd: Math.round(c.blown ? -1 : c.hp), ...(i < 0 ? { c: c.colour } : {}), ...(this.sirenOn || c.blackTeam ? { sn: 1 } : {}) };
    }
    const p = this.player;
    return { x: p.x, z: p.z, y: p.y, h: p.a, v: p.speed, mode: 'foot', car: -1, a: encodeActs(p.acts()) };
  }

  /** Visible parked cars (a friend may be driving our copy of one) and friends' cars. */
  private solidCars(me: { x: number; z: number } = this.car ?? this.player): Bumper[] {
    const list: Bumper[] = this.vehicles.filter((v) => v !== this.car && v.mesh.visible && Math.abs(v.x - me.x) < SOLID_M && Math.abs(v.z - me.z) < SOLID_M);
    return list.concat(this.extraCars, this.life.solid(), this.bossCars());
  }

  /** Vehicles of the Old City's story that this phone runs: the boss's SUV, a mission's racer or thief. */
  private bossCars(): Bumper[] {
    const c = this.combat.bossCar;
    return c ? [c, ...this.missions.cars] : [...this.missions.cars];
  }

  /** What such a vehicle meets on the road: everything solid but itself, and our own vehicle. */
  inTheWay(than: Bumper): Bumper[] {
    const list = this.solidCars(than).filter((c) => c !== than);
    if (this.car) list.push(this.car);
    return list;
  }

  /** F.7: a friend's moving vehicle that reaches us on foot hurts. */
  private friendsRunOver(): void {
    const p = this.player;
    if (p.tumbling) return; // one hit at a time
    for (const c of this.extraCars) {
      const v = c.speed ?? 0;
      if (!c.id || Math.abs(v) < 5 || hullDistance(c, p.x, p.z).d >= PLAYER_GAP) continue;
      if ((Math.sin(c.a) * (p.x - c.x) + Math.cos(c.a) * (p.z - c.z)) * v < 0) continue; // it is driving away
      const base = (c as { y?: number }).y ?? this.world.heightAt(c.x, c.z, p.y);
      if (p.y >= base + VEHICLES[c.type].roof - 0.45 || p.y < base - 1.5) continue; // on its roof, or under its bridge
      this.combat.runOver(c);
      return;
    }
  }

  /** F.13: nitro works in free roam, in anything with an engine (rounds have their own boosts). */
  private hasNitro(): boolean {
    return !!this.car && !this.car.t.noEngine && !this.freeRound.quiet();
  }

  /** We do not walk through people: strangers step aside a little, everyone else we slide past. */
  private keepOffPeople(dt: number): void {
    const p = this.player, c = this.combat;
    if (p.tumbling) return;
    const x0 = p.x, z0 = p.z;
    const off = (o: Body, share = 1): { x: number; z: number } | null => {
      const push = bodyPush(p, o, dt);
      if (!push) return null;
      p.x += push.x * share;
      p.z += push.z * share;
      return push;
    };
    for (const o of this.life.peds.everyone()) {
      if (o.down > 0) continue;
      const push = off(o, 0.5);
      if (!push) continue;
      const r = this.world.collide(o.x - push.x * 0.5, o.z - push.z * 0.5, 0.35, o.y + 0.3);
      o.x = r.x;
      o.z = r.z;
    }
    for (const o of c.ghostPeds()) if (!o.down) off(o);
    for (const o of c.officers.list) if (!o.hp.isDown) off(o.fig);
    for (const o of c.ghostOfficers()) if (!o.info.down) off(o.fig);
    if (c.gang && c.gang.mode !== 'off') for (const o of c.gang.list) if (o.up) off(o.fig);
    for (const o of c.street.list) if (o.downT < 0) off(o.fig);
    for (const f of c.friends()) if (f.type === 'foot') off(f);
    if (p.x === x0 && p.z === z0) return;
    const r = this.world.collide(p.x, p.z, PLAYER_RADIUS, p.y + 0.3);
    p.x = r.x;
    p.z = r.z;
  }

  private keepOffCars(): void {
    const p = this.player;
    for (const c of this.solidCars()) {
      const near = hullDistance(c, p.x, p.z);
      if (near.d >= PLAYER_GAP) continue;
      // On top of it (jumped onto the roof): no push.
      const base = (c as { y?: number }).y ?? this.world.heightAt(c.x, c.z, p.y);
      const top = base + VEHICLES[c.type].roof;
      if (p.y >= top - 0.45) continue;
      // Jumping against its side: climb up onto the roof (task M.6), even a bus.
      if (p.air && p.vy > -2 && top - p.y < CLIMB_M && c.type !== 'bike' && c.type !== 'bicycle') {
        const dx = near.cx - p.x, dz = near.cz - p.z;
        const d = Math.hypot(dx, dz) || 1;
        const step = Math.max(0, near.d) + 0.6;
        p.x += (dx / d) * step;
        p.z += (dz / d) * step;
        p.y = top;
        p.vy = 0;
        p.air = false;
        continue;
      }
      const dx = p.x - near.cx;
      const dz = p.z - near.cz;
      const d = Math.hypot(dx, dz);
      if (d < 1e-3) continue;
      const out = d + PLAYER_GAP - near.d;
      p.x = near.cx + (dx / d) * out;
      p.z = near.cz + (dz / d) * out;
    }
  }

  private findNearCar(): void {
    let best: Vehicle | TrafficCar | GhostCar | Cop | null = null;
    let bd = ENTER_RANGE;
    for (const c of [...this.vehicles, ...this.life.traffic.cars, ...this.life.cops.cops.filter((q) => this.canSteal(q))]) {
      if (!c.mesh.visible) continue; // a friend is driving it
      const d = hullDistance(c, this.player.x, this.player.z).d;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    // Friends' traffic can be borrowed too (Phase S); not their cops or wrecks.
    for (const g of this.ghostTraffic()) {
      if (g.info.cop || g.info.wreck || g.info.blown || !g.mesh || this.combat.isBossSuv(g)) continue;
      const d = hullDistance(g, this.player.x, this.player.z).d;
      if (d < bd) {
        bd = d;
        best = g;
      }
    }
    // Friends' vehicles: ride along.
    let friend: Bumper | null = null;
    let fd = ENTER_RANGE;
    for (const c of this.extraCars) {
      if (!c.id) continue;
      const d = hullDistance(c, this.player.x, this.player.z).d;
      if (d < fd) {
        fd = d;
        friend = c;
      }
    }
    if (best !== this.nearCar || !!friend !== !!this.nearFriend) {
      this.nearCar = best;
      this.nearFriend = friend;
      this.refreshLabels();
    }
    this.nearFriend = friend;
  }

  private refreshLabels(): void {
    const inCar = !!this.car || !!this.ride;
    const near = !inCar && (!!this.nearCar || !!this.nearFriend);
    const mode = this.mapView ? 'map' : this.ride ? 'ride' : this.car ? 'drive' : 'foot';
    const act = inCar ? 'Get out' : this.nearFriend && this.nearFriendIsClosest() ? 'Ride' : 'Get in';
    // The combat module is made after the first refresh in the constructor.
    const c = this.combat as Combat | undefined;
    const w = c ? c.weapon : WEAPONS.fists;
    const nitro = this.hasNitro();
    const boost = !nitro ? `Boost ${this.boostsLeft}` : this.nitro >= 1 ? 'Nitro' : `${Math.floor(this.nitro * 10) * 10}%`;
    this.touch.setState(
      { mode, near, boosts: nitro ? 1 : this.boostsLeft, steer: settings().steerMode, gun: w.kind === 'gun', aims: this.armed || (!!this.ride && w.kind === 'gun'), down: c?.down },
      { act, boost, boostReady: !nitro || this.nitro >= 1, attack: { icon: w.icon, text: w.kind === 'throw' && c ? c.throwLabel() : w.verb }, weapon: c ? c.label() : 'Fists', crouched: this.player.crouched, aimed: this.aimOn },
    );
    document.body.classList.toggle('boosts', (nitro || this.boostsLeft > 0) && !!this.car);
    if (!this.hint) return;
    this.hint.hidden = false;
    if (this.mapView) {
      setKeyHint(this.hint, 'Map view: drag to move · right-drag to turn · scroll to zoom · C to go back');
    } else if (this.ride) {
      setKeyHint(this.hint, `Riding with a friend · ${w.kind === 'gun' ? 'F shoot · ' : ''}Q weapon · E get out · P phone · G guide`);
    } else if (inCar) {
      // Laptop hints (U.3, Bunny 2026-12-05): only what matters now; G opens the guide with every key.
      setKeyHint(this.hint, `W/S gas, brake · A/D steer · Space drift · ${nitro ? `B nitro${this.nitro < 1 ? ` (${boost})` : ''} · ` : this.boostsLeft > 0 ? `B boost (${this.boostsLeft}) · ` : ''}${w.kind === 'gun' ? 'F shoot · ' : ''}E get out · P phone · G guide`);
    } else {
      const hint = this.nearFriend && this.nearFriendIsClosest() ? 'E ride along · ' : this.nearCar ? 'E get in · ' : '';
      const verb = w.verb.toLowerCase();
      const how = !this.armed || this.coarse ? `F ${verb}` : !this.mouse.locked ? `Click to aim with the mouse · F ${verb}` : w.kind === 'gun' ? 'Click shoot · Right mouse aim · Esc frees the mouse' : 'Hold click, let go to throw · Right mouse cancel · Esc frees the mouse';
      setKeyHint(this.hint, `${hint}W/A/S/D move · Shift run · Space jump · ${how} · P phone · G guide`);
    }
  }
}

/**
 * A friend's traffic vehicle drawn here (Phase S), as opposed to ours or a parked one.
 * Not a field check: our own traffic has a `ghost` timer too.
 */
function isGhostCar(c: object): c is GhostCar {
  return c instanceof GhostCar;
}
