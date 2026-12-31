import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { surfaceNoise } from '../src/world/surfaces';
import { shadowStrength, SunShadow } from '../src/world/sunShadow';

describe('light PBR surfaces and sun shadows', () => {
  it('the noise picture is the same every time and has no seam', () => {
    const n = 64, a = surfaceNoise(n), b = surfaceNoise(n);
    expect(a).toEqual(b);
    // The step over the edge is no bigger than the biggest step inside.
    for (const ch of [2, 3]) {
      let inside = 0, seam = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const d = Math.abs(a[(y * n + x) * 4 + ch] - a[(y * n + ((x + 1) % n)) * 4 + ch]);
        if (x === n - 1) seam = Math.max(seam, d);
        else inside = Math.max(inside, d);
      }
      expect(seam).toBeLessThanOrEqual(inside);
    }
  });

  it('shadows fade out as the sun and the moon go down', () => {
    expect(shadowStrength(0.05, true)).toBe(0);
    expect(shadowStrength(0.8, true)).toBeCloseTo(0.92);
    expect(shadowStrength(0.8, false)).toBeLessThan(shadowStrength(0.8, true));
  });

  it('flat ground takes shadows but does not throw them', () => {
    const root = new THREE.Group(), mesh = (name: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial());
      m.name = name;
      root.add(m);
      return m;
    };
    const roads = mesh('roads'), house = mesh('buildings');
    SunShadow.city(root);
    expect([roads.castShadow, roads.receiveShadow]).toEqual([false, true]);
    expect([house.castShadow, house.receiveShadow]).toEqual([true, true]);
  });
});
