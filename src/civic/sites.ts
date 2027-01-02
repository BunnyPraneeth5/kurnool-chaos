import type { MapData } from '../map/types';
import { plantCampus } from './campusLand';
import { clearPlots, fromPlot, onPlot, type Plot } from '../police/sites';

// Where the hospitals, the government buildings and the government schools and colleges stand
// (Bunny, 2027-01-01). Like the police stations (police/sites.ts) each has a plot: the middle of its
// front edge and the way it looks at the road. The plots were measured on the map: no road, pole or
// place of worship is on them. When the map is loaded the houses and trees there make room, once.

/** `campus`: a part of a bigger place, with no pin and no name on the map of its own. */
export type CivicGroup = 'hospital' | 'office' | 'school' | 'campus';

interface Place {
  id: string;
  group: CivicGroup;
  name: string;
  /** the middle of the front edge, and the way it looks: forward = (sin a, cos a) */
  at: readonly [x: number, z: number, a: number];
  /** along the road, and back from it (m) */
  plot: [number, number];
  /** a hospital: where along its front you get up; in the middle if not given */
  up?: number;
}

/** Where gate D stands along the college's wall. */
export const GATE_D_X = -30.6;

export const PLACES = [
  { id: 'general', group: 'hospital', name: 'Kurnool Government Hospital', at: [2133.3, -1114.9, 1.4883], plot: [90, 102], up: -44 },
  { id: 'theatres', group: 'campus', name: 'Kurnool Government Hospital: theatres', at: [1984.5, -1084.9, -0.158], plot: [72, 86] },
  { id: 'hospitalWall', group: 'campus', name: 'Kurnool Government Hospital: wall', at: [2159, -1087, 1.5708], plot: [164, 13] },
  { id: 'hospitalGarden', group: 'campus', name: 'Kurnool Government Hospital: gardens', at: [2043.6, -1066.1, 2.984], plot: [204, 39] },
  { id: 'emergency', group: 'campus', name: 'Kurnool Government Hospital: emergency', at: [2081, -996.1, 3.0571], plot: [110, 51] },
  { id: 'motherChild', group: 'campus', name: 'Kurnool Government Hospital: mother and child', at: [2089, -897, -0.07], plot: [76, 34] },
  { id: 'wards', group: 'campus', name: 'Kurnool Government Hospital: wards', at: [1961, -1011, 2.981], plot: [82, 96] },
  { id: 'childrensBlock', group: 'campus', name: 'Kurnool Government Hospital: children’s block', at: [1855.9, -1040.3, 2.9845], plot: [62, 37] },
  { id: 'mindCare', group: 'campus', name: 'Kurnool Government Hospital: mind care', at: [1788.2, -1053.8, 2.9845], plot: [46, 28] },
  { id: 'isolation', group: 'campus', name: 'Kurnool Government Hospital: isolation', at: [1846.0, -951.2, -0.1571], plot: [54, 26] },
  { id: 'mortuary', group: 'campus', name: 'Kurnool Government Hospital: mortuary', at: [1788.2, -940.6, -0.1571], plot: [32, 23] },
  { id: 'kitchen', group: 'campus', name: 'Kurnool Government Hospital: kitchen', at: [1824.5, -1116.2, -0.1571], plot: [116, 32] },
  { id: 'restHouse', group: 'campus', name: 'Kurnool Government Hospital: family rest house', at: [2030.2, -807.0, -0.0524], plot: [62, 30] },
  { id: 'medicineShops', group: 'campus', name: 'Kurnool Government Hospital: medicine shops', at: [2195.0, -735.0, 1.5708], plot: [58, 22] },
  { id: 'southWall', group: 'campus', name: 'Kurnool Government Hospital: gate E', at: [2183.6, -887.6, 1.897], plot: [46, 13] },
  { id: 'staffQuartersA', group: 'campus', name: 'Kurnool Government Hospital: staff quarters 1', at: [1902.1, -875.8, 2.9322], plot: [44, 20] },
  { id: 'staffQuartersB', group: 'campus', name: 'Kurnool Government Hospital: staff quarters 2', at: [1918.1, -835.8, 2.9322], plot: [92, 20] },
  { id: 'staffQuartersC', group: 'campus', name: 'Kurnool Government Hospital: staff quarters 3', at: [2034.9, -758.0, 3.0543], plot: [42, 20] },
  { id: 'girlsHostel1', group: 'campus', name: 'Kurnool Medical College: girls hostel 1', at: [1821.0, -1589.4, 1.6057], plot: [60, 22] },
  { id: 'girlsHostel2', group: 'campus', name: 'Kurnool Medical College: girls hostel 2', at: [1831.0, -1588.6, -1.5359], plot: [60, 22] },
  { id: 'boysHostels', group: 'campus', name: 'Kurnool Medical College: boys hostels', at: [1695.5, -1391.9, 3.0718], plot: [54, 72] },
  { id: 'boysHostel3', group: 'campus', name: 'Kurnool Medical College: boys hostel 3', at: [1691.0, -1236.7, 1.5010], plot: [44, 38] },
  { id: 'boysHostel4', group: 'campus', name: 'Kurnool Medical College: boys hostel 4', at: [1723.7, -1143.6, 1.4137], plot: [52, 44] },
  { id: 'doctorsHouses', group: 'campus', name: 'Kurnool Medical College: doctors colony', at: [1702.3, -1577.0, 3.4383], plot: [66, 46] },
  { id: 'policeHospital', group: 'hospital', name: 'Kurnool Police Hospital', at: [2660.9, -2888.2, 2.961], plot: [32, 26] },
  { id: 'southTown', group: 'hospital', name: 'Tolakari Veedhi Hospital', at: [2892.7, 881.9, 2.757], plot: [28, 24] },
  { id: 'glass', group: 'hospital', name: 'Chukkala Veedhi Hospital', at: [-587.1, -1739.9, 1.553], plot: [44, 40] },
  { id: 'urbanClinic', group: 'hospital', name: 'Kurnool Urban Health Centre 2', at: [1109.2, 490.2, 2.962], plot: [20, 18] },
  { id: 'eye', group: 'hospital', name: 'Velugu Chavadi Eye Hospital', at: [4506.8, 2404.8, -0.311], plot: [28, 24] },
  { id: 'multi', group: 'hospital', name: 'Tolakari Thodu Multispecialty Hospital', at: [3297.9, -1805.4, -1.578], plot: [24, 20] },
  { id: 'family', group: 'hospital', name: 'Malle Veedhi Hospital', at: [625.4, -3148.3, -1.457], plot: [46, 30] },
  { id: 'highway', group: 'hospital', name: 'Merupu Chavadi Hospital', at: [-1835.1, -5506.1, -2.236], plot: [38, 28] },
  { id: 'bones', group: 'hospital', name: 'Vennela Veedhi Orthopaedic Hospital', at: [1767.8, -2064, -2.649], plot: [24, 18] },

  { id: 'collectorate', group: 'office', name: 'Kurnool District Collectorate', at: [2312.1, -981.5, -1.684], plot: [198, 104] },
  { id: 'municipal', group: 'office', name: 'Kurnool Municipal Corporation', at: [2218.1, -3096.6, 2.954], plot: [78, 52] },
  { id: 'court', group: 'office', name: 'Kurnool District Court', at: [2998.2, -3085.5, 3.029], plot: [62, 50] },
  { id: 'post', group: 'office', name: 'Kurnool Post Office', at: [2971, -2652.5, -2.583], plot: [38, 32] },
  { id: 'parishad', group: 'office', name: 'Kurnool Zilla Parishad', at: [2134.6, -2160.5, 1.556], plot: [52, 38] },
  { id: 'museum', group: 'office', name: 'Kurnool Archaeological Museum', at: [2026.6, -1698.9, 0.065], plot: [44, 40] },
  { id: 'science', group: 'office', name: 'Kurnool Science Museum', at: [2391.2, -2614, 2.802], plot: [34, 28] },
  { id: 'library', group: 'office', name: 'Kurnool Medical College Library', at: [2124, -1312.3, 2.132], plot: [42, 30] },

  { id: 'highSchool', group: 'school', name: 'Kurnool High School', at: [2757, -2512, 0.152], plot: [46, 20] },
  { id: 'juniorCollege', group: 'school', name: 'Kurnool Junior College', at: [2750, -2622, -2.543], plot: [46, 22] },
  { id: 'degreeCollege', group: 'school', name: 'Kurnool Degree College', at: [2829, -2718, -2.543], plot: [54, 26] },
  { id: 'medicalCollege', group: 'school', name: 'Kurnool Medical College', at: [2150.5, -1391, 1.5708], plot: [56, 72] },
  { id: 'collegeWall', group: 'campus', name: 'Kurnool Medical College: wall', at: [2163.8, -1390, 1.5708], plot: [168, 13] },
  { id: 'collegeOffice', group: 'campus', name: 'Kurnool Medical College: office', at: [2150.5, -1451, 1.5708], plot: [30, 56] },
  { id: 'lectureHalls', group: 'campus', name: 'Kurnool Medical College: lecture halls', at: [2038.9, -1198.3, -0.1047], plot: [51, 46] },
  { id: 'anatomy', group: 'campus', name: 'Kurnool Medical College: anatomy', at: [1981.4, -1205.1, -0.1047], plot: [34, 50] },
  { id: 'labs', group: 'campus', name: 'Kurnool Medical College: labs', at: [2004.0, -1298.0, 0.0000], plot: [120, 44] },
  { id: 'studentCentre', group: 'campus', name: 'Kurnool Medical College: student centre', at: [1976.8, -1375.0, 0.0524], plot: [54, 32] },
  { id: 'readingRoom', group: 'campus', name: 'Kurnool Medical College: reading room', at: [2049.5, -1381.0, 0.0349], plot: [42, 26] },
  { id: 'sportsCentre', group: 'campus', name: 'Kurnool Medical College: sports centre', at: [1798.0, -1500.0, 1.5708], plot: [44, 52] },
  { id: 'sportsGround', group: 'campus', name: 'Kurnool Medical College: sports ground', at: [2105.0, -1618.0, 1.5708], plot: [94, 142] },
  { id: 'collegeParking', group: 'campus', name: 'Kurnool Medical College: parking', at: [2012.0, -1482.5, 0.0000], plot: [72, 35] },
  { id: 'examHall', group: 'campus', name: 'Kurnool Medical College: exam hall', at: [1919.4, -1251.8, 2.953], plot: [70, 40] },
  { id: 'nursingCollege', group: 'school', name: 'Kurnool Nursing College', at: [1899, -1645.1, -2.66], plot: [46, 34] },
  { id: 'girlsSchool', group: 'school', name: 'Kurnool Girls High School', at: [2195.6, 664.4, -2.064], plot: [56, 40] },
  { id: 'jubileeCollege', group: 'school', name: 'Kurnool Jubilee College', at: [2112.8, 715.2, -0.466], plot: [90, 54] },
  { id: 'mensCollege', group: 'school', name: 'Kurnool Men’s College', at: [2517.4, 1349, 2.853], plot: [84, 54] },
  { id: 'womensCollege', group: 'school', name: 'Kurnool Women’s College', at: [1333.7, -2419.3, -1.73], plot: [70, 46] },
] as const satisfies readonly (Omit<Place, 'plot'> & { plot: readonly [number, number] })[];

