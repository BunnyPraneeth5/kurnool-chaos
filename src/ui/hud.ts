// HUD (TASKS 5.4, from the demo): speed readout in vehicles, short toast messages and
// police heat stars that pulse while a bust is building. The minimap is in minimap.ts.
// Classic open-world touches (Bunny 2026-12-05): a weapon box with its ammo beside the health
// and stars, the name of the place you drive into, and the vehicle's name as you get in.

import type { Weapon } from '../combat/weapons';
import { moneyName } from '../economy/wallet';
import { ICONS } from './icons';
import { dock } from './dock';

function el(id: string): HTMLElement {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing from index.html`);
  return e;
}

export class Hud {
  private readonly spd = el('spd');
  private readonly kmh = el('kmh');
  private readonly toastEl = el('toast');
  private readonly heatEl = el('heat');
  private readonly stars = Array.from(this.heatEl.children) as HTMLElement[];
  private lastHeat = -1;
  private readonly chaosEl = el('chaos');
  private readonly chaosNum = this.chaosEl.querySelector('b') as HTMLElement;
  private readonly pop = el('chaospop');
  private lastChaos = -1;
  private readonly moneyEl = el('money');
  private readonly moneyNum = this.moneyEl.querySelector('b') as HTMLElement;
  private readonly moneyName = this.moneyEl.querySelector('span') as HTMLElement;
  private toastT = 0;
  private readonly driveLabel = el('drive-label');
  private lastKmh = -1;
  // Fighting (tasks M.7 to M.12): health bar, hit direction, hit marker, splash.
  private readonly bar = document.createElement('div');
  private readonly barFill = document.createElement('i');
  private readonly barLabel = document.createElement('span');
  private lastBar = '';
  private readonly hitDir = document.createElement('div');
  private hitDirT = 0;
  private readonly mark = document.createElement('div');
  private markT = 0;
  private readonly hitNum = document.createElement('div');
  private hitNumT = 0;
  private hitSum = 0;
  private readonly splashEl = document.createElement('div');
  private splashT = 0;
  // Weapon box and the place / vehicle name popup.
  private readonly wpn = document.createElement('div');
  private readonly wpnIcon = document.createElement('span');
  private readonly wpnAmmo = document.createElement('b');
  private readonly wpnName = document.createElement('span');
  private lastWpn = '';
  private wpnNameT = 0;
  private readonly placeEl = document.createElement('div');
  private placeT = 0;
  private lastVehicle: string | null = null;
  private readonly bossEl = document.createElement('div');
  private readonly bossFill = document.createElement('i');
  private readonly bossName = document.createElement('span');
  private lastBoss = '';
  /** The police case: someone rings them, or they search (with a bar of how far). */
  private readonly lawEl = document.createElement('div');
  private readonly lawText = document.createElement('span');
  private readonly lawFill = document.createElement('i');

  constructor() {
    this.bar.id = 'hpbar';
    this.bar.append(this.barFill, this.barLabel);
    this.bar.setAttribute('role', 'meter');
    this.hitDir.id = 'hitdir';
    this.hitDir.hidden = true;
    this.mark.id = 'hitmark';
    this.mark.hidden = true;
    this.hitNum.id = 'hitnum';
    this.hitNum.hidden = true;
    this.splashEl.id = 'splash';
    this.splashEl.hidden = true;
    this.wpn.id = 'wpn';
    this.wpnIcon.className = 'wi';
    this.wpnAmmo.className = 'wa';
    this.wpnName.className = 'wn';
    this.wpn.append(this.wpnIcon, this.wpnAmmo, this.wpnName);
    this.wpn.setAttribute('role', 'status');
    this.placeEl.id = 'place';
    this.placeEl.hidden = true;
    this.placeEl.setAttribute('aria-live', 'polite');
    this.bossEl.id = 'bossbar';
    this.bossEl.hidden = true;
    this.bossEl.setAttribute('role', 'meter');
    this.bossEl.append(this.bossFill, this.bossName);
    document.body.append(this.bossEl, this.bar, this.hitDir, this.mark, this.hitNum, this.splashEl, this.wpn);
    this.lawEl.id = 'lawline';
    this.lawEl.hidden = true;
    this.lawEl.setAttribute('role', 'status');
    this.lawEl.append(this.lawText, this.lawFill);
    dock().append(this.placeEl, this.lawEl);
  }

  /** The weapon in hand and its ammo (none for fists and sticks). Its name shows for a moment on a change. */
  weapon(w: Weapon, ammo: number | undefined): void {
    const key = `${w.id}:${ammo ?? ''}`;
    if (key === this.lastWpn) return;
    const changed = !this.lastWpn.startsWith(`${w.id}:`);
    this.lastWpn = key;
    if (changed) {
      this.wpnIcon.innerHTML = ICONS[w.icon];
      this.wpnName.textContent = w.name;
      this.wpn.classList.add('named');
      this.wpnNameT = 1.8;
      this.wpn.dataset.kind = w.kind;
    }
    const has = w.ammo !== undefined;
    this.wpnAmmo.textContent = has ? (w.kind === 'throw' ? `×${ammo ?? 0}` : String(ammo ?? 0)) : '';
    this.wpn.classList.toggle('empty', has && (ammo ?? 0) <= 0);
    this.wpn.setAttribute('aria-label', has ? `${w.name}, ${ammo ?? 0} left` : w.name);
  }

  /** "You are entering": a place name in English and Telugu, or a vehicle's name. */
  place(en: string, te?: string, kind: 'place' | 'vehicle' = 'place'): void {
    this.placeEl.replaceChildren();
    const b = document.createElement('b');
    b.textContent = en;
    this.placeEl.append(b);
    if (te) {
      const t = document.createElement('span');
      t.lang = 'te';
      t.textContent = te;
      this.placeEl.append(t);
    }
    this.placeEl.className = kind;
    this.placeEl.hidden = false;
    // restart the fade-in
    void this.placeEl.offsetWidth;
    this.placeEl.classList.add('show');
    this.placeT = kind === 'vehicle' ? 2.2 : 3.5;
  }

  /** Your health on foot, or your vehicle's while driving (null hides that one). `safe`: seconds nobody can hurt you (Infinity: at home). */
  health(hp: number | null, vehicle: number | null, safe = 0): void {
    const v = vehicle ?? hp;
    const key = v === null ? '' : `${vehicle !== null ? 'v' : 'p'}${Math.ceil(v)}:${Math.ceil(safe)}`;
    if (key === this.lastBar) return;
    this.lastBar = key;
    this.bar.hidden = v === null;
    if (v === null) return;
    const n = Math.max(0, Math.ceil(v));
    this.barFill.style.width = `${n}%`;
    this.bar.className = `${vehicle !== null ? 'veh' : ''} ${safe > 0 ? 'safe' : n < 30 ? 'low' : n < 60 ? 'mid' : ''}`;
    this.barLabel.textContent = vehicle !== null ? (n <= 0 ? 'Wrecked' : `Vehicle ${n}`) : safe === Infinity ? 'Safe at home' : safe > 0 ? `Safe ${Math.ceil(safe)} s` : `Health ${n}`;
    this.bar.setAttribute('aria-label', this.barLabel.textContent);
  }

  /** The boss you are fighting (or his SUV): name and health (0 to 1), or null to put the bar away. */
  boss(b: { name: string; hp: number } | null): void {
    this.bossEl.hidden = b === null;
    if (!b) return;
    const pc = Math.ceil(b.hp * 100), now = `${b.name}, health ${pc} of 100`;
    if (now === this.lastBoss) return;
    this.lastBoss = now;
    this.bossFill.style.width = `${pc}%`;
    this.bossEl.setAttribute('aria-label', now);
    this.bossName.textContent = b.name;
  }

  /** Hit: a red arrow towards where it came from (radians, 0 = ahead), or a splash over the screen. */
  hurt(relAngle: number | null, splash: string | null): void {
    if (splash) {
      this.splashEl.className = splash;
      this.splashEl.hidden = false;
      this.splashT = 2;
      return;
    }
    if (relAngle === null) return;
    // Screen: ahead is up; angles grow to the left in the world, so flip for the screen.
    this.hitDir.style.transform = `translate(-50%, -50%) rotate(${(-relAngle * 180) / Math.PI}deg)`;
    this.hitDir.hidden = false;
    this.hitDirT = 0.8;
  }

  /** Our hit landed: a small cross in the middle, and how much it hurt (hits close together add up). */
  hitMark(n = 0): void {
    this.mark.hidden = false;
    this.markT = 0.18;
    if (n <= 0) return;
    this.hitSum = (this.hitNumT > 0.35 ? this.hitSum : 0) + n;
    this.hitNumT = 0.7;
    this.hitNum.textContent = String(Math.round(this.hitSum));
    this.hitNum.hidden = false;
  }

  speed(vehicle: string | null, metresPerSecond: number): void {
    if (vehicle !== this.lastVehicle) {
      if (vehicle) this.place(vehicle, undefined, 'vehicle');
      this.lastVehicle = vehicle;
    }
    this.spd.hidden = !vehicle;
    if (!vehicle) return;
    const label = metresPerSecond < -0.5 ? vehicle + ' · REV' : vehicle;
    if (this.driveLabel.textContent !== label) this.driveLabel.textContent = label;
    const v = Math.round(Math.abs(metresPerSecond) * 3.6);
    if (v !== this.lastKmh) {
      this.lastKmh = v;
      this.kmh.textContent = String(v);
    }
  }

  heat(level: number, bust: number, hide = 0): void {
    if (level !== this.lastHeat) {
      this.lastHeat = level;
      this.stars.forEach((s, i) => s.classList.toggle('on', i < level));
      this.heatEl.setAttribute('aria-label', `Police heat ${level} of ${this.stars.length}`);
      this.heatEl.classList.toggle('hot', level > 0);
    }
    this.heatEl.classList.toggle('bust', bust > 0.15);
    // F.9: out of their sight the stars blink while they cool.
    this.heatEl.classList.toggle('hiding', hide > 0.05 && bust <= 0.15);
  }

  /** One small line about the police with a bar (`part` 0..1 full); null hides it. */
  law(text: string | null, part = 0): void {
    if (this.lawEl.hidden !== (text === null)) this.lawEl.hidden = text === null;
    if (text === null) return;
    if (this.lawText.textContent !== text) this.lawText.textContent = text;
    this.lawFill.style.transform = `scaleX(${part.toFixed(2)})`;
  }

  /** Chaos points counter beside the stars. */
  chaos(total: number): void {
    if (total === this.lastChaos) return;
    this.lastChaos = total;
    this.chaosEl.hidden = total <= 0;
    this.chaosNum.textContent = String(total);
  }

  /** Money (F.5): the two names, Kasu and Dabbu (plural Kasulu, Dabbulu), swap at random as it changes. */
  money(n: number): void {
    this.moneyEl.hidden = false;
    this.moneyNum.textContent = String(n);
    this.moneyName.textContent = moneyName(n);
  }

  /** A short "+15 Near miss 🪙 +8" (points, what for, money) that floats up and fades. */
  chaosPop(delta: number, label: string, money = 0): void {
    const d = document.createElement('div');
    d.className = delta < 0 ? 'bad' : '';
    d.textContent = [delta ? `${delta > 0 ? '+' : ''}${delta}` : '', label, money ? `🪙 +${money}` : ''].filter(Boolean).join(' ');
    this.pop.append(d);
    while (this.pop.children.length > 4) this.pop.firstElementChild?.remove();
    window.setTimeout(() => d.remove(), 1600);
  }

  toast(msg: string, cls?: 'bad'): void {
    this.toastEl.className = cls ?? '';
    this.toastEl.textContent = msg;
    this.toastEl.hidden = false;
    this.toastT = 2.2;
  }

  update(dt: number): void {
    for (const [t, el] of [['hitDirT', this.hitDir], ['markT', this.mark], ['hitNumT', this.hitNum], ['splashT', this.splashEl]] as const) {
      if (this[t] <= 0) continue;
      this[t] -= dt;
      if (this[t] <= 0) el.hidden = true;
    }
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.toastEl.hidden = true;
    }
    if (this.wpnNameT > 0) {
      this.wpnNameT -= dt;
      if (this.wpnNameT <= 0) this.wpn.classList.remove('named');
    }
    if (this.placeT > 0) {
      this.placeT -= dt;
      if (this.placeT <= 0.5) this.placeEl.classList.remove('show');
      if (this.placeT <= 0) this.placeEl.hidden = true;
    }
  }
}
