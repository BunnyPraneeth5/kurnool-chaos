import * as THREE from 'three';
import { groundY } from '../map/terrain';
import type { MapData } from '../map/types';
import { buildParkedModel } from './models';

/** Parked city dressing uses the shared one-mesh models, culled individually by the camera. */
export function buildParkedScenery(map: MapData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'parked-vehicle-scenery';
  for (const { kind, x, z, a } of map.parkedScenery ?? []) {
    const mesh = buildParkedModel(kind);
    mesh.name = kind;
    mesh.position.set(x, groundY(x, z), z);
    mesh.rotation.y = a;
    group.add(mesh);
  }
  return group;
}
