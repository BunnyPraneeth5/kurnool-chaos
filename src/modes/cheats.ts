// Cheats (task F.11, design: docs/design/free-roam.md sections 3 and 4): codes typed into the
// SeemaFonu Dongaata app. Each one costs money. Solo: always allowed. In a room only when the
// host turns cheats on (the switch rides on the host's state message, src/modes/freeRoam.ts).
// Codes are Telugu words in Latin letters. The rules here are pure (tests/cheats.test.ts);
// what each cheat does to the game is in Cheats below.

import type { Game } from '../game';
import { MAX_HP } from '../combat/health';
import { price } from '../economy/wallet';
import { God } from './god';

export type CheatId = 'heads' | 'gravity' | 'health' | 'tomato' | 'forget';

export interface Cheat {
  id: CheatId;
  code: string;
  name: string;
  /** Telugu name, native words */
  price: number;
  about: string;
}

export const HEADS_S = 60;
export const GRAVITY_S = 45;
export const GRAVITY_MUL = 0.3;
export const RAIN_S = 6;

export const CHEATS: readonly Cheat[] = [
  { id: 'heads', code: 'PEDDATALA', name: 'Big heads for everyone', price: 30, about: `${HEADS_S} s: every player's head is huge, on every screen.` },
  { id: 'gravity', code: 'GAALILO', name: 'Low gravity (you only)', price: 80, about: `${GRAVITY_S} s: jump high and float when you are hit.` },
  { id: 'health', code: 'AAROGYAM', name: 'Full health', price: 100, about: 'Back to full health at once.' },
  { id: 'tomato', code: 'TOMATOVAANA', name: 'Tomato rain', price: 120, about: `${RAIN_S} s of tomatoes falling on everyone near you.` },
  { id: 'forget', code: 'MARCHIPO', name: 'Cops forget you', price: 150, about: 'Your stars drop to zero.' },
];

/** "  peddha tala " → "PEDDHATALA" */
export function normalCode(text: string): string {
  return text.toUpperCase().replace(/[^A-Z]/g, '');
}

export type CodeResult = { ok: true; cheat: Cheat } | { ok: false; msg: string };

/** Check a typed code: is it a cheat, allowed here and affordable? */
export function checkCode(text: string, money: number, allowed: boolean): CodeResult {
  const code = normalCode(text);
  if (!code) return { ok: false, msg: 'Type a code first' };
  const cheat = CHEATS.find((c) => c.code === code);
  if (!cheat) return { ok: false, msg: 'Wrong code. Nothing happened' };
  if (!allowed) return { ok: false, msg: 'The host turned cheats off in this room' };
  if (money < cheat.price) return { ok: false, msg: `Dabbul levu ra! Not enough money: ${cheat.name} costs ${price(cheat.price)}` };
  return { ok: true, cheat };
}

const NOT_IN_FIGHT = 'Not during a fight: everyone is equal here';

/** Tomato rain: this many a second, landing 5 to 25 m from you. */
const RAIN_PER_S = 6;
const RAIN_MIN_M = 5;
const RAIN_MAX_M = 25;
const RAIN_HEIGHT = 16;

/** The cheats running in this game. */
export class Cheats {
  /** seconds of big heads left (ours or a friend's) */
  headsT = 0;
  gravityT = 0;
  readonly god: God;
  private rainT = 0;
  private rainAcc = 0;
  /** In a room: tell friends (big heads show on every screen). */
  onShare: (id: CheatId) => void = () => {};

  constructor(private readonly game: Game) {
    this.god = new God(game);
  }

  /** Is cheating allowed here now? */
  get allowed(): boolean {
    return this.game.freeRound.cheatsOn;
  }

  /** Type a code: what to tell the player. */
  enter(text: string): { ok: boolean; msg: string } {
    const g = this.game;
    if (this.god.knows(text)) {
      if (g.combat.fight) return { ok: false, msg: NOT_IN_FIGHT };
      this.god.toggle();
      return { ok: true, msg: this.god.on ? 'Sare ra! On' : 'Off again' };
    }
    const r = checkCode(text, g.econ.wallet.money, this.allowed);
    if (!r.ok) return r;
    const c = r.cheat;
    if (g.combat.fight) return { ok: false, msg: NOT_IN_FIGHT };
    if (c.id === 'health' && g.combat.health.isDown) return { ok: false, msg: 'Wait until you are back on your feet' };
    g.econ.wallet.spend(c.price);
    this.run(c.id);
    if (c.id === 'heads') this.onShare('heads');
    return { ok: true, msg: `${c.name}! Paid ${price(c.price)}` };
  }

  private run(id: CheatId): void {
    const g = this.game;
    switch (id) {
      case 'heads':
        this.headsT = HEADS_S;
        break;
      case 'gravity':
        this.gravityT = GRAVITY_S;
        break;
      case 'health':
        // You, and the vehicle you are in if it is not wrecked.
        g.combat.health.hp = MAX_HP;
        if (g.car && g.car.wreck <= 0 && !g.car.blown) g.car.hp = MAX_HP;
        break;
      case 'tomato':
        this.rainT = RAIN_S;
        break;
      case 'forget':
        g.life.forget();
        g.combat.officers.clear();
        break;
    }
  }

  /** A friend used a cheat that shows on every screen. */
  friend(id: CheatId): void {
    if (id === 'heads') this.headsT = HEADS_S;
  }

  /** Per frame. */
  update(dt: number): void {
    const g = this.game;
    this.god.update();
    this.headsT = Math.max(0, this.headsT - dt);
    this.gravityT = Math.max(0, this.gravityT - dt);
    g.player.setBigHead(this.headsT > 0);
    g.player.gravityMul = this.gravityT > 0 ? GRAVITY_MUL : 1;
    if (this.rainT > 0) {
      this.rainT -= dt;
      this.rainAcc += dt * RAIN_PER_S;
      const me = g.car ?? g.player;
      while (this.rainAcc >= 1) {
        this.rainAcc--;
        const a = Math.random() * Math.PI * 2;
        const d = RAIN_MIN_M + Math.random() * (RAIN_MAX_M - RAIN_MIN_M);
        g.combat.dropFromSky('tomato', me.x + Math.sin(a) * d, me.y + RAIN_HEIGHT, me.z + Math.cos(a) * d);
      }
    }
  }
}
