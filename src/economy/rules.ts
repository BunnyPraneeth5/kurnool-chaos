// The money tables (task F.3, design: docs/design/free-roam.md section 2). Money is apart from
// the score: chaos points make the round's score, these tables make the money. Pure rules,
// tested in tests/money.test.ts.

export const EARN = {
  /** a person knocked over, or an officer hit for the first time in a chase */
  person: 5,
  /** crashing into a moving vehicle, or wrecking one */
  smash: 10,
  stuntMin: 5,
  stuntMax: 20,
  /** each full minute with police stars */
  starMinute: 20,
  /** losing the cops, per highest star of the chase */
  escapePerStar: 20,
  /** ... and losing the black team (4 or 5 stars) on top */
  escapeBlackTeam: 100,
  /** three friend knock-downs in a row */
  rampage: 50,
  /** putting one of the boss's guards down */
  guard: 10,
  /** beating Sultan Bhai: the first time on this phone, and again */
  boss: 1000,
  bossAgain: 200,
} as const;

export const LOSS = {
  /** knocked out by a friend: it goes to them */
  friend: 50,
  /** arrested, and the start of the bill when the police knock you out */
  police: 100,
  officerHurt: 10,
  officerOut: 25,
  policeMax: 150,
  /** knocked out by the boss's gang */
  gang: 40,
  /** knocked out by nobody (your own blast, a crash) */
  accident: 20,
  /** no single loss is ever more than this */
  max: 200,
} as const;

/** Who hurt us last, when it was the police and not a player (player ids are never this). */
export const POLICE = '#police';
/** The same for the Old City boss's gang. */
export const GANG = '#gang';

/** Is this a player, not the police or the gang? */
export const isPlayer = (by: string | null): by is string => !!by && !by.startsWith('#');

/** Money for a stunt: `k` from 0 (just counts) to 1 (as good as it gets). */
export function stuntMoney(k: number): number {
  return Math.round(EARN.stuntMin + (EARN.stuntMax - EARN.stuntMin) * Math.max(0, Math.min(1, k)));
}

export interface Bill {
  kind: 'challan' | 'hospital';
  /** what it is made of */
  lines: [string, number][];
  due: number;
}

const people = (n: number, what: string): string => `${n} officer${n === 1 ? '' : 's'} ${what}`;

/** Arrested: a flat fine. What you did to the officers is on the challan, inside the fine. */
export function arrestBill(hurt: number, out: number): Bill {
  const lines: [string, number][] = [['Fine', LOSS.police]];
  if (hurt) lines.push([people(hurt, 'hurt'), 0]);
  if (out) lines.push([people(out, 'knocked out'), 0]);
  return { kind: 'challan', lines, due: LOSS.police };
}

/** Knocked out: by a friend (`nick`), by the police, or by nobody. */
export function knockOutBill(by: string | null, hurt = 0, out = 0, nick = 'a friend'): Bill {
  if (by === POLICE) {
    const lines: [string, number][] = [['Treatment', LOSS.police]];
    if (hurt) lines.push([people(hurt, 'hurt'), hurt * LOSS.officerHurt]);
    if (out) lines.push([people(out, 'knocked out'), out * LOSS.officerOut]);
    const sum = lines.reduce((s, l) => s + l[1], 0);
    if (sum > LOSS.policeMax) lines.push([`Never more than ${LOSS.policeMax}`, LOSS.policeMax - sum]);
    return { kind: 'hospital', lines, due: Math.min(sum, LOSS.policeMax) };
  }
  if (by === GANG) return { kind: 'hospital', lines: [['Treatment', LOSS.gang]], due: LOSS.gang };
  if (by) return { kind: 'hospital', lines: [[`${nick} took`, LOSS.friend]], due: LOSS.friend };
  return { kind: 'hospital', lines: [['Treatment', LOSS.accident]], due: LOSS.accident };
}

/** What is really taken: never over the cap, never more than you have. */
export function toPay(due: number, money: number): number {
  return Math.max(0, Math.min(due, LOSS.max, money));
}

/** Pays for each full minute with stars; losing them (escape, arrest, knock-out) starts it again. */
export class StarPay {
  private t = 0;

  tick(dt: number, stars: number): number {
    if (stars <= 0) {
      this.t = 0;
      return 0;
    }
    this.t += dt;
    if (this.t < 60) return 0;
    this.t -= 60;
    return EARN.starMinute;
  }
}

/** The officers we hurt and knocked out in this chase (each one counts once). */
export class OfficerTally {
  private readonly hit = new Map<number, boolean>();

  /** Returns true the first time this officer is hit. */
  add(id: number, out: boolean): boolean {
    const fresh = !this.hit.has(id);
    this.hit.set(id, out || this.hit.get(id) === true);
    return fresh;
  }

  get out(): number {
    return [...this.hit.values()].filter(Boolean).length;
  }

  get hurt(): number {
    return this.hit.size - this.out;
  }

  clear(): void {
    this.hit.clear();
  }
}
