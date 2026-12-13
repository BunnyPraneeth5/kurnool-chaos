import type { EventKind } from '../events/events';

// "Go to" a friend (Bunny, 2026-12-13): fine in free roam, off while it would be a shortcut:
// during your own race, hunt or Chor-Police round, and during a city event that is a race
// to something (everything but the festival, which is only to watch).

const RACE_FREE: readonly EventKind[] = ['festival'];

/** Why "Go to" is off right now, or null when it is allowed. */
export function goToBlocked(inRound: boolean, live: { kind: EventKind; over: boolean } | null): string | null {
  if (inRound) return 'Go to is off during a game';
  if (live && !live.over && !RACE_FREE.includes(live.kind)) return 'Go to is off during a city event';
  return null;
}
