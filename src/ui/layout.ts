import type { SteerMode } from './settings';

// Touch button layout (tasks M.2, M.4, M.6 and M.9): where each control sits and which ones
// show. Pure data and functions (tests/controls.test.ts); src/ui/touch.ts draws them.

/** Every on-screen control. Most are actions; 'stick' is the joystick. */
export const CONTROL_IDS = ['stick', 'left', 'right', 'gas', 'brake', 'hand', 'attack', 'aim', 'jump', 'crouch', 'weapon', 'emote', 'act', 'horn', 'boost', 'more', 'unstuck', 'map'] as const;
export type ControlId = (typeof CONTROL_IDS)[number];

/** Which screen corner a control is measured from. */
export type Anchor = 'leftBottom' | 'rightBottom' | 'rightTop';

export const ANCHOR: Record<ControlId, Anchor> = {
  stick: 'leftBottom',
  left: 'leftBottom',
  right: 'leftBottom',
  gas: 'rightBottom',
  brake: 'rightBottom',
  hand: 'rightBottom',
  attack: 'rightBottom',
  aim: 'rightBottom',
  jump: 'rightBottom',
  crouch: 'rightBottom',
  weapon: 'rightBottom',
  emote: 'rightTop',
  act: 'rightBottom',
  horn: 'rightBottom',
  boost: 'rightBottom',
  more: 'rightTop',
  unstuck: 'rightTop',
  map: 'rightTop',
};

/** Centre of a control, in px from its anchor corner (inside the safe area), and its diameter. */
export interface Slot {
  x: number;
  y: number;
  d: number;
}

export type Layout = Record<ControlId, Slot>;

/** Joystick steering, or pedal buttons (arrows and tilt). */
export type Group = 'stick' | 'pedals';
/** One layout on foot and one per steering group (phones play in landscape only, Phase L). */
export type LayoutKey = 'landscape-foot' | `landscape-${Group}`;

export function groupOf(mode: SteerMode): Group {
  return mode === 'stick' ? 'stick' : 'pedals';
}

/** The layout for a steering choice and what you are doing. */
export function layoutKey(steer: SteerMode, mode: 'foot' | 'drive'): LayoutKey {
  return mode === 'foot' ? 'landscape-foot' : `landscape-${groupOf(steer)}`;
}

const s = (x: number, y: number, d: number): Slot => ({ x, y, d });

// Defaults, laid out for a 360 px high phone held sideways. Right-hand buttons sit in an arc
// round the corner the thumb rests on. The small More button beside the minimap unfolds the
// rarely used ones (Emote, Unstuck, Map view). Controls a layout never shows keep a harmless spot.
const TOP = { more: s(146, 30, 42), unstuck: s(194, 30, 42), map: s(242, 30, 42), emote: s(290, 30, 42) };
const UNUSED = s(60, 400, 50);

// U.4 (Bunny, 2026-12-04): the main action sits where the right thumb rests (Attack on foot,
// Drift or Gas driving); the next most used ones ring round it.
const DEFAULTS: Record<LayoutKey, Layout> = {
  'landscape-foot': {
    stick: s(100, 96, 136), left: UNUSED, right: UNUSED, gas: UNUSED, brake: UNUSED, horn: UNUSED, boost: UNUSED,
    attack: s(76, 78, 88), jump: s(176, 60, 62), hand: s(164, 140, 56), act: s(70, 166, 56),
    crouch: s(258, 54, 50), weapon: s(242, 126, 50), aim: s(226, 190, 52),
    ...TOP,
  },
  'landscape-stick': {
    stick: s(100, 96, 136), left: UNUSED, right: UNUSED, gas: UNUSED, brake: UNUSED, jump: UNUSED, crouch: UNUSED, weapon: s(246, 158, 50), aim: UNUSED,
    hand: s(76, 78, 88), boost: s(176, 60, 62), horn: s(164, 140, 54), attack: s(258, 78, 58), act: s(70, 166, 56),
    ...TOP,
  },
  'landscape-pedals': {
    stick: UNUSED, left: s(66, 76, 84), right: s(166, 76, 84), jump: UNUSED, crouch: UNUSED, weapon: s(240, 196, 50), aim: UNUSED,
    gas: s(76, 78, 88), brake: s(176, 60, 66), hand: s(166, 144, 56), act: s(70, 166, 56),
    horn: s(258, 54, 50), boost: s(246, 128, 52), attack: s(334, 78, 54),
    ...TOP,
  },
};

