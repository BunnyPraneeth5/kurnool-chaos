import type { IconName } from '../ui/icons';

// Weapons (tasks M.8 to M.10; F.2 floppy-body knock): a slight blood splash on hits (Bunny 2026-12-06). Numbers in one place so the guide
// and the game agree. Damage is against 100 health (people) or 100 vehicle health.

export const WEAPON_IDS = ['fists', 'bat', 'lathi', 'pistol', 'shotgun', 'rifle', 'rocket', 'slipper', 'balloon', 'tomato', 'coconut', 'grease', 'karam', 'cracker', 'grenade'] as const;
export type WeaponId = (typeof WEAPON_IDS)[number];

export interface Weapon {
  id: WeaponId;
  name: string;
  /** symbol for the wheel and the guide */
  symbol: string;
  kind: 'melee' | 'gun' | 'throw';
  /** word on the Attack button and its icon */
  verb: string;
  icon: IconName;
  /** damage to a person per hit (per pellet for the shotgun) */
  damage: number;
  /** damage to a vehicle per hit or pellet */
  carDamage: number;
  /** melee: reach in metres; guns: range; throwables: the farthest throw (aimed with the crosshair, P.1) */
  reach: number;
  /** melee: half the swing's width in radians */
  arc?: number;
  /** seconds between attacks */
  cooldown: number;
  /** F.2: how hard a full hit throws a person (m/s; 0 = does not knock over) */
  knock: number;
  /** shotgun: pellets per shot and their spread (radians) */
  pellets?: number;
  spread?: number;
  /** throwables: blast or splash radius */
  radius?: number;
  /** ammo you get with it (undefined = no ammo needed) */
  ammo?: number;
  /** most ammo you can carry */
  maxAmmo?: number;
  /** everyone has it from the start (M.9 proposal: fists, bat, pistol) */
  start: boolean;
  /** F.6 throwables: what happens where it lands (default: a splash) */
  lands?: 'splash' | 'impact' | 'fuse' | 'grease' | 'karam';
  /** fuse throwables: seconds from landing to the blast */
  fuse?: number;
  /** F.6 rocket launcher: fires a rocket that blows up where it hits (radius = blast) */
  rocket?: boolean;
  /** only from the shop, never in the city's pickup crates (F.6) */
  shopOnly?: boolean;
  /** for the guide */
  about: string;
}

/** Guns and things that blow up: using them on someone is shooting, not a fight. */
export const armed = (w: Weapon): boolean => w.kind === 'gun' || w.lands === 'fuse';

