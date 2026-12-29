import { describe, expect, it } from 'vitest';
import { junctionsOf } from '../src/ai/junctions';
import { loadRealMap } from './realMap';

// Bunny (2026-12-04): fewer traffic lights. 84 lit junctions before; now the busiest ones only,
// spaced out, and both traffic policemen kept.
describe('traffic lights on the real map', () => {
  it('are few, spaced out, and keep the two traffic policemen', async () => {
    const j = junctionsOf(await loadRealMap());
    expect(j.list.length).toBeGreaterThanOrEqual(12);
    expect(j.list.length).toBeLessThanOrEqual(30);
    expect(j.list.filter((x) => x.police).length).toBe(2);
    for (const a of j.list) for (const b of j.list) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(450);
    j.list.forEach((x, i) => expect(x.id).toBe(i));
  }, 30000);
});
