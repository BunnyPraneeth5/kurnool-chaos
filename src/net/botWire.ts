import { WEAPON_IDS, type WeaponId } from '../combat/weapons';

// The bots of a fight mode on the host's state message `s` (ARCHITECTURE: fight modes). Pure:
// whole numbers only, checked on arrival. Positions in decimetres, angles in hundredths of a radian.
//   bt: [round, row, row, ...], row: [n, x, z, y, a, v, hp, out, acts]
//   bh: [[player id, damage, weapon number, bot number], ...], what bots did to friends

export interface BotRow {
  n: number;
  x: number;
  z: number;
  y: number;
  a: number;
  v: number;
  hp: number;
  /** knocked out (`acts` also says down while he only fell over) */
  out: boolean;
  /** src/net/acts.ts */
  acts: number;
}

export interface BotHit {
  to: string;
  d: number;
  w: WeaponId;
  n: number;
}

export interface BotFields {
  round: number;
  rows: BotRow[];
  hits: BotHit[];
}

export const MAX_BOTS = 10;
const MAX_HITS = 10;
/** The most one bot can do to one player between two messages. */
export const BOT_HIT_MAX = 60;

const r = Math.round;
/** Any angle as -pi..pi, so the number stays short. */
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export function packBots(f: BotFields): Record<string, unknown> {
  const out: Record<string, unknown> = {
    bt: [f.round, ...f.rows.map((b) => [b.n, r(b.x * 10), r(b.z * 10), r(b.y * 10), r(wrap(b.a) * 100), r(b.v * 10), r(b.hp), b.out ? 1 : 0, b.acts])],
  };
  if (f.hits.length) out.bh = f.hits.slice(0, MAX_HITS).map((h) => [h.to, r(h.d), WEAPON_IDS.indexOf(h.w), h.n]);
  return out;
}

const int = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** Bot fields of a message, checked; null if there are none. A bad row or hit is left out. */
export function parseBots(o: Record<string, unknown>): BotFields | null {
  if (!Array.isArray(o.bt) || !int(o.bt[0], 0, 1e9)) return null;
  const rows: BotRow[] = [], seen = new Set<number>();
  for (const b of o.bt.slice(1, 1 + MAX_BOTS)) {
    if (!Array.isArray(b) || b.length !== 9) continue;
    const [n, x, z, y, a, v, hp, down, acts] = b as unknown[];
    if (!int(n, 0, MAX_BOTS - 1) || seen.has(n) || !int(x, -1e6, 1e6) || !int(z, -1e6, 1e6) || !int(y, -1e4, 1e4) || !int(a, -400, 400) || !int(v, 0, 300) || !int(hp, 0, 100) || !int(down, 0, 1) || !int(acts, 0, 0xffff)) continue;
    seen.add(n);
    rows.push({ n, x: x / 10, z: z / 10, y: y / 10, a: a / 100, v: v / 10, hp, out: down === 1, acts });
  }
  const hits: BotHit[] = [];
  if (Array.isArray(o.bh)) for (const h of o.bh.slice(0, MAX_HITS)) {
    if (!Array.isArray(h) || typeof h[0] !== 'string' || h[0].length > 32 || !int(h[1], 0, BOT_HIT_MAX) || !int(h[2], 0, WEAPON_IDS.length - 1) || !int(h[3], 0, MAX_BOTS - 1)) continue;
    hits.push({ to: h[0], d: h[1], w: WEAPON_IDS[h[2]], n: h[3] });
  }
  return { round: o.bt[0], rows, hits };
}
