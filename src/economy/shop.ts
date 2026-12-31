// The SeemaFonu Shop (task F.5): prices from docs/design/free-roam.md section 4. Weapons and
// food come with a delivery rider (src/economy/delivery.ts); vehicles are left on a road near
// you. Pure data and rules here, tested in tests/shop.test.ts.

import { WEAPONS, type Inventory, type WeaponId } from '../combat/weapons';
import type { VehicleType } from '../vehicles/params';
import type { FoodId } from '../combat/food';
import type { Thing } from './delivery';

export type ShopKind = 'weapon' | 'ammo' | 'food' | 'vehicle';

export interface ShopItem {
  id: string;
  name: string;
  kind: ShopKind;
  price: number;
  /** weapons and ammo: which one */
  weapon?: WeaponId;
  /** how many shots or throws it brings: a number, or [min, max] at random (a kilo is never exact) */
  count?: number | readonly [number, number];
  vehicle?: VehicleType;
  food?: FoodId;
  /** F.6 slipper: free again once you have thrown yours */
  freeBack?: boolean;
  about: string;
}

/** Bought ammo is not held to the pickups' cap, only to this. */
export const CARRY_MAX = 99;

export const SHOP: readonly ShopItem[] = [
  { id: 'slipper', name: 'Slipper', kind: 'weapon', price: 10, weapon: 'slipper', count: 1, freeBack: true, about: 'Thrown it? Get it back here for free.' },
  { id: 'tomato', name: 'Tomatoes, 1 kg', kind: 'weapon', price: 15, weapon: 'tomato', count: [5, 10], about: 'A kilo is never exact: 5 to 10 tomatoes.' },
  { id: 'balloon', name: 'Water balloons ×5', kind: 'weapon', price: 20, weapon: 'balloon', count: 5, about: 'Splash a friend’s screen.' },
  { id: 'bat', name: 'Cricket bat', kind: 'weapon', price: 30, weapon: 'bat', about: 'Big swing, people fly.' },
  { id: 'lathi', name: 'Lathi', kind: 'weapon', price: 40, weapon: 'lathi', about: 'Longer reach than the bat.' },
  { id: 'coconut', name: 'Coconuts ×5', kind: 'weapon', price: 30, weapon: 'coconut', count: 5, about: 'Heavy throw, knocks people down.' },
  { id: 'grease', name: 'Kandana grease ×3', kind: 'weapon', price: 50, weapon: 'grease', count: 3, about: 'Slippery puddle: vehicles spin out.' },
  { id: 'cracker', name: 'Firecrackers ×5', kind: 'weapon', price: 60, weapon: 'cracker', count: 5, about: 'Short fuse, big bang.' },
  { id: 'karam', name: 'Karam bomb ×3', kind: 'weapon', price: 70, weapon: 'karam', count: 3, about: 'Chilli cloud: coughing, bad steering.' },
  { id: 'pistol', name: 'Pistol + 24', kind: 'weapon', price: 120, weapon: 'pistol', count: 24, about: 'Bright tracer, aim assist on phones.' },
  { id: 'grenade', name: 'Grenades ×3', kind: 'weapon', price: 150, weapon: 'grenade', count: 3, about: 'Two seconds, then boom.' },
  { id: 'shotgun', name: 'Shotgun + 12', kind: 'weapon', price: 220, weapon: 'shotgun', count: 12, about: 'Six pellets, close range.' },
  { id: 'rifle', name: 'Rifle + 60', kind: 'weapon', price: 350, weapon: 'rifle', count: 60, about: 'Hold to fire fast, long range.' },
  { id: 'rocket', name: 'Rocket launcher + 3', kind: 'weapon', price: 600, weapon: 'rocket', count: 3, about: 'Blows up whatever it hits.' },
  { id: 'ammo-pistol', name: 'Pistol bullets ×24', kind: 'ammo', price: 40, weapon: 'pistol', count: 24, about: 'Needs the pistol.' },
  { id: 'ammo-shotgun', name: 'Shotgun shells ×12', kind: 'ammo', price: 73, weapon: 'shotgun', count: 12, about: 'Needs the shotgun.' },
  { id: 'ammo-rifle', name: 'Rifle rounds ×60', kind: 'ammo', price: 117, weapon: 'rifle', count: 60, about: 'Needs the rifle.' },
  { id: 'ammo-rocket', name: 'Rockets ×3', kind: 'ammo', price: 200, weapon: 'rocket', count: 3, about: 'Needs the rocket launcher.' },
  { id: 'ragi', name: 'Ragi sangati', kind: 'food', price: 25, food: 'ragi', about: 'Heals you fully, slowly.' },
  { id: 'pulusu', name: 'Natukodi pulusu', kind: 'food', price: 60, food: 'pulusu', about: '20 s spicy boost: faster, harder hits. You turn red.' },
  { id: 'bicycle', name: 'Bicycle', kind: 'vehicle', price: 20, vehicle: 'bicycle', about: 'Slow and silent: the cops ignore you.' },
  { id: 'bullockCart', name: 'Bullock cart', kind: 'vehicle', price: 50, vehicle: 'bullockCart', about: 'Very slow. Nothing can push it.' },
  { id: 'bike', name: 'Scooter', kind: 'vehicle', price: 80, vehicle: 'bike', about: 'Quick, squeezes through traffic.' },
  { id: 'auto', name: 'Auto-rickshaw', kind: 'vehicle', price: 120, vehicle: 'auto', about: 'Kurnool’s own. Three wheels, all heart.' },
  { id: 'car', name: 'Car', kind: 'vehicle', price: 200, vehicle: 'car', about: 'Fast and tidy.' },
  { id: 'suv', name: 'SUV', kind: 'vehicle', price: 300, vehicle: 'suv', about: 'Tough. Pushes cars aside.' },
  { id: 'lorry', name: 'Lorry', kind: 'vehicle', price: 350, vehicle: 'lorry', about: 'The battering ram. Breaks roadblocks.' },
  { id: 'bus', name: 'Bus', kind: 'vehicle', price: 400, vehicle: 'bus', about: 'The biggest thing on the road.' },
  { id: 'sports', name: 'Sports car', kind: 'vehicle', price: 450, vehicle: 'sports', about: 'Fastest car. Two seats, drifts long.' },
];

