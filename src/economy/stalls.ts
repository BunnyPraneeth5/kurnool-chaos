import type { MapData } from '../map/types';
import type { FoodId } from '../combat/food';

// Roadside food stalls (FC.3 places, sales here; Bunny 2026-12-13): walk up on foot and buy
// something to eat on the spot, no rider. Tea stalls pour chai, tiffin stalls serve idli vada,
// meals stalls the ragi sangati and natukodi pulusu from the shop. Pure, tested in
// tests/stalls.test.ts; the card on screen is src/ui/stallCard.ts.

type Roadside = NonNullable<MapData['foodStalls']>[number];
/** One at the roadside (on the map), or one of a public building (civic/campusFood.ts), where fruit is sold too. */
export type Stall = Pick<Roadside, 'x' | 'z' | 'heading' | 'name'> & { kind: Roadside['kind'] | 'fruit' };

export interface StallItem {
  food: FoodId;
  price: number;
}

export const STALL_MENU: Record<Stall['kind'], readonly StallItem[]> = {
  tea: [{ food: 'chai', price: 10 }],
  tiffin: [
    { food: 'idli', price: 20 },
    { food: 'chai', price: 10 },
  ],
  fruit: [{ food: 'fruit', price: 15 }],
  meals: [
    { food: 'ragi', price: 25 },
    { food: 'pulusu', price: 60 },
  ],
};

/** You can buy within this distance of the middle of a stall. */
export const STALL_REACH_M = 4.5;

/** The stall you are standing at, if any. */
export function stallAt(stalls: readonly Stall[], x: number, z: number): Stall | null {
  let best: Stall | null = null;
  let bd = STALL_REACH_M;
  for (const s of stalls) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** Why you cannot buy this now, or null. Healing food is refused at full health. */
export function cannotEat(item: StallItem, money: number, hp: number, maxHp: number, down: boolean): string | null {
  if (down) return 'Get up first';
  if (item.food !== 'pulusu' && hp >= maxHp) return 'You are full';
  if (money < item.price) return 'Not enough money';
  return null;
}
