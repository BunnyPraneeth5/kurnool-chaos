// The menu screen (TASKS H.2): a Menu button (and Esc) opens it over the game. Pages are
// added by whoever owns them (guide, settings, room, stats, about); Resume and Leave/Exit
// are always there. All text is set with textContent.

import { ICONS, type IconName } from './icons';

export interface MenuPage {
  id: string;
  title: string;
  /** Build the page each time it is shown (stats change, the room list changes). */
  render(): HTMLElement | HTMLElement[];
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

/** Tile icon and one line for each page (U.5); unknown pages get the info icon. */
const PAGE_INFO: Record<string, { icon: IconName; text: string }> = {
  guide: { icon: 'book', text: 'How to play, controls, places' },
  settings: { icon: 'gear', text: 'Controls, steering, sound, quality' },
  room: { icon: 'people', text: 'Players and the invite link' },
  stats: { icon: 'chart', text: 'Your chaos and best times' },
  about: { icon: 'info', text: 'Credits and the map data' },
};

function iconEl(name: IconName): HTMLElement {
  const i = h('span', 'ic');
  i.innerHTML = ICONS[name];
  return i;
}

/** Phones show the tiles first and a page on its own; wide screens show both side by side. */
const narrow = (): boolean => window.matchMedia?.('(max-width: 819px)').matches ?? false;

export class Menu {
  readonly root = h('div');
  /** Dims the game behind the centred window on wide screens; a click on it closes the menu. */
  private readonly backdrop = h('div');
  private returnFocus: HTMLElement | null = null;
  private readonly side = h('div', 'mside');
  private readonly tabs = h('nav', 'tabs');
  private readonly main = h('div', 'mmain');
  private readonly title = h('h2', 'mtitle');
  private readonly body = h('div', 'mbody');
  private readonly leaveSlot = h('div', 'mleave');
  private readonly pages: MenuPage[] = [];
  private current = '';
  private readonly openBtn = btn('Menu', '', () => this.open());
  /** Changes when the menu opens or closes. */
  onToggle: (open: boolean) => void = () => {};

  private leave: { label: string; armed: string; run: () => void } | null = null;

  constructor() {
    this.root.id = 'menu';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', 'Menu');
    this.root.setAttribute('aria-modal', 'true');
    this.backdrop.id = 'menuback';
    this.backdrop.hidden = true;
    this.backdrop.addEventListener('click', () => this.close());
    this.openBtn.id = 'menubtn';
    this.openBtn.innerHTML = `${ICONS.menu}<span>Menu</span>`;
    this.openBtn.setAttribute('aria-label', 'Menu');
    this.openBtn.title = 'Menu (Esc)';
    this.openBtn.hidden = true; // shown once the game is running

    const brand = h('div', 'mbrand');
    brand.append(h('b', '', 'Kurnool Chaos'), h('span', '', 'Paused'));
    const resume = btn('', 'resume', () => this.close());
    resume.append(iconEl('play'), h('span', '', 'Resume'));
    this.side.append(brand, resume, this.tabs, this.leaveSlot);

    const bar = h('div', 'mbar');
    const back = btn('', 'back', () => this.home());
    back.append(iconEl('back'));
    back.setAttribute('aria-label', 'Back to the menu');
    const x = btn('', 'x', () => this.close());
    x.append(iconEl('close'));
    x.setAttribute('aria-label', 'Close the menu (Esc)');
    bar.append(back, this.title, x);
    this.main.append(bar, this.body);

    this.root.append(this.side, this.main);
    document.body.append(this.openBtn, this.backdrop, this.root);
    // Keep Tab inside the menu while it is open.
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const items = [...this.root.querySelectorAll<HTMLElement>('button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
        (el) => !(el as HTMLButtonElement).disabled && el.offsetParent !== null,
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
    window.addEventListener('keydown', (e) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        if (this.isOpen) this.close();
        else this.open();
      } else if (e.code === 'KeyG' && !e.repeat) {
        if (this.isOpen && this.current === 'guide') this.close();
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
  }

  /** The game is running: show the Menu button and the Leave/Exit entry. */
  start(leave: { label: string; armed: string; run: () => void }): void {
    this.leave = leave;
    this.openBtn.hidden = false;
  }

  /** Open on a page, or (no page given) on the tiles on phones and the last page on wide screens. */
  open(id?: string): void {
    const wasOpen = this.isOpen;
    if (!wasOpen) this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.root.hidden = false;
    this.backdrop.hidden = false;
    document.body.classList.add('menuopen');
    this.root.classList.toggle('playing', !!this.leave);
    if (id) this.show(id);
    else if (narrow()) this.home();
    else this.show(this.current || this.pages[0]?.id || '');
    if (!wasOpen) {
      this.onToggle(true);
      // Start keyboard users on Resume (or the first tile before the game starts).
      const first = this.root.querySelector<HTMLElement>(this.leave ? 'button.resume' : 'button.tile.on, button.tile');
      first?.focus({ preventScroll: true });
    }
  }

  close(): void {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.backdrop.hidden = true;
    document.body.classList.remove('menuopen');
    this.onToggle(false);
    if (this.returnFocus?.isConnected) this.returnFocus.focus({ preventScroll: true });
    this.returnFocus = null;
  }

  /** Re-draw the open page (its data changed). */
  refresh(id?: string): void {
    if (this.isOpen && !this.root.classList.contains('home') && (!id || id === this.current)) this.show(this.current);
  }

  /** The tiles only (phones). */
  private home(): void {
    this.root.classList.add('home');
    this.drawSide('');
    this.body.replaceChildren();
    this.title.textContent = '';
  }

  show(id: string): void {
    const page = this.pages.find((p) => p.id === id) ?? this.pages[0];
    if (!page) return;
    this.current = page.id;
    this.root.classList.remove('home');
    this.drawSide(page.id);
    this.title.textContent = page.title;
    const out = page.render();
    const list = Array.isArray(out) ? out : [out];
    // The bar already shows the page title: drop a heading that only repeats it.
    const first = list[0];
    if (first instanceof HTMLHeadingElement && first.textContent?.trim() === page.title) list.shift();
    this.body.replaceChildren(...list);
    this.body.scrollTop = 0;
  }

  private drawSide(on: string): void {
    const tiles = this.pages.map((p) => {
      const info = PAGE_INFO[p.id] ?? { icon: 'info' as IconName, text: '' };
      const b = btn('', p.id === on ? 'tile on' : 'tile', () => this.show(p.id));
      const t = h('span', 'tt');
      t.append(h('b', '', p.title));
      if (info.text) t.append(h('span', '', info.text));
      b.append(iconEl(info.icon), t);
      b.setAttribute('aria-pressed', String(p.id === on));
      return b;
    });
    this.tabs.replaceChildren(...tiles);
    this.leaveSlot.replaceChildren(...(this.leave ? [this.leaveButton(this.leave)] : []));
  }

  private leaveButton(leave: { label: string; armed: string; run: () => void }): HTMLButtonElement {
    const b = btn('', 'leave');
    const text = h('span', '', leave.label);
    b.append(iconEl('exit'), text);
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
