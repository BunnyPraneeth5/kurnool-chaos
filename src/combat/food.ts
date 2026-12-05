// Food from the SeemaFonu shop (task F.6), brought by the delivery rider. Pure, tested in
// tests/food.test.ts.
// Ragi sangati: heals fully, slowly. Natukodi pulusu: a short spicy boost: faster on foot,
// stronger hits, steam from the ears, the player turns red.

export type FoodId = 'ragi' | 'pulusu';

export const FOODS: Record<FoodId, { name: string; te: string; about: string }> = {
  ragi: { name: 'Ragi sangati', te: 'రాగి సంగటి', about: 'Heals you fully, slowly (about 8 s).' },
  pulusu: { name: 'Natukodi pulusu', te: 'నాటుకోడి పులుసు', about: '20 s of spice: faster, harder hits, steam from the ears. You turn red.' },
};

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
    if (id === 'ragi') this.heal = maxHp;
    else this.boost = BOOST_S;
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