export type CivicId = (typeof PLACES)[number]['id'];

export interface CivicSite extends Plot {
  id: CivicId;
  group: CivicGroup;
  name: string;
}

/** Every plot is on the real map only: a small test map has none of these places. */
const onMap = (map: MapData, name: string): boolean => !!map.hospitals?.some((h) => h.name === name) || !!map.cityPlaces?.some((p) => p.name === name);

/** Gate D, where the way to the Medical College ends; null on a small test map. */
export function collegeGate(map: MapData): { x: number; z: number } | null {
  const s = map.civic?.find((c) => c.id === 'collegeWall');
  if (!s) return null;
  const [x, z] = fromPlot(s, GATE_D_X, 1);
  return { x, z };
}

/** Makes room for these buildings on a map just loaded, and moves their pins to them. */
export function placeCivic(map: MapData): void {
  if (!onMap(map, 'Kurnool Government Hospital') || !onMap(map, 'Kurnool District Collectorate')) return; // a small test map
  const sites = PLACES.map((p): CivicSite => ({ id: p.id, group: p.group, name: p.name, x: p.at[0], z: p.at[1], a: p.at[2], plot: [p.plot[0], p.plot[1]] }));
  for (const s of sites) {
    const hospital = map.hospitals!.find((h) => h.name === s.name);
    if (s.group === 'hospital' && !hospital) throw new Error(`${s.name} is not on the map`);
    // Where a player gets up is looked for from the hospital's front (map/hospitals.ts).
    if (hospital) [[hospital.x, hospital.z], hospital.a] = [fromPlot(s, PLACES.find((p): p is Extract<(typeof PLACES)[number], { up: number }> => p.id === s.id && 'up' in p)?.up ?? 0, 1), s.a];
    const pin = map.cityPlaces!.find((c) => c.name === s.name);
    if (pin) [pin.x, pin.z] = fromPlot(s, 0, -s.plot[1] / 2);
  }
  map.civic = sites;
  // The college moved to the main road: its name on the map goes with it.
  const college = sites.find((s) => s.id === 'medicalCollege')!, name = map.landmarks.find((l) => l.id === 'kmc');
  if (!name) throw new Error('The Medical College is not on the map');
  [name.x, name.z] = fromPlot(college, 0, -college.plot[1] / 2);
  // The auto stand of the hospital was in the mouth of gate B: it goes before the wall, between gates A and B.
  const wall = sites.find((s) => s.id === 'hospitalWall')!, stands = map.props.autoStands;
  for (let i = 0; i < stands.length; i += 4) if (onPlot(wall, stands[i] / 10, stands[i + 1] / 10, 4)) {
    const [x, z] = fromPlot(wall, -57, 1.4);
    stands.splice(i, 3, Math.round(x * 10), Math.round(z * 10), 180);
  }
  clearPlots(map, sites);
  plantCampus(map, sites);
}
