// Day and night (Bunny's plan item 9, 2026-12-13): the sky, sun, fog and lights move
// slowly through dawn, day, dusk and night. One full day lasts CYCLE_MS.
//
// The time of day comes from the wall clock, so every phone in a room sees the same
// time without any message (phone clocks agree to within seconds, which is invisible
// in a 10-minute day). Pure module: no Three.js, so it is tested directly.

/** One full day, in milliseconds (Bunny asked for 5 to 10 minutes). */
export const CYCLE_MS = 10 * 60 * 1000;

/** A named moment of the day, for tests, the `?time=` link override and cheats. */
export const MOMENTS = { dawn: 0, day: 0.25, dusk: 0.55, night: 0.75 } as const;
export type Moment = keyof typeof MOMENTS;

/** Where in the day we are, 0..1 (0 = dawn, 0.55 = the old fixed dusk look). */
export function dayPhase(nowMs: number, cycleMs = CYCLE_MS): number {
  return (((nowMs % cycleMs) + cycleMs) % cycleMs) / cycleMs;
}

/** Everything the renderer needs for one moment. Colours are 0xRRGGBB. */
export interface Look {
  /** Sky dome colours from below the horizon to straight up (5 stops). */
  sky: [number, number, number, number, number];
  fog: number;
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  /** Sun by day, moon by night: one directional light. */
  sunColour: number;
  sun: number;
  /** Lit windows, street lamps and stars, 0..1 (0 by day). */
  windows: number;
  lamps: number;
  stars: number;
}

// Keyframes: held looks and the slow blends between them (phase, look).
// At 10 minutes: dawn blend about 50 s, day about 3.7 min, dusk 1 min, night 2.7 min.
const DAWN: Look = {
  sky: [0xe0b39c, 0xe0b39c, 0xd9a0b0, 0x8d8cc4, 0x3a4a86],
  fog: 0xdcb4a2,
  hemiSky: 0xa8b4e8,
  hemiGround: 0xc99a80,
  hemi: 2.2,
  sunColour: 0xffcfa4,
  sun: 1.7,
  windows: 0.35,
  lamps: 0.4,
  stars: 0.15,
};
const DAY: Look = {
  sky: [0xd6e2e4, 0xd6e2e4, 0xb4d4ea, 0x78b4e6, 0x4386d2],
  fog: 0xd3dfe2,
  hemiSky: 0xc0d8ff,
  hemiGround: 0xcfa57a,
  hemi: 2.25,
  sunColour: 0xffeccb,
  sun: 3.4,
  windows: 0,
  lamps: 0,
  stars: 0,
};
/** The game's original fixed dusk look (sky.ts before day and night). */
export const DUSK: Look = {
  sky: [0xf0a584, 0xf0a584, 0xe9748f, 0x6c53a2, 0x1c2050],
  fog: 0xf0a584,
  hemiSky: 0x9a96e0,
  hemiGround: 0xd68f6c,
  hemi: 2.4,
  sunColour: 0xffc49a,
  sun: 2.2,
  windows: 0.85,
  lamps: 0.6,
  stars: 0,
};
// Night stays a readable dark blue, not black: roads and cars must be seen in a race.
const NIGHT: Look = {
  sky: [0x1d2840, 0x1d2840, 0x18223e, 0x101833, 0x070b1e],
  fog: 0x1c263d,
  hemiSky: 0x6478c8,
  hemiGround: 0x403a58,
  hemi: 1.9,
  sunColour: 0xa9bcff,
  sun: 0.8,
  windows: 1.25,
  lamps: 1,
  stars: 1,
};

const KEYS: readonly [number, Look][] = [
  [0, DAWN],
  [0.08, DAY],
  [0.45, DAY],
  [MOMENTS.dusk, DUSK],
  [0.63, NIGHT],
  [0.9, NIGHT],
  [1, DAWN],
];

/** Smooth start and end, so the light never changes speed with a jump. */
function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

