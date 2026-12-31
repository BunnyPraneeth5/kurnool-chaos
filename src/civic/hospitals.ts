import { general } from './generalHospital';
import { family, glass, highway, policeHospital } from './hospitalLarge';
import { bones, eye, multi, southTown, urbanClinic } from './hospitalTown';
import type { Builder } from './plans';

/** The ten hospitals of the city, by the name of their plot in sites.ts. */
export const HOSPITALS = { general, policeHospital, southTown, glass, urbanClinic, eye, multi, family, highway, bones } satisfies Record<string, Builder>;
