import { describe, expect, it } from 'vitest';
import { cloudNoise } from '../src/world/skyDome';

// The sky's one noise picture (clouds and the moon's face).
describe('cloud noise', () => {
  const N = 128, n = cloudNoise(N);

  it('is the same on every phone, between 0 and 1', () => {
    expect(cloudNoise(N)).toEqual(n);
    expect(Math.min(...n)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...n)).toBeLessThanOrEqual(1);
    expect(Math.max(...n) - Math.min(...n)).toBeGreaterThan(0.4);
  });

  it('repeats without a seam', () => {
    let inside = 0, seam = 0;
    for (let y = 0; y < N; y++) {
      seam = Math.max(seam, Math.abs(n[y * N] - n[y * N + N - 1]), Math.abs(n[y] - n[(N - 1) * N + y]));
      for (let x = 1; x < N; x++) inside = Math.max(inside, Math.abs(n[y * N + x] - n[y * N + x - 1]));
    }
    expect(seam).toBeLessThanOrEqual(inside * 1.1);
  });
});
