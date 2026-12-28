// How a drawn frame is split into game steps (2026-12-28). One step was capped at 1/30 s, so a
// phone drawing 20 frames a second played in slow motion: 20 x 1/30 s is only 0.67 s of game per
// second. Now a longer frame runs two or three shorter steps, and the game keeps real speed
// down to about 10 frames a second. Longer stalls (a hidden tab) still skip the lost time.

/** Longest single game step. A little over 1/30 s, so a phone locked at 30 does not flip
 * between one and two steps. */
export const MAX_STEP = 0.036;
export const MAX_STEPS = 3;

export function frameSteps(raw: number): { steps: number; dt: number } {
  const t = Math.min(Math.max(raw, 0), MAX_STEP * MAX_STEPS);
  const steps = Math.max(1, Math.ceil(t / MAX_STEP - 1e-9));
  return { steps, dt: t / steps };
}
