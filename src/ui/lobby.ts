import { NICK_MAX, cleanNick, loadNick, newRoomCode, parseRoomCode, saveNick } from '../net/ids';
import { AREAS, AREA_IDS, isArea, saveArea, savedArea, type AreaId } from '../world/areas';

// Start screen (Bunny's pick, 2026-11-25; P.3 landing page 2026-12-04). Over the Kurnool
// map: the title in English and Telugu, nickname, Play (with where to start, task P.4),
// Create room, Join with code, How to play. With a room link: nickname and Join.
// Drawn in the #status overlay; all player text goes through textContent.

export type LobbyChoice = { kind: 'solo'; area: AreaId } | { kind: 'room'; code: string; nick: string };

/** Telugu for the title (Bunny check). */
export const TITLE_TE = 'కర్నూల్ కేయాస్';

const el = document.getElementById('status');
if (!el) throw new Error('#status element missing from index.html');
const box: HTMLElement = el;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

export function runLobby(linkCode: string | null, openGuide: () => void): Promise<LobbyChoice> {
  return new Promise((resolve) => {
    box.hidden = false;
    box.className = 'lobby';
    document.getElementById('landing')?.removeAttribute('hidden');
    const title = make('h1', { textContent: 'Kurnool Chaos' });
    const te = make('span', { className: 'te', textContent: TITLE_TE });
    te.lang = 'te';
    title.append(te);
    const err = make('p', { className: 'err' });
    err.setAttribute('role', 'alert');
    const nick = make('input', {
      type: 'text',
      value: loadNick(),
      maxLength: NICK_MAX,
      placeholder: 'Your nickname',
      autocomplete: 'off',
      enterKeyHint: 'go',
    });
    nick.setAttribute('aria-label', 'Nickname');
    nick.spellcheck = false;

    const readNick = (): string | null => {
      const n = cleanNick(nick.value);
      if (!n) {
        err.textContent = 'Type a nickname first.';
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
    // Solo: where to start (task P.4).
    const area = make('select');
    area.setAttribute('aria-label', 'Where to start');
    for (const id of AREA_IDS) area.append(make('option', { value: id, textContent: `Start in: ${AREAS[id].name}` }));
    area.value = savedArea();
    const pickedArea = (): AreaId => {
      const v = area.value;
      const a = isArea(v) ? v : 'city';
      saveArea(a);
      return a;
    };
    const solo = make('button', { type: 'button', className: 'play', textContent: 'Play' });
    solo.addEventListener('click', () => done({ kind: 'solo', area: pickedArea() }));
    const guide = make('button', { type: 'button', className: 'link', textContent: 'How to play (guide)' });
    guide.addEventListener('click', openGuide);

    if (linkCode) {
      const sub = make('p', { textContent: `Join room ${linkCode}` });
      const join = make('button', { type: 'button', textContent: 'Join' });
      join.addEventListener('click', () => enterRoom(linkCode));
      nick.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') enterRoom(linkCode);
      });
      solo.textContent = 'Play alone instead';
      solo.className = 'link';
      box.replaceChildren(title, sub, nick, join, err, solo, guide);
    } else {
      const create = make('button', { type: 'button', className: 'room', textContent: 'Create room' });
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
      box.replaceChildren(title, nick, solo, area, make('p', { className: 'or', textContent: 'with friends' }), create, row, err, guide);
    }
    // Phones pop the keyboard over the game; only autofocus where there is a real keyboard.
    if (!window.matchMedia?.('(pointer: coarse)').matches && !nick.value) nick.focus();
  });
}
