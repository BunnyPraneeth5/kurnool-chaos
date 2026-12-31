import * as THREE from 'three';
import { whenHdr } from '../world/hdr';

// The flashing red and blue of every police vehicle: two tiny pictures (left half red, right half
// blue), swapped on one shared material.

export function beaconTex(left: number[], right: number[]): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([...left, 255, ...right, 255]), 2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
const redOn = beaconTex([255, 36, 36], [16, 36, 92]);
const blueOn = beaconTex([100, 16, 16], [40, 130, 255]);
export const flashMat = new THREE.MeshBasicMaterial({ map: redOn });
whenHdr((on) => flashMat.color.setScalar(on ? 5 : 1)); // they glow with high graphics

export function flashPolice(red: boolean): void {
  flashMat.map = red ? redOn : blueOn;
}
