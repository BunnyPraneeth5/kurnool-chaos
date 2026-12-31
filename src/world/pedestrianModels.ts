import * as THREE from 'three';
import { softRound } from './soft';

// The people on the footpaths themselves are drawn by src/people/crowd.ts.

/** The soft shade under every pedestrian: one draw call. */
export function createPedestrianShade(capacity: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: softRound(), color: 0x140f1c, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    capacity,
  );
  mesh.name = 'pedestrian shade';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  return mesh;
}
