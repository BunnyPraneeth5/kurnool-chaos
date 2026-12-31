// The cops' star ladder (task F.9, design: docs/design/free-roam.md section 7). Pure data,
// used by src/ai/cops.ts and tested in tests/copLadder.test.ts.

export const MAX_HEAT = 5;

export interface Rung {
  /** chasing cops at this level */
  chasers: number;
  /** of them on bikes */
  bikes: number;
  /** roadblocks ahead and ramming */
  blocks: boolean;
  /** top speed multiplier */
  speed: number;
  /** the black team instead of the usual police (A.15b): smarter, not stronger */
  black: boolean;
  /** of the chasers, armoured vans */
  vans: number;
  /** seconds between roadblocks */
  blockGap: number;
}

/** The star ladder (F.9), index = stars. */
export const LADDER: readonly Rung[] = [
  { chasers: 0, bikes: 0, vans: 0, black: false, blocks: false, speed: 1, blockGap: 0 },
  { chasers: 1, bikes: 1, vans: 0, black: false, blocks: false, speed: 1, blockGap: 0 },
  { chasers: 2, bikes: 1, vans: 0, black: false, blocks: false, speed: 1, blockGap: 0 },
  { chasers: 3, bikes: 0, vans: 0, black: false, blocks: true, speed: 1, blockGap: 75 },
  { chasers: 2, bikes: 0, vans: 0, black: true, blocks: true, speed: 1.1, blockGap: 55 },
  { chasers: 3, bikes: 0, vans: 1, black: true, blocks: true, speed: 1.15, blockGap: 35 },
];
/** How far a chasing cop can see you (with a clear line). */
export const SIGHT_M = 110;
/** Seconds out of sight (and not close) to drop a star: more at higher stars. */
export function coolSeconds(heat: number): number {
  return 4 + heat * 1.2;
}
