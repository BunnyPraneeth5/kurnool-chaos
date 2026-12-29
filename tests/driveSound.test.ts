import { describe, expect, it } from 'vitest';
import { newDrive, stepDrive, type DriveIn } from '../src/audio/drive';

const DT = 1 / 60;
const at = (o: Partial<DriveIn>): DriveIn => ({ type: 'car', speed: 0, throttle: 0, hand: false, slip: 0, ...o });

/** Run for `s` seconds, the input a function of time; the sounds that came, in order. */
function run(d: ReturnType<typeof newDrive>, s: number, f: (t: number) => Partial<DriveIn>): string[] {
  const out: string[] = [];
  for (let t = 0; t < s; t += DT) {
    const c = stepDrive(d, at(f(t)), DT);
    if (c) out.push(c);
  }
  return out;
}

describe('tyres and air brakes', () => {
  it('bites once and squeals for as long as it slides', () => {
    const d = newDrive();
    run(d, 1, () => ({ speed: 15 }));
    expect(run(d, 1, () => ({ speed: 15, slip: 0.6 }))).toEqual(['biteA']);
    expect(d.sliding).toBe(true);
    // A flicker does not break the squeal; the end of the slide does.
    expect(run(d, 0.1, () => ({ speed: 15 }))).toEqual([]);
    expect(d.sliding).toBe(true);
    run(d, 0.3, () => ({ speed: 15 }));
    expect(d.sliding).toBe(false);
    expect(run(d, 0.3, () => ({ speed: 15, slip: 0.6 }))).toEqual(['biteB']);
  });

  it('chirps on a quick start and a jab on the brake, not over and over', () => {
    const d = newDrive();
    run(d, 0.5, () => ({}));
    expect(run(d, 1, (t) => ({ speed: t * 12, throttle: 1 }))).toEqual(['start']);
    expect(run(d, 1, () => ({ speed: 12, throttle: -1 }))).toEqual([]); // too soon
    run(d, 4, () => ({ speed: 12 }));
    expect(run(d, 1, () => ({ speed: 12, throttle: -1 }))).toEqual(['brake']);
    run(d, 5, () => ({ speed: 12 }));
    expect(run(d, 1, () => ({ speed: 12, throttle: 1, hand: true }))).toEqual([]); // a drift, not a brake
    const calm = newDrive();
    expect(run(calm, 2, (t) => ({ speed: t * 4, throttle: 0.5 }))).toEqual([]);
  });

  it('lets a bus and a lorry breathe out once when they brake to a stop', () => {
    const stop = (type: DriveIn['type'], thr: number): string[] => {
      const d = newDrive();
      run(d, 5, () => ({ type, speed: 10, throttle: 1 })); // long enough to chirp again
      return run(d, 3, (t) => ({ type, speed: t < 1 ? 10 - t * 10 : -1, throttle: thr }));
    };
    expect(stop('bus', -1)).toEqual(['airBus']);
    expect(stop('lorry', -1)).toEqual(['airLorry']);
    expect(stop('bus', 0)).toEqual([]); // rolled to a stop
    expect(stop('car', -1)).toEqual(['brake']);
  });

  it('is silent on a bicycle', () => {
    expect(run(newDrive(), 1, () => ({ type: 'bicycle', speed: 8, slip: 1, hand: true }))).toEqual([]);
  });
});
