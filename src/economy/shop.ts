// The SeemaFonu Shop (task F.5): prices from docs/design/free-roam.md section 4. Weapons and
// food come with a delivery rider (src/economy/delivery.ts); vehicles are left on a road near
// you. Pure data and rules here, tested in tests/shop.test.ts.

import { WEAPONS, type Inventory, type WeaponId } from '../combat/weapons';
import type { VehicleType } from '../vehicles/params';
import type { FoodId } from '../combat/food';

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

/** What it costs you now: a slipper you already threw comes back free. */
export function priceFor(item: ShopItem, inv: Inventory): number {
  if (item.freeBack && item.weapon && inv.have.includes(item.weapon) && (inv.ammo[item.weapon] ?? 0) === 0) return 0;
  return item.price;
}

/** Why it cannot be bought now, or null. */
export function cannotBuy(item: ShopItem, money: number, inv: Inventory): string | null {
  if (money < priceFor(item, inv)) return 'Dabbul levu ra! Not enough money';
  if (item.freeBack && item.weapon && (inv.ammo[item.weapon] ?? 0) > 0) return 'You have one';
  if (item.kind === 'ammo' && item.weapon && !inv.have.includes(item.weapon)) return `Buy the ${WEAPONS[item.weapon].name} first`;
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
