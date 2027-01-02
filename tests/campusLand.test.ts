import { Mesh } from 'three';
import { expect, it } from 'vitest';
import { GROVE, onCampus } from '../src/civic/campusLand';
import { buildParks } from '../src/map/parks';
import { groundY } from '../src/map/terrain';
import { onPlot } from '../src/police/sites';
import { loadRealMapWithTerrain } from './realMap';

// Hospital Side, step 7: the land of the hospital and the medical college.
it('has no plain boxes on the campus, and trees that stand clear of roads and plots', async () => {
  const map = await loadRealMapWithTerrain();
  const boxes = map.buildings.filter((b) => onCampus(b.pts.reduce((m, p) => m + p[0], 0) / b.pts.length, b.pts.reduce((m, p) => m + p[1], 0) / b.pts.length));
  expect(boxes).toHaveLength(0);
  const t = map.props.trees, here: [number, number][] = [];
  for (let i = 0; i < t.length; i += 2) if (onCampus(t[i] / 10, t[i + 1] / 10)) here.push([t[i] / 10, t[i + 1] / 10]);
  expect(here.length).toBeGreaterThan(200);
  expect(here.filter(([x, z]) => map.civic!.some((s) => onPlot(s, x, z, 2)))).toEqual([]);
});

it('lays the grass close to the ground at the cricket ground and in the grove', async () => {
  const map = await loadRealMapWithTerrain(), ground = map.civic!.find((s) => s.id === 'sportsGround')!;
  let worst = 0, n = 0, all = 0;
  buildParks(map).traverse((m) => {
    if (!(m instanceof Mesh) || m.name !== 'park ground') return;
    const p = m.geometry.attributes.position, idx = m.geometry.index!;
    for (let i = 0; i < idx.count; i += 3) {
      const v = [0, 1, 2].map((k) => idx.getX(i + k)), x = v.reduce((a, q) => a + p.getX(q), 0) / 3, z = v.reduce((a, q) => a + p.getZ(q), 0) / 3, y = v.reduce((a, q) => a + p.getY(q), 0) / 3;
      all++;
      if (!onPlot(ground, x, z, 0) && !(Math.abs(x - GROVE.x) < GROVE.w && Math.abs(z - GROVE.z) < GROVE.d)) continue;
      n++;
      worst = Math.max(worst, Math.abs(y - groundY(x, z) - 0.02));
    }
  });
  expect(all, 'one mesh for the whole city').toBeLessThan(24000);
  expect(n).toBeGreaterThan(100);
  expect(worst).toBeLessThan(0.045);
});
