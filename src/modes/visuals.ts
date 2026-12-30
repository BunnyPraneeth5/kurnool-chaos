import * as THREE from 'three';
import { VEHICLES, type VehicleType } from '../vehicles/params';
import { whenHdr } from '../world/hdr';
import { groundY } from '../map/terrain';
import { garageBeacon } from '../assets/garageVehicles';
import { AMBULANCE_BAR, bodyScale, setPoliceBody } from '../vehicles/models';

// World pieces for game rounds: a light pillar over the current hunt target
// (seen over the buildings and through the fog) and a police light bar.

export class Beacon {
  private readonly group = new THREE.Group();
  private readonly pillarMat: THREE.MeshBasicMaterial;
  private readonly ringMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Scene, colour = 0xffc247) {
    this.pillarMat = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.35, depthWrite: false, fog: false });
    this.ringMat = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 220, 12, 1, true), this.pillarMat);
    pillar.position.y = 110;
    const ring = new THREE.Mesh(new THREE.RingGeometry(26, 30, 40).rotateX(-Math.PI / 2), this.ringMat);
    ring.position.y = 0.3;
    this.group.add(pillar, ring);
    this.group.visible = false;
    this.group.renderOrder = 2;
    scene.add(this.group);
  }

  set(target: { x: number; z: number } | null, timeMs: number): void {
    this.group.visible = !!target;
    if (!target) return;
    this.group.position.set(target.x, groundY(target.x, target.z), target.z); // on hills too
    this.pillarMat.opacity = 0.28 + 0.12 * Math.sin(timeMs / 300);
  }
}

// One shared light bar look, cloned per car; the flashing changes shared materials.
const red = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
const blue = new THREE.MeshBasicMaterial({ color: 0x2a5cff });
let signMat: THREE.MeshBasicMaterial | null = null;

function policeSign(): THREE.MeshBasicMaterial {
  if (signMat) return signMat;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#f4f4f4';
    g.fillRect(0, 0, 128, 32);
    g.fillStyle = '#1b2a6b';
    g.font = 'bold 24px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('POLICE', 64, 17);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  signMat = new THREE.MeshBasicMaterial({ map: tex });
  return signMat;
}

const BAR = 'policebar';

function makeBar(type: VehicleType): THREE.Group {
  const g = new THREE.Group();
  g.name = BAR;
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.3), red);
  l.position.x = 0.42;
  const r = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.3), blue);
  r.position.x = -0.42;
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.32), policeSign());
  g.add(l, r, sign);
  // On the roof (above the rider's head on a bike), narrower on small vehicles.
  const t = VEHICLES[type];
  g.position.set(0, type === 'bike' ? 2.15 : t.roof + 0.1, type === 'car' ? -0.2 : type === 'lorry' ? 2.75 : 0);
  g.scale.x = Math.min(1, t.w / 1.5);
  return g;
}

// The cop car is the garage police car (Bunny 2026-12-14), its own red and blue roof pods
// flashing in step with the light bars: two tiny textures, swapped on one shared material.
function beaconTex(left: number[], right: number[]): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([...left, 255, ...right, 255]), 2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
const beaconA = beaconTex([255, 36, 36], [16, 36, 92]);
const beaconB = beaconTex([100, 16, 16], [40, 130, 255]);
const beaconMat = new THREE.MeshBasicMaterial({ map: beaconA });

function policeCarBar(): THREE.Object3D {
  const pods = garageBeacon('police');
  if (!pods) throw new Error('The police car has no roof lights');
  pods.material = beaconMat;
  pods.name = BAR;
  pods.scale.setScalar(bodyScale('car', 'police'));
  return pods;
}

// The ambulance's roof pods flash red and white (police: red and blue) at 300 ms (police 220 ms),
// so the two never flash in step. Shared by every ambulance: two flash textures and an off one on
// one "on" material and one "off" material.
const ambuA = beaconTex([255, 36, 36], [110, 110, 120]);
const ambuB = beaconTex([100, 16, 16], [255, 255, 255]);
const ambuOff = beaconTex([150, 30, 30], [120, 120, 126]);
const ambuOnMat = new THREE.MeshBasicMaterial({ map: ambuA });
const ambuOffMat = new THREE.MeshBasicMaterial({ map: ambuOff });
// Flashing lights and signs glow with high graphics.
whenHdr((on) => {
  for (const m of [red, blue, beaconMat, ambuOnMat]) m.color.set(m === red ? 0xff2a2a : m === blue ? 0x2a5cff : 0xffffff).multiplyScalar(on ? 5 : 1);
});
/** Milliseconds per flash phase of the ambulance lights. */
export const AMBULANCE_FLASH_MS = 300;

/** Switch an ambulance's roof lights on (flashing) or off. Safe on any vehicle (nothing happens off an ambulance). */
export function setAmbulanceLights(mesh: THREE.Object3D | null | undefined, on: boolean): void {
  const bar = mesh?.getObjectByName(AMBULANCE_BAR) as THREE.Mesh | undefined;
  if (!bar) return;
  const next = on ? ambuOnMat : ambuOffMat;
  if (bar.material === next) return;
  // The first time, drop the pods' own material: every ambulance shares these two.
  if (bar.material !== ambuOnMat && bar.material !== ambuOffMat) (bar.material as THREE.Material).dispose();
  bar.material = next;
}

/** Add or remove the light bar on a vehicle; a car becomes the police car. */
export function setPoliceLook(car: THREE.Object3D | null | undefined, on: boolean): void {
  if (!car) return;
  const type = (car.userData.vehicle as VehicleType | undefined) ?? 'car';
  const bar = car.getObjectByName(BAR);
  if (on && !bar) car.add(type === 'car' ? policeCarBar() : makeBar(type));
  else if (!on && bar) car.remove(bar);
  if (type === 'car') setPoliceBody(car, on);
}

/** Flash all light bars (call once per frame). */
export function flashLightBars(timeMs: number): void {
  const phase = Math.floor(timeMs / 220) % 2 === 0;
  red.color.setHex(phase ? 0xff2a2a : 0x4a0d0d);
  blue.color.setHex(phase ? 0x10164a : 0x2a5cff);
  beaconMat.map = phase ? beaconA : beaconB;
  ambuOnMat.map = Math.floor(timeMs / AMBULANCE_FLASH_MS) % 2 === 0 ? ambuA : ambuB;
}
