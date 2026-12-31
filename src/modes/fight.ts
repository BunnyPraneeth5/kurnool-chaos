import { WEAPONS, WEAPON_IDS, type Inventory, type WeaponId } from '../combat/weapons';
import { AREAS, AREA_IDS, isArea, type AreaId } from '../world/areas';
import { makeRng, shuffle } from '../util/rng';
import type { Claim, GameMode, ModeId, RoundState, Spot } from './types';

// The two fight modes (Bunny, 2026-12-31). Brawl: up to 10 fighters, everyone for themselves, most
// knock-outs in 5 minutes. Team Deathmatch: 4 against 4, first team to 30 or the most after 8
// minutes. Whoever starts one picks the place, the level, the extra weapons and the ammo, the same
// for everyone; bots fill the empty places, so both work alone too. Everyone starts and comes back
// in the picked place and may roam anywhere. Rules only (no Three.js): bots move in
// src/combat/bots.ts, and src/modes/fightPlay.ts ties both to the game. Tested in tests/fight.test.ts.

export const BRAWL_FIGHTERS = 10;
export const TEAM_SIZE = 4;
export const BRAWL_MINS = 5;
export const TDM_MINS = 8;
/** Team Deathmatch is over when a team has this many knock-outs. */
export const TDM_KOS = 30;
/** Seconds on the ground before you are back in the picked place. */
export const COMEBACK_S = { brawl: 3, tdm: 5 } as const;
/** Seconds nobody can hurt you after a comeback (attacking ends it). */
export const FIGHT_SAFE_S = 3;
/** Fighters start and come back this close to the middle of the place. */
export const PLACE_R = 110;
/** A second knock-out report this soon after the last one is not believed (phones' clocks differ a little). */
const REPORT_SLACK_MS = 600;

export const RED = 'RED', BLUE = 'BLUE';
export const TEAMS = [RED, BLUE] as const;
export const TEAM_COLOURS: Record<string, string> = { [RED]: '#e4573d', [BLUE]: '#3d8fd6' };

export const LEVELS = ['normal', 'high', 'brutal'] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_TEXT: Record<Level, { name: string; about: string }> = {
  normal: { name: 'Normal', about: 'They miss a lot and take their time' },
  high: { name: 'High', about: 'Quicker, better aim, they move about' },
  brutal: { name: 'Brutal', about: 'Fast, sharp, they dodge and hunt together' },
};

export const AMMO_IDS = ['few', 'normal', 'lots'] as const;
export type AmmoId = (typeof AMMO_IDS)[number];
/** Ammo in every life, as a multiple of what the weapon comes with. */
export const AMMO: Record<AmmoId, { name: string; times: number }> = {
  few: { name: 'Few', times: 1 },
  normal: { name: 'Normal', times: 2 },
  lots: { name: 'Lots', times: 4 },
};

/** Everyone has these; the rest is the starter's choice. */
export const ALWAYS: readonly WeaponId[] = ['fists', 'bat'];
export const EXTRA_WEAPONS: readonly WeaponId[] = WEAPON_IDS.filter((id) => !ALWAYS.includes(id));
/** Seema Villas stay out: walls and gates all round, nobody would meet. */
export const FIGHT_AREAS: readonly AreaId[] = AREA_IDS.filter((a) => a !== 'villas' && a !== 'city');

export interface FightPick {
  area: AreaId;
  level: Level;
  weapons: WeaponId[];
  ammo: AmmoId;
}

export interface BotInfo {
  name: string;
  /** number of the look in STREET (src/people/cast.ts) */
  look: number;
}

export interface FightData extends FightPick {
  bots: BotInfo[];
  /** times each fighter was knocked out */
  outs: Record<string, number>;
  /** elapsed ms of each fighter's last knock-out */
  outAt: Record<string, number>;
  /** the last knock-out, for the bar (`n` counts them) */
  last: { by: string; who: string; n: number } | null;
}

export const isFight = (id: string): id is 'brawl' | 'tdm' => id === 'brawl' || id === 'tdm';

const BOT = /^bot:(\d)$/;
export const botId = (n: number): string => `bot:${n}`;
/** The number of a bot's id, or -1 for a player. */
export function botNumber(id: string): number {
  const m = BOT.exec(id);
  return m ? Number(m[1]) : -1;
}

