import { describe, expect, it } from 'vitest';
import { LADDER, MAX_HEAT, coolSeconds } from '../src/ai/ladder';

describe('Cops by stars (F.9)', () => {
  it('climbs from one bike cop to an all-out chase at 5 stars', () => {
    expect(MAX_HEAT).toBe(5);
    expect(LADDER).toHaveLength(MAX_HEAT + 1);
    expect(LADDER[1]).toMatchObject({ chasers: 1, bikes: 1, blocks: false });
    expect(LADDER[2].chasers - LADDER[2].bikes).toBeGreaterThan(0); // cars join
    expect(LADDER[3].blocks).toBe(true); // roadblocks
    for (let i = 1; i <= 3; i++) expect(LADDER[i].chasers).toBeGreaterThanOrEqual(LADDER[i - 1].chasers);
    // From 4 stars the black team: few of them, and at 5 their van.
    expect(LADDER.map((r) => r.black)).toEqual([false, false, false, false, true, true]);
    expect(LADDER[4]).toMatchObject({ chasers: 2, bikes: 0, vans: 0 });
    expect(LADDER[5].vans).toBe(1);
    expect(LADDER[5].speed).toBeGreaterThan(1);
    expect(LADDER[5].chasers).toBeGreaterThan(LADDER[4].chasers);
  });

  it('higher stars take longer to cool', () => {
    expect(coolSeconds(5)).toBeGreaterThan(coolSeconds(1));
  });
});
