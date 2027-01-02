import { describe, expect, it } from 'vitest';
import { PlaceTracker, buildPlaces, type Place } from '../src/ui/places';
import { loadRealMapWithTerrain } from './realMap';

const place = (id: string, x: number, r: number): Place => ({ id, en: id, kind: 'landmark', x, z: 0, prio: 1, r });

describe('PlaceTracker', () => {
  it('announces a place once on entering, not again while inside', () => {
    const t = new PlaceTracker([place('fort', 0, 300)]);
    expect(t.update(1000, 0)).toBeNull();
    expect(t.update(250, 0)?.id).toBe('fort');
    expect(t.update(100, 0)).toBeNull();
    expect(t.update(0, 0)).toBeNull();
  });

  it('does not flicker at the edge: leaving needs 1.3x the radius', () => {
    const t = new PlaceTracker([place('fort', 0, 300)]);
    expect(t.update(290, 0)?.id).toBe('fort');
    expect(t.update(320, 0)).toBeNull(); // just outside, still "at" the fort
    expect(t.update(290, 0)).toBeNull(); // back in: no second popup
    expect(t.update(500, 0)).toBeNull(); // left
    expect(t.update(290, 0)?.id).toBe('fort'); // entering again is news
  });

  it('moves to the next place when it is clearly closer', () => {
    const t = new PlaceTracker([place('a', 0, 300), place('b', 400, 300)]);
    expect(t.update(0, 0)?.id).toBe('a');
    expect(t.update(200, 0)).toBeNull(); // halfway: stays with a
    expect(t.update(380, 0)?.id).toBe('b');
  });

  it('never announces places without a radius (rivers, hospitals)', () => {
    const t = new PlaceTracker([{ ...place('river', 0, 0), kind: 'water' }]);
    expect(t.update(0, 0)).toBeNull();
  });
});

describe('names on the map', () => {
  it('government places are "Kurnool" plus what they are, each once', async () => {
    const names = buildPlaces(await loadRealMapWithTerrain()).map((p) => p.en);
    for (const n of ['Railway Station', 'Bus Stand', 'Government Hospital', 'Medical College', 'District Court', 'Municipal Corporation', 'One Town Police Station']) {
      expect(names.filter((q) => q === `Kurnool ${n}`), n).toHaveLength(1);
    }
    expect(names.filter((n) => /Police Station$/.test(n) && !n.startsWith('Kurnool '))).toEqual([]);
    expect(names.filter((n) => /Rayala|Vaidya/.test(n))).toEqual([]);
  }, 30000);

  it('pins every public building once, and not the parts of a campus', async () => {
    const map = await loadRealMapWithTerrain();
    const places = buildPlaces(map);
    expect(map.civic?.length).toBeGreaterThan(0);
    for (const s of map.civic!) expect(places.filter((p) => p.en === s.name), s.name).toHaveLength(s.group === 'campus' ? 0 : 1);
  }, 30000);
});
