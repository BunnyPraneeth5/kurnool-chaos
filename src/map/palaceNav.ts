import type { MapData, Pt } from './types';
import { F0, F1, palaceAt, yardY } from './palace';

// Ways through the boss's palace for his guards (task A.7a part 2): points on the floor and the
// straight lines between them that a person can walk. tests/gang.test.ts walks every line both ways.

export type Level = 0 | 1 | 2;

/** name: [a, b, level]; the yard is 0, the ground floor 1, upstairs 2 (plan axes as in palace.ts). */
export const NAV_POINTS = {
  ramp: [0, 26, 0], gate: [0, 19, 0], front: [0, 13, 0],
  cornerL: [-14, 7.2, 0], cornerR: [14, 7.2, 0],
  sideL: [-18.4, 5, 0], sideR: [18.4, 5, 0], midL: [-19.3, -5, 0], midR: [19.3, -5, 0],
  backL: [-19.8, -13.5, 0], backR: [19.8, -13, 0], laneL: [-17.4, -20.4, 0], laneR: [17.2, -20.4, 0], lane: [-6.4, -20.4, 0],
  porch: [0, 7.4, 1], porchL: [-7, 7, 1], porchR: [7, 7, 1],
  hall: [0, 1.8, 1], hallL: [-6.6, 2.4, 1], hallR: [6.6, 2.4, 1], hallLL: [-11.5, -0.4, 1], hallRR: [10, -0.4, 1], foot: [14.4, -0.8, 1],
  courtF: [0, -3.8, 1], courtFL: [-3, -4.7, 1], courtFR: [3, -4.7, 1], courtL: [-3.4, -7, 1], courtR: [3.4, -7, 1],
  courtBL: [-3, -9.3, 1], courtBR: [3, -9.3, 1], courtB: [0, -10.4, 1],
  kitchenF: [-11.5, -3.2, 1], kitchen: [-9.2, -7, 1], kitchenB: [-11.5, -11, 1],
  guardDoor: [10, -2.6, 1], guardF: [8, -3.4, 1], guard: [8, -7.2, 1], guardM: [10, -8, 1], guardB: [10, -10.4, 1],
  throne: [0, -13.8, 1], throneL: [-11.5, -14.4, 1], throneR: [10, -14.4, 1], backDoor: [-6.4, -16.6, 1],
  landing: [14.4, -10.9, 2], landingB: [10.2, -10.6, 2], landingM: [10.25, -7, 2], ante: [10.25, 1.5, 2],
  bossR: [7.2, 1.5, 2], bossS: [6.8, 3, 2], bossF: [2.4, 2.9, 2], boss: [0, 1, 2], bossB: [-2.6, -0.95, 2], bossL: [-8, -0.95, 2], bossLL: [-8, 1.5, 2],
  balcony: [0, 7, 2], bed: [-11.4, 1.2, 2], bedB: [-11.5, -3.6, 2], cash: [-12, -9.4, 2],
  roofL: [-11.8, -13.4, 2], roof: [0, -13.4, 2], roofR: [10, -13.4, 2],
} as const satisfies Record<string, readonly [number, number, Level]>;
export type NavName = keyof typeof NAV_POINTS;

export const NAV_LINES: readonly (readonly NavName[])[] = [
  ['ramp', 'gate', 'front', 'porch', 'hall', 'courtF'],
  ['porchL', 'cornerL', 'sideL', 'midL', 'backL', 'laneL', 'lane', 'laneR', 'backR', 'midR', 'sideR', 'cornerR', 'porchR'],
  ['porchL', 'hallL', 'hall', 'hallR', 'porchR'],
  ['porchL', 'porch', 'porchR'],
  ['hallL', 'hallLL', 'kitchenF', 'kitchen', 'kitchenB', 'throneL', 'throne', 'throneR', 'guardB', 'guardM', 'guard', 'guardF', 'guardDoor', 'hallRR', 'hallR'],
  ['hallRR', 'foot', 'landing', 'landingB', 'landingM', 'ante', 'bossR', 'bossS', 'bossF', 'boss', 'bossB', 'bossL', 'bossLL', 'bed', 'bedB', 'cash', 'roofL', 'roof', 'roofR', 'landingB'],
  ['courtF', 'courtFL', 'courtL', 'courtBL', 'courtB', 'courtBR', 'courtR', 'courtFR', 'courtF'],
  ['courtL', 'kitchen'], ['courtR', 'guard'], ['courtB', 'throne', 'backDoor', 'lane'], ['throneL', 'backDoor'],
  ['bossF', 'balcony', 'boss'],
];

export interface NavPoint {
  x: number;
  z: number;
  y: number;
}

export class PalaceNav {
  readonly names = Object.keys(NAV_POINTS) as NavName[];
  readonly points: NavPoint[];
  /** next[i][j]: the point to go to first on the shortest way from i to j */
  private readonly next: Int16Array[];

  constructor(map: MapData) {
    const floor = yardY(map), up = [0, F0, F1], n = this.names.length;
    this.points = this.names.map((name) => {
      const [a, b, level] = NAV_POINTS[name];
      const [x, z]: Pt = palaceAt(map, a, b);
      return { x, z, y: floor + up[level] };
    });
    const dist = Array.from({ length: n }, () => new Float64Array(n).fill(Infinity));
    this.next = Array.from({ length: n }, () => new Int16Array(n).fill(-1));
    for (let i = 0; i < n; i++) {
      dist[i][i] = 0;
      this.next[i][i] = i;
    }
    for (const line of NAV_LINES) for (let k = 1; k < line.length; k++) {
      const i = this.index(line[k - 1]), j = this.index(line[k]), p = this.points[i], q = this.points[j];
      dist[i][j] = dist[j][i] = Math.hypot(p.x - q.x, p.z - q.z, p.y - q.y);
      this.next[i][j] = j;
      this.next[j][i] = i;
    }
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const d = dist[i][k] + dist[k][j];
      if (d >= dist[i][j]) continue;
      dist[i][j] = d;
      this.next[i][j] = this.next[i][k];
    }
  }

  index(name: NavName): number {
    return this.names.indexOf(name);
  }

  at(name: NavName): NavPoint {
    return this.points[this.index(name)];
  }

  /** The first point on the way from i to j (j itself when they are neighbours, -1 if there is no way). */
  step(i: number, j: number): number {
    return this.next[i][j];
  }

  /** Points on the floor at height y, nearest to (x, z) first. */
  near(x: number, z: number, y: number, count: number): number[] {
    return this.points
      .map((p, i) => ({ i, d: Math.hypot(p.x - x, p.z - z), up: Math.abs(p.y - y) }))
      .filter((p) => p.up < 1.6)
      .sort((p, q) => p.d - q.d)
      .slice(0, count)
      .map((p) => p.i);
  }
}
