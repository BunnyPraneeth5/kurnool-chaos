// Free roam rounds, scoreboard and rampage (task F.8, design: docs/design/free-roam.md
// section 6). Free roam never stops: a round is only a clock (5 or 10 minutes, the host picks;
// solo 10) over a live scoreboard. When it runs out everyone gets a results card and the scores
// reset; money stays. Score is the chaos points earned in the round (crashes, stunts, near
// misses, surviving chases) plus a bonus for knocking down a friend. Three friend knock-downs
// in a row without being knocked out is a rampage: a banner on every screen and a red ring
// round that player on everyone's map.
//
// In a room each player reports their own numbers on the state message (fr). A knock-down is
// reported by the one knocked out (ko: who did it), so the screen that took the hit decides,
// like every other hit. The host also sends the round: id, time left, length and the cheat
// switch (frh; the cheat switch is task F.11). Pure rules and state here, tested in
// tests/freeRoam.test.ts; the room code and the UI hook in through the callbacks.

import { LOSS, isPlayer } from '../economy/rules';

export const ROUND_MINUTES = [5, 10] as const;
export type RoundMinutes = (typeof ROUND_MINUTES)[number];
/** Chaos points for knocking down a friend. */
export const KO_POINTS = 100;
export const RAMPAGE_KOS = 3;
/** A friend's hit this long before a knock-out still counts as theirs. */
const KO_CREDIT_MS = 10_000;
/** How long a knock-out report keeps riding on our messages (one may be missed). */
const KEEP_MS = 3000;

export interface RoundStats {
  score: number;
  kos: number;
  deaths: number;
  /** knock-downs since we were last knocked out */
  streak: number;
  /** the biggest single crash, in points */
  crash: number;
  /** the longest chase survived this round, in seconds */
  chase: number;
}

export interface FreeRoamFields {
  /** our round: [score, kos, deaths, streak, crash, chase] */
  fr?: [number, number, number, number, number, number];
  /** we were knocked out by this player: [their id, report number, money they take (F.3)] */
  ko?: [string, number, number];
  /** host only: [round id, ms left, minutes, cheats on 1/0] */
  frh?: [number, number, number, number];
  /** F.11: a cheat everyone sees (big heads): [cheat id, number] */
  cx?: [string, number];
}

export interface ResultLine {
  id: string;
  nick: string;
  value: number;
}

export interface RoundResults {
  round: number;
  /** everyone, best score first */
  table: { id: string; nick: string; stats: RoundStats }[];
  topFighter: ResultLine | null;
  biggestCrash: ResultLine | null;
  longestChase: ResultLine | null;
}

export const emptyStats = (): RoundStats => ({ score: 0, kos: 0, deaths: 0, streak: 0, crash: 0, chase: 0 });

export function packStats(s: RoundStats): NonNullable<FreeRoamFields['fr']> {
  return [Math.round(s.score), s.kos, s.deaths, s.streak, Math.round(s.crash), Math.round(s.chase)];
}

const CRASH_LABELS = new Set(['Crash', 'Cop crash']);

/** Who did best: highest score first, then most knock-downs, then name. */
export function results(round: number, players: { id: string; nick: string; stats: RoundStats }[]): RoundResults {
  const table = [...players].sort((a, b) => b.stats.score - a.stats.score || b.stats.kos - a.stats.kos || a.nick.localeCompare(b.nick));
  const best = (key: keyof RoundStats): ResultLine | null => {
    let top: ResultLine | null = null;
    for (const p of table) if (p.stats[key] > 0 && (!top || p.stats[key] > top.value)) top = { id: p.id, nick: p.nick, value: p.stats[key] };
    return top;
  };
  return { round, table, topFighter: best('kos'), biggestCrash: best('crash'), longestChase: best('chase') };
}

export class FreeRoam {
  me = emptyStats();
  readonly others = new Map<string, RoundStats>();
  minutes: RoundMinutes = 10;
  /** Round number (rooms: the host's); 0 until the first one starts. */
  roundId = 0;
  /** When the round ends, by this screen's clock (Date.now()); 0 before it starts. */
  endsAt = 0;
  /** F.11: may cheats be used (the host's switch; always on in solo). */
  cheatsOn = true;

  /** Our player id ('' solo). */
  myId = '';
  /** Are we the host (solo: yes)? */
  isHost: () => boolean = () => true;
  /** The host's id ('' solo). */
  hostId: () => string = () => '';
  nickOf: (id: string) => string = () => 'Someone';
  /** Busy with something else (a Phase G round): hold the results card until it is over. */
  quiet: () => boolean = () => false;

  /** Somebody reached a rampage ('' is us). */
  onRampage: (id: string) => void = () => {};
  /** A round ended. */
  onResults: (r: RoundResults) => void = () => {};
  /** We knocked a friend down (give the points and their money: chaos.add). */
  onKo: (victim: string, money: number) => void = () => {};
  /** The host turned cheats on or off. */
  onCheats: (on: boolean) => void = () => {};
  /** A friend used a cheat that shows on every screen (F.11). */
  onFriendCheat: (from: string, id: string) => void = () => {};

