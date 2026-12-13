import { expect, it } from 'vitest';
import { goToBlocked } from '../src/modes/goTo';

// Go to a friend: allowed in free roam, off in a game round and during race-like city events.
it('Go to is off in a game and in city events, except the festival', () => {
  expect(goToBlocked(false, null)).toBeNull();
  expect(goToBlocked(true, null)).toMatch(/game/);
  for (const kind of ['drop', 'race', 'wanted', 'convoy', 'rice', 'cows'] as const) {
    expect(goToBlocked(false, { kind, over: false }), kind).toMatch(/event/);
    expect(goToBlocked(false, { kind, over: true }), kind).toBeNull();
  }
  expect(goToBlocked(false, { kind: 'festival', over: false })).toBeNull();
});
