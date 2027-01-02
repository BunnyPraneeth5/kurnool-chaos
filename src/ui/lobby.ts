import { NICK_MAX, cleanNick, loadNick, newRoomCode, parseRoomCode, saveNick } from '../net/ids';
import { AREAS, AREA_IDS, isArea, saveArea, savedArea, type AreaId } from '../world/areas';
import { KEYS, keyLabel, type Action } from '../player/actions';
import { ICONS, type IconName } from './icons';

// Start screen (P.3, redesigned in U.2; Bunny 2026-12-05 after the PR #8 preview).
// One document, two layouts chosen by CSS:
// - Phones: a one-screen game menu over the 3D city (logo, one panel). The page wrappers use
//   display: contents there, and the top bar, sections and footer are hidden.
// - Laptops: a website. A sticky top bar, a hero (logo, tagline, the Play card, the live city on
//   the right), then sections: what you can do, game modes, how to play, and a footer.
// With a room link the card asks only for your name and Join. Player text uses textContent.

export type LobbyChoice = { kind: 'solo'; area: AreaId } | { kind: 'room'; code: string; nick: string };

/** Under the title: everyday Telugu in English letters (Bunny, 2026-12-08). */
export const TITLE_SUB = 'Mana ooru, mana racha';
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
  const te = make('span', { className: 'te', textContent: TITLE_SUB });
  title.append(te);
  b.append(title, make('p', { className: 'tag', textContent: TAGLINE }));
  return b;
}

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'car', title: 'Drive anything', text: 'Cars, sports cars, autos, bikes, buses, lorries and even an ambulance, each with its own handling. Borrow one from traffic if you dare.' },
  { icon: 'star', title: 'Run from the cops', text: 'Cause trouble and the heat rises. Shake off chases and road blocks across the real street map.' },
  { icon: 'people', title: 'Up to 6 friends', text: 'Create a room and share the link. No sign-up, no download: it runs in the browser.' },
  { icon: 'flag', title: 'Game modes', text: 'Between rounds it is free roam. When everyone is ready the host starts a round.' },
];

const MODES: { title: string; text: string }[] = [
  { title: 'Brawl', text: 'Up to 10, everyone for themselves, 5 minutes. Bots fill the empty places, so it works alone too.' },
  { title: 'Team Deathmatch', text: '4 against 4, first team to 30 knock-outs. Pick the place, the weapons and how hard the bots fight.' },
  { title: 'Race', text: 'Pick a start, a finish and the vehicle for everyone. Checkpoints on the real roads; fastest wins.' },
  { title: 'Landmark hunt', text: 'Pick the landmarks and their order, or leave it to chance. First to each one scores.' },
  { title: 'Chor–Police', text: 'Pick an area to play in. Police hunt the chors, who show up only on a radar ping every 12 s.' },
];

const keys = (a: Action): string => [...new Set(KEYS[a].map(keyLabel))].join(' / ');
const LAPTOP_KEYS: [string, string][] = [
  [[KEYS.gas[0], KEYS.left[0], KEYS.brake[0], KEYS.right[0]].map(keyLabel).join(' / '), 'Walk or drive (arrow keys too)'],
  [keys('act'), 'Get in or out of a vehicle'],
  [keys('hand'), 'Run, or drift in a vehicle'],
  [keys('attack'), 'Punch, shoot or throw (or click)'],
  ['M', 'Full city map with place names'],
  ['P / Esc', 'SeemaFonu, your phone'],
];
const PHONE_TIPS: [string, string][] = [
  ['Left thumb', 'Walk with the joystick, steer with the arrow buttons'],
  ['Right thumb', 'Gas and Brake, and round buttons that change with what you are doing'],
  ['Gold button', 'Get in, when a vehicle or a friend is close'],
  ['Map', 'Tap the minimap for the full city map'],
];

function section(id: string, eyebrow: string, title: string, lead: string): HTMLElement {
  const s = make('section', { className: 'lsec', id });
  s.setAttribute('aria-labelledby', `${id}-h`);
  const head = make('div', { className: 'lhead' });
  head.append(make('p', { className: 'eyebrow', textContent: eyebrow }), make('h2', { id: `${id}-h`, textContent: title }), make('p', { className: 'lead', textContent: lead }));
  s.append(head);
  return s;
}

