import { expect, it } from 'vitest';
import { VEHICLES, vehicleColour } from '../src/vehicles/params';

// SUVs are ordinary vehicles (Bunny, 2026-12-13): many colours, but never the gang convoy's white.
it('ordinary SUVs come in several colours and never in gang white', () => {
  const colours = new Set(Array.from({ length: 10 }, (_, i) => vehicleColour('suv', i)));
  expect(colours.size).toBeGreaterThanOrEqual(4);
  expect(colours.has(0xffffff)).toBe(false);
  expect(VEHICLES.suv.name).toBe('SUV');
});