const NO_MONEY = 'Dabbul levu ra! Not enough money';

// --- the bag (task A.15d): one order, one rider, one bag -------------------------------------

/** Item id and how many of it. */
export type Bag = Map<string, number>;
/** Different things one bag holds (a robbed bag travels in one room message). */
export const BAG_KINDS = 8;
/** Most things handed over in one message: three riders with full bags. */
export const GIVE_MAX = 3 * BAG_KINDS;
/** What the rider wants for coming twice as fast. */
export const TIP = 10;
/** The half price offer changes this often, for everyone at the same time. */
const OFFER_MS = 4 * 60_000;
const OFFERS = SHOP.filter((i) => i.kind === 'food' || (i.kind === 'weapon' && i.count !== undefined && !i.freeBack));

/** The half price thing at this time, and the seconds it has left. */
export function offerAt(now: number): { id: string; left: number } {
  const slot = Math.floor(now / OFFER_MS);
  return { id: OFFERS[(slot * 5) % OFFERS.length].id, left: Math.ceil((OFFER_MS - (now % OFFER_MS)) / 1000) };
}

function gunInBag(weapon: WeaponId, bag?: Bag): boolean {
  return SHOP.some((i) => i.kind === 'weapon' && i.weapon === weapon && bag?.has(i.id));
}

/** How many of it a bag may hold: food, slippers and sticks once, the rest until your hands are full. */
export function bagMost(item: ShopItem, inv: Inventory, bag?: Bag): number {
  if (item.kind === 'vehicle' || cannotHave(item, inv, bag)) return 0;
  if (item.food || item.freeBack || item.count === undefined) return 1;
  const each = typeof item.count === 'number' ? item.count : item.count[1];
  return Math.max(1, Math.floor((CARRY_MAX - (inv.ammo[item.weapon!] ?? 0)) / each));
}

export function bagTotal(bag: Bag, inv: Inventory, offer: string, tip = false): number {
  let sum = tip ? TIP : 0;
  for (const [id, n] of bag) sum += priceFor(shopItem(id)!, inv, offer) * n;
  return sum;
}

