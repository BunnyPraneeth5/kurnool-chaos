// SeemaFonu (task F.4): the in-game phone that replaced the pause menu (H.2, U.5). The Phone
// button, Esc or P opens it; it never pauses the game (the world, cops and friends go on, you
// stand still while you look at it). A home screen of apps: pages (guide, settings, room,
// stats, about) are added by whoever owns them, action apps (map, chat) run something and
// close the phone, and Exit/Leave is the last app. English with Telugu touches. All text is
// set with textContent.

import { ICONS, type IconName } from './icons';

export interface MenuPage {
  id: string;
  title: string;
  /** Build the page each time it is shown (stats change, the room list changes). */
  render(): HTMLElement | HTMLElement[];
  /** A dot on the app icon (news waiting, such as the garage after a knock-out). */
  badge?(): boolean;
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

/** App icon, its Telugu name and colour for each page or action; unknown ones get the info icon. */
const APP_INFO: Record<string, { icon: IconName; te: string; tint: string }> = {
  map: { icon: 'map', te: 'మ్యాప్', tint: 'green' },
  shop: { icon: 'bag', te: 'షాప్', tint: 'red' },
  garage: { icon: 'garage', te: 'గ్యారేజ్', tint: 'green' },
  chat: { icon: 'chat', te: 'మాటలు', tint: 'green' },
  room: { icon: 'people', te: 'గది', tint: 'yellow' },
  stats: { icon: 'chart', te: 'స్కోరు', tint: 'yellow' },
  guide: { icon: 'book', te: 'గైడ్', tint: 'cream' },
  settings: { icon: 'gear', te: 'సెట్టింగ్స్', tint: 'cream' },
  about: { icon: 'info', te: 'గురించి', tint: 'cream' },
};
/** Home screen order; apps not listed come after these. */
const APP_ORDER = ['map', 'chat', 'shop', 'garage', 'room', 'stats', 'guide', 'settings', 'about'];

/** Things the phone says under the clock, picked at random each time it opens. */
const TAGLINES = [
  'Namaskaram! Kandana-proof since forever.',
  'Seema signal: full. Battery: full of karam.',
  'Made in Kurnool. Survives a lorry, mostly.',
  'Bagunnara? The city does not wait for you.',
];

function iconEl(name: IconName): HTMLElement {
  const i = h('span', 'ic');
  i.innerHTML = ICONS[name];
  return i;
}

function clock(): string {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export class Menu {
  readonly root = h('div');
  /** A light shade behind the phone on wide screens; a click on it closes the phone. */
  private readonly backdrop = h('div');
  private returnFocus: HTMLElement | null = null;
  private readonly frame = h('div', 'pframe');
  private readonly time = h('b', 'ptime');
  private readonly homeEl = h('div', 'phome');
  private readonly tagline = h('p', 'ptag');
  private readonly tabs = h('nav', 'tabs papps');
  private readonly main = h('div', 'mmain');
  private readonly title = h('h2', 'mtitle');
  private readonly body = h('div', 'mbody');
  private readonly pages: MenuPage[] = [];
  private readonly actions: PhoneAction[] = [];
  private current = '';
  private clockTimer = 0;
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

    const status = h('div', 'pstatus');
    const brand = h('span', 'pbrand', 'SeemaFonu');
    const bars = h('span', 'pbars');
    bars.setAttribute('aria-hidden', 'true');
    bars.append(h('i'), h('i'), h('i'), h('i'), h('span', '', '4G'));
    status.append(this.time, brand, bars);

    const top = h('div', 'phead');
    top.append(h('b', 'pbig', ''), this.tagline);
    this.homeEl.append(top, this.tabs);

    const bar = h('div', 'mbar');
    const back = btn('', 'back', () => this.home());
    back.append(iconEl('back'));
    back.setAttribute('aria-label', 'Back to the home screen');
    const x = btn('', 'x', () => this.close());
    x.append(iconEl('close'));
    x.setAttribute('aria-label', 'Put the phone away (Esc)');
    bar.append(back, this.title, x);
    this.main.append(bar, this.body);

    const nav = h('div', 'pnav');
    const homeBtn = btn('', 'phomebtn', () => (this.root.classList.contains('home') ? this.close() : this.home()));
    homeBtn.setAttribute('aria-label', 'Home screen');
    nav.append(homeBtn);

    this.frame.append(status, this.homeEl, this.main, nav);
    this.root.append(this.frame);
    document.body.append(this.openBtn, this.backdrop, this.root);
    window.addEventListener('keydown', (e) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      if (e.code === 'Escape' || (e.code === 'KeyP' && !e.repeat)) {
        if (document.body.classList.contains('fullmapopen')) return; // the map closes itself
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
    if (this.isOpen && this.root.classList.contains('home')) this.drawHome();
  }

  /** An app that runs something (and puts the phone away) instead of showing a page. */
  addAction(action: PhoneAction): void {
    this.actions.push(action);
    if (this.isOpen && this.root.classList.contains('home')) this.drawHome();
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
      this.root.querySelector<HTMLElement>(id ? 'button.back' : 'button.app')?.focus({ preventScroll: true });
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

  private tick(): void {
    this.time.textContent = clock();
    const big = this.homeEl.querySelector('.pbig');
    if (big) big.textContent = clock();
  }

  /** The home screen with all the apps. */
  private home(): void {
    this.root.classList.add('home');
    this.drawHome();
    this.body.replaceChildren();
    this.title.textContent = '';
  }

  show(id: string): void {
    const page = this.pages.find((p) => p.id === id) ?? this.pages[0];
    if (!page) return;
    this.current = page.id;
    this.root.classList.remove('home');
    this.title.textContent = page.title;
    const out = page.render();
    const list = Array.isArray(out) ? out : [out];
    // The bar already shows the page title: drop a heading that only repeats it.
    const first = list[0];
    if (first instanceof HTMLHeadingElement && first.textContent?.trim() === page.title) list.shift();
    this.body.replaceChildren(...list);
    this.body.scrollTop = 0;
  }

  private drawHome(): void {
    type App = { id: string; title: string; run: () => void; badge?: boolean };
    const apps: App[] = [
      ...this.pages.map((p) => ({ id: p.id, title: p.title, run: () => this.show(p.id), badge: p.badge?.() })),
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
      const action = this.actions.find((a) => a.id === app.id);
      const info = APP_INFO[app.id] ?? { icon: action?.icon ?? ('info' as IconName), te: '', tint: 'cream' };
      // Room pages are called "Room K7MPQ2": the app is just "Room".
      const name = app.id === 'room' ? 'Room' : app.title;
      const b = this.appButton(name, info.te, info.icon, info.tint, app.run);
      if (app.badge) b.classList.add('news');
      return b;
    });
    if (this.leave) tiles.push(this.leaveButton(this.leave));
    this.tabs.replaceChildren(...tiles);
  }

  private appButton(name: string, te: string, icon: IconName, tint: string, run: () => void): HTMLButtonElement {
    const b = btn('', `app t-${tint}`, run);
    const label = h('span', 'an');
    label.append(h('b', '', name));
    if (te) label.append(h('span', 'te', te));
    b.append(iconEl(icon), label);
    b.setAttribute('aria-label', name);
    return b;
  }

  private leaveButton(leave: { label: string; armed: string; run: () => void }): HTMLButtonElement {
    const b = this.appButton(leave.label, 'బయటకు', 'exit', 'red', () => {});
    b.classList.add('leave');
    const text = b.querySelector('b')!;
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
