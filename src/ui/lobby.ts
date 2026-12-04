import { NICK_MAX, cleanNick, loadNick, newRoomCode, parseRoomCode, saveNick } from '../net/ids';
import { AREAS, AREA_IDS, isArea, saveArea, savedArea, type AreaId } from '../world/areas';
import { ICONS, type IconName } from './icons';

// Start screen (P.3 landing page, redesigned in U.2, Bunny 2026-12-04: game-menu style, the
// auto-rickshaw palette). Over the 3D city: the logo in English and Telugu with a tagline, one
// panel with your name, Play with area chips (task P.4), Play with friends (Create room, Join
// with code) and How to play, and a strip of what the game has. With a room link the panel
// asks only for your name and Join. Drawn in the #status overlay; player text uses textContent.

export type LobbyChoice = { kind: 'solo'; area: AreaId } | { kind: 'room'; code: string; nick: string };

/** Telugu for the title (Bunny check). */
export const TITLE_TE = 'కర్నూల్ కేయాస్';
export const TAGLINE = 'Drive, run and cause chaos across our own Kurnool.';

const el = document.getElementById('status');
if (!el) throw new Error('#status element missing from index.html');
const box: HTMLElement = el;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

function icon(name: IconName): HTMLElement {
  const i = make('span', { className: 'ic' });
  i.innerHTML = ICONS[name];
  return i;
}

/** The logo block: shared by the loading screen in index.html and the start screen. */
function brand(): HTMLElement {
  const b = make('div', { className: 'brand' });
  const title = make('h1', { textContent: 'Kurnool Chaos' });
  const te = make('span', { className: 'te', textContent: TITLE_TE });
  te.lang = 'te';
  title.append(te);
  b.append(title, make('p', { className: 'tag', textContent: TAGLINE }));
  return b;
}

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'car', title: 'Drive anything', text: 'Cars, autos, bikes, buses' },
  { icon: 'star', title: 'Run from cops', text: 'Heat, chases, road blocks' },
  { icon: 'people', title: 'Up to 6 friends', text: 'Share a link, no login' },
  { icon: 'flag', title: 'Game modes', text: 'Chor–Police, hunts, races' },
];

export function runLobby(linkCode: string | null, openGuide: () => void): Promise<LobbyChoice> {
  return new Promise((resolve) => {
    box.hidden = false;
    box.className = 'lobby';
    document.getElementById('landing')?.removeAttribute('hidden');
    const err = make('p', { className: 'err' });
    err.setAttribute('role', 'alert');

    const nick = make('input', {
      type: 'text',
      value: loadNick(),
      maxLength: NICK_MAX,
      placeholder: 'Your name',
      autocomplete: 'off',
      enterKeyHint: 'go',
      id: 'lobby-nick',
    });
    nick.spellcheck = false;
    const nickLabel = make('label', { className: 'lbl', textContent: 'Your name', htmlFor: 'lobby-nick' });

    const readNick = (): string | null => {
      const n = cleanNick(nick.value);
      if (!n) {
        err.textContent = 'Type a name first.';
        nick.focus();
        return null;
      }
      saveNick(n);
      return n;
    };
    const done = (c: LobbyChoice): void => {
      box.replaceChildren();
      resolve(c);
    };
    const enterRoom = (code: string): void => {
      const n = readNick();
      if (n) done({ kind: 'room', code, nick: n });
    };

    // Solo: where to start (task P.4), as chips.
    let area: AreaId = savedArea();
    const chips = make('div', { className: 'chips' });
    chips.setAttribute('role', 'radiogroup');
    chips.setAttribute('aria-label', 'Where to start');
    const chipEls: HTMLButtonElement[] = [];
    const sub = make('span', { className: 'small' });
    const pick = (a: AreaId): void => {
      area = a;
      chipEls.forEach((c) => c.setAttribute('aria-checked', String(c.dataset.area === a)));
      sub.textContent = `Solo · ${AREAS[a].name}`;
    };
    for (const id of AREA_IDS) {
      const c = make('button', { type: 'button', className: 'chip', textContent: AREAS[id].name });
      c.dataset.area = id;
      c.setAttribute('role', 'radio');
      c.addEventListener('click', () => pick(id));
      chipEls.push(c);
      chips.append(c);
    }
    pick(isArea(area) ? area : 'city');

    const solo = make('button', { type: 'button', className: 'play' });
    const playText = make('span', { className: 'big', textContent: 'Play' });
    solo.append(icon('play'), make('span', { className: 'stack' }));
    (solo.lastChild as HTMLElement).append(playText, sub);
    solo.setAttribute('aria-label', 'Play solo');
    solo.addEventListener('click', () => {
      saveArea(area);
      done({ kind: 'solo', area });
    });

    const guide = make('button', { type: 'button', className: 'ghost' });
    guide.append(icon('book'), make('span', { textContent: 'How to play' }));
    guide.addEventListener('click', openGuide);

    const panel = make('div', { className: 'panel' });
    const features = make('ul', { className: 'features' });
    for (const f of FEATURES) {
      const li = make('li');
      const t = make('span', { className: 'ft' });
      t.append(make('b', { textContent: f.title }), make('span', { textContent: f.text }));
      li.append(icon(f.icon), t);
      features.append(li);
    }

    if (linkCode) {
      const head = make('p', { className: 'invite' });
      head.append(make('span', { textContent: 'You are invited to room' }), make('b', { textContent: linkCode }));
      const join = make('button', { type: 'button', className: 'play' });
      join.append(icon('people'), make('span', { className: 'big', textContent: 'Join room' }));
      join.addEventListener('click', () => enterRoom(linkCode));
      nick.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') enterRoom(linkCode);
      });
      const alone = make('button', { type: 'button', className: 'ghost', textContent: 'Play alone instead' });
      alone.addEventListener('click', () => {
        saveArea(area);
        done({ kind: 'solo', area });
      });
      panel.append(head, nickLabel, nick, join, err, make('div', { className: 'links' }));
      panel.lastElementChild!.append(alone, guide);
    } else {
      const create = make('button', { type: 'button', className: 'room' });
      create.append(icon('people'), make('span', { textContent: 'Create room' }));
      create.addEventListener('click', () => enterRoom(newRoomCode()));
      nick.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') enterRoom(newRoomCode());
      });
      const code = make('input', { type: 'text', maxLength: 7, placeholder: 'Room code', autocomplete: 'off', enterKeyHint: 'go' });
      code.setAttribute('aria-label', 'Room code');
      code.spellcheck = false;
      code.autocapitalize = 'characters';
      const join = make('button', { type: 'button', className: 'second', textContent: 'Join' });
      const tryJoin = (): void => {
        const c = parseRoomCode(code.value);
        if (!c) {
          err.textContent = 'Room codes are 6 letters and digits, like K7MPQ2.';
          code.focus();
          return;
        }
        enterRoom(c);
      };
      join.addEventListener('click', tryJoin);
      code.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') tryJoin();
      });
      const row = make('div', { className: 'row' });
      row.append(code, join);
      const friends = make('div', { className: 'friends' });
      friends.append(create, row);
      panel.append(
        nickLabel,
        nick,
        make('span', { className: 'lbl', textContent: 'Start in' }),
        chips,
        solo,
        make('p', { className: 'or', textContent: 'or play with friends' }),
        friends,
        err,
        make('div', { className: 'links' }),
      );
      panel.lastElementChild!.append(guide);
    }
    box.replaceChildren(brand(), panel, features);
    // Phones pop the keyboard over the game; only autofocus where there is a real keyboard.
    if (!window.matchMedia?.('(pointer: coarse)').matches && !nick.value) nick.focus();
  });
}
