// SeemaFonu (task F.4): the in-game phone that replaced the pause menu (H.2, U.5). The Phone
// button, Esc or P opens it; it never pauses the game, and you can walk or drive on while you
// look at it. Phase L (Bunny, 2026-12-08): the same slim phone, held upright at the right, on
// mobiles and laptops, the same shape on every page (Bunny, 2026-12-29). The home screen has at most
// nine apps; the rest open from inside another app (SUB_PAGES). Names are everyday Telugu in
// English letters with the English under them. All text is set with textContent.

import { ICONS, type IconName } from './icons';

export interface MenuPage {
  id: string;
  title: string;
  /** Build the page each time it is shown (stats change, the room list changes). */
  render(): HTMLElement | HTMLElement[];
  /** A dot on the app icon (news waiting, such as the garage after a knock-out). */
  badge?(): boolean;
  /** Fills the whole app with its own look and its own Back and Close (the shop). */
  full?: boolean;
}

/** An app that does something instead of showing a page (the city map, chat). */
export interface PhoneAction {
  id: string;
  title: string;
  icon: IconName;
  run(): void;
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export function btn(text: string, cls = '', onClick?: () => void): HTMLButtonElement {
  const b = h('button', cls, text);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

/**
 * Each app's icon, colour and names: everyday spoken Telugu in English letters (`te`) and the
 * English (Bunny, 2026-12-08). Without `te` the English name stands alone.
 */
export const APP_INFO: Record<string, { icon: IconName; te?: string; en: string; tint: string }> = {
  shop: { icon: 'bag', te: 'Chitikelo', en: 'Shop', tint: 'red' },
  chat: { icon: 'chat', te: 'Kaburulu', en: 'Chat', tint: 'green' },
  map: { icon: 'map', te: 'Ekkada', en: 'Map', tint: 'green' },
  scores: { icon: 'trophy', te: 'Evadu top', en: 'Scores', tint: 'yellow' },
  camera: { icon: 'camera', te: 'Dinchu', en: 'Camera', tint: 'ink' },
  garage: { icon: 'garage', te: 'Bandlu', en: 'Garage', tint: 'green' },
  cheats: { icon: 'wand', te: 'Dongaata', en: 'Cheats', tint: 'purple' },
  settings: { icon: 'gear', en: 'Settings', tint: 'cream' },
  room: { icon: 'people', te: 'Mana gang', en: 'Players', tint: 'yellow' },
  games: { icon: 'flag', te: 'Aatalu', en: 'Games', tint: 'yellow' },
  gallery: { icon: 'photos', te: 'Photolu', en: 'Gallery', tint: 'blue' },
  stats: { icon: 'chart', te: 'Naa lekkalu', en: 'My stats', tint: 'yellow' },
  guide: { icon: 'book', te: 'Ela aadali', en: 'How to play', tint: 'cream' },
  about: { icon: 'info', en: 'About', tint: 'cream' },
};
const APP_ORDER = ['shop', 'chat', 'map', 'games', 'scores', 'camera', 'garage', 'cheats', 'settings'];
/** Pages opened from inside another app, not from the home screen. */
const SUB_PAGES: Record<string, string> = { room: 'chat', stats: 'scores', gallery: 'camera', guide: 'settings', about: 'settings' };

/** Things the phone says under the clock, picked at random each time it opens. */
const TAGLINES = ['Em chestunnav ra?', 'Tinnava?', 'Racha cheddama?', 'Ekkadunnav ra?', 'Signal full, pani nil'];

function iconEl(name: IconName): HTMLElement {
  const i = h('span', 'ic');
  i.innerHTML = ICONS[name];
  return i;
}

function clock(): string {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** "Tue 8 Dec" */
function today(): string {
  return new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

export class Menu {
  readonly root = h('div');
  /** A light shade behind the phone on wide screens; a click on it closes the phone. */
  private readonly backdrop = h('div');
  private returnFocus: HTMLElement | null = null;
  private readonly frame = h('div', 'pframe');
  private readonly time = h('b', 'ptime');
  private readonly homeEl = h('div', 'phome');
  private readonly big = h('b', 'pbig');
  private readonly date = h('span', 'pdate');
  private readonly tagline = h('p', 'ptag');
  private readonly widgetsEl = h('div', 'pwidgets');
  private readonly tabs = h('nav', 'tabs papps');
  private readonly main = h('div', 'mmain');
  private readonly title = h('h2', 'mtitle');
  private readonly titleTe = h('span', 'mte');
  private readonly bar = h('div', 'mbar');
  private readonly body = h('div', 'mbody');
  private readonly pages: MenuPage[] = [];
  private readonly actions: PhoneAction[] = [];
  private current = '';
  private clockTimer = 0;
  private widgets: () => HTMLElement[] = () => [];
  private readonly openBtn = btn('Phone', '', () => this.open());
  /** Changes when the phone opens or closes. */
  onToggle: (open: boolean) => void = () => {};

  private leave: { label: string; armed: string; run: () => void } | null = null;

  constructor() {
    this.root.id = 'menu';
    this.root.className = 'home';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'SeemaFonu phone');
    this.backdrop.id = 'menuback';
    this.backdrop.hidden = true;
    this.backdrop.addEventListener('click', () => this.close());
    this.openBtn.id = 'menubtn';
    this.openBtn.innerHTML = `${ICONS.phone}<span>Phone</span>`;
    this.openBtn.setAttribute('aria-label', 'Open the phone');
    this.openBtn.title = 'SeemaFonu (P or Esc)';
    this.openBtn.hidden = true; // shown once the game is running

    // Status bar: time, the camera hole with the brand, signal and battery.
    const status = h('div', 'pstatus');
    const island = h('span', 'pisland');
    const right = h('span', 'pright');
    right.setAttribute('aria-hidden', 'true');
    const bars = h('span', 'pbars');
    bars.append(h('i'), h('i'), h('i'), h('i'));
    const batt = h('span', 'pbatt');
    batt.append(h('i'));
    right.append(bars, batt);
    status.append(this.time, island, right);

    const top = h('div', 'phead');
    top.append(this.big, this.date, this.tagline);
    this.tabs.setAttribute('aria-label', 'Apps');
    this.homeEl.append(top, this.widgetsEl, this.tabs);

    const back = btn('', 'back', () => this.back());
    back.append(iconEl('back'));
    back.setAttribute('aria-label', 'Back');
    const x = btn('', 'x', () => this.close());
    x.append(iconEl('close'));
    x.setAttribute('aria-label', 'Put the phone away (Esc)');
    const titles = h('div', 'mt');
    titles.append(this.title, this.titleTe);
    this.bar.append(back, titles, x);
    this.main.append(this.bar, this.body);

    const nav = h('div', 'pnav');
    const homeBtn = btn('', 'phomebtn', () => (this.root.classList.contains('home') || !this.leave ? this.close() : this.home()));
    homeBtn.setAttribute('aria-label', 'Home screen');
    nav.append(homeBtn);

    this.frame.append(status, this.homeEl, this.main, nav);
    this.root.append(this.frame);
    document.body.append(this.openBtn, this.backdrop, this.root);
    window.addEventListener('keydown', (e) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      if (e.code === 'Escape' || (e.code === 'KeyP' && !e.repeat)) {
        if (document.body.classList.contains('fullmapopen') || document.body.classList.contains('photomode')) return; // they close themselves
        e.preventDefault();
        if (this.isOpen) this.close();
        else this.open();
      } else if (e.code === 'KeyG' && !e.repeat) {
        if (this.isOpen && this.current === 'guide' && !this.root.classList.contains('home')) this.close();
        else this.open('guide');
      }
    });
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  add(page: MenuPage, before?: string): void {
    const i = before ? this.pages.findIndex((p) => p.id === before) : -1;
    if (i >= 0) this.pages.splice(i, 0, page);
    else this.pages.push(page);
    this.redrawHome();
  }

  /** An app that runs something (and puts the phone away) instead of showing a page. */
  addAction(action: PhoneAction): void {
    this.actions.push(action);
    this.redrawHome();
  }

  /** Cards under the clock on the home screen (wallet, the round), built each time it shows. */
  setWidgets(fn: () => HTMLElement[]): void {
    this.widgets = fn;
    this.redrawHome();
  }

  /** The home screen is showing and its data changed (money, round time). */
  redrawHome(): void {
    if (this.isOpen && this.root.classList.contains('home')) this.drawHome();
  }

  /** Only the widgets changed (the round clock ticks): keeps focus on the apps. */
  redrawWidgets(): void {
    if (!this.isOpen || !this.root.classList.contains('home')) return;
    this.widgetsEl.replaceChildren(...this.widgets());
    this.widgetsEl.hidden = !this.widgetsEl.childElementCount;
  }

  /** The game is running: show the Phone button and the Leave/Exit app. */
  start(leave: { label: string; armed: string; run: () => void }): void {
    this.leave = leave;
    this.openBtn.hidden = false;
  }

  /** Open on a page, or (no page given) on the home screen. */
  open(id?: string): void {
    const wasOpen = this.isOpen;
    if (!wasOpen) this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.root.hidden = false;
    this.backdrop.hidden = false;
    document.body.classList.add('menuopen');
    this.root.classList.toggle('playing', !!this.leave);
    this.tick();
    if (!wasOpen) {
      this.tagline.textContent = TAGLINES[Math.floor(Math.random() * TAGLINES.length)];
      this.clockTimer = window.setInterval(() => this.tick(), 10_000);
    }
    if (id) this.show(id);
    else this.home();
    if (!wasOpen) {
      this.onToggle(true);
      this.root.querySelector<HTMLElement>(id ? '.mmain button' : 'button.app')?.focus({ preventScroll: true });
    }
  }

  close(): void {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.backdrop.hidden = true;
    clearInterval(this.clockTimer);
    document.body.classList.remove('menuopen');
    this.onToggle(false);
    if (this.returnFocus?.isConnected) this.returnFocus.focus({ preventScroll: true });
    this.returnFocus = null;
  }

  /** Re-draw the open page (its data changed). */
  refresh(id?: string): void {
    if (this.isOpen && !this.root.classList.contains('home') && (!id || id === this.current)) this.show(this.current);
  }

  /** The page showing now ('' on the home screen or when closed). */
  get page(): string {
    return this.isOpen && !this.root.classList.contains('home') ? this.current : '';
  }

  private tick(): void {
    this.time.textContent = clock();
    this.big.textContent = clock();
    this.date.textContent = today();
  }

  /** Out of a page: to the app it was opened from, else the home screen (start screen: close). */
  back(): void {
    if (!this.leave) return this.close();
    const parent = SUB_PAGES[this.current];
    if (this.pages.some((p) => p.id === parent)) this.show(parent);
    else this.home();
  }

  /** The home screen with all the apps. */
  private home(): void {
    this.root.classList.add('home');
    this.drawHome();
    this.body.replaceChildren();
    this.title.textContent = '';
    this.titleTe.textContent = '';
  }

  show(id: string): void {
    const page = this.pages.find((p) => p.id === id) ?? this.pages[0];
    if (!page) return;
    const was = this.root.classList.contains('home') || this.current !== page.id;
    this.current = page.id;
    this.root.classList.remove('home');
    const info = APP_INFO[page.id];
    this.title.textContent = info?.te ?? page.title;
    this.titleTe.textContent = info?.te ? (page.id === 'room' ? page.title : info.en) : '';
    const out = page.render();
    const list = Array.isArray(out) ? out : [out];
    // The bar already shows the page title: drop a heading that only repeats it.
    const first = list[0];
    if (first instanceof HTMLHeadingElement && first.textContent?.trim() === page.title) list.shift();
    const links = this.leave ? this.pages.filter((p) => SUB_PAGES[p.id] === page.id) : [];
    if (links.length) {
      const nav = h('nav', 'plinks');
      for (const p of links) {
        const i = APP_INFO[p.id];
        const b = btn('', '', () => this.show(p.id));
        b.append(iconEl(i.icon), h('span', '', i.te ? `${i.te} (${i.en})` : i.en));
        nav.append(b);
      }
      list.push(nav);
    }
    if (page.full) this.main.replaceChildren(...list);
    else {
      this.body.replaceChildren(...list);
      if (this.body.parentElement !== this.main) this.main.replaceChildren(this.bar, this.body);
    }
    if (was) {
      this.body.scrollTop = 0;
      // Opening an app: a short zoom in (none with reduced motion, see the CSS).
      this.main.classList.remove('opening');
      void this.main.offsetWidth;
      this.main.classList.add('opening');
    }
  }

  private drawHome(): void {
    type App = { id: string; title: string; run: () => void; badge?: boolean };
    const apps: App[] = [
      ...this.pages.filter((p) => !SUB_PAGES[p.id]).map((p) => ({ id: p.id, title: p.title, run: () => this.show(p.id), badge: p.badge?.() })),
      ...this.actions.map((a) => ({
        id: a.id,
        title: a.title,
        run: () => {
          this.close();
          a.run();
        },
      })),
    ];
    const rank = (id: string): number => {
      const i = APP_ORDER.indexOf(id);
      return i < 0 ? APP_ORDER.length : i;
    };
    apps.sort((a, b) => rank(a.id) - rank(b.id));
    const tiles = apps.map((app) => {
      const info = APP_INFO[app.id] ?? { icon: 'info' as IconName, en: app.title, tint: 'cream' };
      const b = this.appButton(info.te ?? info.en, info.te ? info.en : '', info.icon, info.tint, app.run);
      if (app.badge) b.classList.add('news');
      return b;
    });
    if (this.leave) tiles.push(this.leaveButton(this.leave));
    this.tabs.replaceChildren(...tiles);
    this.widgetsEl.replaceChildren(...this.widgets());
    this.widgetsEl.hidden = !this.widgetsEl.childElementCount;
  }

  private appButton(name: string, en: string, icon: IconName, tint: string, run: () => void): HTMLButtonElement {
    const b = btn('', `app t-${tint}`, run);
    const label = h('span', 'an');
    label.append(h('b', '', name), h('span', 'en', en));
    b.append(iconEl(icon), label);
    b.setAttribute('aria-label', en ? `${name}, ${en}` : name);
    return b;
  }

  private leaveButton(leave: { label: string; armed: string; run: () => void }): HTMLButtonElement {
    const b = this.appButton('Pothunna', leave.label, 'exit', 'red', () => {});
    b.classList.add('leave');
    const text = b.querySelector('.en')!;
    let timer = 0;
    b.addEventListener('click', () => {
      if (b.classList.contains('armed')) {
        clearTimeout(timer);
        leave.run();
        return;
      }
      b.classList.add('armed');
      text.textContent = leave.armed;
      timer = window.setTimeout(() => {
        b.classList.remove('armed');
        text.textContent = leave.label;
      }, 3000);
    });
    return b;
  }
}