/** How many bots join: they fill the places players leave empty. */
export function botsNeeded(mode: 'brawl' | 'tdm', players: number): number {
  return Math.max(0, (mode === 'brawl' ? BRAWL_FIGHTERS : TEAM_SIZE * 2) - players);
}

/** The starter's choices, checked; null if they are not usable. */
export function cleanFight(raw: unknown): FightPick | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (!isArea(o.area) || !FIGHT_AREAS.includes(o.area)) return null;
  if (!(LEVELS as readonly unknown[]).includes(o.level) || !(AMMO_IDS as readonly unknown[]).includes(o.ammo) || !Array.isArray(o.weapons)) return null;
  const asked = o.weapons;
  return { area: o.area, level: o.level as Level, ammo: o.ammo as AmmoId, weapons: EXTRA_WEAPONS.filter((w) => asked.includes(w)) };
}

const DEFAULT_PICK: FightPick = { area: 'oldcity', level: 'normal', weapons: [], ammo: 'normal' };

// --- the state's data, read defensively (it came from the host's phone) ------------------------

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const numbers = (v: unknown): Record<string, number> =>
  v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter((e): e is [string, number] => num(e[1])).slice(0, 16)) : {};
const cache = new WeakMap<object, FightData>();

/** The round's fight data, checked. The same object is only read once. */
export function fightData(s: RoundState): FightData {
  const known = cache.get(s.data);
  if (known) return known;
  const o = s.data;
  const bots: BotInfo[] = [];
  if (Array.isArray(o.bots)) for (const b of o.bots.slice(0, BRAWL_FIGHTERS)) {
    if (!b || typeof b !== 'object') continue;
    const { name, look } = b as Record<string, unknown>;
    bots.push({ name: typeof name === 'string' ? name.slice(0, 16) : 'Someone', look: num(look) ? Math.max(0, Math.floor(look)) : 0 });
  }
  const l = o.last as Record<string, unknown> | null | undefined;
  const last = l && typeof l === 'object' && typeof l.by === 'string' && typeof l.who === 'string' && num(l.n) ? { by: l.by.slice(0, 32), who: l.who.slice(0, 32), n: l.n } : null;
  const d: FightData = { ...(cleanFight(o) ?? DEFAULT_PICK), bots, outs: numbers(o.outs), outAt: numbers(o.outAt), last };
  cache.set(s.data, d);
  return d;
}

/** Everyone in the fight: the players, then the bots. */
export function fighters(s: RoundState): string[] {
  return [...s.players, ...fightData(s).bots.map((_, i) => botId(i))];
}

export function fighterName(s: RoundState, id: string, nickOf: (id: string) => string): string {
  const n = botNumber(id);
  return n < 0 ? nickOf(id) : (fightData(s).bots[n]?.name ?? 'Someone');
}

const inFight = (s: RoundState, id: string): boolean => {
  const n = botNumber(id);
  return n < 0 ? s.players.includes(id) : n < fightData(s).bots.length;
};

/** May `a` hurt `b` in this fight: both in it, and not on the same team. */
export function areEnemies(s: RoundState, a: string, b: string): boolean {
  if (!isFight(s.mode) || a === b || !inFight(s, a) || !inFight(s, b)) return false;
  return s.mode === 'brawl' || s.roles[a] !== s.roles[b];
}

export function teamKos(s: RoundState, team: string): number {
  return fighters(s).reduce((n, id) => n + (s.roles[id] === team ? (s.scores[id] ?? 0) : 0), 0);
}

/** Best first: most knock-outs, then fewest times down. */
export function ranking(s: RoundState): string[] {
  const { outs } = fightData(s);
  return fighters(s).sort((a, b) => (s.scores[b] ?? 0) - (s.scores[a] ?? 0) || (outs[a] ?? 0) - (outs[b] ?? 0));
}

/** The winning team, or '' for a draw. */
export function winningTeam(s: RoundState): string {
  const r = teamKos(s, RED), b = teamKos(s, BLUE);
  return r === b ? '' : r > b ? RED : BLUE;
}

