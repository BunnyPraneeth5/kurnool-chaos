import { describe, expect, it } from 'vitest';
// @ts-ignore: the tests run in Node, but the project has no Node types
import { readdirSync, statSync } from 'node:fs';
import { AMBU_SIRENS, BIKES, CLIP_NAMES, CUES, DRIVE, ENGINES, HORNS, ambuSirenOf, clipInfo, engineOf, fetchClip, hornOf, policeMix } from '../src/audio/clips';

const DIR = 'public/sounds';

describe('sound files', () => {
  it('has exactly the files the game loads', () => {
    expect((readdirSync(DIR) as string[]).sort()).toEqual(CLIP_NAMES.map((n) => `${n}.mp3`).sort());
  });

  it('stays under 500 KB in total for phones', () => {
    const total = CLIP_NAMES.reduce((sum, n) => sum + (statSync(`${DIR}/${n}.mp3`).size as number), 0);
    expect(total).toBeLessThan(500_000);
  });

  it('names a source for every recording', () => {
    for (const n of CLIP_NAMES) {
      const { source } = clipInfo(n);
      expect(source.title && source.author).toBeTruthy();
      expect(source.id).toBeGreaterThan(0);
    }
  });

  it('gives engines, the siren and horns a part that repeats', () => {
    const horns = Object.values(HORNS).flat();
    const looped = [...[...Object.values(ENGINES), ...BIKES].flatMap((e) => [...(e?.layers ?? []), ...(e?.road ? [e.road] : [])]), ...horns.filter((h) => !h.again)].map((v) => v.clip);
    for (const n of [...looped, 'siren' as const, 'siren-fast' as const, ...AMBU_SIRENS, 'tyre-skid' as const]) {
      const [from, to] = clipInfo(n).loop!;
      expect(to).toBeGreaterThan(from);
    }
    // One-shots must not repeat.
    const bells = horns.flatMap((h) => [...(h.again ? [h.clip] : []), ...(h.tap ? [h.tap] : [])]);
    expect(bells.length).toBe(5);
    for (const n of [...bells, ...Object.values(CUES).map((c) => c.clip), ...Object.values(DRIVE).map((c) => c.clip), 'crash' as const]) expect(clipInfo(n).loop).toBeUndefined();
  });
});

describe('horns and sirens (Bunny, 2026-12-30)', () => {
  const all = Array.from({ length: 1000 }, (_, k) => k);

  it('gives bikes, bicycles, carts and ambulances one of two at random, about half each', () => {
    for (const type of ['bike', 'bicycle', 'bullockCart'] as const) {
      const first = all.filter((k) => hornOf(type, k) === HORNS[type][0]).length;
      expect(first).toBeGreaterThan(450);
      expect(first).toBeLessThan(550);
    }
    expect(new Set(all.map(ambuSirenOf)).size).toBe(2);
  });

  it('lets every bike engine come with either horn', () => {
    expect(new Set(all.map((k) => `${BIKES.indexOf(engineOf('bike', k)!)} ${hornOf('bike', k).clip}`)).size).toBe(BIKES.length * 2);
  });

  it('plays the slow police siren far off, the fast one close by, always as loud together', () => {
    expect(policeMix(200)).toEqual({ slow: 1, fast: 0 });
    expect(policeMix(20).fast).toBeCloseTo(1);
    expect(policeMix(20).slow).toBeCloseTo(0);
    for (const m of [0, 50, 65, 80, 150, Infinity]) expect(policeMix(m).slow ** 2 + policeMix(m).fast ** 2).toBeCloseTo(1);
  });
});

describe('loading a sound', () => {
  const answer = (res: Response) => (() => Promise.resolve(res)) as typeof fetch;

  it('returns the bytes', async () => {
    const res = new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'audio/mpeg' } });
    expect((await fetchClip('/sounds/a.mp3', answer(res))).byteLength).toBe(3);
  });

  it('names the file and the reason when it fails', async () => {
    await expect(fetchClip('/sounds/a.mp3', answer(new Response('', { status: 404 })))).rejects.toThrow('/sounds/a.mp3 did not download (HTTP 404).');
    const page = new Response('<html>', { headers: { 'content-type': 'text/html' } });
    await expect(fetchClip('/sounds/a.mp3', answer(page))).rejects.toThrow('/sounds/a.mp3 is missing.');
    const offline = (() => Promise.reject(new TypeError('offline'))) as typeof fetch;
    await expect(fetchClip('/sounds/a.mp3', offline)).rejects.toThrow('network problem');
  });
});
