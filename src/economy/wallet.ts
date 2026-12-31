// Money (task F.5, design: docs/design/free-roam.md section 2). Called Kasu or Dabbu, the
// two names shown at random, plural Kasulu or Dabbulu (Bunny, 2026-12-06). Everyone starts with 200. In a room it is for that
// session only; when you play alone your home keeps it (home.ts, A.7b). Earned and lost by the tables in rules.ts (F.3); the shop spends it. Never below 0.

export const START_MONEY = 200;
const LENT = 99999;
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

  /** During a fight mode nothing is earned or lost. */
  frozen = false;

  /** What we had before it was made endless. */
  private before: number | null = null;

  /** Our real money: what the home saves and friends see. */
  get own(): number {
    return this.before ?? this.money;
  }

  /** Endless money for now: paying takes nothing, and nothing is earned. */
  lend(): void {
    if (this.before !== null) return;
    this.before = this.money;
    this.money = LENT;
    this.onChange(this.money, 0);
  }

  giveBack(): void {
    if (this.before === null) return;
    this.money = this.before;
    this.before = null;
    this.onChange(this.money, 0);
  }

  /** Gain (or, negative, lose) money; never below 0. Returns what really changed. */
  add(n: number): number {
    if (this.frozen) return 0;
    if (this.before !== null) return n;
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
    if (n < 0 || this.money < n || this.frozen) return false;
    this.add(-n);
    return true;
  }
}
