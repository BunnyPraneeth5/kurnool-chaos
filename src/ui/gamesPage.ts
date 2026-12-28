// Aatalu (Games) on SeemaFonu (task F.10): propose Race, Landmark hunt or Chor–Police to the
// room, and pick where (Bunny, 2026-12-11: race from/to, the hunt's landmarks in order, the
// Chor–Police area); friends join from their own phone, and whoever does not join keeps free roaming.
// Also the next city event and the start-area vote (P.4, moved here from the lobby card).
// All player text is set with textContent.

import type { Room } from '../net/room';
import type { RoundController } from '../modes/round';
import { ROUND_MINUTES, type ModeId } from '../modes/types';
import { AREAS, AREA_IDS, isArea, winningArea, type AreaId } from '../world/areas';
import { btn, h, type MenuPage } from './menu';
import { mmss } from './phoneWidgets';
import { raceSpots } from '../modes/streetRace';
import { MAX_PICK } from '../modes/hunt';

export function gamesPage(rounds: RoundController, room: Room, event: () => { value: string; sub: string } | null, redraw: () => void): MenuPage {
  let mins: number = 5;
  // The game being set up before it is proposed, and its picked places.
  let picking: ModeId | null = null;
  let from = '';
  let to = '';
  let order: string[] = [];
  let area: AreaId = 'city';
  const map = rounds.ctx.map;
  const spots = raceSpots(map);
  const spotName = (id: string): string => spots.find((x) => x.id === id)?.name ?? id;
  const set = (f: () => void) => () => {
    f();
    redraw();
  };
  const nick = (id: string): string => (id === room.myId ? 'You' : (room.players.find((p) => p.id === id)?.nick ?? 'Someone'));

  const section = (title: string, ...kids: HTMLElement[]): HTMLElement => {
    const box = h('section', 'gp');
    box.append(h('h3', '', title), ...kids);
    return box;
  };

  const now = (): HTMLElement => {
    const s = rounds.state;
    const mode = rounds.modes[s.mode];
    if (s.phase === 'countdown' || s.phase === 'playing') {
      const mine = s.players.includes(room.myId);
      return section(
        mine ? `Playing ${mode.name}` : `Friends are playing ${mode.name}`,
        h('p', '', mine ? 'Your game is on. Free roam comes back after the results.' : `${s.players.map(nick).join(', ')} are in a game. You keep free roaming.`),
      );
    }
    if (s.phase === 'results') return section('Game over', h('p', '', 'Results on screen. Propose the next one in a few seconds.'));
    if (s.by) {
      const joined = rounds.joined();
      const meIn = joined.includes(room.myId);
      const row = h('div', 'gprow');
      if (s.by === room.myId) {
        const go = btn(joined.length < 2 ? 'Waiting for friends' : 'Start now', 'primary', () => rounds.goNow());
        go.disabled = joined.length < 2;
        row.append(go, btn('Cancel', '', () => rounds.cancel()));
      } else {
        row.append(btn(meIn ? 'Leave' : 'Join', meIn ? '' : 'primary', () => rounds.toggleReady()));
      }
      return section(
        s.by === room.myId ? `You proposed ${mode.name}` : `${nick(s.by)} wants to play ${mode.name}`,
        h('p', '', `${placeText()}${s.mins} min · starts in ${mmss(rounds.leftMs())} with whoever joined`),
        h('p', 'gpsmall', `${joined.length} joined: ${joined.map(nick).join(', ')}`),
        row,
      );
    }
    if (picking) return setupGame(picking);
    // Nothing proposed: pick a game, then where.
    const list = h('div', 'gpmodes');
    for (const m of Object.values(rounds.modes)) {
      const b = btn('', 'gpmode', set(() => (picking = m.id as ModeId)));
      b.append(h('b', '', m.name), h('span', '', m.blurb));
      if (m.available === false || room.players.length < 2) b.disabled = true;
      list.append(b);
    }
    return section(
      'Start a game',
      h('p', '', room.players.length < 2 ? 'Games need at least 2 players. Share the room code first.' : 'Pick one, then where. Friends get an invite; whoever joins plays, the rest keep free roaming.'),
      list,
    );
  };

  /** The proposed game's places in words, for the invite ("Raj Vihar to the fort · 3.1 km · "). */
  const placeText = (): string => {
    const s = rounds.state;
    const pick = s.data.pick;
    const t = pick && typeof pick === 'object' ? rounds.modes[s.mode].pickText?.(pick as Record<string, unknown>, map) : '';
    return t ? `${t} · ` : s.mode === 'chor' ? 'Whole city · ' : s.mode === 'hunt' ? 'Random landmarks · ' : '';
  };

  /** Where to play, then the length, then Propose. */
  const setupGame = (id: ModeId): HTMLElement => {
    const m = rounds.modes[id];
    const kids: HTMLElement[] = [];
    let pick: Record<string, unknown> | null = null;
    let ok = true;
    const chips = (label: string, chosen: (x: string) => boolean, onTap: (x: string) => void, ids: { id: string; name: string }[]): void => {
      const row = h('div', 'gprow wrap');
      row.append(h('span', 'gpsmall', label));
      for (const x of ids) row.append(btn(x.name, chosen(x.id) ? 'primary' : '', set(() => onTap(x.id))));
      kids.push(row);
    };
    if (id === 'race') {
      chips('From', (x) => x === from, (x) => (from = x), spots);
      chips('To', (x) => x === to, (x) => (to = x), spots.filter((x) => x.id !== from));
      pick = from && to ? m.cleanPick?.({ from, to }, rounds.ctx) ?? null : null;
      ok = !!pick;
      kids.push(h('p', 'gpsmall', pick ? (m.pickText?.(pick, map) ?? '') : from && to ? 'No road route between these two. Pick another pair.' : 'Pick where the race starts and ends.'));
    } else if (id === 'hunt') {
      chips(`Landmarks in order (2 to ${MAX_PICK})`, (x) => order.includes(x), (x) => {
        order = order.includes(x) ? order.filter((y) => y !== x) : order.length < MAX_PICK ? [...order, x] : order;
      }, spots);
      if (order.length) {
        pick = m.cleanPick?.({ ids: order }, rounds.ctx) ?? null;
        ok = !!pick;
        const row = h('div', 'gprow');
        row.append(h('span', 'gpsmall', order.map((x, i) => `${i + 1}. ${spotName(x)}`).join('  ')), btn('Clear', '', set(() => (order = []))));
        kids.push(row);
        if (!pick) kids.push(h('p', 'gpsmall', 'Pick at least 2, or clear for random ones.'));
      } else kids.push(h('p', 'gpsmall', 'None picked: random landmarks, more with a longer game.'));
    } else {
      chips('Play area', (x) => x === area, (x) => (area = x as AreaId), AREA_IDS.filter((x) => x !== 'villas').map((x) => ({ id: x, name: AREAS[x].name })));
      pick = area === 'city' ? null : { area };
      kids.push(h('p', 'gpsmall', area === 'city' ? 'Anywhere in the city.' : `Everyone starts in ${AREAS[area].name}. A chor outside it for 8 s is out.`));
    }
    const len = h('div', 'gprow');
    for (const n of ROUND_MINUTES) len.append(btn(`${n} min`, n === mins ? 'primary' : '', set(() => (mins = n))));
    const row = h('div', 'gprow');
    const go = btn('Propose', 'primary', () => {
      rounds.propose(id, mins, pick);
      picking = null;
      redraw();
    });
    go.disabled = !ok || room.players.length < 2;
    row.append(go, btn('Back', '', set(() => (picking = null))));
    return section(`Set up ${m.name}`, ...kids, len, row);
  };

  const next = (): HTMLElement => {
    const e = event();
    return section('City event', h('p', '', e ? `${e.sub} · ${e.value}` : 'Nothing yet. Events come every few minutes.'));
  };

  const votes = (): HTMLElement => {
    const s = rounds.state;
    const counts = new Map<string, number>();
    for (const v of Object.values(s.votes)) counts.set(v, (counts.get(v) ?? 0) + 1);
    const mine = s.votes[room.myId];
    const list = h('div', 'gprow wrap');
    for (const id of AREA_IDS) {
      const n = counts.get(id) ?? 0;
      const b = btn(n ? `${AREAS[id].name} · ${n}` : AREAS[id].name, id === mine ? 'primary' : '', () => rounds.vote(id));
      b.title = AREAS[id].blurb;
      b.disabled = s.phase !== 'lobby';
      list.append(b);
    }
    const kids: HTMLElement[] = [h('p', '', isArea(s.area) ? `Playing in ${AREAS[s.area].name}. Vote to move everyone:` : 'Vote where everyone goes:'), list];
    const voted = room.players.filter((p) => p.id in s.votes).length;
    const win = winningArea(s.votes);
    const row = h('div', 'gprow');
    row.append(h('span', 'gpsmall', `${voted}/${room.players.length} voted`));
    if (room.isHost && win && s.phase === 'lobby') row.append(btn(`Go to ${AREAS[win].name}`, 'primary', () => rounds.goArea()));
    kids.push(row);
    return section('Where to', ...kids);
  };

  return {
    id: 'games',
    title: 'Aatalu',
    render: () => [now(), next(), votes()],
    badge: () => !!rounds.state.by && rounds.state.phase === 'lobby' && !rounds.isReady(room.myId),
  };
}
