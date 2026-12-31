import * as THREE from 'three';
import { POLICE_RIDER, officerLook } from '../people/cast';
import { policeBoardMat, seatedFigure, setCopBody, setRider } from '../vehicles/models';
import type { VehicleType } from '../vehicles/params';
import { flashMat } from './flash';
import { stopShape } from './fleet';

// How the computer's police vehicles look by the stars (A.15b): the kind of vehicle says which one
// it is, so friends draw the same from what is sent already (its kind, "police", "roadblock").

const PARTNER = 'partner', BOARD = 'stop board';
/** The STOP board stands this far from the middle of the vehicle, on the side you come from. */
const BOARD_M = 2.5;

function stopBoard(): THREE.Object3D {
  const { body, flash } = stopShape();
  const board = new THREE.Mesh(body, policeBoardMat());
  if (flash) board.add(new THREE.Mesh(flash, flashMat));
  board.name = BOARD;
  board.position.x = BOARD_M;
  board.rotation.y = Math.PI / 2;
  return board;
}

/** `block`: parked across the road with a STOP board. `out`: its officers got out (the van's doors are open). */
export function setCopLook(mesh: THREE.Object3D, block: boolean, out: boolean): void {
  const type = mesh.userData.vehicle as VehicleType;
  setCopBody(mesh, block || out);
  setRider(mesh, type !== 'bike' ? officerLook('constable') : out ? null : POLICE_RIDER);
  mesh.getObjectByName(PARTNER)?.removeFromParent();
  if (type === 'car' && !block && !out) {
    const partner = seatedFigure(type, 1, officerLook('inspector'), 'policeJeep');
    partner.name = PARTNER;
    mesh.add(partner);
  }
  if (!block) dropBoard(mesh);
  else if (!mesh.getObjectByName(BOARD)) mesh.add(stopBoard());
}

/** The STOP board is gone (someone drove into the roadblock). */
export function dropBoard(mesh: THREE.Object3D): void {
  mesh.getObjectByName(BOARD)?.removeFromParent();
}
