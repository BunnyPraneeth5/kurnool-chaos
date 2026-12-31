import { describe, expect, it } from 'vitest';
// @ts-ignore: the tests run in Node, but the project has no Node types
import { readdirSync, statSync } from 'node:fs';
import { LINES, LINE_IDS, Newsroom, TIMES, type City, type LineId } from '../src/audio/radioNews';
import { wonRace } from '../src/modes/streetRace';
import type { RoundState } from '../src/modes/types';

const driving: City = { inside: true, busy: false, chased: false, speed: 10, event: null, phase: 0.3, rajviharM: 2000 };
const DT = 0.1;

/** Run for `seconds` and list what was said, with when. */
function run(n: Newsroom, seconds: number, c: Partial<City> = {}): { id: LineId; at: number }[] {
  const out: { id: LineId; at: number }[] = [];
  for (let i = 0; i < seconds / DT; i++) {
    const id = n.step({ ...driving, ...c }, DT);
    if (id) out.push({ id, at: i * DT });
  }
  return out;
}
const ids = (l: { id: LineId }[]): LineId[] => l.map((x) => x.id);
/** A radio that has said its name and is silent again. */
function opened(random = () => 0.5): Newsroom {
  const n = new Newsroom(random);
  expect(ids(run(n, 14))).toEqual(['station']);
  return n;
}

describe('the clips', () => {
  it('has exactly one small file for each line, as long as the line says', () => {
    expect((readdirSync('public/radio') as string[]).sort()).toEqual(LINE_IDS.map((id) => `${id}.mp3`).sort());
    for (const id of LINE_IDS) {
      const size = statSync(`public/radio/${id}.mp3`).size as number;
      expect(size, id).toBeLessThan(60_000);
      expect(Math.abs(size / 8000 - LINES[id].s), id).toBeLessThan(0.15); // 64 kbit/s
    }
  });

  it('has 21 lines in English letters', () => {
    expect(LINE_IDS).toHaveLength(21);
    for (const id of LINE_IDS) expect(LINES[id].text).toMatch(/^[\x20-\x7e]+$/);
  });
});

describe('when the radio talks', () => {
  it('says its name a few seconds after you first get in', () => {
    const first = run(new Newsroom(() => 0.5), 14)[0];
    expect(first.id).toBe('station');
    expect(first.at).toBeGreaterThanOrEqual(TIMES.settle - 0.2);
  });

  it('is silent on foot and in trouble, and for a while after', () => {
    expect(run(new Newsroom(), 300, { inside: false })).toEqual([]);
    expect(run(new Newsroom(), 300, { busy: true })).toEqual([]);
    const n = opened();
    run(n, 60, { busy: true });
    n.note('escaped');
    const said = run(n, 20);
    expect(said[0].id).toBe('escaped');
    expect(said[0].at).toBeGreaterThanOrEqual(TIMES.hush - 0.2);
  });

  it('talks on while the police chase you, but does not call that calm driving', () => {
    const n = opened();
    n.note('red-light');
    const said = ids(run(n, 400, { chased: true }));
    expect(said).toContain('red-light');
    expect(said).not.toContain('calm');
  });

  it('keeps news from on foot until you drive, but not for ever', () => {
    const n = opened();
    n.note('hospital');
    run(n, 60, { inside: false });
    expect(ids(run(n, 10))).toContain('hospital');
    const late = opened();
    late.note('hospital');
    run(late, TIMES.fresh + 5, { inside: false });
    expect(ids(run(late, 30))).not.toContain('hospital');
  });

  it('leaves a pause between news, and does not repeat a line soon', () => {
    const n = opened();
    n.note('hospital');
    n.note('blast');
    const said = run(n, 100);
    expect(ids(said).slice(0, 2)).toEqual(['hospital', 'blast']);
    expect(said[1].at - said[0].at).toBeGreaterThanOrEqual(TIMES.gap);
    n.note('blast');
    expect(ids(run(n, 80))).not.toContain('blast');
  });

  it('tells the newest: caught after an escape', () => {
    const n = opened();
    n.note('escaped');
    n.note('caught');
    expect(ids(run(n, 100, { speed: 0 }))).not.toContain('escaped');
  });

  it('fills an hour of quiet driving with a line every two to three minutes', () => {
    let k = 0;
    const n = new Newsroom(() => (k = (k * 16807 + 11) % 2147483647) / 2147483647);
    const said = run(n, 3600, { speed: 0 }).filter((x) => x.id !== 'station');
    expect(said.length).toBeGreaterThan(18);
    expect(said.length).toBeLessThan(33);
    expect(new Set(ids(said)).size).toBe(5); // all the jokes
  });

  it('jokes about Rajvihar only far from it, and greets by the time of day', () => {
    expect(ids(run(new Newsroom(() => 0.5), 3600, { speed: 0, rajviharM: 100 }))).not.toContain('rajvihar');
    expect(ids(run(new Newsroom(() => 0.5), 60, { phase: 0.05 }))).toEqual(['station', 'morning']);
    expect(ids(run(new Newsroom(() => 0.5), 60, { phase: 0.75 }))).toEqual(['station', 'night']);
  });
});

describe('news about the city and you', () => {
  it('tells of an event while it is new, after its banner, once', () => {
    const n = opened();
    const said = run(n, 100, { event: { kind: 'drop', n: 1 }, speed: 0 });
    expect(said[0].id).toBe('drop');
    expect(said[0].at).toBeGreaterThanOrEqual(TIMES.banner - 0.2);
    expect(ids(said).filter((x) => x === 'drop')).toHaveLength(1);
    const late = opened();
    run(late, TIMES.eventNews, { event: { kind: 'drop', n: 1 }, inside: false });
    expect(ids(run(late, 30, { event: { kind: 'drop', n: 1 } }))).not.toContain('drop');
  });

  it('has nothing to say about Most Wanted', () => {
    expect(run(opened(), 20, { event: { kind: 'wanted', n: 1 } })).toEqual([]);
  });

  it('notices many crashes, not one long scrape', () => {
    const scrape = opened();
    for (let i = 0; i < 50; i++) {
      scrape.crash();
      scrape.step(driving, DT);
    }
    expect(ids(run(scrape, 10))).not.toContain('crashes');
    const n = opened();
    for (let i = 0; i < TIMES.crashes; i++) {
      run(n, 1.5);
      n.crash();
    }
    expect(ids(run(n, 10))).toContain('crashes');
  });

  it('notices calm driving, unless you crash or jump a light', () => {
    const quiet = opened();
    expect(ids(run(quiet, 260))).toContain('calm');
    const n = opened();
    run(n, 150);
    n.crash();
    expect(ids(run(n, 100))).not.toContain('calm');
    expect(ids(run(opened(), 260, { speed: 0 }))).not.toContain('calm'); // parked is not driving
  });

  it('notices long drifts', () => {
    const n = opened();
    n.drift(2);
    n.drift(2);
    expect(ids(run(n, 10))).not.toContain('drift');
    n.drift(2.5);
    expect(ids(run(n, 45))).toContain('drift');
  });
});

describe('winning a race', () => {
  const race = (times: Record<string, number>) => ({ players: ['a', 'b', 'c'], data: { times } }) as unknown as RoundState;
  it('is the fastest time', () => {
    expect(wonRace(race({ a: 900, b: 800 }), 'b')).toBe(true);
    expect(wonRace(race({ a: 900, b: 800 }), 'a')).toBe(false);
    expect(wonRace(race({ a: 900 }), 'c')).toBe(false);
  });
});
