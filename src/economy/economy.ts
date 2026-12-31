import type { Game } from '../game';
import type { Vehicle } from '../vehicles/vehicle';
import { WEAPON_IDS, type WeaponId } from '../combat/weapons';
import type { ExtraTarget } from '../combat/combat';
import { Wallet, price } from './wallet';
import { bagTotal, cannotBuy, cannotOrder, giveItem, offerAt, packBag, GIVE_MAX, type Bag, type ShopItem } from './shop';
import { FOODS, type FoodId } from '../combat/food';
import { Deliveries, GhostRiders, type Parcel, type Rider, type Thing } from './delivery';

// Money, the shop, delivery riders and the garage (task F.5), tied to the game. In a room the
// state message carries our money (m), our riders on the way (dl), a rider of a friend we
// knocked off (rob) and what was in a bag we hand to whoever robbed it (gv, one entry a thing):
// see roomSession.

/** How long a rob or a hand-over keeps riding on our messages (it may be missed once). */
const KEEP_MS = 3000;
const RUN_OVER_SPEED = 5;

export interface EconomyFields {
  m?: number;
  dl?: [number, number, number, number][];
  rob?: [string, number];
  gv?: [string, number, string, number][];
}

export class Economy {
  readonly wallet = new Wallet();
  readonly deliveries: Deliveries;
  readonly ghosts: GhostRiders;
  /** Vehicles bought this session, while they last (blown-up ones drop off). */
  readonly garage: Vehicle[] = [];
  /** Our player id in a room ('' solo). */
  myId = '';
  /** Friends' names, for toasts (set by the room code). */
  nickOf: (id: string) => string = () => 'a friend';
  /** The phone's Garage has news (a vehicle survived your knock-out). */
  garageNews = false;
  private rob: { owner: string; id: number; at: number } | null = null;
  private gives: { to: string; id: number; things: Thing[]; at: number }[] = [];
  /** What was in the last bag, for ordering the same again. */
  lastBag: [string, number][] = [];
  private readonly taken = new Set<string>();

  constructor(private readonly game: Game) {
    this.deliveries = new Deliveries(game.scene, game.life.graph, game.world);
    this.ghosts = new GhostRiders(game.scene, game.world);
    this.deliveries.onDelivered = (p, how) => this.receiveParcel(p, how === 'rider' ? 'Delivery!' : 'Picked up');
  }

  /** Buy a vehicle, left on a road near you: what to tell the player. */
  buy(item: ShopItem): { ok: boolean; msg: string } {
    const g = this.game;
    if (g.combat.fight) return { ok: false, msg: 'The shop is closed during a fight' };
    const why = cannotBuy(item, this.wallet.money, g.combat.inv);
    if (why) return { ok: false, msg: why };
    const v = g.spawnBought(item.vehicle!);
    if (!v) return { ok: false, msg: 'No road near you to leave it on' };
    this.wallet.spend(item.price);
    this.garage.push(v);
    return { ok: true, msg: `${item.name} is waiting on the road near you. Paid ${price(item.price)}` };
  }

  /** Order everything in the bag: one rider brings it all. The rider, or why not. */
  order(bag: Bag, tip: boolean): Rider | string {
    const g = this.game;
    if (g.combat.fight) return 'The shop is closed during a fight';
    if (this.deliveries.busy) return 'Three riders are already on the way';
    const offer = offerAt(Date.now()).id;
    const why = cannotOrder(bag, this.wallet.money, g.combat.inv, offer, tip);
    if (why) return why;
    const me = g.car ?? g.player;
    const things = packBag(bag);
    const rider = this.deliveries.order({ things, label: things.length === 1 ? things[0].label : `bag (${things.length} things)` }, me.x, me.z, tip);
    if (!rider) return 'No rider can reach you here';
    this.wallet.spend(bagTotal(bag, g.combat.inv, offer, tip));
    this.lastBag = [...bag];
    return rider;
  }

  private receiveParcel(p: Parcel, what: string): void {
    this.game.toast(`${what} ${p.things.map((t) => this.unpack(t.weapon ?? t.food!, t.count)).join(', ')}`);
  }

  /** Hand over a weapon (or eat food) from a parcel: what to say. */
  private unpack(item: string, count: number): string {
    if (item in FOODS) {
      this.game.combat.eat(item as FoodId);
      return `${FOODS[item as FoodId].name}: ${item === 'ragi' ? 'healing' : 'spicy! You feel strong'}`;
    }
    return giveItem(this.game.combat.own, item as WeaponId, count);
  }

