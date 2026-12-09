// SeemaFonu home-screen widgets (round 2, 2026-12-06): small cards under the clock, like a
// real phone. Wallet (tap: the shop), chaos score, cop heat while they hunt you, and the free
// roam round (F.8) once it runs. Built fresh each time the home screen draws.

import type { Game } from '../game';
import { btn, h, type Menu } from './menu';
import { moneyName } from '../economy/wallet';
import { MAX_HEAT } from '../ai/cops';

/** "4:05" */
export function mmss(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function card(cls: string, value: string, sub: string, run?: () => void): HTMLElement {
  const el = run ? btn('', `pw ${cls}`, run) : h('div', `pw ${cls}`);
  el.append(h('b', '', value), h('span', '', sub));
  return el;
}

export function phoneWidgets(game: Game, menu: Menu, event: () => { value: string; sub: string } | null = () => null): () => HTMLElement[] {
  return () => {
    const out: HTMLElement[] = [];
    const money = game.econ.wallet.money;
    out.push(card('money', `🪙 ${money}`, moneyName(money), () => menu.show('shop')));
    const round = game.freeRound;
    if (round.endsAt) {
      out.push(card('round', mmss(round.endsAt - Date.now()), `Score ${round.me.score}`, () => menu.show('scores')));
    } else {
      out.push(card('', String(game.chaos.total), 'Chaos'));
    }
    // F.10: the city event on now, or when the next one comes.
    const ev = event();
    if (ev) out.push(card('event', ev.value, ev.sub));
    const heat = game.life.cops.heat;
    if (heat > 0) {
      const max = MAX_HEAT;
      out.push(card('hot', '★'.repeat(heat) + '☆'.repeat(max - heat), 'Police! Parigettu, daakko'));
    }
    return out;
  };
}
