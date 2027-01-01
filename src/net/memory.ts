import { WEAPONS, WEAPON_IDS, type Inventory, type WeaponId } from '../combat/weapons';

// What a room on Cloudflare remembers for a while (ARCHITECTURE: What the room remembers). Pure:
// the two saves and their check. It is JSON the phones wrote, so nothing in it is trusted.

/** One player's own save: comes back to them after a drop or a reload. */
export interface MySave {
  slot: number;
  x: number;
  y: number;
  z: number;
  h: number;
  money: number;
  hp: number;
  /** police stars */
  stars: number;
  inv: Inventory;
  /** chaos points since joining */
  points: number;
  /** free roam: which round, and [score, kos, deaths, streak, crash, chase] in it */
  round: number;
  stats: [number, number, number, number, number, number];
  /** vehicles this phone looks after (leftWire.ts), the one we sat in among them */
  left: unknown[];
  /** the one we sat in, '' on foot */
  seat: string;
  /** how many vehicles we have named so far */
  made: number;
  /** the Old City boss if our phone ran him (worldWire.ts), and seconds since he was beaten (-1: he is not) */
  gang: Record<string, unknown> | null;
  beaten: number;
}

/** The room's save, written by the host: the game round, the free roam round, the event, broken things. */
export interface RoomSave {
  round: unknown;
  free: unknown;
  event: unknown;
  breaks: [number, number][];
}

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const num = (v: unknown, min: number, max: number, other = min): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : other);

function parseInv(v: unknown): Inventory | null {
  const o = obj(v);
  if (!o || !Array.isArray(o.have)) return null;
  const list = o.have as unknown[], given = obj(o.ammo) ?? {};
  const have = WEAPON_IDS.filter((id) => WEAPONS[id].start || list.includes(id));
  const ammo: Inventory['ammo'] = {};
  for (const id of have) {
    const w = WEAPONS[id];
    if (w.ammo !== undefined) ammo[id] = Math.round(num(given[id], 0, w.maxAmmo ?? w.ammo));
  }
  return { have, ammo, current: have.includes(o.current as WeaponId) ? (o.current as WeaponId) : 'fists' };
}

export function parseMySave(v: unknown): MySave | null {
  const o = obj(v);
  const inv = parseInv(o?.inv);
  if (!o || !inv || ![o.x, o.y, o.z, o.h].every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e5)) return null;
  const s = Array.isArray(o.stats) ? o.stats : [];
  const stat = (i: number): number => Math.round(num(s[i], 0, 1e7));
  return {
    slot: Math.round(num(o.slot, 0, 5)),
    x: o.x as number, y: o.y as number, z: o.z as number, h: o.h as number,
    money: Math.round(num(o.money, 0, 1e7)),
    hp: num(o.hp, 1, 100, 100),
    stars: Math.round(num(o.stars, 0, 5)),
    inv,
    points: Math.round(num(o.points, 0, 1e9)),
    round: Math.round(num(o.round, 0, 1e9)),
    stats: [stat(0), stat(1), stat(2), stat(3), stat(4), stat(5)],
    left: Array.isArray(o.left) ? o.left : [],
    seat: typeof o.seat === 'string' ? o.seat.slice(0, 40) : '',
    made: Math.round(num(o.made, 0, 900_000)),
    gang: obj(o.gang),
    beaten: num(o.beaten, -1, 1e6),
  };
}

export function parseRoomSave(v: unknown): RoomSave | null {
  const o = obj(v);
  if (!o) return null;
  const breaks: [number, number][] = [];
  for (const b of Array.isArray(o.breaks) ? o.breaks.slice(0, 400) : []) {
    if (Array.isArray(b) && Number.isInteger(b[0]) && b[0] >= 0 && typeof b[1] === 'number' && Number.isFinite(b[1])) breaks.push([b[0], b[1]]);
  }
  return { round: o.round, free: o.free, event: o.event, breaks };
}
