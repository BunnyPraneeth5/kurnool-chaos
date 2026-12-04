import type { SteerMode } from './settings';

// Touch button layout (tasks M.2, M.4, M.6 and M.9): where each control sits and which ones
// show. Pure data and functions (tests/controls.test.ts); src/ui/touch.ts draws them.

/** Every on-screen control. Most are actions; 'stick' is the joystick. */
export const CONTROL_IDS = ['stick', 'left', 'right', 'gas', 'brake', 'hand', 'attack', 'jump', 'crouch', 'weapon', 'emote', 'act', 'horn', 'boost', 'unstuck', 'map'] as const;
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
  jump: 'rightBottom',
  crouch: 'rightBottom',
  weapon: 'rightBottom',
  emote: 'rightBottom',
  act: 'rightBottom',
  horn: 'rightBottom',
  boost: 'rightBottom',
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

export type Orientation = 'portrait' | 'landscape';
/** Joystick steering, or pedal buttons (arrows and tilt). */
export type Group = 'stick' | 'pedals';
/** On foot has one layout per orientation; driving one per orientation and steering group. */
export type LayoutKey = `${Orientation}-foot` | `${Orientation}-${Group}`;

export function groupOf(mode: SteerMode): Group {
  return mode === 'stick' ? 'stick' : 'pedals';
}

/** The layout for a screen orientation, steering choice and what you are doing. */
export function layoutKey(o: Orientation, steer: SteerMode, mode: 'foot' | 'drive'): LayoutKey {
  return mode === 'foot' ? `${o}-foot` : `${o}-${groupOf(steer)}`;
}

const s = (x: number, y: number, d: number): Slot => ({ x, y, d });

// Defaults. Portrait is laid out for a 375 px wide phone, landscape for a 390 px high one.
// Right-hand buttons sit in an arc round the corner the thumb rests on; Unstuck and Map sit
// under the minimap and the room pill. Controls a layout never shows keep a harmless spot.
const PORTRAIT_TOP = { unstuck: s(30, 212, 46), map: s(84, 212, 46) };
const LANDSCAPE_TOP = { unstuck: s(30, 140, 44), map: s(82, 140, 44) };
const UNUSED = s(60, 400, 50);

// U.4 (Bunny, 2026-12-04): the main action sits where the right thumb rests (Attack on foot,
// Drift or Gas driving); the next most used ones ring round it; rarely used ones (Emote,
// weapon swap, Get out) are smaller and further out.
const DEFAULTS: Record<LayoutKey, Layout> = {
  'portrait-foot': {
    stick: s(84, 96, 136), left: UNUSED, right: UNUSED, gas: UNUSED, brake: UNUSED, horn: UNUSED, boost: UNUSED,
    attack: s(72, 92, 92), jump: s(180, 100, 66), hand: s(152, 176, 60), act: s(76, 206, 66),
    crouch: s(224, 198, 52), weapon: s(164, 254, 52), emote: s(86, 284, 44),
    ...PORTRAIT_TOP,
  },
  'portrait-stick': {
    stick: s(84, 96, 136), left: UNUSED, right: UNUSED, gas: UNUSED, brake: UNUSED, jump: UNUSED, crouch: UNUSED, weapon: UNUSED, emote: UNUSED,
    hand: s(72, 92, 90), boost: s(180, 100, 64), horn: s(152, 176, 56), attack: s(76, 206, 62), act: s(64, 292, 54),
    ...PORTRAIT_TOP,
  },
  'portrait-pedals': {
    stick: UNUSED, left: s(46, 74, 72), right: s(124, 74, 72), jump: UNUSED, crouch: UNUSED, weapon: UNUSED, emote: UNUSED,
    gas: s(72, 92, 92), brake: s(178, 98, 66), hand: s(152, 176, 58), horn: s(76, 206, 54),
    act: s(150, 300, 52), boost: s(60, 288, 54), attack: s(240, 180, 54),
    ...PORTRAIT_TOP,
  },
  'landscape-foot': {
    stick: s(100, 100, 140), left: UNUSED, right: UNUSED, gas: UNUSED, brake: UNUSED, horn: UNUSED, boost: UNUSED,
    attack: s(84, 88, 96), jump: s(196, 72, 70), hand: s(184, 166, 60), act: s(72, 182, 58),
    crouch: s(292, 64, 56), weapon: s(278, 150, 52), emote: s(374, 62, 46),
    ...LANDSCAPE_TOP,
  },
  'landscape-stick': {
    stick: s(100, 100, 140), left: UNUSED, right: UNUSED, gas: UNUSED, brake: UNUSED, jump: UNUSED, crouch: UNUSED, weapon: UNUSED, emote: UNUSED,
    hand: s(84, 86, 92), boost: s(194, 70, 66), horn: s(184, 162, 58), attack: s(286, 84, 62), act: s(72, 182, 56),
    ...LANDSCAPE_TOP,
  },
  'landscape-pedals': {
    stick: UNUSED, left: s(66, 76, 88), right: s(170, 76, 88), jump: UNUSED, crouch: UNUSED, weapon: UNUSED, emote: UNUSED,
    gas: s(84, 86, 92), brake: s(194, 70, 72), hand: s(186, 162, 60), act: s(72, 182, 56),
    horn: s(288, 62, 54), boost: s(284, 140, 54), attack: s(372, 88, 58),
    ...LANDSCAPE_TOP,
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
  /** holding a gun (driving and riding: a Shoot button, task M.9) */
  gun?: boolean;
  /** knocked down (health ran out): nothing to press until you get up */
  down?: boolean;
}

/** The controls shown right now. Buttons that cannot be used are hidden, not greyed. */
export function visibleControls(st: ControlState): Set<ControlId> {
  const on = new Set<ControlId>();
  const { mode } = st;
  on.add('map');
  if (mode === 'map' || st.down) return on;
  if (mode === 'ride') {
    on.add('act');
    if (st.gun) on.add('attack');
    return on;
  }
  on.add('unstuck');
  on.add('hand');
  if (mode === 'foot') {
    for (const id of ['stick', 'attack', 'jump', 'crouch', 'weapon', 'emote'] as const) on.add(id);
    if (st.near) on.add('act');
    return on;
  }
  // Driving.
  on.add('act');
  on.add('horn');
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
  return visibleControls({ mode, near: true, boosts: 1, steer, gun: true });
}