  /** who hurt us last: a friend, POLICE or GANG */
  private lastHurt: { id: string; at: number } | null = null;
  private koOut: { by: string; n: number; money: number; at: number } | null = null;
  private koSeq = 0;
  private cheatOut: { id: string; n: number; at: number } | null = null;
  private readonly cheatSeen = new Set<string>();
  private readonly koSeen = new Set<string>();
  private chaseS = 0;
  private held: RoundResults | null = null;
  private readonly rampaging = new Set<string>();

  /** Points this round (every chaos gain or loss, F.8: score never below 0). */
  points(delta: number, label: string): void {
    this.me.score = Math.max(0, this.me.score + delta);
    if (delta > 0 && CRASH_LABELS.has(label)) this.me.crash = Math.max(this.me.crash, delta);
  }

  /** A friend or the police hurt us, or made us crash: a knock-out is theirs for a while. */
  hurtBy(id: string, now = Date.now()): void {
    this.lastHurt = { id, at: now };
  }

  /** Our health ran out. `pay` is told who did it (null: nobody) and returns the money lost. */
  knockedOut(now = Date.now(), pay: (by: string | null) => number = () => 0): void {
    this.me.deaths++;
    this.me.streak = 0;
    this.rampaging.delete('');
    const f = this.lastHurt;
    this.lastHurt = null;
    const by = f && now - f.at < KO_CREDIT_MS ? f.id : null;
    const money = pay(by);
    if (isPlayer(by)) this.koOut = { by, n: ++this.koSeq, money, at: now };
  }

  /** Per frame: the chase clock and the round clock. `heat` is our cop stars. */
  update(dt: number, heat: number, now = Date.now()): void {
    if (heat > 0) {
      this.chaseS += dt;
      this.me.chase = Math.max(this.me.chase, this.chaseS);
    } else this.chaseS = 0;
    if (this.koOut && now - this.koOut.at > KEEP_MS) this.koOut = null;
    if (this.cheatOut && now - this.cheatOut.at > KEEP_MS) this.cheatOut = null;
    if (this.isHost()) {
      if (!this.endsAt) this.next(now, false);
      else if (now >= this.endsAt) this.next(now, true);
    }
    if (this.held && !this.quiet()) {
      const r = this.held;
      this.held = null;
      this.onResults(r);
    }
  }

  /** Host (or solo): change the round length; the round in progress gets the new length. */
  setMinutes(m: RoundMinutes, now = Date.now()): void {
    if (!this.isHost() || m === this.minutes) return;
    if (this.endsAt) this.endsAt += (m - this.minutes) * 60_000;
    this.minutes = m;
    if (this.endsAt && this.endsAt <= now) this.next(now, true);
  }

  /** Host: the cheat switch (F.11). */
  setCheats(on: boolean): void {
    if (!this.isHost() || on === this.cheatsOn) return;
    this.cheatsOn = on;
    this.onCheats(on);
  }

  /** F.11: tell friends about a cheat that shows on their screens too. */
  shareCheat(id: string, now = Date.now()): void {
    // The time is the report's number: unique, also after a reload.
    this.cheatOut = { id, n: now % 1_000_000_000, at: now };
  }

  /** Time left in ms (0 before the first round). */
  left(now = Date.now()): number {
    return this.endsAt ? Math.max(0, this.endsAt - now) : 0;
  }

  /** Everyone's stats with names, us first in the map order. */
  everyone(): { id: string; nick: string; stats: RoundStats }[] {
    return [{ id: this.myId, nick: this.myId ? this.nickOf(this.myId) : 'You', stats: this.me }, ...[...this.others].map(([id, stats]) => ({ id, nick: this.nickOf(id), stats }))];
  }

  isRampage(id: string): boolean {
    return (id === this.myId ? this.me.streak : (this.others.get(id)?.streak ?? 0)) >= RAMPAGE_KOS;
  }

  /** A round ends here: results, then a fresh scoreboard. */
  private finish(): void {
    const r = results(this.roundId, this.everyone());
    this.me = emptyStats();
    this.chaseS = 0;
    for (const id of this.others.keys()) this.others.set(id, emptyStats());
    this.rampaging.clear();
    if (this.quiet()) this.held = r;
    else this.onResults(r);
  }

  private next(now: number, ended: boolean): void {
    if (ended) this.finish();
    this.roundId++;
    this.endsAt = now + this.minutes * 60_000;
  }

  // --- rooms ---------------------------------------------------------------------------------

  /** The round and its clock, for friends and for the room to remember. */
  clock(now = Date.now()): FreeRoamFields['frh'] {
    return this.endsAt ? [this.roundId, Math.round(this.left(now)), this.minutes, this.cheatsOn ? 1 : 0] : undefined;
  }