export function defaultLayout(key: LayoutKey): Layout {
  return structuredClone(DEFAULTS[key]);
}

export const MIN_D = 40;
export const MAX_D = 180;

/** Keep a control fully on a w x h screen (sizes clamped too). */
export function clampSlot(slot: Slot, w: number, h: number): Slot {
  const d = Math.max(MIN_D, Math.min(MAX_D, slot.d));
  const r = d / 2;
  return {
    d,
    x: Math.max(r, Math.min(w - r, slot.x)),
    y: Math.max(r, Math.min(h - r, slot.y)),
  };
}

/** A saved layout over the default: unknown or broken entries are ignored. */
export function mergeLayout(key: LayoutKey, saved: unknown): Layout {
  const out = defaultLayout(key);
  if (!saved || typeof saved !== 'object') return out;
  for (const id of CONTROL_IDS) {
    const v = (saved as Record<string, unknown>)[id];
    if (!v || typeof v !== 'object') continue;
    const { x, y, d } = v as Record<string, unknown>;
    // A layout saved before this control was ever shown here holds the spare spot: keep the default.
    if (x === UNUSED.x && y === UNUSED.y) continue;
    if ([x, y, d].every((n) => typeof n === 'number' && Number.isFinite(n))) out[id] = { x: x as number, y: y as number, d: d as number };
  }
  return out;
}

export type PlayMode = 'foot' | 'drive' | 'ride' | 'map';

export interface ControlState {
  mode: PlayMode;
  /** a vehicle (or a friend's) close enough to get in */
  near: boolean;
  /** boosts left in this round */
  boosts: number;
  steer: SteerMode;
  /** holding a gun (driving and riding: a Shoot button, task M.9; on foot: an Aim button) */
  gun?: boolean;
  /** on foot with a gun or something to throw: sliding on the Attack button aims */
  aims?: boolean;
  /** knocked down (health ran out): nothing to press until you get up */
  down?: boolean;
  /** the More button is unfolded: Emote, Unstuck and Map view show */
  more?: boolean;
}

/** The controls shown right now. Buttons that cannot be used are hidden, not greyed. */
export function visibleControls(st: ControlState): Set<ControlId> {
  const on = new Set<ControlId>();
  const { mode } = st;
  if (mode === 'map') return on.add('map'); // Back
  if (st.down) return on;
  if (mode === 'ride') {
    on.add('act');
    if (st.gun) on.add('attack');
    on.add('weapon');
    return on;
  }
  on.add('more');
  if (st.more) {
    on.add('unstuck');
    on.add('map');
    if (mode === 'foot') on.add('emote');
  }
  on.add('hand');
  if (mode === 'foot') {
    for (const id of ['stick', 'attack', 'jump', 'crouch', 'weapon'] as const) on.add(id);
    if (st.gun) on.add('aim');
    if (st.near) on.add('act');
    return on;
  }
  // Driving.
  on.add('act');
  on.add('horn');
  on.add('weapon');
  if (st.gun) on.add('attack');
  if (st.boosts > 0) on.add('boost');
  if (st.steer === 'stick') on.add('stick');
  else {
    on.add('gas');
    on.add('brake');
    if (st.steer === 'arrows') {
      on.add('left');
      on.add('right');
    }
  }
  return on;
}

/** What the layout editor shows for a steering mode, on foot or driving (every button that can appear). */
export function editableControls(steer: SteerMode, mode: 'foot' | 'drive'): Set<ControlId> {
  return visibleControls({ mode, near: true, boosts: 1, steer, gun: true, more: true });
}