/** What everyone carries: fists, the bat and the picked weapons with the picked ammo. */
export function fightWeapons(p: FightPick): Inventory {
  const have = WEAPON_IDS.filter((id) => ALWAYS.includes(id) || p.weapons.includes(id));
  const ammo: Inventory['ammo'] = {};
  for (const id of have) {
    const n = WEAPONS[id].ammo;
    if (n !== undefined) ammo[id] = n * AMMO[p.ammo].times;
  }
  return { have, ammo, current: 'bat' };
}

// --- who the bots are ---------------------------------------------------------------------------

/** Looks of STREET that are women; the others get men's names. */
const WOMEN = new Set([1, 3, 5, 9]);
const LOOKS = 10;
const HER = ['Lakshmi', 'Swathi', 'Divya', 'Sandhya', 'Salma', 'Padma', 'Bujji', 'Kavya'];
const HIS = ['Ravi', 'Suresh', 'Venky', 'Chinna', 'Naresh', 'Kiran', 'Mahesh', 'Rafi', 'Imran', 'Joseph', 'Anji', 'Praveen', 'Seenu', 'Balu'];
const TAILS = ['', '', '', '07', '_KNL', '99', ' boss', '143'];

/** Bots look like any other players: a made-up nickname and one of the street's characters each. */
export function makeBots(n: number, rand: () => number, taken: readonly string[] = []): BotInfo[] {
  const looks = shuffle(Array.from({ length: LOOKS }, (_, i) => i), rand), his = shuffle(HIS, rand), her = shuffle(HER, rand);
  const used = new Set(taken.map((t) => t.toLowerCase()));
  const out: BotInfo[] = [];
  for (let i = 0; i < n; i++) {
    const look = looks[i % LOOKS], list = WOMEN.has(look) ? her : his;
    let name = list.pop() ?? 'Someone';
    while (used.has(name.toLowerCase()) && list.length) name = list.pop()!;
    out.push({ name: name + TAILS[Math.floor(rand() * TAILS.length)], look });
  }
  return out;
}

// --- starting and coming back -------------------------------------------------------------------

type XZ = { x: number; z: number };

/** Where a fighter starts: spread over the place; in teams each has its own side of it. */
export function startOf(s: RoundState, id: string, spots: readonly Spot[]): Spot {
  const all = fighters(s), at = Math.max(0, all.indexOf(id));
  if (s.mode !== 'tdm') return spots[at % spots.length];
  const sides = [...spots].sort((a, b) => a.x + a.z - b.x - b.z || a.x - b.x);
  const mates = all.filter((o) => s.roles[o] === s.roles[id]), n = Math.max(0, mates.indexOf(id)) % sides.length;
  return s.roles[id] === BLUE ? sides[sides.length - 1 - n] : sides[n];
}

/** Where a fighter comes back: one of the spots furthest from the enemies, with nobody standing on it. */
export function comebackSpot(spots: readonly Spot[], enemies: readonly XZ[], others: readonly XZ[], rand: () => number): Spot {
  const near = (p: XZ, list: readonly XZ[]): number => list.reduce((d, q) => Math.min(d, Math.hypot(p.x - q.x, p.z - q.z)), 1e6);
  const free = spots.filter((p) => near(p, others) > 3);
  const best = (free.length ? free : [...spots]).map((p) => ({ p, d: near(p, enemies) })).sort((a, b) => b.d - a.d);
  return best[Math.floor(rand() * Math.min(3, best.length))].p;
}

// --- the modes ----------------------------------------------------------------------------------

const nth = (n: number): string => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'}`;

/** What the round flow needs to know about the city: the middle of a place and its spots. */
export interface FightCity {
  centre(area: AreaId): XZ;
  spots(area: AreaId): Spot[];
}

