import { describe, expect, it } from 'vitest';
import { photoName } from '../src/ui/photos';

describe('Photos (F.12)', () => {
  it('names a photo by its date and time', () => {
    expect(photoName(new Date(2026, 11, 6, 15, 4, 9).getTime())).toBe('kurnool-chaos-2026-12-06-150409.jpg');
  });
});
