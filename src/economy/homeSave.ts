import { WEAPONS, WEAPON_IDS, type Inventory, type WeaponId } from '../combat/weapons';
import { VEHICLES, VEHICLE_TYPES, type VehicleType } from '../vehicles/params';
import { CARRY_MAX } from './shop';
import { START_MONEY } from './wallet';

// What your home keeps when you close the game (task A.7b): your money, the weapons in the
// cupboard and up to three vehicles. Only when you play alone, and only on this phone.

const KEY = 'kc-home';
export const GARAGE_SPOTS = 3;
/** Longest vehicle that fits in a bay (m): everything but the bus and the lorry. */
export const BAY_LEN = 6.6;

export interface SavedCar {
  type: VehicleType;
  colour: number;
}
export interface Cupboard {
  have: WeaponId[];
  ammo: Partial<Record<WeaponId, number>>;
}
export interface HomeSave {
  money: number;
  cupboard: Cupboard;
  /** one for each bay */
  cars: (SavedCar | null)[];
}

export const emptyHome = (): HomeSave => ({ money: START_MONEY, cupboard: { have: [], ammo: {} }, cars: Array.from({ length: GARAGE_SPOTS }, () => null) });

const whole = (v: unknown, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(max, Math.round(v)) : null);

/** Read what was saved, leaving out anything that makes no sense; null if it is not a save at all. */
export function parseHome(text: string): HomeSave | null {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const s = v as { money?: unknown; cupboard?: { have?: unknown; ammo?: Record<string, unknown> }; cars?: unknown };
  const money = whole(s.money, 1e9);
  if (money === null) return null;
  const out = emptyHome();
  out.money = money;
  const have = s.cupboard?.have;
  if (Array.isArray(have)) for (const id of WEAPON_IDS) if (id !== 'fists' && have.includes(id)) {
    out.cupboard.have.push(id);
    if (WEAPONS[id].ammo !== undefined) out.cupboard.ammo[id] = whole(s.cupboard?.ammo?.[id], CARRY_MAX) ?? 0;
  }
  if (Array.isArray(s.cars)) for (let i = 0; i < GARAGE_SPOTS; i++) {
    const c = s.cars[i] as { type?: VehicleType; colour?: unknown } | null | undefined;
    const colour = whole(c?.colour, 0xffffff);
    if (c?.type && VEHICLE_TYPES.includes(c.type) && fits(c.type) && colour !== null) out.cars[i] = { type: c.type, colour };
  }
  return out;
}

/** What is saved on this phone. `lost`: there was something, but it cannot be read. */
export function readHome(): { home: HomeSave; lost: boolean } {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    return { home: emptyHome(), lost: false }; // saving says so on the first try
  }
  if (text === null) return { home: emptyHome(), lost: false };
  const home = parseHome(text);
  return { home: home ?? emptyHome(), lost: !home };
}

/** False if this browser cannot keep it. */
export function writeHome(home: HomeSave): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(home));
    return true;
  } catch {
    return false;
  }
}

export function fits(type: VehicleType): boolean {
  return VEHICLES[type].len <= BAY_LEN;
}

const inOrder = (a: WeaponId, b: WeaponId): number => WEAPON_IDS.indexOf(a) - WEAPON_IDS.indexOf(b);

/** Move a weapon and its ammo from one place to the other, as much as fits. Returns false if nothing moved. */
function move(from: Cupboard, to: Cupboard, id: WeaponId): boolean {
  if (id === 'fists' || !from.have.includes(id)) return false;
  const n = from.ammo[id], now = to.ammo[id] ?? 0;
  if (n === undefined || !to.have.includes(id)) {
    if (to.have.includes(id)) return false;
    to.have.push(id);
    to.have.sort(inOrder);
    if (n !== undefined) to.ammo[id] = n;
  } else {
    const fit = Math.min(n, CARRY_MAX - now);
    if (fit <= 0) return false;
    to.ammo[id] = now + fit;
    if (fit < n) {
      from.ammo[id] = n - fit; // the rest stays, and so does the weapon
      return true;
    }
  }
  from.have.splice(from.have.indexOf(id), 1);
  delete from.ammo[id];
  return true;
}

/** Put a weapon you carry in the cupboard. */
export function putAway(inv: Inventory, cupboard: Cupboard, id: WeaponId): boolean {
  const ok = move(inv, cupboard, id);
  if (!inv.have.includes(inv.current)) inv.current = 'fists';
  return ok;
}

/** Take a weapon out of the cupboard. */
export function takeOut(inv: Inventory, cupboard: Cupboard, id: WeaponId): boolean {
  return move(cupboard, inv, id);
}

/**
 * A vehicle now stands in bay `i`. The bay's old one, if it is out on the road, moves to a free
 * bay if there is one; else it is no longer kept. Returns that one.
 */
export function parkIn<T>(bays: (T | null)[], i: number, v: T): T | null {
  const was = bays[i];
  if (was === v) return null;
  const before = bays.indexOf(v);
  if (before >= 0) bays[before] = null;
  bays[i] = v;
  if (was === null) return null;
  const free = bays.indexOf(null);
  if (free < 0) return was;
  bays[free] = was;
  return null;
}
