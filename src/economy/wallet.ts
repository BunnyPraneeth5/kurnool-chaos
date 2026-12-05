// Money (task F.5, design: docs/design/free-roam.md section 2). Called Kasu or Dabbu, the
// two names shown at random, plural Kasulu or Dabbulu (Bunny, 2026-12-06). Per session only, never saved: everyone starts with 200 when
// they join. Earned with the chaos points (each point gained is one Kasu); the shop spends
// it. Never below 0. The full earning and loss table (friend knock-downs, fines, GGH bills)
// comes with task F.3; until then the chaos-point losses (busted, knocked out) apply.

export const START_MONEY = 200;
/** [singular, plural] for each of the two names. */
export const MONEY_NAMES = [
  ['Kasu', 'Kasulu'],
  ['Dabbu', 'Dabbulu'],
] as const;

/** One of the two names at random, singular for 1 and plural otherwise (`rnd` is for tests). */
export function moneyName(n = 2, rnd: () => number = Math.random): string {
  return MONEY_NAMES[rnd() < 0.5 ? 0 : 1][Math.abs(Math.round(n)) === 1 ? 0 : 1];
}

/** "1 Kasu", "120 Kasulu", "120 Dabbulu". */
export function price(n: number, rnd: () => number = Math.random): string {
  const r = Math.round(n);
  return `${r} ${moneyName(r, rnd)}`;
}

export class Wallet {
  money = START_MONEY;
  /** Changes on screen (HUD counter, a +/- pop). */
  onChange: (money: number, delta: number) => void = () => {};

  /** Gain (or, negative, lose) money; never below 0. Returns what really changed. */
  add(n: number): number {
    const before = this.money;
    this.money = Math.max(0, Math.round(this.money + n));
    const d = this.money - before;
    if (d !== 0) this.onChange(this.money, d);
    return d;
  }

  canAfford(n: number): boolean {
    return this.money >= n;
  }

  /** Pay `n`; false (and nothing paid) if there is not enough. */
  spend(n: number): boolean {
    if (n < 0 || this.money < n) return false;
    this.add(-n);
    return true;
  }
}