export const WEAPONS: Record<WeaponId, Weapon> = {
  fists: { id: 'fists', name: 'Fists', symbol: '👊', kind: 'melee', verb: 'Punch', icon: 'fist', damage: 12, carDamage: 1, reach: 1.6, arc: 0.9, cooldown: 0.38, knock: 4, start: true, about: 'Punch, punch, kick: every third hit is a kick for more.' },
  bat: { id: 'bat', name: 'Cricket bat', symbol: '🏏', kind: 'melee', verb: 'Swing', icon: 'bat', damage: 30, carDamage: 9, reach: 2.1, arc: 1.0, cooldown: 0.7, knock: 8, start: true, about: 'A big swing that knocks people over.' },
  lathi: { id: 'lathi', name: 'Lathi', symbol: '🦯', kind: 'melee', verb: 'Swing', icon: 'bat', damage: 24, carDamage: 7, reach: 2.6, arc: 0.8, cooldown: 0.55, knock: 7, start: false, about: 'Longer reach than the bat, quicker, a bit less damage. Pick one up around the city.' },
  pistol: { id: 'pistol', name: 'Pistol', symbol: '🔫', kind: 'gun', verb: 'Shoot', icon: 'gun', damage: 18, carDamage: 8, reach: 60, cooldown: 0.32, knock: 3, ammo: 36, maxAmmo: 72, start: true, about: 'Toy-looking pistol with a bright tracer. Aim assist picks the target in front on phones.' },
  shotgun: { id: 'shotgun', name: 'Shotgun', symbol: '💥', kind: 'gun', verb: 'Shoot', icon: 'gun', damage: 9, carDamage: 5, reach: 25, cooldown: 0.9, knock: 3, pellets: 6, spread: 0.18, ammo: 12, maxAmmo: 24, start: false, about: 'Six pellets at short range. Pick one up around the city.' },
  rifle: { id: 'rifle', name: 'Rifle', symbol: '🎯', kind: 'gun', verb: 'Shoot', icon: 'gun', damage: 26, carDamage: 9, reach: 90, cooldown: 0.13, knock: 4, ammo: 60, maxAmmo: 120, start: false, shopOnly: true, about: 'Hold to fire fast, long range. Shop only.' },
  rocket: { id: 'rocket', name: 'Rocket launcher', symbol: '🚀', kind: 'gun', verb: 'Fire', icon: 'gun', damage: 100, carDamage: 120, reach: 80, cooldown: 1.4, knock: 16, radius: 7, ammo: 3, maxAmmo: 6, start: false, rocket: true, shopOnly: true, about: 'A rocket that blows up whatever it hits. Shop only.' },
  slipper: { id: 'slipper', name: 'Slipper', symbol: '🩴', kind: 'throw', verb: 'Throw', icon: 'throwIt', damage: 8, carDamage: 0, reach: 20, cooldown: 0.45, knock: 5, radius: 1.3, ammo: 1, maxAmmo: 2, start: false, lands: 'impact', shopOnly: true, about: 'The classic. Stings and knocks people back. Lost it? The shop gives it back free.' },
  balloon: { id: 'balloon', name: 'Water balloon', symbol: '🎈', kind: 'throw', lands: 'splash', verb: 'Throw', icon: 'throwIt', damage: 0, carDamage: 0, reach: 22, cooldown: 0.6, knock: 0, radius: 2.5, ammo: 5, maxAmmo: 10, start: false, about: 'Splash! No damage; a friend’s screen gets wet for 2 seconds.' },
  tomato: { id: 'tomato', name: 'Tomato', symbol: '🍅', kind: 'throw', verb: 'Throw', icon: 'throwIt', damage: 0, carDamage: 0, reach: 24, cooldown: 0.5, knock: 0, radius: 1.8, ammo: 5, maxAmmo: 10, start: false, about: 'Splat. No damage; makes people look round and friends see red for 2 seconds.' },
  coconut: { id: 'coconut', name: 'Coconut', symbol: '🥥', kind: 'throw', verb: 'Throw', icon: 'throwIt', damage: 28, carDamage: 12, reach: 18, cooldown: 0.7, knock: 10, radius: 1.5, ammo: 5, maxAmmo: 10, start: false, lands: 'impact', shopOnly: true, about: 'Heavy. Knocks people flat and dents cars.' },
  grease: { id: 'grease', name: 'Kandana grease', symbol: '🛢️', kind: 'throw', verb: 'Throw', icon: 'throwIt', damage: 0, carDamage: 0, reach: 20, cooldown: 0.8, knock: 0, radius: 3.2, ammo: 3, maxAmmo: 6, start: false, lands: 'grease', shopOnly: true, about: 'Black cart grease: a slippery puddle for 20 s. Vehicles spin out, people slip.' },
  karam: { id: 'karam', name: 'Karam bomb', symbol: '🌶️', kind: 'throw', verb: 'Throw', icon: 'throwIt', damage: 0, carDamage: 0, reach: 22, cooldown: 0.8, knock: 0, radius: 4, ammo: 3, maxAmmo: 6, start: false, lands: 'karam', shopOnly: true, about: 'A red chilli cloud for 8 s: people cough and run, drivers steer badly, it stings.' },
  cracker: { id: 'cracker', name: 'Firecracker', symbol: '🧨', kind: 'throw', verb: 'Throw', icon: 'throwIt', damage: 35, carDamage: 40, reach: 20, cooldown: 0.9, knock: 12, radius: 4.5, ammo: 3, maxAmmo: 6, start: false, lands: 'fuse', fuse: 0.8, about: 'Small blast after a short fuse: knocks people over and scares traffic.' },
  grenade: { id: 'grenade', name: 'Grenade', symbol: '💣', kind: 'throw', verb: 'Throw', icon: 'throwIt', damage: 70, carDamage: 80, reach: 22, cooldown: 1.0, knock: 15, radius: 6.5, ammo: 3, maxAmmo: 6, start: false, lands: 'fuse', fuse: 2, shopOnly: true, about: 'Two seconds, then a big blast. Cars go up.' },
};

