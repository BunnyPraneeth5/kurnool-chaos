// Free roam round on screen (task F.8): the Scoreboard app on SeemaFonu, the rampage banner,
// the results card when a round ends, and the points for knocking down a friend. All player
// text is set with textContent.

import type { Game } from '../game';
import { btn, h, type Menu, type MenuPage } from './menu';
import { KO_POINTS, ROUND_MINUTES, type RoundResults } from '../modes/freeRoam';
import { EARN } from '../economy/rules';
import { mmss } from './phoneWidgets';
import { sound } from '../audio/sound';
import { dock } from './dock';

const BANNER_MS = 4000;

export function wireFreeRoam(game: Game, menu: Menu): void {
  const fr = game.freeRound;
  const banner = h('div');
  banner.id = 'rampage';
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  dock().append(banner);
  let bannerTimer = 0;
  /** The last round's results, for the Scoreboard app (no pop-up over the game: Bunny, 2026-12-15). */
  let last: RoundResults | null = null;

  const showBanner = (big: string, small: string): void => {
    banner.replaceChildren(h('b', '', big), h('span', '', small));
    banner.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => (banner.hidden = true), BANNER_MS);
  };

  fr.onKo = (victim, money) => {
    game.chaos.add(KO_POINTS, `Knocked down ${fr.nickOf(victim)}`, money);
    game.events.koed(victim);
  };
  fr.onRampage = (id) => {
    sound.cue('star');
    if (id === '') game.pay(EARN.rampage, 'Rampage bonus');
    if (id === '') showBanner('🔥 Rechipoyav ra! 🔥', 'Rampage: three in a row. Everyone can see you on the map now');
    else showBanner(`🔥 ${fr.nickOf(id)} rechipothunnaru!`, 'Rampage: red ring on your map. Go and stop them');
  };
  // Round over: a short banner like the rampage one, never a card that stops play. The full results
  // (awards and table) wait in the Scoreboard app.
  fr.onResults = (r) => {
    last = r;
    sound.cue('star');
    const top = r.table[0];
    const won = top && top.stats.score > 0 ? (top.id === fr.myId ? 'Nuvve top! You win' : `${top.nick} wins`) + ` · ${top.stats.score} points` : 'Nobody scored';
    showBanner(`👑 Round ${r.round} over`, `${won}. Results in the Scoreboard app`);
    if (menu.page === 'scores') menu.refresh('scores');
  };

  menu.add(scoresPage(game, () => menu.refresh('scores'), () => last), 'room');
  // Clock and table: the time ticks in place; the table is redrawn when a number changes.
  let lastSig = '';
  window.setInterval(() => {
    if (!menu.isOpen) return;
    const left = mmss(fr.left());
    for (const el of menu.root.querySelectorAll('.liveleft')) el.textContent = left;
    menu.redrawWidgets();
    const sig = fr.everyone().map((p) => `${p.id}:${p.stats.score}:${p.stats.kos}:${p.stats.deaths}:${p.stats.streak}`).join('|') + fr.minutes + fr.isHost();
    if (sig !== lastSig) {
      lastSig = sig;
      if (menu.page === 'scores') menu.refresh('scores');
    }
  }, 1000);
}

function scoresPage(game: Game, refresh: () => void, last: () => RoundResults | null): MenuPage {
  const fr = game.freeRound;
  return {
    id: 'scores',
    title: 'Scoreboard',
    render() {
      const out: HTMLElement[] = [];
      const clock = h('div', 'card scclock');
      const t = h('div');
      t.append(h('small', '', 'Time left'), h('b', 'liveleft', mmss(fr.left())));
      clock.append(t, h('span', 'scround', fr.roundId ? `Round ${fr.roundId}` : ''));
      out.push(clock);
      // Round length: the host (or you, solo) picks.
      const len = h('div', 'card sclen');
      len.append(h('small', '', 'Round length'));
      const row = h('div', 'choices');
      for (const m of ROUND_MINUTES) {
        const b = btn(`${m} min`, fr.minutes === m ? 'on' : '', () => {
          fr.setMinutes(m);
          refresh();
        });
        b.disabled = !fr.isHost();
        row.append(b);
      }
      len.append(row);
      if (!fr.isHost()) len.append(h('p', 'note', 'The host picks the round length.'));
      out.push(len);

      out.push(h('h3', '', 'Players'));
      const list = h('ol', 'sclist');
      const people = [...fr.everyone()].sort((a, b) => b.stats.score - a.stats.score || b.stats.kos - a.stats.kos);
      people.forEach((p, i) => {
        const li = h('li', p.id === fr.myId ? 'me' : '');
        li.append(h('span', 'scrank', String(i + 1)));
        const name = h('div', 'scname');
        name.append(h('b', '', `${p.id === fr.myId ? 'You' : p.nick}${fr.isRampage(p.id) ? ' 🔥' : ''}`));
        name.append(h('span', '', `${p.stats.kos} KO · ${p.stats.deaths} down`));
        li.append(name, h('em', '', String(p.stats.score)));
        list.append(li);
      });
      out.push(list);
      const prev = last();
      if (prev) out.push(lastRound(prev, fr.myId));

      const me = fr.me;
      const mine = h('div', 'card scmine');
      const stat = (label: string, value: string): void => {
        const s = h('div');
        s.append(h('small', '', label), h('b', '', value));
        mine.append(s);
      };
      stat('In a row', String(me.streak));
      stat('Best crash', String(me.crash));
      stat('Longest chase', `${Math.round(me.chase)} s`);
      out.push(mine);
      out.push(h('p', 'note', `Points: chaos points from crashes, stunts and chases, plus ${KO_POINTS} for knocking down a friend. Three knock-downs in a row is a rampage. When the clock runs out everyone sees the results and the scores start again; money stays.`));
      return out;
    },
  };
}

/** The last round's results (awards and table), shown in the Scoreboard app. */
function lastRound(r: RoundResults, myId: string): HTMLElement {
  const box = h('div', 'card rrlast');
  const head = h('div', 'rrhead');
  head.append(h('small', '', 'Aata ayipoyindi · Last round'), h('h2', '', `Round ${r.round}`));
  const top = r.table[0];
  if (top && top.stats.score > 0) {
    const win = h('p', 'rrwin');
    win.append(h('span', '', '👑'), h('b', '', top.id === myId ? 'Nuvve top! You won' : `${top.nick} won`), h('em', '', `${top.stats.score} points`));
    head.append(win);
  }
  const awards = h('div', 'rraw');
  const award = (icon: string, title: string, en: string, line: { nick: string; value: number } | null, unit: string): void => {
    const a = h('div', 'rra');
    a.append(h('span', 'rri', icon));
    const t = h('div');
    t.append(h('small', '', `${title} · ${en}`));
    t.append(h('b', '', line ? line.nick : 'Nobody yet'));
    a.append(t, h('em', '', line ? `${Math.round(line.value)}${unit}` : '–'));
    awards.append(a);
  };
  award('🥊', 'Kottudu king', 'Top fighter', r.topFighter, ' KO');
  award('💥', 'Dhaam!', 'Biggest crash', r.biggestCrash, ' pts');
  award('🚓', 'Police ki chukkalu', 'Longest chase', r.longestChase, ' s');
  const list = h('ol', 'rrlist');
  for (const p of r.table.slice(0, 6)) {
    const li = h('li', p.id === myId ? 'me' : '');
    li.append(h('b', '', p.nick), h('span', '', `${p.stats.kos} KO`), h('em', '', String(p.stats.score)));
    list.append(li);
  }
  box.append(head, awards, list);
  return box;
}