export function fightMode(id: 'brawl' | 'tdm', city: FightCity, random: () => number = Math.random): GameMode {
  const tdm = id === 'tdm';
  return {
    id: id as ModeId,
    name: tdm ? 'Team Deathmatch' : 'Brawl',
    blurb: tdm
      ? `${TEAM_SIZE} against ${TEAM_SIZE}. First team to ${TDM_KOS} knock-outs wins. Bots fill the empty places, so you can play alone.`
      : `Up to ${BRAWL_FIGHTERS}, everyone for themselves. Most knock-outs in ${BRAWL_MINS} minutes wins. Bots fill the empty places, so you can play alone.`,
    minPlayers: 1,
    mins: tdm ? TDM_MINS : BRAWL_MINS,
    onFoot: true,

    cleanPick: (raw) => cleanFight(raw) as Record<string, unknown> | null,
    pickText(pick) {
      const p = cleanFight(pick);
      if (!p) return '';
      const extra = p.weapons.length ? `${p.weapons.length + 1} weapons, ${AMMO[p.ammo].name.toLowerCase()} ammo` : 'only fists and bat';
      return `${AREAS[p.area].name} · ${LEVEL_TEXT[p.level].name} · ${extra}`;
    },

    setup(players, _mins, ctx, pick) {
      const rand = makeRng(Math.floor(random() * 2 ** 31));
      const chosen = cleanFight(pick) ?? DEFAULT_PICK;
      const bots = makeBots(botsNeeded(id, players.length), rand, players.map((p) => ctx.nickOf(p)));
      const roles: Record<string, string> = {};
      if (tdm) {
        // Friends are split evenly, bots fill both sides.
        const first = rand() < 0.5 ? 0 : 1;
        [...shuffle(players, rand), ...bots.map((_, i) => botId(i))].forEach((p, i) => (roles[p] = TEAMS[(i + first) % 2]));
      }
      const scores = Object.fromEntries([...players, ...bots.map((_, i) => botId(i))].map((p) => [p, 0]));
      const data: FightData = { ...chosen, bots, outs: {}, outAt: {}, last: null };
      return { roles, scores, data: data as unknown as Record<string, unknown> };
    },

    startSpot: (who, s) => startOf(s, who, city.spots(fightData(s).area)),
    holdMs: () => 0,
    tick() {}, // knock-outs are reported by src/modes/fightPlay.ts when they happen

    /**
     * Host: a knock-out. A player reports their own (`ko`: who did it), so nobody can claim a point
     * for themselves; the bots' (`bot`) come only from the host's own phone, which runs them.
     */
    claim(s, from, c: Claim, ctx) {
      const d = fightData(s);
      const who = c.kind === 'ko' ? from : c.kind === 'bot' && from === ctx.myId && typeof c.who === 'string' && botNumber(c.who) >= 0 ? c.who : '';
      if (!who || !inFight(s, who)) return false;
      const t = s.elapsedMs, before = d.outAt[who];
      if (before !== undefined && t - before < COMEBACK_S[id] * 1000 - REPORT_SLACK_MS) return false;
      const by = typeof c.by === 'string' && areEnemies(s, c.by, who) ? c.by : '';
      if (by) s.scores[by] = (s.scores[by] ?? 0) + 1;
      const next: FightData = { ...d, outs: { ...d.outs, [who]: (d.outs[who] ?? 0) + 1 }, outAt: { ...d.outAt, [who]: Math.round(t) }, last: { by, who, n: (d.last?.n ?? 0) + 1 } };
      s.data = next as unknown as Record<string, unknown>;
      return 'soon';
    },

    done: (s) => tdm && TEAMS.some((t) => teamKos(s, t) >= TDM_KOS),
    finish() {},

    hud(s, me, ctx) {
      const d = fightData(s), name = (x: string): string => (x === me ? 'You' : fighterName(s, x, ctx.nickOf));
      const place = city.centre(d.area), at = ctx.posOf(me);
      const far = !!at && Math.hypot(at.x - place.x, at.z - place.z) > PLACE_R + 40;
      const target = far ? { x: place.x, z: place.z, label: AREAS[d.area].name } : undefined;
      if (tdm) {
        const line = `RED ${teamKos(s, RED)} · BLUE ${teamKos(s, BLUE)} · first to ${TDM_KOS}`;
        return { role: s.players.includes(me) ? `You are ${s.roles[me]}` : undefined, goal: line, target, place };
      }
      const order = ranking(s), rank = order.indexOf(me), top = order[0] === me ? order[1] : order[0];
      const best = top ? `${name(top)} ${s.scores[top] ?? 0}` : '';
      if (rank < 0) return { goal: `Leading: ${best}`, place };
      return { role: `Brawl · ${nth(rank + 1)} of ${order.length}`, goal: `You ${s.scores[me] ?? 0} · ${best}`, target, place };
    },

    isPolice: () => false,
  };
}
