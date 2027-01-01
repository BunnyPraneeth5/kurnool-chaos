import { VEHICLE_TYPES, type VehicleType } from '../vehicles/params';

// Vehicles standing around that somebody used (ARCHITECTURE: Left vehicles), on the state
// message `s`. Pure: the format, its check, and which of two reports about one vehicle counts.
//   lv: [[id, ver, flags, type, colour, x, z, y, a, hp, dents], ...]
// id: 's12' = parked vehicle 12 of every screen, 'player.3' = the third one that player took.

export const MAX_LEFT = 24;

export interface LeftVehicle {
  id: string;
  /** goes up each time another phone takes charge of it; the highest counts */
  ver: number;
  /** someone drives it: it is drawn with them, not here */
  driven: boolean;
  /** bought: only the player whose id it starts with may take it */
  own: boolean;
  /** the black team's SUV */
  black: boolean;
  /** it is no more (tidied away, a round's vehicle, taken by the police) */
  gone: boolean;
  type: VehicleType;
  colour: number;
  x: number;
  z: number;
  y: number;
  a: number;
  /** 0..100, -1 blown up */
  hp: number;
  dents: number;
}

export const sharedId = (index: number): string => `s${index}`;
/** The number of a parked vehicle, or -1 for one that somebody took or bought. */
export const sharedIndex = (id: string): number => (/^s\d{1,3}$/.test(id) ? Number(id.slice(1)) : -1);
/** The player who brought this vehicle into the room ('' for a parked one). */
export const originOf = (id: string): string => id.split('.')[1] === undefined ? '' : id.split('.')[0];

const r = (n: number, f: number): number => Math.round(n * f) / f;

export function packLeft(l: LeftVehicle): unknown[] {
  const flags = (l.driven ? 1 : 0) | (l.own ? 2 : 0) | (l.black ? 4 : 0) | (l.gone ? 8 : 0);
  // While it is driven (or gone) the place says nothing, so it does not count as a change.
  const still = !l.driven && !l.gone;
  return [
    l.id, l.ver, flags, VEHICLE_TYPES.indexOf(l.type), l.colour,
    still ? r(l.x, 10) : 0, still ? r(l.z, 10) : 0, still ? r(l.y, 10) : 0, still ? r(l.a, 100) : 0, still ? Math.round(l.hp) : 0, still ? l.dents : 0,
  ];
}

const num = (n: unknown, min: number, max: number): n is number => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const int = (n: unknown, min: number, max: number): n is number => num(n, min, max) && Number.isInteger(n);

/** `lv` of a state message, checked; null if it was not there. Malformed rows are dropped. */
export function parseLeft(raw: unknown): LeftVehicle[] | null {
  if (!Array.isArray(raw)) return null;
  const out: LeftVehicle[] = [];
  for (const e of raw.slice(0, MAX_LEFT)) {
    if (!Array.isArray(e)) continue;
    const [id, ver, flags, type, colour, x, z, y, a, hp, dents] = e as unknown[];
    if (typeof id !== 'string' || !(sharedIndex(id) >= 0 || /^[\w-]{1,32}\.\d{1,6}$/.test(id))) continue;
    if (!int(ver, 1, 1e9) || !int(flags, 0, 15) || !int(type, 0, VEHICLE_TYPES.length - 1) || !int(colour, 0, 0xffffff)) continue;
    if (!num(x, -1e5, 1e5) || !num(z, -1e5, 1e5) || !num(y, -1e3, 1e3) || !num(a, -1e3, 1e3) || !num(hp, -1, 100) || !int(dents, 0, 15)) continue;
    const black = !!(flags & 4);
    if (black && VEHICLE_TYPES[type] !== 'suv') continue;
    out.push({ id, ver, driven: !!(flags & 1), own: !!(flags & 2), black, gone: !!(flags & 8), type: VEHICLE_TYPES[type], colour, x, z, y, a, hp, dents });
  }
  return out;
}

export interface Claim {
  ver: number;
  driven: boolean;
  /** the phone in charge of it ('' = nobody yet) */
  by: string;
}

/** Does report `a` count over `b`? Two claims at once: whoever sits in it, then the smaller id. Same on every phone. */
export function beats(a: Claim, b: Claim): boolean {
  if (a.ver !== b.ver) return a.ver > b.ver;
  if (a.by === b.by) return true; // news from the same phone
  if (a.driven !== b.driven) return a.driven;
  return a.by < b.by;
}