export function runLobby(linkCode: string | null, openGuide: () => void, onStart: () => void): Promise<LobbyChoice> {
  return new Promise((resolve) => {
    box.hidden = false;
    box.className = 'lobby';
    box.scrollTop = 0;
    document.getElementById('landing')?.removeAttribute('hidden');
    const err = make('p', { className: 'err' });
    err.setAttribute('role', 'alert');

    const nick = make('input', {
      type: 'text',
      value: loadNick(),
      maxLength: NICK_MAX,
      placeholder: 'Type your name',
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
        nick.setAttribute('aria-invalid', 'true');
        nick.focus();
        return null;
      }
      nick.removeAttribute('aria-invalid');
      saveNick(n);
      return n;
    };
    const done = (c: LobbyChoice): void => {
      onStart(); // inside the tap: full screen and landscape need it
      box.replaceChildren();
      box.scrollTop = 0;
      resolve(c);
    };
    const enterRoom = (code: string): void => {
      const n = readNick();
      if (n) done({ kind: 'room', code, nick: n });
    };

    // Solo: where to start (task P.4), as a radio group of chips (arrow keys move).
    let area: AreaId = savedArea();
    const chips = make('div', { className: 'chips', id: 'lobby-area' });
    chips.setAttribute('role', 'radiogroup');
    chips.setAttribute('aria-labelledby', 'lobby-area-l');
    const chipEls: HTMLButtonElement[] = [];
    const sub = make('span', { className: 'small' });
    const pick = (a: AreaId, focus = false): void => {
      area = a;
      for (const c of chipEls) {
        const on = c.dataset.area === a;
        c.setAttribute('aria-checked', String(on));
        c.tabIndex = on ? 0 : -1;
        if (on && focus) c.focus();
      }
      sub.textContent = `Solo · ${AREAS[a].name}`;
    };
    for (const id of AREA_IDS) {
      const c = make('button', { type: 'button', className: 'chip', textContent: AREAS[id].name });
      c.dataset.area = id;
      c.setAttribute('role', 'radio');
      c.addEventListener('click', () => pick(id));
      c.addEventListener('keydown', (e) => {
        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const i = (AREA_IDS.indexOf(id) + step + AREA_IDS.length) % AREA_IDS.length;
        pick(AREA_IDS[i], true);
      });
      chipEls.push(c);
      chips.append(c);
    }
    pick(isArea(area) ? area : 'city');

    const solo = make('button', { type: 'button', className: 'play' });
    const stack = make('span', { className: 'stack' });
    stack.append(make('span', { className: 'big', textContent: 'Play' }), sub);
    solo.append(icon('play'), stack);
    solo.addEventListener('click', () => {
      saveArea(area);
      done({ kind: 'solo', area });
    });

    const guide = make('button', { type: 'button', className: 'ghost' });
    guide.append(icon('book'), make('span', { textContent: 'How to play' }));
    guide.addEventListener('click', openGuide);

    // The card: the same on phones and laptops.
    const panel = make('div', { className: 'panel', id: 'lobby-card' });
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', linkCode ? 'Join the room' : 'Start playing');
    let firstAction: HTMLButtonElement = solo;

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
      const links = make('div', { className: 'links' });
      links.append(alone, guide);
      panel.append(head, nickLabel, nick, join, err, links);
      firstAction = join;
    } else {
      const create = make('button', { type: 'button', className: 'room' });
      create.append(icon('people'), make('span', { textContent: 'Create room' }));
      create.addEventListener('click', () => enterRoom(newRoomCode()));
      nick.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') enterRoom(newRoomCode());
      });
      const code = make('input', { type: 'text', maxLength: 7, placeholder: 'Room code', autocomplete: 'off', enterKeyHint: 'go', id: 'lobby-code' });
      code.setAttribute('aria-label', 'Room code, 6 letters and digits');
      code.spellcheck = false;
      code.autocapitalize = 'characters';
      const join = make('button', { type: 'button', className: 'second', textContent: 'Join' });
      const tryJoin = (): void => {
        const c = parseRoomCode(code.value);
        if (!c) {
          err.textContent = 'Room codes are 6 letters and digits, like K7MPQ2.';
          code.setAttribute('aria-invalid', 'true');
          code.focus();
          return;
        }
        code.removeAttribute('aria-invalid');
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
      const links = make('div', { className: 'links guide-only' });
      links.append(guide);
      panel.append(
        nickLabel,
        nick,
        make('span', { className: 'lbl', id: 'lobby-area-l', textContent: 'Start in' }),
        chips,
        solo,
        make('p', { className: 'or', textContent: 'or play with friends' }),
        friends,
        err,
        links,
      );
    }

    // Laptop top bar: logo, section links, Play now.
    const scrollTo = (id: string): void => {
      const t = document.getElementById(id);
      if (!t) return;
      t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    };
    const top = make('header', { className: 'topbar' });
    const logo = make('button', { type: 'button', className: 'logo', textContent: 'Kurnool Chaos' });
    logo.setAttribute('aria-label', 'Kurnool Chaos: back to the top');
    logo.addEventListener('click', () => box.scrollTo({ top: 0, behavior: 'smooth' }));
    const nav = make('nav');
    nav.setAttribute('aria-label', 'Sections');
    for (const [id, label] of [
      ['lp-features', 'Features'],
      ['lp-modes', 'Game modes'],
      ['lp-how', 'How to play'],
    ] as const) {
      const a = make('button', { type: 'button', className: 'navlink', textContent: label });
      a.addEventListener('click', () => scrollTo(id));
      nav.append(a);
    }
    const cta = make('button', { type: 'button', className: 'cta', textContent: linkCode ? 'Join room' : 'Play now' });
    cta.addEventListener('click', () => {
      box.scrollTo({ top: 0, behavior: 'smooth' });
      (nick.value ? firstAction : nick).focus({ preventScroll: true });
    });
    top.append(logo, nav, cta);

    // Hero: logo and card on the left, the 3D city shows through on the right.
    const hero = make('div', { className: 'hero' });
    const copy = make('div', { className: 'hero-copy' });
    const pill = make('p', { className: 'pill', textContent: 'Free · In your browser · Phone or laptop' });
    copy.append(pill, brand(), panel);
    const cue = make('button', { type: 'button', className: 'cue' });
    cue.append(make('span', { textContent: 'See what you can do' }), icon('down'));
    cue.addEventListener('click', () => scrollTo('lp-features'));
    // The data credit sits in the hero's corner on laptops (the fixed one would cover the footer).
    const heroCredit = make('p', { className: 'hcredit', textContent: document.getElementById('credit')?.textContent ?? '© OpenStreetMap contributors' });
    hero.append(copy, cue, heroCredit);

    // Sections (laptops only).
    const feat = section('lp-features', 'The game', 'Our own city, in low poly at dusk', 'The real Kurnool street map: Raj Vihar, the old city and the fort, the station, the Tungabhadra. Walk, borrow any vehicle and make your own fun.');
    const fgrid = make('ul', { className: 'cards four' });
    for (const f of FEATURES) {
      const li = make('li', { className: 'card' });
      li.append(icon(f.icon), make('h3', { textContent: f.title }), make('p', { textContent: f.text }));
      fgrid.append(li);
    }
    feat.append(fgrid);

    const modes = section('lp-modes', 'With friends', 'Game modes', 'Free roam the city together. Anyone can propose a game on SeemaFonu and pick where it happens; whoever joins plays, the rest keep roaming.');
    const mgrid = make('ul', { className: 'cards modes' });
    MODES.forEach((m, i) => {
      const li = make('li', { className: 'card' });
      li.append(make('span', { className: 'num', textContent: String(i + 1).padStart(2, '0') }), make('h3', { textContent: m.title }), make('p', { textContent: m.text }));
      mgrid.append(li);
    });
    modes.append(mgrid);

    const how = section('lp-how', 'Controls', 'How to play', 'Pick it up in a minute. The full guide covers vehicles, fighting, places and every mode.');
    const cols = make('div', { className: 'cards two' });
    const keyCard = (title: string, ic: IconName, rows: [string, string][], kbd: boolean): HTMLElement => {
      const c = make('div', { className: 'card' });
      const h = make('h3');
      h.append(icon(ic), make('span', { textContent: title }));
      const dl = make('dl', { className: 'keys' });
      for (const [k, what] of rows) {
        const dt = make('dt');
        if (kbd) for (const part of k.split(' / ')) dt.append(make('kbd', { textContent: part }));
        else dt.textContent = k;
        dl.append(dt, make('dd', { textContent: what }));
      }
      c.append(h, dl);
      return c;
    };
    cols.append(keyCard('Laptop', 'keyboard', LAPTOP_KEYS, true), keyCard('Phone', 'phone', PHONE_TIPS, false));
    const fullGuide = make('button', { type: 'button', className: 'outline' });
    fullGuide.append(icon('book'), make('span', { textContent: 'Open the full guide' }));
    fullGuide.addEventListener('click', openGuide);
    how.append(cols, fullGuide);

    const foot = make('footer', { className: 'lfoot' });
    const fb = make('div', { className: 'fbrand' });
    fb.append(make('b', { textContent: 'Kurnool Chaos' }), make('span', { textContent: 'A game for friends, made in Kurnool.' }));
    const credit = make('p', {
      className: 'fcredit',
      textContent: 'Map data © OpenStreetMap contributors. Buildings from Overture Maps Foundation and Google Open Buildings; land cover from Dynamic World; terrain from Copernicus DEM.',
    });
    const back = make('button', { type: 'button', className: 'navlink', textContent: 'Back to top' });
    back.addEventListener('click', () => box.scrollTo({ top: 0, behavior: 'smooth' }));
    foot.append(fb, credit, back);

    const main = make('main', { className: 'lmain' });
    main.append(hero, feat, modes, how);
    box.replaceChildren(top, main, foot);
    // Phones pop the keyboard over the game; only autofocus where there is a real keyboard.
    if (!window.matchMedia?.('(pointer: coarse)').matches && !nick.value) nick.focus({ preventScroll: true });
  });
}
