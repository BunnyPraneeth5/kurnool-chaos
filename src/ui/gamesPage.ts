// Aatalu (Games) on SeemaFonu (task F.10): propose Race, Landmark hunt or Chor–Police to the
// room, and pick where (Bunny, 2026-12-11: race from/to, the hunt's landmarks in order, the
// Chor–Police area), one step at a time; friends join from their own phone, and whoever does not join keeps free roaming.
// Brawl and Team Deathmatch (2026-12-31): the place, the level, then weapons and ammo; these also work
// alone, against bots.
// Also the next city event and the start-area vote (P.4, moved here from the lobby card).
// All player text is set with textContent.

import type { RoundController, RoundRoom } from '../modes/round';
import { ROUND_MINUTES, type ModeId } from '../modes/types';
import { AREAS, AREA_IDS, isArea, winningArea, type AreaId } from '../world/areas';
import { btn, h, type MenuPage } from './menu';
import { mmss } from './phoneWidgets';
import { VEHICLES, VEHICLE_TYPES, type VehicleType } from '../vehicles/params';
import { RACE_WAYS, WAY_NAME, canRace, raceMinutes, raceSpots, type Course, type RacePick, type RaceWay } from '../modes/streetRace';
import { routeMap } from './routeMap';
import { MAX_PICK } from '../modes/hunt';
import { AMMO, AMMO_IDS, EXTRA_WEAPONS, FIGHT_AREAS, LEVELS, LEVEL_TEXT, isFight, type AmmoId, type Level } from '../modes/fight';
import { WEAPONS, type WeaponId } from '../combat/weapons';

