import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-ignore: the tests run in Node, but the project has no Node types
import { readdirSync, statSync } from 'node:fs';

const DIR = 'public/music';

/** Just enough of a browser for the player: one audio element and one gain. */
function fakeBrowser() {
  const on: Record<string, () => void> = {};
  const doc = { hidden: false, notices: 0, on: {} as Record<string, () => void> };
  const el = {
    src: '', paused: true, loop: false, preload: '', plays: 0, allowed: true,
    addEventListener: (k: string, f: () => void) => void (on[k] = f),
    play() {
      if (!el.allowed) return Promise.reject(new Error('NotAllowedError'));
      el.paused = false;
      el.plays++;
      return Promise.resolve();
    },
    pause: () => void (el.paused = true),
  };
  const level = { value: 0, setTargetAtTime: (v: number) => void (level.value = v) };
  const node = { gain: level, connect: () => node };
  const ctx = { currentTime: 0, createGain: () => node, createMediaElementSource: () => node };
  return { el, level, ctx: ctx as unknown as AudioContext, out: node as unknown as AudioNode, on, doc };
}

const notices: { title: string; actions: { label: string; run: () => void }[] }[] = [];
vi.mock('../src/ui/status', () => ({ showNotice: (title: string, _d: string, actions: never) => (notices.push({ title, actions }), () => {}) }));

let b: ReturnType<typeof fakeBrowser>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  notices.length = 0;
  b = fakeBrowser();
  vi.stubGlobal('Audio', function () { return b.el; });
  vi.stubGlobal('document', { get hidden() { return b.doc.hidden; }, addEventListener: (k: string, f: () => void) => void (b.doc.on[k] = f) });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const load = async () => ({ ...(await import('../src/audio/music')), ...(await import('../src/ui/settings')) });

describe('the tracks', () => {
  it('has exactly the files the game plays, each small enough for mobile data', async () => {
    const { TRACK_NAMES } = await load();
    expect((readdirSync(DIR) as string[]).sort()).toEqual(TRACK_NAMES.map((n) => `${n}.mp3`).sort());
    for (const n of TRACK_NAMES) expect(statSync(`${DIR}/${n}.mp3`).size, n).toBeLessThan(2_600_000);
  });

  it('fits each moment, and free roam has none', async () => {
    const { trackFor } = await load();
    expect(trackFor({})).toBeNull();
    expect(trackFor({ stars: 2 })).toBeNull();
    expect(trackFor({ start: true })).toBe('kurnool-dappu-charge');
    expect(trackFor({ race: true, stars: 4 })).toBe('red-earth-adrenaline');
    expect(trackFor({ gang: 'fight', stars: 4 })).toBe('concrete-venom');
    expect(trackFor({ gang: 'chase', race: true })).toBe('ritual-of-the-high-road');
    expect(trackFor({ stars: 3 })).toBe('ritual-of-the-high-road');
  });

  it('does not stop for a short break, and does stop when it is over', async () => {
    const { Picker, LINGER_S } = await load();
    const p = new Picker(), run = (want: Parameters<typeof p.step>[0], s: number) => { for (let t = 0; t < s; t += 0.1) p.step(want, 0.1); return p.now; };
    expect(run('concrete-venom', 0.2)).toBeNull();
    expect(run('concrete-venom', 0.5)).toBe('concrete-venom');
    expect(run(null, LINGER_S - 1)).toBe('concrete-venom');
    run('concrete-venom', 0.1);
    expect(run(null, LINGER_S - 1)).toBe('concrete-venom');
    expect(run(null, 1.5)).toBeNull();
  });
});

describe('the player', () => {
  it('plays at the first tap, changes the track, and stops', async () => {
    const { Music } = await load();
    const m = new Music();
    m.moment({ start: true }, 1);
    expect(b.el.src).toBe('');
    m.connect(b.ctx, b.out);
    expect(b.el.src).toContain('music/kurnool-dappu-charge.mp3');
    expect(b.el.paused).toBe(false);
    expect(b.level.value).toBeGreaterThan(0);
    m.moment({ gang: 'fight' }, 1);
    expect(b.level.value).toBe(0); // the old one fades out first
    expect(b.el.src).toContain('kurnool-dappu');
    vi.runAllTimers();
    expect(b.el.src).toContain('concrete-venom');
    expect(b.level.value).toBeGreaterThan(0);
    for (let i = 0; i < 6; i++) m.moment({}, 1);
    vi.runAllTimers();
    expect(b.el.paused).toBe(true);
  });

  it('downloads nothing with music or sound off, and goes on where it was after a hidden page', async () => {
    const { Music, saveSettings } = await load();
    const m = new Music();
    saveSettings({ music: 'off' });
    m.moment({ start: true }, 1);
    m.connect(b.ctx, b.out);
    expect(b.el.src).toBe('');
    saveSettings({ music: 'low' });
    expect(b.el.paused).toBe(false);
    const low = b.level.value;
    saveSettings({ music: 'normal' });
    expect(b.level.value).toBeCloseTo(low * 2);
    saveSettings({ sound: false });
    vi.runAllTimers();
    expect(b.el.paused).toBe(true);
    saveSettings({ sound: true });
    expect(b.el.paused).toBe(false);
    const src = (b.el.src = 'unchanged');
    b.doc.hidden = true;
    b.doc.on.visibilitychange();
    vi.runAllTimers();
    expect(b.el.paused).toBe(true);
    b.doc.hidden = false;
    b.doc.on.visibilitychange();
    expect(b.el.paused).toBe(false);
    expect(b.el.src).toBe(src); // not loaded again
  });

  it('tries again at the next tap if the browser refuses to play', async () => {
    const { Music } = await load();
    const m = new Music();
    b.el.allowed = false;
    m.moment({ start: true }, 1);
    m.connect(b.ctx, b.out);
    await Promise.resolve();
    expect(b.el.paused).toBe(true);
    b.el.allowed = true;
    m.wake();
    expect(b.el.paused).toBe(false);
  });

  it('says so when a track does not load, once, with a Retry that works', async () => {
    const { Music } = await load();
    const m = new Music();
    m.moment({ start: true }, 1);
    m.connect(b.ctx, b.out);
    b.el.paused = true;
    b.on.error();
    expect(notices.map((n) => n.title)).toEqual(['Music could not load']);
    m.wake();
    expect(b.el.paused).toBe(true);
    notices[0].actions.find((a) => a.label === 'Retry')!.run();
    expect(b.el.paused).toBe(false);
    expect(b.el.src).toContain('kurnool-dappu');
  });
});
