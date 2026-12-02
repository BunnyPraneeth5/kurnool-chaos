// Who runs what in the shared world (task S.2, ARCHITECTURE: Shared world). Pure: no
// Three.js, no network, so it is tested on its own.
//
// Each phone runs the traffic and people around its player (its bubble) and sends them
// on its state message; friends draw copies. Every vehicle or person has one owner: the
// nearest player. Ownership only moves when someone else is clearly nearer (a margin, so
// a car between two players does not flip back and forth), when the owner leaves, or
// when two phones find they both run the same thing (the earlier joiner keeps it). Cops
// always belong to the player they chase. Ids stay the same across hand-overs.

/** A player as this phone sees them: where they are and when they joined the room. */
export interface Member {
  id: string;
  joinedAt: number;
  x: number;
  z: number;
}

/** Someone else must be this much nearer than the owner before a thing changes hands. */
export const HANDOVER_MARGIN_M = 40;
/** Vehicles: a phone keeps this many around its player (spawned 120 to 300 m away). */
export const VEHICLE_BUBBLE_M = 300;
/** Vehicles farther than this from every player are removed. */
export const VEHICLE_DESPAWN_M = 360;
/** People: spawned up to 150 m away, removed past 190 m from every player. */
export const PEOPLE_BUBBLE_M = 150;
export const PEOPLE_DESPAWN_M = 190;
/** A phone sends its world only while a friend is this close (everyone else is in the fog). */
export const SEND_RANGE_M = 450;
/** Players closer than this share one bubble (their traffic counts together). */
export const MERGE_M = 600;

/** True if `a` joined before `b` (ties broken by id, so every phone agrees). */
export function earlier(a: Pick<Member, 'id' | 'joinedAt'>, b: Pick<Member, 'id' | 'joinedAt'>): boolean {
  return a.joinedAt < b.joinedAt || (a.joinedAt === b.joinedAt && a.id < b.id);
}

/** The player nearest (x, z); at equal distance the earlier joiner. Null with nobody. */
export function nearest(members: readonly Member[], x: number, z: number): Member | null {
  let best: Member | null = null;
  let bd = Infinity;
  for (const m of members) {
    const d = Math.hypot(m.x - x, m.z - z);
    if (d < bd - 1e-6 || (Math.abs(d - bd) <= 1e-6 && best && earlier(m, best))) {
      best = m;
      bd = d;
    }
  }
  return best;
}

/**
 * Who should run a thing at (x, z) that `current` runs now (null: nobody, its owner left).
 * The owner keeps it until another player is more than the margin nearer.
 */
export function ownerFor(members: readonly Member[], x: number, z: number, current: string | null): string | null {
  const best = nearest(members, x, z);
  if (!best) return null;
  const cur = current === null ? undefined : members.find((m) => m.id === current);
  if (!cur || cur.id === best.id) return best.id;
  const dCur = Math.hypot(cur.x - x, cur.z - z);
  const dBest = Math.hypot(best.x - x, best.z - z);
  return dBest < dCur - HANDOVER_MARGIN_M ? best.id : cur.id;
}

/** Two phones both run the same thing: which one keeps it (the earlier joiner). */
export function keeper(a: Pick<Member, 'id' | 'joinedAt'>, b: Pick<Member, 'id' | 'joinedAt'>): string {
  return earlier(a, b) ? a.id : b.id;
}

/** Cops chase one player and run on that player's phone, whoever is nearer. */
export function copOwner(chasedId: string): string {
  return chasedId;
}

/** True if (x, z) is farther than r from every player: the owner may remove it. */
export function farFromAll(members: readonly Member[], x: number, z: number, r: number): boolean {
  return members.every((m) => Math.hypot(m.x - x, m.z - z) > r);
}

/** Does any friend (not `me`) stand within the send range of me? Otherwise send no world. */
export function anyFriendNear(members: readonly Member[], me: string, range = SEND_RANGE_M): boolean {
  const self = members.find((m) => m.id === me);
  if (!self) return false;
  return members.some((m) => m.id !== me && Math.hypot(m.x - self.x, m.z - self.z) <= range);
}

/** Players whose bubbles have merged (closer than MERGE_M, chained), each group sorted by join order. */
export function bubbles(members: readonly Member[], mergeM = MERGE_M): Member[][] {
  const parent = members.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      if (Math.hypot(members[i].x - members[j].x, members[i].z - members[j].z) < mergeM) parent[find(i)] = find(j);
    }
  }
  const groups = new Map<number, Member[]>();
  members.forEach((m, i) => {
    const r = find(i);
    const g = groups.get(r);
    if (g) g.push(m);
    else groups.set(r, [m]);
  });
  return [...groups.values()].map((g) => g.sort((a, b) => (earlier(a, b) ? -1 : 1)));
}

/**
 * How many more a phone may spawn: it wants `count` around its player, and what is
 * already there (its own and friends' copies within its bubble) counts. When two bubbles
 * meet nobody spawns until the merged crowd drops under one bubble's worth; nothing is
 * removed early, the extra drive or walk away.
 */
export function spawnRoom(count: number, nearHere: number): number {
  return Math.max(0, count - nearHere);
}

/**
 * Network ids for things this phone creates. Unique per room: the slot (0..5) is in the
 * high bits and the counter starts at a random point, so a player who takes over a freed
 * slot does not reuse the ids still out there. An id never changes, whoever runs it.
 */
export class IdSource {
  private n: number;
  constructor(
    private readonly slot: number,
    rand: () => number = Math.random,
  ) {
    this.n = Math.floor(rand() * 0xfffff);
  }

  next(): number {
    this.n = (this.n + 1) & 0xfffff;
    return this.slot * 0x100000 + this.n;
  }
}

/** What this phone does with something it runs, checked a few times a second. */
export type OwnedStep = { k: 'keep' } | { k: 'remove' } | { k: 'hand'; to: string };

/**
 * Something we run: remove it once it is out of every bubble, offer it to a clearly
 * nearer player (we keep running it until their message shows they took it), else keep.
 */
export function planOwned(members: readonly Member[], me: string, x: number, z: number, despawnM: number): OwnedStep {
  if (farFromAll(members, x, z, despawnM)) return { k: 'remove' };
  const o = ownerFor(members, x, z, me);
  return o && o !== me ? { k: 'hand', to: o } : { k: 'keep' };
}

/**
 * A friend's copy we draw. Adopt it (start running it here) when it was offered to us,
 * or when its owner is gone and we are now the nearest player. Two phones that adopt the
 * same orphan sort it out with `keeper` when their messages cross.
 */
export function shouldAdopt(members: readonly Member[], me: string, x: number, z: number, from: string, offeredTo: string | null): boolean {
  if (offeredTo === me) return true;
  if (members.some((m) => m.id === from)) return false;
  return ownerFor(members, x, z, null) === me;
}