/** Which weapons pickups around the city give (the rest you start with). */
export const PICKUP_WEAPONS: readonly WeaponId[] = WEAPON_IDS.filter((id) => !WEAPONS[id].start && !WEAPONS[id].shopOnly);

export interface Inventory {
  /** weapons you have, in wheel order */
  have: WeaponId[];
  ammo: Partial<Record<WeaponId, number>>;
  current: WeaponId;
}

export function startInventory(): Inventory {
  const have = WEAPON_IDS.filter((id) => WEAPONS[id].start);
  const ammo: Inventory['ammo'] = {};
  for (const id of have) if (WEAPONS[id].ammo !== undefined) ammo[id] = WEAPONS[id].ammo;
  return { have, ammo, current: 'fists' };
}

/** Can the weapon be used now (ammo left)? */
export function usable(inv: Inventory, id: WeaponId): boolean {
  return inv.have.includes(id) && (WEAPONS[id].ammo === undefined || (inv.ammo[id] ?? 0) > 0);
}

/** The next usable weapon after the current one (wraps round; fists always work). */
export function nextWeapon(inv: Inventory): WeaponId {
  const i = inv.have.indexOf(inv.current);
  for (let k = 1; k <= inv.have.length; k++) {
    const id = inv.have[(i + k) % inv.have.length];
    if (usable(inv, id)) return id;
  }
  return 'fists';
}

/** Pick up a weapon or its ammo; returns what you got (null if already full). */
export function pickUp(inv: Inventory, id: WeaponId): string | null {
  const w = WEAPONS[id];
  const had = inv.have.includes(id);
  if (!had) {
    inv.have.push(id);
    inv.have.sort((a, b) => WEAPON_IDS.indexOf(a) - WEAPON_IDS.indexOf(b));
  }
  if (w.ammo === undefined) return had ? null : w.name;
  const now = inv.ammo[id] ?? 0;
  const next = Math.min(w.maxAmmo ?? w.ammo, now + w.ammo);
  inv.ammo[id] = next;
  if (had && next === now) return null;
  return `${w.name} (${next})`;
}

/** F.3: knocked out, you lose the weapon in your hand (fists stay). Returns what is gone. */
export function loseCurrent(inv: Inventory): WeaponId | null {
  const id = inv.current;
  if (id === 'fists') return null;
  inv.have = inv.have.filter((w) => w !== id);
  delete inv.ammo[id];
  inv.current = 'fists';
  return id;
}

/** Refill the ammo of the weapons you have to what they start with (respawn, police station). */
export function refill(inv: Inventory, guns = true): boolean {
  let any = false;
  for (const id of inv.have) {
    const w = WEAPONS[id];
    if (w.ammo === undefined || w.shopOnly || (w.kind === 'gun') !== guns) continue;
    if ((inv.ammo[id] ?? 0) < w.ammo) {
      inv.ammo[id] = w.ammo;
      any = true;
    }
  }
  return any;
}

/** Use one shot; false if there was none. */
export function spend(inv: Inventory, id: WeaponId): boolean {
  if (WEAPONS[id].ammo === undefined) return true;
  const n = inv.ammo[id] ?? 0;
  if (n <= 0) return false;
  inv.ammo[id] = n - 1;
  return true;
}

/** Text for the weapon button: name and ammo. */
export function weaponLabel(inv: Inventory): string {
  const w = WEAPONS[inv.current];
  const n = inv.ammo[inv.current];
  return n === undefined ? w.name.split(' ').pop()! : `${w.name.split(' ').pop()} ${n}`;
}
