import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { DRIVE_END, palaceAt } from '../src/map/palace';
import { HOME_LOT } from '../src/map/villaHome';
import { LOTS, lotPoint, villaAt } from '../src/map/villas';
import type { ChaseCamera as Camera } from '../src/player/chaseCamera';
import type { MapData, Pt } from '../src/map/types';

// The camera must not shake while you walk about indoors (Bunny, 2026-12-31).
let map: MapData, world: CollisionWorld, ChaseCamera: typeof Camera;
beforeAll(async () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
  ({ ChaseCamera } = await import('../src/player/chaseCamera'));
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
}, 60000);

/** Walk these points at walking speed, turning like a person: how the picture jumps, frame by frame (m). */
function shake(pts: Pt[], fps: number, v = 3.2): { worst: number; jumps: number; through: number; frames: number } {
  const cam = new THREE.PerspectiveCamera(58, 16 / 9), chase = new ChaseCamera(cam), dt = 1 / fps;
  let [x, z] = pts[0], k = 1, y = world.heightAt(x, z);
  let a = Math.atan2(pts[1][0] - x, pts[1][1] - z);
  chase.snap({ x, y, z, a, speed: 0 }, world);
  const places: THREE.Vector3[] = [], aims: THREE.Vector3[] = [], feet: THREE.Vector3[] = [];
  let through = 0;
  for (let i = 0; i < 60 * fps && k < pts.length; i++) {
    const dx = pts[k][0] - x, dz = pts[k][1] - z, d = Math.hypot(dx, dz), turn = Math.atan2(Math.sin(Math.atan2(dx, dz) - a), Math.cos(Math.atan2(dx, dz) - a));
    a += Math.max(-3 * dt, Math.min(3 * dt, turn));
    const go = Math.abs(turn) > 0.3 ? 0 : Math.min(d, v * dt);
    x += (dx / (d || 1)) * go;
    z += (dz / (d || 1)) * go;
    y = world.heightAt(x, z, y, true);
    if (d < 0.05) k++;
    chase.update(dt, { x, y, z, a, speed: go / dt }, world);
    places.push(cam.position.clone());
    aims.push(cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(3).add(cam.position));
    feet.push(new THREE.Vector3(x, y, z));
    if (world.closeWalls(x, z) && world.collide(cam.position.x, cam.position.z, 0.02, cam.position.y).hit) through++;
  }
  // How suddenly the picture moves (camera place, and a point 3 m ahead of it), beyond steady motion.
  let worst = 0, jumps = 0;
  for (const seen of [places, aims]) for (let i = 2; i < seen.length; i++) {
    const j = seen[i].clone().addScaledVector(seen[i - 1], -2).add(seen[i - 2]).length();
    worst = Math.max(worst, j);
    if (j > 0.06) jumps++;
  }
  return { worst, jumps, through, frames: places.length };
}

const home = (...p: Pt[]): Pt[] => p.map(([a, b]) => villaAt(map, ...lotPoint(LOTS[HOME_LOT], a, b)));
const palace = (...p: Pt[]): Pt[] => p.map(([a, b]) => palaceAt(map, a, b));
const WALKS: Record<string, () => Pt[]> = {
  'into your home and to the bed': () => home([-1.6, 20], [-1.6, 2.6], [-5.4, 1.6], [-5.4, -1.5], [-6.2, -3]),
  'from the garden to the cupboard and back out': () => home([-1.6, 14], [-1.6, 1], [2.6, 1], [2.6, -1.5], [2.6, 1], [-1.6, 1], [-1.6, 12]),
  "through the boss's palace": () => palace([0, DRIVE_END + 2], [0, -3], [3, -4], [3, -10], [0, -11], [0, -14], [2, -15.2]),
};

describe('the camera indoors', () => {
  for (const [name, path] of Object.entries(WALKS)) for (const fps of [30, 60]) {
    // It used to jump 2 to 6 m at a door, and to step about on nearly every tenth picture.
    it(`does not shake: ${name}, ${fps} pictures a second`, () => {
      const s = shake(path(), fps);
      expect(s.frames).toBeGreaterThan(fps * 3);
      expect(s.worst, JSON.stringify(s)).toBeLessThan(1);
      expect(s.jumps / s.frames, JSON.stringify(s)).toBeLessThan(fps === 60 ? 0.05 : 0.2);
      expect(s.through, 'pictures from inside a wall').toBeLessThan(3);
    });
  }
});