  /** Carry on with the round the room remembered `agoMs` ago. */
  carryOn(frh: NonNullable<FreeRoamFields['frh']>, agoMs: number, now = Date.now()): void {
    const [id, left, minutes, cheats] = frh;
    this.roundId = id;
    this.endsAt = now + left - agoMs;
    if ((ROUND_MINUTES as readonly number[]).includes(minutes)) this.minutes = minutes as RoundMinutes;
    this.cheatsOn = cheats === 1;
  }

  /** Our own numbers in it. */
  carryOnMine([score, kos, deaths, streak, crash, chase]: NonNullable<FreeRoamFields['fr']>): void {
    this.me = { score, kos, deaths, streak, crash, chase };
    if (streak >= RAMPAGE_KOS) this.rampaging.add('');
  }

  /** After a reload we are the same player: our reports must not reuse numbers friends have seen. */
  countFrom(n: number): void {
    this.koSeq = n;
  }

  pack(): FreeRoamFields {
    const out: FreeRoamFields = { fr: packStats(this.me) };
    if (this.koOut) out.ko = [this.koOut.by, this.koOut.n, this.koOut.money];
    if (this.cheatOut) out.cx = [this.cheatOut.id, this.cheatOut.n];
    const frh = this.isHost() ? this.clock() : undefined;
    if (frh) out.frh = frh;
    return out;
  }

  /** Changes worth a message now (sync compares it with the last one sent). */
  get sig(): string {
    return `${packStats(this.me).join(',')}|${this.koOut?.n ?? 0}|${this.cheatOut?.n ?? 0}|${this.cheatsOn ? 1 : 0}|${this.minutes}|${this.roundId}`;
  }

  get busy(): boolean {
    return !!this.koOut || !!this.cheatOut;
  }

  /** A friend's state message. */
  receive(from: string, f: FreeRoamFields, now = Date.now()): void {
    // The host's round first: a new round ends the old one before the fresh scores land
    // (the host's message carries both).
    if (f.frh && from === this.hostId() && !this.isHost()) {
      const [id, left, minutes, cheats] = f.frh;
      if (id !== this.roundId) {
        if (this.roundId !== 0) this.finish();
        this.roundId = id;
      }
      this.endsAt = now + left;
      if ((ROUND_MINUTES as readonly number[]).includes(minutes)) this.minutes = minutes as RoundMinutes;
      const on = cheats === 1;
      if (on !== this.cheatsOn) {
        this.cheatsOn = on;
        this.onCheats(on);
      }
    }
    if (f.fr) {
      const [score, kos, deaths, streak, crash, chase] = f.fr;
      this.others.set(from, { score, kos, deaths, streak, crash, chase });
      const hot = streak >= RAMPAGE_KOS;
      if (hot && !this.rampaging.has(from)) {
        this.rampaging.add(from);
        this.onRampage(from);
      } else if (!hot) this.rampaging.delete(from);
    }
    if (f.ko && f.ko[0] === this.myId && this.myId) {
      const key = `${from}:${f.ko[1]}`;
      if (!this.koSeen.has(key)) {
        this.koSeen.add(key);
        this.me.kos++;
        this.me.streak++;
        this.onKo(from, f.ko[2]);
        if (this.me.streak >= RAMPAGE_KOS && !this.rampaging.has('')) {
          this.rampaging.add('');
          this.onRampage('');
        }
      }
    }
    if (f.cx) {
      const key = `${from}:${f.cx[1]}`;
      if (!this.cheatSeen.has(key)) {
        this.cheatSeen.add(key);
        this.onFriendCheat(from, f.cx[0]);
      }
    }
  }

  /** A friend left the room. */
  forget(id: string): void {
    this.others.delete(id);
    this.rampaging.delete(id);
  }
}

const fin = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max;

/** The free roam fields of a state message, checked; anything malformed is dropped. */
export function parseFreeRoam(o: Record<string, unknown>): FreeRoamFields {
  const out: FreeRoamFields = {};
  const fr = o.fr;
  if (Array.isArray(fr) && fr.length === 6 && fr.every((n) => fin(n, 1e7))) {
    out.fr = fr.map((n) => Math.round(n as number)) as NonNullable<FreeRoamFields['fr']>;
  }
  if (Array.isArray(o.ko) && typeof o.ko[0] === 'string' && fin(o.ko[1], 1e9)) out.ko = [o.ko[0].slice(0, 32), o.ko[1], fin(o.ko[2], LOSS.friend) ? Math.round(o.ko[2]) : 0];
  if (Array.isArray(o.cx) && typeof o.cx[0] === 'string' && fin(o.cx[1], 1e9)) out.cx = [o.cx[0].slice(0, 12), o.cx[1]];
  const h = o.frh;
  if (Array.isArray(h) && fin(h[0], 1e9) && fin(h[1], 3_600_000) && fin(h[2], 60) && (h[3] === 0 || h[3] === 1)) out.frh = [h[0], h[1], h[2], h[3]];
  return out;
}
