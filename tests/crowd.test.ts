import { describe, expect, it } from 'vitest';
import { BODY_GAP, bodyPush } from '../src/player/crowd';

describe('people do not walk through each other', () => {
  it('two people on the same spot come apart in half a second', () => {
    const me = { x: 0, y: 0, z: 0 }, other = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 30; i++) {
      const p = bodyPush(me, other, 1 / 60);
      if (p) { me.x += p.x; me.z += p.z; }
    }
    expect(Math.hypot(me.x, me.z)).toBeGreaterThan(BODY_GAP * 0.95);
  });

  it('you still get past someone standing in your way', () => {
    const me = { x: -3, y: 0, z: 0.1 }, other = { x: 0, y: 0, z: 0 };
    let nearest = Infinity;
    for (let i = 0; i < 180; i++) {
      me.x += 4 / 60;
      const p = bodyPush(me, other, 1 / 60);
      if (p) { me.x += p.x; me.z += p.z; }
      nearest = Math.min(nearest, Math.hypot(me.x, me.z));
    }
    expect(me.x).toBeGreaterThan(3);
    expect(nearest).toBeGreaterThan(0.3);
  });

  it('someone on another floor, or jumped over, is not touched', () => {
    expect(bodyPush({ x: 0, y: 2, z: 0 }, { x: 0.1, y: 0, z: 0 }, 1 / 60)).toBeNull();
    expect(bodyPush({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 1 / 60)).toBeNull();
  });
});