export function mixColour(a: number, b: number, t: number): number {
  const ch = (s: number): number => {
    const x = (a >> s) & 255;
    const y = (b >> s) & 255;
    return Math.round(x + (y - x) * t) << s;
  };
  return ch(16) | ch(8) | ch(0);
}

function mix(a: Look, b: Look, t: number): Look {
  const n = (x: number, y: number): number => x + (y - x) * t;
  return {
    sky: a.sky.map((c, i) => mixColour(c, b.sky[i], t)) as Look['sky'],
    fog: mixColour(a.fog, b.fog, t),
    hemiSky: mixColour(a.hemiSky, b.hemiSky, t),
    hemiGround: mixColour(a.hemiGround, b.hemiGround, t),
    hemi: n(a.hemi, b.hemi),
    sunColour: mixColour(a.sunColour, b.sunColour, t),
    sun: n(a.sun, b.sun),
    windows: n(a.windows, b.windows),
    lamps: n(a.lamps, b.lamps),
    stars: n(a.stars, b.stars),
  };
}

/** The look at a phase of the day. */
export function lookAt(phase: number): Look {
  const p = ((phase % 1) + 1) % 1;
  let k = 0;
  while (k < KEYS.length - 2 && p >= KEYS[k + 1][0]) k++;
  const [p0, a] = KEYS[k];
  const [p1, b] = KEYS[k + 1];
  return mix(a, b, ease((p - p0) / (p1 - p0)));
}

// The sun rises just before the dawn keyframe and sets just after dusk; the moon
// takes over the same light at night.
const SUNRISE = -0.03;
const SUNSET = 0.62;
/** Where the old dusk sun stood (sky.ts), as a flat direction: the sun sets there. */
const WEST = norm2(-0.5, -0.85);

function norm2(x: number, z: number): [number, number] {
  const l = Math.hypot(x, z);
  return [x / l, z / l];
}

export interface SunPlace {
  /** Unit direction from the ground towards the light. */
  dir: [number, number, number];
  /** True while the sun is up; false when the light is the moon. */
  isSun: boolean;
  /** How high the light stands, 0 (horizon) .. 1 (overhead). */
  height: number;
}

/** Where the sun (or the moon at night) is at a phase of the day. */
export function sunAt(phase: number): SunPlace {
  let p = ((phase % 1) + 1) % 1;
  if (p > 1 + SUNRISE) p -= 1; // just before dawn counts as the start of the day
  const isSun = p >= SUNRISE && p <= SUNSET;
  // u: 0 at rise, 1 at set, across the sky from east to west.
  const u = isSun ? (p - SUNRISE) / (SUNSET - SUNRISE) : moonU(p);
  const height = Math.max(0.12, Math.sin(Math.PI * u)) * (isSun ? 0.95 : 0.8);
  const across = Math.cos(Math.PI * u); // 1 east .. -1 west
  const flat = Math.sqrt(Math.max(0, 1 - height * height));
  // A little to the side of the east-west line, more when high, so noon light never
  // falls straight down every wall alike (none at the horizon: dusk keeps its old sun).
  const side = 0.25 * height;
  const dir: [number, number, number] = [
    -WEST[0] * across * flat + WEST[1] * side,
    height,
    -WEST[1] * across * flat - WEST[0] * side,
  ];
  const l = Math.hypot(dir[0], dir[1], dir[2]);
  return { dir: [dir[0] / l, dir[1] / l, dir[2] / l], isSun, height };
}

function moonU(p: number): number {
  const nightLen = 1 + SUNRISE - SUNSET;
  const into = p > SUNSET ? p - SUNSET : p + 1 - SUNSET;
  return Math.min(1, Math.max(0, into / nightLen));
}

/** Reads `?time=dawn|day|dusk|night` or `?time=0.3` (a fixed phase, for tests and photos). */
export function fixedPhase(search: string): number | null {
  const v = new URLSearchParams(search).get('time');
  if (v === null) return null;
  if (v in MOMENTS) return MOMENTS[v as Moment];
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n < 1 ? n : null;
}