/** Why this bag cannot be ordered now, or null. */
export function cannotOrder(bag: Bag, money: number, inv: Inventory, offer: string, tip = false): string | null {
  if (!bag.size) return 'Your bag is empty';
  if (bag.size > BAG_KINDS) return `One bag holds ${BAG_KINDS} different things`;
  for (const [id, n] of bag) {
    const item = shopItem(id)!;
    const why = cannotHave(item, inv, bag);
    if (why) return `${item.name}: ${why}`;
    if (n > bagMost(item, inv, bag)) return `${item.name}: you cannot carry that many`;
  }
  return money < bagTotal(bag, inv, offer, tip) ? NO_MONEY : null;
}

/** What the rider carries: a gun and its extra bullets become one thing. */
export function packBag(bag: Bag, rnd: () => number = Math.random): Thing[] {
  const out: Thing[] = [];
  for (const [id, n] of bag) {
    const item = shopItem(id)!;
    let count = 0;
    for (let i = 0; i < n; i++) count += rollCount(item, rnd);
    const same = item.weapon && out.find((t) => t.weapon === item.weapon);
    if (same) same.count = Math.min(CARRY_MAX, same.count + count);
    else out.push({ weapon: item.weapon, food: item.food, count: Math.min(CARRY_MAX, count), label: item.name });
  }
  return out;
}

/** What you need most: food when badly hurt, else bullets for a gun that is nearly empty (the held one first). */
export function runningLow(inv: Inventory, hp: number, held?: WeaponId): { item: ShopItem; left: number } | null {
  if (hp < 40) return { item: shopItem('ragi')!, left: Math.ceil(hp) };
  let found: { item: ShopItem; left: number } | null = null;
  for (const item of SHOP) {
    if (item.kind !== 'ammo' || !inv.have.includes(item.weapon!)) continue;
    const left = inv.ammo[item.weapon!] ?? 0;
    if (left <= Math.ceil((item.count as number) * 0.2) && (!found || item.weapon === held)) found = { item, left };
  }
  return found;
}

export function shopItem(id: string): ShopItem | undefined {
  return SHOP.find((i) => i.id === id);
}

/** How many it brings this time. */
export function rollCount(item: ShopItem, rnd: () => number = Math.random): number {
  const c = item.count;
  if (c === undefined) return 0;
  if (typeof c === 'number') return c;
  return c[0] + Math.floor(rnd() * (c[1] - c[0] + 1));
}

/** What it costs you now: a slipper you already threw comes back free, the offer is half price. */
export function priceFor(item: ShopItem, inv: Inventory, offer = ''): number {
  if (item.freeBack && item.weapon && inv.have.includes(item.weapon) && (inv.ammo[item.weapon] ?? 0) === 0) return 0;
  return item.id === offer ? Math.ceil(item.price / 2) : item.price;
}

/** Why it cannot be bought now, or null. */
export function cannotBuy(item: ShopItem, money: number, inv: Inventory): string | null {
  return money < priceFor(item, inv) ? NO_MONEY : cannotHave(item, inv);
}

/** Why you cannot have it, whatever it costs, or null. Ammo is fine once its gun is in the same bag. */
export function cannotHave(item: ShopItem, inv: Inventory, bag?: Bag): string | null {
  if (item.freeBack && item.weapon && (inv.ammo[item.weapon] ?? 0) > 0) return 'You have one';
  if (item.kind === 'ammo' && item.weapon && !inv.have.includes(item.weapon) && !gunInBag(item.weapon, bag)) return `Buy the ${WEAPONS[item.weapon].name} first`;
  if (item.weapon && item.count !== undefined && (inv.ammo[item.weapon] ?? 0) >= CARRY_MAX) return 'You cannot carry more';
  if (item.weapon && item.count === undefined && inv.have.includes(item.weapon)) return 'You have one';
  return null;
}

/** Hand over a delivered weapon or ammo: what to tell the player. */
export function giveItem(inv: Inventory, weapon: WeaponId, count: number): string {
  const w = WEAPONS[weapon];
  if (!inv.have.includes(weapon)) {
    inv.have.push(weapon);
    inv.have.sort((a, b) => Object.keys(WEAPONS).indexOf(a) - Object.keys(WEAPONS).indexOf(b));
  }
  if (w.ammo === undefined || count <= 0) return w.name;
  const next = Math.min(CARRY_MAX, (inv.ammo[weapon] ?? 0) + count);
  inv.ammo[weapon] = next;
  return `${w.name} (${next})`;
}
