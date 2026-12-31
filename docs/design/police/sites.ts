// Each station standing on its real spot: roads and houses round it come from the game's own map file.
import * as THREE from 'three';
import { bungalowStation, laneStation, townStation } from './stations';

interface Site { at: string; style: string; /** middle of the plot's front edge from today's sign (m), and the turn from the way the sign faces (degrees) */ move: [number, number]; turn: number; plot: [number, number]; /** houses that make room */ out: number[]; side: 1 | -1; make: (name: string, plot: [number, number]) => THREE.Group }
export const SITES: Site[] = [
  { at: 'One Town', style: 'Big town station', move: [11, 6], turn: 90, plot: [22, 18], out: [], side: -1, make: (n, p) => townStation(n, 'One Town', undefined, p) },
  { at: 'Two Town', style: 'Big town station', move: [-2.4, 7.5], turn: -2, plot: [21, 22], out: [51968], side: -1, make: (n, p) => townStation(n, 'Two Town', { wall: 0xf0cfc0, trim: 0xf8efe2, band: 0x9a5a50 }, p) },
  { at: 'Four Town', style: 'Big town station', move: [-17, 2], turn: 0, plot: [24, 22], out: [], side: -1, make: (n, p) => townStation(n, 'Four Town', { wall: 0xd5e3dc, trim: 0xf6f5ea, band: 0x2f6e6a }, p) },
  { at: 'Rural', style: 'Old bungalow', move: [2.1, 0.1], turn: 0, plot: [17, 15], out: [], side: 1, make: (n, p) => bungalowStation(n, 'Rural', undefined, p) },
  { at: 'Taluk', style: 'Old bungalow', move: [-2, -2], turn: 0, plot: [14, 12], out: [56917], side: 1, make: (n, p) => bungalowStation(n, 'Taluk', { wall: 0xe9ddc0, trim: 0xfaf5e6, band: 0x54704a }, p) },
  { at: 'Three Town', style: 'Narrow lane station', move: [-9, -1], turn: 0, plot: [11, 15], out: [34069], side: 1, make: (n, p) => laneStation(n, 'Three Town', undefined, 'town', p) },
  { at: 'Traffic', style: 'Narrow lane station', move: [14.9, 16.0], turn: 86, plot: [11, 15], out: [], side: 1, make: (n, p) => laneStation(n, 'Traffic', { wall: 0xf6f3e6, trim: 0xe3dfd2, band: 0x33475f }, 'traffic', p) },
  { at: 'Women', style: 'Narrow lane station', move: [10, 10], turn: -30, plot: [11, 15], out: [], side: 1, make: (n, p) => laneStation(n, 'Women', { wall: 0xfaeef0, trim: 0xf3dbe2, band: 0xb03a72 }, 'women', p) },
];
interface MapFile { police: { name: string; x: number; z: number; a: number }[]; roads: { width: number; kind: string; pts: [number, number][] }[]; buildings: { p: number[]; h: number }[] }
let map: MapFile | null = null;
export async function loadMap(): Promise<void> {
  const r = await fetch('/map/kurnool.json');
  if (!r.ok) throw new Error(`The map file did not load (${r.status})`);
  map = (await r.json()) as MapFile;
}
/** What was found when the station was put down: metres from the plot to the nearest road edge and house. */
export const report: string[] = [];

