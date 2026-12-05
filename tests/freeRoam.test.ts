import { describe, expect, it } from 'vitest';
import { FreeRoam, RAMPAGE_KOS, parseFreeRoam, results, emptyStats } from '../src/modes/freeRoam';

function room(id: string, host: string): FreeRoam {
  const f = new FreeRoam();
  f.myId = id;
  f.isHost = () => id === host;
  f.hostId = () => host;
  f.nickOf = (x) => x.toUpperCase();
  return f;
}

describe('Free roam rounds (F.8)', () => {
  it('solo: a 10 minute round starts, ends with results, scores reset', () => {
    const f = new FreeRoam();
    let res = null as ReturnType<typeof results> | null;
    f.onResults = (r) => (res = r);
    f.update(0.016, 0, 0);
    expect(f.left(0)).toBe(10 * 60_000);
    f.points(40, 'Crash');
    f.points(10, 'Drift');
    expect(f.me.score).toBe(50);
    expect(f.me.crash).toBe(40);
    f.update(0.016, 0, 10 * 60_000 + 1);
    expect(res!.table[0].stats.score).toBe(50);
    expect(res!.biggestCrash?.value).toBe(40);
    expect(f.me.score).toBe(0);
    expect(f.roundId).toBe(2);
  });

  it('host picks 5 minutes: the round in progress gets shorter', () => {
    const f = new FreeRoam();
    f.update(0, 0, 0);
    f.setMinutes(5, 1000);
    expect(f.left(1000)).toBe(5 * 60_000 - 1000);
  });

  it('a friend’s hit before a knock-out is a knock-down for them; three in a row is a rampage', () => {
    const ann = room('ann', 'ann');
    const bob = room('bob', 'ann');
    const ramp: string[] = [];
    ann.onRampage = (id) => ramp.push(`ann sees ${id || 'me'}`);
    bob.onRampage = (id) => ramp.push(`bob sees ${id || 'me'}`);
    let kos = 0;
    ann.onKo = () => kos++;
    for (let i = 0; i < RAMPAGE_KOS; i++) {
      bob.friendHit('ann', i * 20_000);
      bob.knockedOut(i * 20_000 + 500);
      const msg = parseFreeRoam(JSON.parse(JSON.stringify(bob.pack())));
      ann.receive('bob', msg);
      ann.receive('bob', msg); // the same report twice counts once
      bob.update(0, 0, i * 20_000 + 5000); // report expires
      ann.update(0, 0, i * 20_000 + 5000);
    }
    expect(kos).toBe(3);
    expect(ann.me.kos).toBe(3);
    expect(bob.me.deaths).toBe(3);
    bob.receive('ann', parseFreeRoam(JSON.parse(JSON.stringify(ann.pack()))));
    expect(bob.isRampage('ann')).toBe(true);
    expect(ramp).toEqual(['ann sees me', 'bob sees ann']);
  });

  it('a knock-out long after a friend’s hit is nobody’s', () => {
    const bob = room('bob', 'ann');
    bob.friendHit('ann', 0);
    bob.knockedOut(30_000);
    expect(bob.pack().ko).toBeUndefined();
  });

  it('others follow the host’s clock and get results when the host starts the next round', () => {
    const ann = room('ann', 'ann');
    const bob = room('bob', 'ann');
    let got = 0;
    let annScore = -1;
    bob.onResults = (r) => {
      got++;
      annScore = r.table.find((p) => p.id === 'ann')!.stats.score;
    };
    ann.update(0, 0, 0);
    bob.receive('ann', ann.pack(), 0);
    expect(bob.roundId).toBe(1);
    bob.points(30, 'Drift');
    ann.points(70, 'Drift');
    bob.receive('ann', ann.pack(), 1000);
    ann.update(0, 0, 10 * 60_000);
    bob.receive('ann', ann.pack(), 10 * 60_000);
    expect(got).toBe(1);
    expect(annScore).toBe(70); // the host's last score, not the fresh 0 in the same message
    expect(bob.roundId).toBe(2);
    expect(bob.me.score).toBe(0);
  });

  it('the host switches cheats off for everyone (F.11)', () => {
    const ann = room('ann', 'ann');
    const bob = room('bob', 'ann');
    ann.update(0, 0, 0);
    ann.setCheats(false);
    bob.receive('ann', ann.pack(), 0);
    expect(bob.cheatsOn).toBe(false);
    bob.setCheats(true); // not the host
    expect(bob.cheatsOn).toBe(false);
  });

  it('drops malformed fields', () => {
    expect(parseFreeRoam({ fr: [1, 2, 3], ko: [5, 1], frh: [1, 2, 3, 7] })).toEqual({});
    expect(results(1, [{ id: 'a', nick: 'A', stats: emptyStats() }]).topFighter).toBeNull();
  });
});