  /** Per frame. */
  update(dt: number): void {
    const g = this.game;
    const me = g.car ?? g.player;
    const speed = g.car ? Math.abs(g.car.speed) : 0;
    this.deliveries.update(dt, me.x, me.z, me.y, !g.car && !g.ride, speed);
    const now = performance.now();
    this.ghosts.update(dt, now);
    // Running a friend's rider over robs it too.
    if (speed > RUN_OVER_SPEED && !this.rob) {
      for (const r of this.ghosts.list) {
        if (Math.hypot(r.x - me.x, r.z - me.z) < 2.6) {
          this.robGhost(r.owner, r.id);
          break;
        }
      }
    }
    for (let i = this.garage.length - 1; i >= 0; i--) if (this.garage[i].blown || !g.vehicles.includes(this.garage[i])) this.garage.splice(i, 1);
    if (this.rob && now - this.rob.at > KEEP_MS) this.rob = null;
    this.gives = this.gives.filter((x) => now - x.at < KEEP_MS);
  }

  /** Things combat can hit: our riders and friends' riders. */
  targets(): ExtraTarget[] {
    const out: ExtraTarget[] = [];
    for (const r of this.deliveries.targets()) {
      out.push({ x: r.x, y: r.y, z: r.z, hit: (from, force) => void this.deliveries.knockId(r.id, from.x, from.z, force) });
    }
    for (const r of this.ghosts.list) {
      out.push({ x: r.x, y: r.y + 1.2, z: r.z, hit: () => this.robGhost(r.owner, r.id) });
    }
    return out;
  }

  /** We knocked a friend's rider off: it goes here; their phone hands the parcel over. */
  private robGhost(owner: string, id: number): void {
    this.ghosts.remove(owner, id);
    this.rob = { owner, id, at: performance.now() };
    this.game.toast(`You knocked ${this.nickOf(owner)}'s delivery rider off!`);
  }

  /** Move a garage vehicle to a road next to you. */
  bringHere(v: Vehicle): string {
    const g = this.game;
    if (g.car === v) return 'You are driving it';
    if (!g.placeNearMe(v)) return 'No road near you';
    return `Your ${v.t.name} is here`;
  }

  /** Back on your feet after a knock-out: a vehicle that survived shows on the phone. */
  afterRespawn(): void {
    const v = this.garage.find((c) => !c.blown && c !== this.game.car);
    if (!v) return;
    this.garageNews = true;
    this.game.toast(`Garage: your ${v.t.name} survived. Phone → Garage to bring it here`);
  }

  // --- rooms ---------------------------------------------------------------------------------

  /** What our state message carries. */
  pack(): EconomyFields {
    const out: EconomyFields = { m: this.wallet.own };
    const dl = this.deliveries.pack();
    if (dl.length) out.dl = dl;
    if (this.rob) out.rob = [this.rob.owner, this.rob.id];
    if (this.gives.length) out.gv = this.gives.flatMap((x) => x.things.map((t): [string, number, string, number] => [x.to, x.id, t.weapon ?? t.food!, t.count])).slice(0, GIVE_MAX);
    return out;
  }

  /** Something to send now (riders move, robs and hand-overs must get out). */
  get busy(): boolean {
    return this.deliveries.riders.length > 0 || !!this.rob || this.gives.length > 0;
  }

  /** A friend's state message. */
  receive(from: string, f: EconomyFields, fromPos: { x: number; z: number } | null): void {
    this.ghosts.receive(from, f.dl, performance.now());
    // They knocked our rider off on their screen: off here too, and the parcel is theirs.
    if (f.rob && f.rob[0] === this.myId) {
      const p = this.deliveries.knockId(f.rob[1], fromPos?.x ?? 0, fromPos?.z ?? 0, 8, true);
      if (p) {
        this.gives.push({ to: from, id: f.rob[1], things: p.things, at: performance.now() });
        this.game.toast(`${this.nickOf(from)} nee parcel kottesaru! They robbed your ${p.label}`, 'bad');
      }
    }
    // A bag we robbed: all of it, once (their message repeats it for a while).
    const mine = (f.gv ?? []).filter(([to, , item]) => to === this.myId && ((WEAPON_IDS as readonly string[]).includes(item) || item in FOODS));
    for (const id of new Set(mine.map((x) => x[1]))) {
      const key = `${from}:${id}`;
      if (this.taken.has(key)) continue;
      this.taken.add(key);
      const got = mine.filter((x) => x[1] === id).map(([, , item, count]) => this.unpack(item, count));
      this.game.toast(`Robbed ${this.nickOf(from)}'s delivery: ${got.join(', ')}`);
    }
  }

  /** A friend left: their riders go. */
  forget(id: string): void {
    this.ghosts.forget(id);
  }
}