export function gamesPage(rounds: RoundController, room: RoundRoom, event: () => { value: string; sub: string } | null, redraw: () => void, courseFor: (p: RacePick) => Course | null, city: HTMLCanvasElement, solo = false, blocked: () => string | null = () => null): MenuPage {
  let mins: number = 5;
  // The game being set up before it is proposed, and its picked places.
  let picking: ModeId | null = null;
  let step = 0;
  let way: RaceWay = 'main';
  let from = '';
  let to = '';
  let ride: VehicleType = 'car';
  let order: string[] = [];
  let area: AreaId = 'city';
  let place: AreaId = 'oldcity';
  let level: Level = 'normal';
  let ammo: AmmoId = 'normal';
  let arms: WeaponId[] = ['pistol'];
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
      const end = mine && s.phase === 'playing' && s.players.length === 1 ? [btn('End the game', '', () => rounds.stop())] : [];
      return section(
        mine ? `Playing ${mode.name}` : `Friends are playing ${mode.name}`,
        h('p', '', mine ? 'Your game is on. Free roam comes back after the results.' : `${s.players.map(nick).join(', ')} are in a game. You keep free roaming.`),
        ...end,
      );
    }
    if (s.phase === 'results') return section('Game over', h('p', '', 'Results on screen. Propose the next one in a few seconds.'));
    if (s.by) {
      const joined = rounds.joined();
      const meIn = joined.includes(room.myId);
      const row = h('div', 'gprow');
      if (s.by === room.myId) {
        const go = btn(joined.length < rounds.needed ? 'Waiting for friends' : 'Start now', 'primary', () => rounds.goNow());
        go.disabled = joined.length < rounds.needed;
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
    const why = blocked();
    const list = h('div', 'gpmodes');
    for (const m of Object.values(rounds.modes)) {
      const b = btn('', 'gpmode', set(() => {
        picking = m.id as ModeId;
        step = 0;
      }));
      b.append(h('b', '', m.name), h('span', '', m.blurb));
      if (m.available === false || !!why || room.players.length < (m.minPlayers ?? 2)) b.disabled = true;
      list.append(b);
    }
    return section(
      'Start a game',
      h('p', '', why ? why : room.players.length < 2 ? 'Alone you can play Brawl and Team Deathmatch against bots. The others need friends in a room.' : 'Pick one, then where. Friends get an invite; whoever joins plays, the rest keep free roaming.'),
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

  /** One question at a time (Bunny, 2026-12-29): the places, the way, the length, then Propose. */
  const setupGame = (id: ModeId): HTMLElement => {
    const m = rounds.modes[id];
    const steps = id === 'race' ? ['Where does it start?', 'Where does it finish?', 'Which way?', 'Which vehicle for everyone?'] : isFight(id) ? ['Where to fight?', 'How hard?', 'Which weapons?'] : [id === 'hunt' ? 'Which landmarks, in order?' : 'Where to play?', 'How long?'];
    const kids: HTMLElement[] = [h('p', 'gpstep', `Step ${step + 1} of ${steps.length} · ${steps[step]}`)];
    const go = (n: number): void => {
      step = n;
      redraw();
      document.querySelector('#menu .mbody')?.scrollTo(0, 0);
    };
    /** Big one-per-row choices. */
    const options = (list: { id: string; name: string }[], chosen: (x: string) => boolean, onTap: (x: string) => void, tag: (x: string) => string = () => ''): HTMLElement => {
      const box = h('div', 'gplist');
      for (const x of list) {
        const b = btn(x.name, chosen(x.id) ? 'primary' : '', () => onTap(x.id));
        if (tag(x.id)) b.append(h('b', '', tag(x.id)));
        box.append(b);
      }
      return box;
    };
    const pin = (x: string, finish = false): { x: number; z: number; label: string; finish: boolean }[] => {
      const p = spots.find((q) => q.id === x);
      return p ? [{ x: p.x, z: p.z, label: p.name, finish }] : [];
    };
    let pick: Record<string, unknown> | null = null;
    let ok = true;
    let length = mins;
    const last = step === steps.length - 1;

    if (id === 'race' && step === 0) {
      kids.push(options(spots, (x) => x === from, (x) => {
        from = x;
        if (to === x) to = '';
        go(1);
      }));
    } else if (id === 'race' && step === 1) {
      kids.push(routeMap(map, city, { lines: [], pins: pin(from) }));
      // Next-door places have no race between them.
      const far = spots.filter((x) => x.id !== from && courseFor({ from, to: x.id, way: 'main' }));
      kids.push(options(far, (x) => x === to, (x) => {
        to = x;
        way = 'main';
        go(2);
      }));
    } else if (id === 'race' && step === 2) {
      const courses = RACE_WAYS.map((w) => ({ w, c: courseFor({ from, to, way: w }) }));
      kids.push(routeMap(map, city, {
        lines: courses.flatMap(({ w, c }) => (c ? [{ pts: c.line, chosen: w === way }] : [])),
        pins: [...pin(from), ...pin(to, true)],
      }));
      const cards = h('div', 'gplist');
      for (const { w, c } of courses) {
        const b = btn(WAY_NAME[w], w === way ? 'primary' : '', set(() => (way = w)));
        b.append(h('b', '', c ? `${(c.distance / 1000).toFixed(1)} km` : 'none here'));
        b.disabled = !c;
        cards.append(b);
      }
      const chosen = courses.find((x) => x.w === way)?.c;
      ok = !!chosen;
      kids.push(cards, h('p', 'gpsmall', chosen ? `${chosen.gates.length} checkpoints.` : 'No road between these two. Go back and pick another finish.'));
    } else if (id === 'race') {
      const c = courseFor({ from, to, way }), far = c?.distance ?? 0;
      if (!canRace(far, ride)) ride = 'car';
      const list = h('div', 'gplist');
      for (const t of VEHICLE_TYPES) {
        const b = btn(VEHICLES[t].name, t === ride ? 'primary' : '', set(() => (ride = t)));
        if (!canRace(far, t)) {
          b.disabled = true;
          b.append(h('b', '', 'too far for it'));
        }
        list.append(b);
      }
      pick = m.cleanPick?.({ from, to, way, vehicle: ride }, rounds.ctx) ?? null;
      ok = !!pick;
      length = c ? raceMinutes(far, ride) : mins;
      kids.push(list, h('p', 'gpsmall', `Everyone races in the same vehicle. Up to ${length} min; it ends when everyone finishes.`));
    } else if (isFight(id) && step === 0) {
      kids.push(options(FIGHT_AREAS.map((x) => ({ id: x, name: AREAS[x].name })), (x) => x === place, (x) => {
        place = x as AreaId;
        go(1);
      }));
      kids.push(h('p', 'gpsmall', 'Everyone starts and comes back here. You can roam anywhere.'));
    } else if (isFight(id) && step === 1) {
      kids.push(options(LEVELS.map((x) => ({ id: x, name: LEVEL_TEXT[x].name })), (x) => x === level, (x) => {
        level = x as Level;
        go(2);
      }));
      for (const x of LEVELS) kids.push(h('p', 'gpsmall', `${LEVEL_TEXT[x].name}: ${LEVEL_TEXT[x].about.toLowerCase()}.`));
    } else if (isFight(id)) {
      kids.push(h('p', '', 'Everyone has fists and the bat. Add what you like, the same for all.'));
      const toggles = h('div', 'gprow gparms');
      for (const w of EXTRA_WEAPONS) toggles.append(btn(WEAPONS[w].name, arms.includes(w) ? 'primary' : '', set(() => (arms = arms.includes(w) ? arms.filter((x) => x !== w) : [...arms, w]))));
      const quick = h('div', 'gprow');
      quick.append(btn('All', '', set(() => (arms = [...EXTRA_WEAPONS]))), btn('None', '', set(() => (arms = []))));
      const much = h('div', 'gprow');
      much.append(h('span', 'gpsmall', 'Ammo'));
      for (const x of AMMO_IDS) much.append(btn(AMMO[x].name, x === ammo ? 'primary' : '', set(() => (ammo = x))));
      kids.push(quick, toggles, much);
      pick = m.cleanPick?.({ area: place, level, weapons: arms, ammo }, rounds.ctx) ?? null;
      ok = !!pick;
      if (pick) kids.push(h('p', 'gpsmall', `${m.pickText?.(pick, map)} · ${m.mins} min`));
    } else if (id === 'hunt' && step === 0) {
      kids.push(options(spots, (x) => order.includes(x), (x) => {
        order = order.includes(x) ? order.filter((y) => y !== x) : order.length < MAX_PICK ? [...order, x] : order;
        redraw();
      }, (x) => (order.includes(x) ? String(order.indexOf(x) + 1) : '')));
      kids.push(h('p', 'gpsmall', order.length === 1 ? 'Pick one more, or clear for random ones.' : order.length ? `${order.length} of ${MAX_PICK} picked.` : 'Pick 2 to 6, or none for random ones.'));
    } else if (step === 0) {
      kids.push(options(AREA_IDS.filter((x) => x !== 'villas').map((x) => ({ id: x, name: AREAS[x].name })), (x) => x === area, (x) => {
        area = x as AreaId;
        go(1);
      }));
    } else {
      if (id === 'hunt') {
        pick = order.length ? (m.cleanPick?.({ ids: order }, rounds.ctx) ?? null) : null;
        ok = !order.length || !!pick;
        kids.push(h('p', '', order.length ? order.map((x, i) => `${i + 1}. ${spotName(x)}`).join('  ') : 'Random landmarks, more with a longer game.'));
      } else {
        pick = area === 'city' ? null : { area };
        kids.push(h('p', '', area === 'city' ? 'Anywhere in the city.' : `Everyone starts in ${AREAS[area].name}. A chor outside it for 8 s is out.`));
      }
      const len = h('div', 'gprow');
      for (const n of ROUND_MINUTES) if (n <= 10) len.append(btn(`${n} min`, n === mins ? 'primary' : '', set(() => (mins = n))));
      kids.push(len);
    }

    const row = h('div', 'gprow gpfoot');
    row.append(btn('Back', '', () => {
      if (step) return go(step - 1);
      picking = null;
      redraw();
    }));
    if (last) {
      const propose = btn(room.players.length < 2 ? 'Start' : 'Propose', 'primary', () => {
        rounds.propose(id, length, pick);
        picking = null;
        redraw();
      });
      propose.disabled = !ok || room.players.length < (m.minPlayers ?? 2);
      row.append(propose);
    } else if (id === 'race' && step === 2) {
      const n = btn('Next', 'primary', () => go(3));
      n.disabled = !ok;
      row.append(n);
    } else if (id === 'hunt') {
      if (order.length) row.append(btn('Clear', '', set(() => (order = []))));
      const n = btn('Next', 'primary', () => go(1));
      n.disabled = order.length === 1;
      row.append(n);
    }
    return section(m.name, ...kids, row);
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
    render: () => (picking && rounds.state.phase === 'lobby' && !rounds.state.by ? [now()] : solo ? [now(), next()] : [now(), next(), votes()]),
    badge: () => !!rounds.state.by && rounds.state.phase === 'lobby' && !rounds.isReady(room.myId),
  };
}