export function siteScene(i: number): THREE.Object3D[] {
  if (!map) throw new Error('Load the map first');
  const s = SITES[i], here = map.police.find((p) => p.name.includes(s.at));
  if (!here) throw new Error(`No station ${s.at} on the map`);
  const a = here.a + THREE.MathUtils.degToRad(s.turn), ox = here.x + s.move[0], oz = here.z + s.move[1], c = Math.cos(a), n = Math.sin(a);
  /** Map to picture: the plot's front edge at 0, its front towards +z. */
  const to = (x: number, z: number): [number, number] => { const dx = x - ox, dz = z - oz; return [dx * c - dz * n, dx * n + dz * c]; };
  const out: THREE.Object3D[] = [], [w, d] = s.plot, FAR = 75, group = s.make(here.name, s.plot);
  out.push(group);
  const mat = (tint: number, up = 0): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color: tint, polygonOffset: up > 0, polygonOffsetFactor: -up, polygonOffsetUnits: -up });
  const land = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), mat(0xcdbfa2));
  land.position.y = -0.03; land.receiveShadow = true; out.push(land);
  // Roads: one strip for each stretch and a round end at each bend.
  const inPlot = (x: number, z: number): boolean => Math.abs(x) < w / 2 && z < 0 && z > -d;
  let road = 1e9;
  for (const r of map.roads) {
    const pts = r.pts.map((p) => to(p[0], p[1]));
    for (let k = 0; k + 1 < pts.length; k++) {
      const [p, q] = [pts[k], pts[k + 1]], long = Math.hypot(q[0] - p[0], q[1] - p[1]), t = THREE.MathUtils.clamp(-(p[0] * (q[0] - p[0]) + p[1] * (q[1] - p[1])) / (long * long || 1), 0, 1);
      if (Math.hypot(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) > 130) continue;
      for (let e = 0; e <= long; e += 0.5) { const x = p[0] + ((q[0] - p[0]) * e) / long, z = p[1] + ((q[1] - p[1]) * e) / long, gx = Math.max(0, Math.abs(x) - w / 2), gz = Math.max(0, z, -d - z); road = Math.min(road, Math.hypot(gx, gz) - r.width / 2); }
      for (const [extra, tint, y] of [[1.6, 0xb7ae9e, -0.02], [0, 0x6a6c72, 0.0]] as const) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(r.width + extra, long).rotateX(-Math.PI / 2), mat(tint, extra ? 1 : 3)), ball = new THREE.Mesh(new THREE.CircleGeometry((r.width + extra) / 2, 24).rotateX(-Math.PI / 2), mat(tint, extra ? 1 : 3));
        m.position.set((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2); m.rotation.y = Math.atan2(q[0] - p[0], q[1] - p[1]); ball.position.set(q[0], y, q[1]); m.receiveShadow = ball.receiveShadow = true; out.push(m, ball);
      }
    }
  }
  const tints = [0xe9d8b4, 0xd9b79a, 0xc9d8d4, 0xefd9c6, 0xd8cfe0, 0xe8dcae, 0xe6e2d8], gone: string[] = [];
  let house = 1e9;
  map.buildings.forEach((b, id) => {
    let x = 0, z = 0;
    const pts: [number, number][] = [];
    for (let k = 0; k < b.p.length; k += 2) { x += b.p[k]; z += b.p[k + 1]; pts.push(to(x / 10, z / 10)); }
    if (Math.min(...pts.map((p) => Math.hypot(p[0], p[1] + 8))) > FAR) return;
    let gap = 1e9, hit = false;
    pts.forEach((p, k) => { const q = pts[(k + 1) % pts.length]; for (let e = 0; e < 1; e += 0.05) { const gx = p[0] + (q[0] - p[0]) * e, gz = p[1] + (q[1] - p[1]) * e; if (inPlot(gx, gz)) hit = true; gap = Math.min(gap, Math.hypot(Math.max(0, Math.abs(gx) - w / 2), Math.max(0, gz, -d - gz))); } });
    if (s.out.includes(id) || (s.at === 'Rural' && hit)) { gone.push(`${id} (${b.h} m high)`); return; }
    if (hit) gone.push(`IN THE WAY: ${id}`);
    house = Math.min(house, gap);
    const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1]))), m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: b.h, bevelEnabled: false }).rotateX(-Math.PI / 2), [mat(0xefe8da), mat(tints[id % 7])]);
    m.castShadow = m.receiveShadow = true;
    out.push(m);
  });
  report[i] = `${s.at}: road ${road.toFixed(1)} m, nearest house ${house.toFixed(1)} m, taken away: ${gone.join(', ') || 'nothing'}`;
  return out;
}
