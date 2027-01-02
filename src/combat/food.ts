// Food from the SeemaFonu shop (task F.6), brought by the delivery rider, or eaten at a roadside
// stall (chai, idli vada and fruit only there). Pure, tested in tests/food.test.ts and tests/stalls.test.ts.
// Ragi sangati: heals fully, slowly. Natukodi pulusu: a short spicy boost: faster on foot,
// stronger hits, steam from the ears, the player turns red.

export type FoodId = 'ragi' | 'pulusu' | 'chai' | 'idli' | 'fruit';

export const FOODS: Record<FoodId, { name: string; about: string }> = {
  ragi: { name: 'Ragi sangati', about: 'Heals you fully, slowly (about 8 s).' },
  pulusu: { name: 'Natukodi pulusu', about: '20 s of spice: faster, harder hits, steam from the ears. You turn red.' },
  chai: { name: 'Chai', about: 'A hot glass at a tea stall: 25 health back, slowly.' },
  idli: { name: 'Idli vada', about: 'A plate at a tiffin stall: 50 health back, slowly.' },
  fruit: { name: 'Fruit and juice', about: 'At the hospital: 35 health back, slowly.' },
};

/** Health a small snack gives back (the rest heal fully or boost). */
export const SNACK_HP: Partial<Record<FoodId, number>> = { chai: 25, idli: 50, fruit: 35 };

export const HEAL_PER_S = 12.5;
export const BOOST_S = 20;
export const BOOST_SPEED = 1.35;
export const BOOST_DAMAGE = 1.5;

export class Food {
  /** health still to come from ragi sangati */
  heal = 0;
  /** seconds of natukodi pulusu left */
  boost = 0;

  eat(id: FoodId, maxHp: number): void {
    if (id === 'pulusu') this.boost = BOOST_S;
    else this.heal = Math.max(this.heal, id === 'ragi' ? maxHp : SNACK_HP[id] ?? 0);
  }

  /** Time passes: how much health to add this frame. */
  update(dt: number, hp: number, maxHp: number): number {
    this.boost = Math.max(0, this.boost - dt);
    if (this.heal <= 0) return 0;
    const add = Math.min(this.heal, HEAL_PER_S * dt, maxHp - hp);
    this.heal = hp + add >= maxHp ? 0 : this.heal - add;
    return Math.max(0, add);
  }

  get boosted(): boolean {
    return this.boost > 0;
  }

  get speedMul(): number {
    return this.boost > 0 ? BOOST_SPEED : 1;
  }

  get damageMul(): number {
    return this.boost > 0 ? BOOST_DAMAGE : 1;
  }

  clear(): void {
    this.heal = 0;
    this.boost = 0;
  }
}
