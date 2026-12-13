import { expect, it } from 'vitest';
import { Food, FOODS } from '../src/combat/food';
import { STALL_MENU, STALL_REACH_M, cannotEat, stallAt, type Stall } from '../src/economy/stalls';

// Roadside food stalls sell on the spot: the stall you stand at, what you may buy, what it does.

const stalls: Stall[] = [
  { x: 0, z: 0, heading: 0, kind: 'tea', name: 'Chukka Irani Chai', nameTe: '' },
  { x: 100, z: 0, heading: 0, kind: 'meals', name: 'Muvva Meals', nameTe: '' },
];

it('finds the stall you stand at, only within reach', () => {
  expect(stallAt(stalls, 1, 2)?.name).toBe('Chukka Irani Chai');
  expect(stallAt(stalls, 99, 1)?.kind).toBe('meals');
  expect(stallAt(stalls, STALL_REACH_M + 0.5, 0)).toBeNull();
});

it('every stall kind sells known food at a price', () => {
  for (const items of Object.values(STALL_MENU)) {
    expect(items.length).toBeGreaterThan(0);
    for (const it of items) {
      expect(FOODS[it.food]).toBeDefined();
      expect(it.price).toBeGreaterThan(0);
    }
  }
});

it('refuses when down, full (unless it is the spicy boost) or broke', () => {
  const chai = STALL_MENU.tea[0];
  const pulusu = STALL_MENU.meals.find((i) => i.food === 'pulusu')!;
  expect(cannotEat(chai, 100, 60, 100, false)).toBeNull();
  expect(cannotEat(chai, 100, 60, 100, true)).toMatch(/Get up/);
  expect(cannotEat(chai, 100, 100, 100, false)).toMatch(/full/);
  expect(cannotEat(pulusu, 100, 100, 100, false)).toBeNull();
  expect(cannotEat(chai, 5, 60, 100, false)).toMatch(/money/);
});

it('chai and idli vada give back 25 and 50 health over time', () => {
  for (const [id, gain] of [['chai', 25], ['idli', 50]] as const) {
    const f = new Food();
    f.eat(id, 100);
    let hp = 20;
    for (let t = 0; t < 10; t += 0.1) hp += f.update(0.1, hp, 100);
    expect(Math.round(hp)).toBe(20 + gain);
  }
});
