import * as THREE from 'three';
import { surface } from '../world/surfaces';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type GarageId =
  | 'auto'
  | 'bossSuv'
  | 'driftCoupe'
  | 'streetfighter'
  | 'police'
  | 'ambulance'
  | 'expressBus'
  | 'lorry'
  | 'bicycle'
  | 'bullockCart'
  | 'familyCar'
  | 'cityBus'
  | 'scooter';

export const GARAGE_IDS: readonly GarageId[] = [
  'auto',
  'bossSuv',
  'driftCoupe',
  'streetfighter',
  'police',
  'ambulance',
  'expressBus',
  'lorry',
  'bicycle',
  'bullockCart',
  'familyCar',
  'cityBus',
  'scooter',
];

export const GARAGE_PART = {
  fixed: 0,
  paint: 1,
  headlight: 2,
  tail: 3,
} as const;

export type GaragePart = (typeof GARAGE_PART)[keyof typeof GARAGE_PART];

export const GARAGE_COLOURS: Record<GarageId, readonly number[]> = {
  auto: [0xf2c230, 0x2f9e5b],
  bossSuv: [0xb9bec6, 0x24252b, 0x7a2533, 0x2a3a66, 0x6b6f78, 0xffffff],
  driftCoupe: [0xe4573d, 0xf2b33d, 0x3d8fd6, 0xeae3d6, 0x34304a, 0x49b08c, 0xb25fc4, 0xf08a5d],
  streetfighter: [0xd13b32, 0x232833, 0x2c66c4],
  police: [0xf2f4f7],
  ambulance: [0xf5f7fa],
  expressBus: [0xc6352e],
  lorry: [0xe0762c, 0x2d5fa8, 0xb8452f],
  bicycle: [0x337986, 0x8a2f2b, 0x232833],
  bullockCart: [0x9a6139],
  familyCar: [0xe4573d, 0xf2b33d, 0x3d8fd6, 0xeae3d6, 0x34304a, 0x49b08c, 0xb25fc4, 0xf08a5d],
  cityBus: [0xc7392f, 0x2f7d5a, 0xd8d3c4],
  scooter: [0x1e8f4e, 0xf2c230, 0xe8452c, 0x2c66c4],
};

/** Real vehicle dimensions (metres) matched to the merged garage geometries. */
export const GARAGE_SIZE: Record<GarageId, { len: number; w: number; h: number }> = {
  auto: { len: 2.93, w: 1.62, h: 2.12 },
  bossSuv: { len: 4.65, w: 2.18, h: 2.15 },
  driftCoupe: { len: 4.59, w: 2.15, h: 1.30 },
  streetfighter: { len: 2.01, w: 0.88, h: 1.19 },
  police: { len: 4.66, w: 2.18, h: 2.85 },
  ambulance: { len: 5.15, w: 2.30, h: 2.53 },
  expressBus: { len: 6.99, w: 2.78, h: 3.24 },
  lorry: { len: 7.61, w: 2.82, h: 3.10 },
  bicycle: { len: 2.03, w: 0.60, h: 1.03 },
  bullockCart: { len: 4.95, w: 2.30, h: 1.83 },
  familyCar: { len: 4.30, w: 1.89, h: 1.50 },
  cityBus: { len: 9.68, w: 2.62, h: 3.20 },
  scooter: { len: 1.85, w: 0.69, h: 1.18 },
};

/** Seat cushion-top hip spots (seat 0 = driver on -X side for RHD), in each model's own space. */
export const GARAGE_SEATS: Record<GarageId, readonly (readonly [number, number, number])[]> = {
  familyCar: [
    [-0.38, 0.54, 0.08],
    [0.38, 0.54, 0.08],
    [-0.38, 0.54, -0.78],
    [0.38, 0.54, -0.78],
  ],
  driftCoupe: [
    [-0.38, 0.64, -0.09],
    [0.38, 0.64, -0.09],
  ],
  bossSuv: [
    [-0.44, 1.11, 0.00],
    [0.44, 1.11, 0.00],
    [-0.44, 1.11, -0.88],
    [0.44, 1.11, -0.88],
  ],
  police: [
    [-0.44, 1.11, 0.00],
    [0.44, 1.11, 0.00],
    [-0.44, 1.11, -0.88],
    [0.44, 1.11, -0.88],
  ],
  ambulance: [
    [-0.48, 1.25, 0.96],
    [0.48, 1.25, 0.96],
    [0, 1.05, -0.95],
  ],
  auto: [
    [0, 0.74, 0.30],
    [-0.34, 0.79, -0.72],
    [0.34, 0.79, -0.72],
  ],
  streetfighter: [
    [0, 0.83, -0.25],
    [0, 0.94, -0.59],
  ],
  scooter: [
    [0, 0.80, -0.03],
    [0, 0.80, -0.35],
  ],
  bicycle: [[0, 0.95, -0.33]],
  lorry: [
    [-0.62, 1.95, 2.24],
    [0, 1.95, 2.24],
    [0.62, 1.95, 2.24],
  ],
  cityBus: [
    [-0.68, 1.44, 3.55],
    [0.66, 1.38, 2.40],
    [-0.66, 1.38, 1.40],
    [0.66, 1.38, 1.40],
    [-0.66, 1.38, 0.40],
    [0.66, 1.38, 0.40],
    [-0.66, 1.38, -0.60],
    [0.66, 1.38, -1.60],
  ],
  expressBus: [
    [-0.60, 1.39, 1.54],
    [0.60, 1.39, 0.76],
    [-0.60, 1.39, -0.02],
    [0.60, 1.39, -0.02],
    [-0.60, 1.39, -0.80],
    [0.60, 1.39, -0.80],
    [-0.60, 1.39, -1.58],
    [0.60, 1.39, -1.58],
  ],
  bullockCart: [
    [0, 1.28, -0.54],
    [-0.44, 0.93, -1.15],
    [0.44, 0.93, -1.15],
  ],
};

// =========================================================================
// 1. SHARED 1024x1024 CANVAS ATLAS (PLATES, LIVERIES, CROSSES, SIGNS)
// =========================================================================

const ATLAS_SIZE = 1024;

type AtlasSlot =
  | 'white'
  | 'policeLivery'
  | 'ambulanceSide'
  | 'cross'
  | 'busBanner'
  | 'busDest'
  | 'cityBusDest'
  | 'cityBusBanner'
  | 'lorrySign'
  | 'scooterBox'
  | 'plateAuto'
  | 'plateBoss'
  | 'plateDrift'
  | 'plateBike'
  | 'platePolice'
  | 'plateAmbu'
  | 'plateBus'
  | 'plateLorry'
  | 'plateFamily'
  | 'plateCityBus'
  | 'plateScooter';

interface SlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
  pad: number;
}

const SLOTS: Record<AtlasSlot, SlotRect> = {
  policeLivery: { x: 0, y: 0, w: 1024, h: 192, pad: 2 },
  ambulanceSide: { x: 0, y: 196, w: 1024, h: 192, pad: 2 },
  busBanner: { x: 0, y: 392, w: 1024, h: 112, pad: 2 },
  busDest: { x: 0, y: 508, w: 460, h: 128, pad: 2 },
  cityBusDest: { x: 468, y: 508, w: 492, h: 128, pad: 2 },
  white: { x: 964, y: 508, w: 56, h: 128, pad: 4 },
  cross: { x: 0, y: 640, w: 128, h: 128, pad: 2 },
  lorrySign: { x: 136, y: 640, w: 288, h: 128, pad: 2 },
  scooterBox: { x: 432, y: 640, w: 288, h: 128, pad: 2 },
  cityBusBanner: { x: 728, y: 640, w: 292, h: 128, pad: 2 },
  plateAuto: { x: 4, y: 776, w: 200, h: 72, pad: 1 },
  plateBoss: { x: 208, y: 776, w: 200, h: 72, pad: 1 },
  plateDrift: { x: 412, y: 776, w: 200, h: 72, pad: 1 },
  plateBike: { x: 616, y: 776, w: 200, h: 72, pad: 1 },
  platePolice: { x: 820, y: 776, w: 200, h: 72, pad: 1 },
  plateAmbu: { x: 4, y: 856, w: 200, h: 72, pad: 1 },
  plateBus: { x: 208, y: 856, w: 200, h: 72, pad: 1 },
  plateLorry: { x: 412, y: 856, w: 200, h: 72, pad: 1 },
  plateFamily: { x: 616, y: 856, w: 200, h: 72, pad: 1 },
  plateCityBus: { x: 820, y: 856, w: 200, h: 72, pad: 1 },
  plateScooter: { x: 4, y: 936, w: 200, h: 72, pad: 1 },
};

const WHITE_UV: readonly [number, number] = [
  (SLOTS.white.x + SLOTS.white.w * 0.5) / ATLAS_SIZE,
  1 - (SLOTS.white.y + SLOTS.white.h * 0.5) / ATLAS_SIZE,
];

function drawPlate(
  ctx: CanvasRenderingContext2D,
  slot: SlotRect,
  text: string,
  bg = '#F2C94C',
  fg = '#14171A',
): void {
  const refW = 320;
  const refH = 104;
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / refW, slot.h / refH);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, refW, refH);
  ctx.strokeStyle = '#1E2228';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, refW - 8, refH - 8);
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(10, 10, 34, refH - 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 13px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IND', 27, refH / 2 + 12);
  ctx.fillStyle = fg;
  ctx.font = '800 38px Inter, system-ui, sans-serif';
  ctx.fillText(text, refW / 2 + 14, refH / 2 + 2);
  ctx.restore();
}

function drawPoliceLivery(ctx: CanvasRenderingContext2D, slot: SlotRect): void {
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / 1024, slot.h / 256);
  ctx.fillStyle = '#F2F4F7';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#193770';
  ctx.fillRect(0, 156, 1024, 52);
  ctx.fillStyle = '#C9242E';
  ctx.fillRect(0, 126, 1024, 24);
  ctx.beginPath();
  ctx.moveTo(760, 256);
  ctx.lineTo(830, 0);
  ctx.lineTo(875, 0);
  ctx.lineTo(805, 256);
  ctx.fillStyle = '#193770';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(820, 256);
  ctx.lineTo(890, 0);
  ctx.lineTo(920, 0);
  ctx.lineTo(850, 256);
  ctx.fillStyle = '#C9242E';
  ctx.fill();
  ctx.font = '800 94px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#193770';
  ctx.fillText('POLICE', 420, 82);
  ctx.restore();
}

function drawAmbulanceSide(ctx: CanvasRenderingContext2D, slot: SlotRect): void {
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / 1024, slot.h / 256);
  ctx.fillStyle = '#F5F7FA';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.fillStyle = '#D92B2B';
  ctx.fillRect(0, 104, 1024, 62);
  ctx.fillStyle = '#1A8C8C';
  ctx.fillRect(0, 172, 1024, 34);
  ctx.beginPath();
  ctx.moveTo(780, 256);
  ctx.lineTo(855, 0);
  ctx.lineTo(905, 0);
  ctx.lineTo(830, 256);
  ctx.fillStyle = '#1A8C8C';
  ctx.fill();
  ctx.font = '800 54px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('AMBULANCE', 430, 136);
  ctx.restore();
}

function drawCross(ctx: CanvasRenderingContext2D, slot: SlotRect): void {
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / 256, slot.h / 256);
  ctx.fillStyle = '#F5F7FA';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#D92B2B';
  ctx.fillRect(94, 34, 68, 188);
  ctx.fillRect(34, 94, 188, 68);
  ctx.restore();
}

function drawBusBanner(ctx: CanvasRenderingContext2D, slot: SlotRect): void {
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / 1024, slot.h / 140);
  ctx.fillStyle = '#EFE3C6';
  ctx.fillRect(0, 0, 1024, 140);
  ctx.fillStyle = '#C6352E';
  ctx.fillRect(0, 0, 1024, 16);
  ctx.fillRect(0, 124, 1024, 16);
  ctx.font = '800 58px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2A2220';
  ctx.fillText('RAYALASEEMA EXPRESS', 512, 72);
  ctx.restore();
}

function drawBusDest(ctx: CanvasRenderingContext2D, slot: SlotRect): void {
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / 512, slot.h / 128);
  ctx.fillStyle = '#1E2228';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#756244';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.font = '800 74px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFD166';
  ctx.fillText('KURNOOL', 256, 67);
  ctx.restore();
}

function drawLorrySign(ctx: CanvasRenderingContext2D, slot: SlotRect): void {
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / 512, slot.h / 224);
  ctx.fillStyle = '#F2C230';
  ctx.fillRect(0, 0, 512, 224);
  ctx.fillStyle = '#C6352E';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillRect(0, 198, 512, 26);
  ctx.strokeStyle = '#1E2228';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 208);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#193770';
  ctx.font = '800 50px Inter, system-ui, sans-serif';
  ctx.fillText('HORN  OK  PLEASE', 256, 86);
  ctx.fillStyle = '#C6352E';
  ctx.font = '800 38px Inter, system-ui, sans-serif';
  ctx.fillText('KURNOOL GOODS', 256, 152);
  ctx.restore();
}

function drawCityBusDest(ctx: CanvasRenderingContext2D, slot: SlotRect): void {
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / 512, slot.h / 128);
  ctx.fillStyle = '#181C22';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#8F7444';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFE082';
  ctx.font = '800 36px Inter, system-ui, sans-serif';
  ctx.fillText('BUS STAND', 256, 44);
  ctx.fillStyle = '#FFD166';
  ctx.font = '800 34px Inter, system-ui, sans-serif';
  ctx.fillText('KONDAREDDY BURUJU', 256, 88);
  ctx.restore();
}

function drawCityBusBanner(ctx: CanvasRenderingContext2D, slot: SlotRect): void {
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / 512, slot.h / 128);
  ctx.fillStyle = '#F2EAD6';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#C7392F';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillRect(0, 110, 512, 18);
  ctx.font = '800 42px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#22262C';
  ctx.fillText('KURNOOL CITY', 256, 65);
  ctx.restore();
}

function drawScooterBox(ctx: CanvasRenderingContext2D, slot: SlotRect): void {
  ctx.save();
  ctx.translate(slot.x, slot.y);
  ctx.scale(slot.w / 512, slot.h / 224);
  ctx.fillStyle = '#176D3B';
  ctx.fillRect(0, 0, 512, 224);
  ctx.fillStyle = '#FFD21F';
  ctx.fillRect(0, 180, 512, 44);
  ctx.strokeStyle = '#0F3D22';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 208);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 72px Inter, system-ui, sans-serif';
  ctx.fillText('SEEMA ZIP', 256, 92);
  ctx.fillStyle = '#14171A';
  ctx.font = '800 28px Inter, system-ui, sans-serif';
  ctx.fillText('HOT PARCELS · KURNOOL', 256, 202);
  ctx.restore();
}

function paintVehicleAtlas(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

  drawPoliceLivery(ctx, SLOTS.policeLivery);
  drawAmbulanceSide(ctx, SLOTS.ambulanceSide);
  drawBusBanner(ctx, SLOTS.busBanner);
  drawBusDest(ctx, SLOTS.busDest);
  drawCityBusDest(ctx, SLOTS.cityBusDest);
  drawCityBusBanner(ctx, SLOTS.cityBusBanner);
  drawCross(ctx, SLOTS.cross);
  drawLorrySign(ctx, SLOTS.lorrySign);
  drawScooterBox(ctx, SLOTS.scooterBox);

  drawPlate(ctx, SLOTS.plateAuto, 'AP 21 CHAOS');
  drawPlate(ctx, SLOTS.plateBoss, 'AP 21 BOSS');
  drawPlate(ctx, SLOTS.plateDrift, 'AP 21 DRFT', '#F4F6F8', '#14171A');
  drawPlate(ctx, SLOTS.plateBike, 'AP 21 RIDE', '#F4F6F8', '#14171A');
  drawPlate(ctx, SLOTS.platePolice, 'AP 21 COPS', '#F4F6F8', '#14171A');
  drawPlate(ctx, SLOTS.plateAmbu, 'AP 21 MEDS', '#F4F6F8', '#14171A');
  drawPlate(ctx, SLOTS.plateBus, 'AP 21 RUSH');
  drawPlate(ctx, SLOTS.plateLorry, 'AP 21 LOAD');
  drawPlate(ctx, SLOTS.plateFamily, 'AP 21 CITY', '#F4F6F8', '#14171A');
  drawPlate(ctx, SLOTS.plateCityBus, 'AP 21 TOWN');
  drawPlate(ctx, SLOTS.plateScooter, 'AP 21 ZIPS', '#F4F6F8', '#14171A');
}

function createVehicleAtlas(): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_SIZE;
  canvas.height = ATLAS_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context not available for vehicle atlas');
  paintVehicleAtlas(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const vehicleAtlas = createVehicleAtlas();

export const garageMaterial: THREE.Material = surface(new THREE.MeshLambertMaterial({
  vertexColors: true,
  map: vehicleAtlas,
}), 'vehicle');

// =========================================================================
// 2. MERGED GEOMETRY BUILDER
// =========================================================================

type Vec3 = readonly [number, number, number];

class GeometryBuilder {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3(1, 1, 1);
  private readonly tmpCol = new THREE.Color();

  push(pos: Vec3 = [0, 0, 0], rot: Vec3 = [0, 0, 0]): void {
    const top = this.stack[this.stack.length - 1];
    this.tmpPos.set(pos[0], pos[1], pos[2]);
    this.tmpEuler.set(rot[0], rot[1], rot[2], 'XYZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    this.stack.push(top.clone().multiply(this.tmpMat));
  }

  pop(): void {
    if (this.stack.length <= 1) throw new Error('Matrix stack underflow');
    this.stack.pop();
  }

  add(
    geom: THREE.BufferGeometry,
    colorHex: number,
    pos: Vec3 = [0, 0, 0],
    rot: Vec3 = [0, 0, 0],
    slot?: AtlasSlot,
    part: GaragePart = GARAGE_PART.fixed,
  ): void {
    this.tmpPos.set(pos[0], pos[1], pos[2]);
    this.tmpEuler.set(rot[0], rot[1], rot[2], 'XYZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
    const world = this.stack[this.stack.length - 1].clone().multiply(this.tmpMat);

    geom.applyMatrix4(world);
    const nonIdx = geom.index ? geom.toNonIndexed() : geom;
    if (nonIdx !== geom) geom.dispose();

    if (!nonIdx.attributes.normal) nonIdx.computeVertexNormals();
    for (const key of Object.keys(nonIdx.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        nonIdx.deleteAttribute(key);
      }
    }

    const posAttr = nonIdx.attributes.position;
    const count = posAttr.count;
    let uvAttr = nonIdx.attributes.uv as THREE.BufferAttribute | undefined;
    if (!uvAttr) {
      uvAttr = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
      nonIdx.setAttribute('uv', uvAttr);
    }

    if (slot) {
      const s = SLOTS[slot];
      const u0 = (s.x + s.pad) / ATLAS_SIZE;
      const u1 = (s.x + s.w - s.pad) / ATLAS_SIZE;
      const vTop = 1 - (s.y + s.pad) / ATLAS_SIZE;
      const vBot = 1 - (s.y + s.h - s.pad) / ATLAS_SIZE;
      for (let i = 0; i < count; i++) {
        const u = uvAttr.getX(i);
        const v = uvAttr.getY(i);
        uvAttr.setXY(i, u0 + u * (u1 - u0), vBot + v * (vTop - vBot));
      }
      this.tmpCol.setHex(0xffffff);
    } else {
      for (let i = 0; i < count; i++) {
        uvAttr.setXY(i, WHITE_UV[0], WHITE_UV[1]);
      }
      this.tmpCol.setHex(colorHex);
    }

    const cols = new Float32Array(count * 3);
    const partIds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = this.tmpCol.r;
      cols[i * 3 + 1] = this.tmpCol.g;
      cols[i * 3 + 2] = this.tmpCol.b;
      partIds[i] = part;
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    nonIdx.setAttribute('part', new THREE.BufferAttribute(partIds, 1));
    this.parts.push(nonIdx);
  }

  addExtruded(
    points: readonly (readonly [number, number])[],
    width: number,
    colorHex: number,
    bevel = 0.04,
    part: GaragePart = GARAGE_PART.fixed,
  ): void {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel * 0.85,
      bevelSegments: 1,
    });
    geom.translate(0, 0, -width / 2);
    geom.rotateY(-Math.PI / 2);
    this.add(geom, colorHex, [0, 0, 0], [0, 0, 0], undefined, part);
  }

  addWheel(opts: {
    pos: Vec3;
    rot?: Vec3;
    radius?: number;
    width?: number;
    segments?: number;
    spokes?: number;
    rimColor?: number;
    caliperColor?: number;
    neonColor?: number | null;
    neonBothSides?: boolean;
    sideSign?: number;
    isBusHub?: boolean;
  }): void {
    const {
      pos,
      rot = [0, 0, 0],
      radius = 0.36,
      width = 0.24,
      segments = 14,
      spokes = 5,
      rimColor = 0xb8c0ca,
      caliperColor = 0xd93829,
      neonColor = null,
      neonBothSides = false,
      sideSign = 1,
      isBusHub = false,
    } = opts;

    const colTire = 0x1d2024;
    const colTread = 0x16181c;
    const colDark = 0x282c33;
    const colDisc = 0x8d959e;

    this.push(pos, rot);

    // Outer tire & center tread ring
    this.add(new THREE.CylinderGeometry(radius, radius, width, segments).rotateZ(Math.PI / 2), colTire);
    this.add(
      new THREE.CylinderGeometry(radius * 1.015, radius * 1.015, width * 0.74, segments).rotateZ(Math.PI / 2),
      colTread,
    );

    // Recessed dark wheel barrel & outer alloy rim lip
    this.add(
      new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.01, segments).rotateZ(Math.PI / 2),
      colDark,
    );
    this.add(
      new THREE.TorusGeometry(radius * 0.62, radius * 0.055, 6, segments).rotateY(Math.PI / 2),
      rimColor,
      [sideSign * width * 0.48, 0, 0],
    );

    // Brake disc & caliper
    this.add(
      new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, 0.03, 12).rotateZ(Math.PI / 2),
      colDisc,
      [sideSign * width * 0.14, 0, 0],
    );
    this.add(
      new THREE.BoxGeometry(0.06, radius * 0.28, radius * 0.18),
      caliperColor,
      [sideSign * width * 0.16, radius * 0.20, -radius * 0.30],
    );

    // Hubcap + spokes or bus lug hub
    this.add(
      new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width * 0.35, 10).rotateZ(Math.PI / 2),
      rimColor,
      [sideSign * width * 0.36, 0, 0],
    );

    if (isBusHub) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.add(
          new THREE.CylinderGeometry(0.022, 0.022, 0.05, 6).rotateZ(Math.PI / 2),
          colDark,
          [sideSign * width * 0.48, Math.sin(a) * radius * 0.36, Math.cos(a) * radius * 0.36],
        );
      }
    } else {
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        this.add(
          new THREE.BoxGeometry(0.035, radius * 0.44, radius * 0.11),
          rimColor,
          [sideSign * width * 0.42, Math.sin(a) * radius * 0.34, Math.cos(a) * radius * 0.34],
          [a, 0, 0],
        );
      }
    }

    if (neonColor !== null) {
      const tube = Math.max(0.014, radius * 0.038);
      this.add(
        new THREE.TorusGeometry(radius * 0.62, tube, 6, 18).rotateY(Math.PI / 2),
        neonColor,
        [sideSign * width * 0.51, 0, 0],
      );
      if (neonBothSides) {
        this.add(
          new THREE.TorusGeometry(radius * 0.62, tube, 6, 18).rotateY(Math.PI / 2),
          neonColor,
          [-sideSign * (width * 0.51 + 0.006), 0, 0],
        );
      }
    }

    this.pop();
  }

  finish(id: GarageId, centerShift?: THREE.Vector3): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
    const merged = mergeGeometries(this.parts, false);
    for (const g of this.parts) g.dispose();
    this.parts.length = 0;
    if (!merged) throw new Error(`Could not merge geometry for ${id}`);

    merged.computeBoundingBox();
    const box = merged.boundingBox;
    if (!box) throw new Error(`Missing bounding box for ${id}`);

    const shift = centerShift
      ? centerShift.clone()
      : new THREE.Vector3(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);

    merged.translate(shift.x, shift.y, shift.z);
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return { geometry: merged, shift };
  }
}

// =========================================================================
// 3. VEHICLE BUILDERS (FAITHFUL TO GARAGE VIEWER)
// =========================================================================

const COL_CHROME = 0xd2d8e0;
const COL_HEAD = 0xfff6d6;
const COL_HEAD_COOL = 0xf8fafc;
const COL_AMBER = 0xf59e0b;
const COL_TAIL = 0xef2323;
const COL_CYAN = 0x00f3ff;
const COL_MAGENTA = 0xff28b0;
const COL_ORANGE_NEON = 0xff7b1a;
const COL_BLUE_GLOW = 0x2688ff;
const COL_TEAL_GLOW = 0x00e5d4;

function buildAuto(bodyColour: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const canopy = 0x2b2f36;
  const green = 0x2e6b47;
  const brown = 0x5c3d2e;
  const dark = 0x1e2126;
  const glass = 0x2b4657;
  const wheelR = 0.27;

  // Floorboard & floor mat
  b.add(new THREE.BoxGeometry(1.24, 0.12, 2.38), dark, [0, 0.34, -0.08]);
  b.add(new THREE.BoxGeometry(1.18, 0.04, 1.48), green, [0, 0.41, -0.02]);

  // Beveled extruded front apron
  b.addExtruded(
    [
      [0.62, 0.38],
      [1.26, 0.42],
      [1.34, 0.62],
      [1.24, 1.04],
      [0.86, 1.12],
      [0.62, 1.06],
    ],
    1.20,
    bodyColour,
    0.04,
    GARAGE_PART.paint,
  );

  // Green kick panels & side stripes
  b.add(new THREE.BoxGeometry(1.28, 0.22, 0.92), green, [0, 0.50, 0.14]);
  b.add(new THREE.BoxGeometry(1.32, 0.12, 0.98), green, [0, 0.88, -0.78]);
  b.add(new THREE.BoxGeometry(1.33, 0.04, 0.96), bodyColour, [0, 0.88, -0.78], [0, 0, 0], undefined, GARAGE_PART.paint);

  // Rear body tub + engine louvers
  b.add(new THREE.BoxGeometry(1.30, 0.72, 1.06), bodyColour, [0, 0.78, -0.80], [0, 0, 0], undefined, GARAGE_PART.paint);
  for (let i = 0; i < 4; i++) {
    b.add(new THREE.BoxGeometry(0.46, 0.03, 0.03), dark, [0, 0.62 + i * 0.08, -1.34]);
  }

  // Front grille, headlight, turn signals & taillights
  b.add(new THREE.BoxGeometry(0.28, 0.46, 0.06), dark, [0, 0.78, 1.33], [-0.14, 0, 0]);
  b.add(new THREE.CylinderGeometry(0.11, 0.12, 0.14, 12), COL_CHROME, [0, 0.74, 1.36], [Math.PI / 2, 0, 0]);
  b.add(
    new THREE.CylinderGeometry(0.088, 0.088, 0.05, 12),
    COL_HEAD,
    [0, 0.74, 1.42],
    [Math.PI / 2, 0, 0],
    undefined,
    GARAGE_PART.headlight,
  );
  for (const ax of [-0.44, 0.44]) {
    b.add(new THREE.BoxGeometry(0.18, 0.09, 0.05), COL_AMBER, [ax, 0.92, 1.30]);
    b.add(new THREE.BoxGeometry(0.14, 0.22, 0.05), COL_TAIL, [ax, 0.78, -1.35], [0, 0, 0], undefined, GARAGE_PART.tail);
  }

  // Front mudguard & telescopic forks
  b.add(new THREE.BoxGeometry(0.26, 0.08, 0.48), bodyColour, [0, 0.59, 1.12], [0.18, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.CylinderGeometry(0.032, 0.028, 0.46, 8), COL_CHROME, [-0.07, 0.46, 1.08], [0.16, 0, 0]);
  b.add(new THREE.CylinderGeometry(0.032, 0.028, 0.46, 8), COL_CHROME, [0.07, 0.46, 1.08], [0.16, 0, 0]);

  // Windshield frame, glass, wiper & side mirrors
  b.add(new THREE.BoxGeometry(0.07, 0.66, 0.07), bodyColour, [-0.58, 1.40, 0.80], [-0.26, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(0.07, 0.66, 0.07), bodyColour, [0.58, 1.40, 0.80], [-0.26, 0, 0], undefined, GARAGE_PART.paint);
  // Clear glass: only its tinted top edge is drawn, so the driver can be seen.
  b.add(new THREE.BoxGeometry(1.10, 0.10, 0.04), glass, [0, 1.65, 0.743], [-0.26, 0, 0]);
  b.add(new THREE.BoxGeometry(0.025, 0.36, 0.025), dark, [0.10, 1.28, 0.87], [-0.26, 0, -0.45]);
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), COL_CHROME, [s * 0.68, 1.48, 0.78], [0, 0, Math.PI / 2]);
    b.add(new THREE.BoxGeometry(0.06, 0.16, 0.10), dark, [s * 0.77, 1.50, 0.78]);
    b.add(new THREE.PlaneGeometry(0.08, 0.13), COL_CHROME, [s * 0.77, 1.50, 0.728], [0, Math.PI, 0]);
  }

  // Open-sided cabin pillars, grab straps, dash, handlebars & seats
  for (const px of [-0.60, 0.60]) {
    b.add(new THREE.CylinderGeometry(0.02, 0.02, 1.12, 6), dark, [px, 1.18, -0.26]);
    b.add(new THREE.TorusGeometry(0.05, 0.01, 5, 10), brown, [px * 0.72, 1.54, -0.18], [0, Math.PI / 2, 0]);
  }
  b.add(new THREE.BoxGeometry(1.06, 0.22, 0.24), dark, [0, 0.96, 0.72]);
  b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 6), COL_CHROME, [0, 0.92, 0.66], [0.22, 0, 0]);
  b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6), dark, [0, 1.08, 0.60], [0, 0, Math.PI / 2]);
  b.add(new THREE.BoxGeometry(0.42, 0.10, 0.36), brown, [0, 0.68, 0.28]);
  b.add(new THREE.BoxGeometry(0.42, 0.42, 0.09), brown, [0, 0.92, 0.12], [-0.1, 0, 0]);
  b.add(new THREE.BoxGeometry(1.14, 0.13, 0.46), brown, [0, 0.72, -0.74]);
  b.add(new THREE.BoxGeometry(1.14, 0.48, 0.12), brown, [0, 1.00, -0.96], [-0.12, 0, 0]);

  // Tarpaulin canopy; its rear window is open, so whoever sits inside can be seen from behind
  b.add(new THREE.BoxGeometry(1.26, 0.18, 1.94), canopy, [0, 1.76, -0.26]);
  b.add(new THREE.BoxGeometry(1.12, 0.10, 1.78), canopy, [0, 1.88, -0.26]);
  b.add(new THREE.BoxGeometry(1.26, 0.16, 0.10), canopy, [0, 1.16, -1.26]);
  b.add(new THREE.BoxGeometry(1.26, 0.08, 0.10), canopy, [0, 1.68, -1.26]);
  for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.16, 0.40, 0.10), canopy, [s * 0.55, 1.44, -1.26]);
  b.add(new THREE.BoxGeometry(0.10, 0.64, 0.56), canopy, [-0.59, 1.40, -0.98]);
  b.add(new THREE.BoxGeometry(0.10, 0.64, 0.56), canopy, [0.59, 1.40, -0.98]);

  // Tubular chrome roof luggage rack
  const rY = 1.99;
  for (const rx of [-0.46, 0.46]) {
    b.add(new THREE.CylinderGeometry(0.016, 0.016, 1.24, 6), COL_CHROME, [rx, rY, -0.18], [Math.PI / 2, 0, 0]);
    for (const rz of [-0.76, 0.40]) {
      b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 6), COL_CHROME, [rx, 1.93, rz]);
    }
  }
  for (let z = -0.76; z <= 0.44; z += 0.28) {
    b.add(new THREE.CylinderGeometry(0.013, 0.013, 0.94, 6), COL_CHROME, [0, rY, z], [0, 0, Math.PI / 2]);
  }

  // Rear chaos spoiler wing
  for (const sx of [-0.42, 0.42]) {
    b.add(new THREE.BoxGeometry(0.05, 0.18, 0.14), dark, [sx, 1.96, -1.16], [0.22, 0, 0]);
    b.add(new THREE.BoxGeometry(0.03, 0.12, 0.26), COL_MAGENTA, [sx * 1.52, 2.06, -1.24]);
  }
  b.add(new THREE.BoxGeometry(1.26, 0.05, 0.24), dark, [0, 2.06, -1.24], [0.15, 0, 0]);

  // Exhausts & AP 21 CHAOS plates
  for (const ex of [-0.46, 0.46]) {
    b.add(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 8), COL_CHROME, [ex, 0.34, -1.32], [Math.PI / 2, 0, 0]);
  }
  b.add(new THREE.BoxGeometry(0.46, 0.15, 0.03), 0xffffff, [0, 0.54, -1.34], [0, Math.PI, 0], 'plateAuto');
  b.add(new THREE.BoxGeometry(0.42, 0.14, 0.03), 0xffffff, [0, 0.46, 1.32], [0, 0, 0], 'plateAuto');

  // 3 wheels
  b.addWheel({ pos: [0, wheelR, 1.08], radius: wheelR, width: 0.18, spokes: 5, neonColor: COL_CYAN, sideSign: 1 });
  b.addWheel({ pos: [-0.62, wheelR, -0.82], radius: wheelR, width: 0.20, spokes: 5, neonColor: COL_MAGENTA, sideSign: -1 });
  b.addWheel({ pos: [0.62, wheelR, -0.82], radius: wheelR, width: 0.20, spokes: 5, neonColor: COL_MAGENTA, sideSign: 1 });

  // Neon doorway/roofline/skirt strips
  for (const nx of [-0.64, 0.64]) {
    b.add(new THREE.BoxGeometry(0.025, 0.025, 1.72), COL_CYAN, [nx, 1.70, -0.22]);
    b.add(new THREE.BoxGeometry(0.025, 0.94, 0.025), COL_MAGENTA, [nx, 1.22, -0.66]);
    b.add(new THREE.BoxGeometry(0.035, 0.025, 1.56), COL_CYAN, [nx * 0.90, 0.27, -0.04]);
  }

  return b.finish('auto');
}

function buildBossSuv(bodyColour: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const charcoal = 0x272b31;
  const silver = 0xb8c0ca;
  const seat = 0x3d3532;
  const glass = 0x223645;
  const wheelR = 0.41;

  // Chassis, bumpers, skid plate & bullbar
  b.add(new THREE.BoxGeometry(1.78, 0.24, 4.18), charcoal, [0, 0.52, 0]);
  b.add(new THREE.BoxGeometry(1.94, 0.28, 0.28), charcoal, [0, 0.54, 2.12]);
  b.add(new THREE.BoxGeometry(1.94, 0.28, 0.26), charcoal, [0, 0.54, -2.10]);
  b.add(new THREE.BoxGeometry(0.96, 0.14, 0.30), silver, [0, 0.39, 2.08], [0.32, 0, 0]);
  b.add(new THREE.CylinderGeometry(0.036, 0.036, 1.24, 8), charcoal, [0, 0.96, 2.30], [0, 0, Math.PI / 2]);
  b.add(new THREE.CylinderGeometry(0.036, 0.036, 1.30, 8), charcoal, [0, 0.68, 2.30], [0, 0, Math.PI / 2]);
  for (const bx of [-0.52, 0.52]) {
    b.add(new THREE.CylinderGeometry(0.038, 0.038, 0.44, 8), charcoal, [bx, 0.80, 2.28]);
    b.add(new THREE.TorusGeometry(0.045, 0.015, 6, 10), silver, [bx * 0.72, 0.44, 2.26]);
  }

  // Extruded lower body & hood scoop
  b.addExtruded(
    [
      [-2.06, 0.54],
      [2.08, 0.54],
      [2.10, 1.12],
      [1.96, 1.24],
      [0.98, 1.28],
      [0.98, 1.22],
      [-2.06, 1.22],
    ],
    1.80,
    bodyColour,
    0.04,
    GARAGE_PART.paint,
  );
  b.add(new THREE.BoxGeometry(0.58, 0.11, 0.64), bodyColour, [0, 1.30, 1.44], [0, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(0.46, 0.06, 0.06), charcoal, [0, 1.30, 1.75]);

  // Roof & A/B/C/D pillars
  b.add(new THREE.BoxGeometry(1.76, 0.14, 2.86), bodyColour, [0, 1.92, -0.50], [0, 0, 0], undefined, GARAGE_PART.paint);
  for (const px of [-0.84, 0.84]) {
    b.add(new THREE.BoxGeometry(0.10, 0.74, 0.12), bodyColour, [px, 1.56, 0.88], [-0.24, 0, 0], undefined, GARAGE_PART.paint);
    b.add(new THREE.BoxGeometry(0.10, 0.68, 0.12), bodyColour, [px, 1.56, 0.12], [0, 0, 0], undefined, GARAGE_PART.paint);
    b.add(new THREE.BoxGeometry(0.10, 0.68, 0.12), bodyColour, [px, 1.56, -0.82], [0, 0, 0], undefined, GARAGE_PART.paint);
    b.add(new THREE.BoxGeometry(0.12, 0.68, 0.22), bodyColour, [px, 1.56, -1.84], [0, 0, 0], undefined, GARAGE_PART.paint);
  }

  // Glass panes
  b.add(new THREE.BoxGeometry(1.60, 0.62, 0.04), glass, [0, 1.56, 0.90], [-0.24, 0, 0]);
  b.add(new THREE.BoxGeometry(0.04, 0.58, 2.56), glass, [-0.86, 1.56, -0.46]);
  b.add(new THREE.BoxGeometry(0.04, 0.58, 2.56), glass, [0.86, 1.56, -0.46]);
  b.add(new THREE.BoxGeometry(1.54, 0.58, 0.04), glass, [0, 1.56, -1.90]);

  // Interior
  b.add(new THREE.BoxGeometry(1.62, 0.28, 0.42), charcoal, [0, 1.18, 0.68]);
  b.add(new THREE.TorusGeometry(0.16, 0.025, 6, 12), charcoal, [-0.46, 1.38, 0.46], [0.55, 0, 0]);
  for (const sz of [0.02, -0.86]) {
    for (const sx of [-0.44, 0.44]) {
      b.add(new THREE.BoxGeometry(0.52, 0.12, 0.44), seat, [sx, 1.04, sz]);
      b.add(new THREE.BoxGeometry(0.52, 0.50, 0.12), seat, [sx, 1.32, sz - 0.18], [-0.12, 0, 0]);
      b.add(new THREE.BoxGeometry(0.24, 0.16, 0.09), seat, [sx, 1.64, sz - 0.22]);
    }
  }

  // Running boards, door handles, mirrors, wipers & fender flares
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.14, 0.06, 2.04), charcoal, [s * 0.98, 0.44, -0.02]);
    for (const hz of [0.44, -0.44]) {
      b.add(new THREE.BoxGeometry(0.05, 0.05, 0.16), charcoal, [s * 0.94, 1.10, hz]);
    }
    b.add(new THREE.BoxGeometry(0.18, 0.16, 0.12), charcoal, [s * 1.00, 1.38, 0.84]);
    b.add(new THREE.PlaneGeometry(0.14, 0.12), COL_CHROME, [s * 1.00, 1.38, 0.778], [0, Math.PI, 0]);
  }
  for (const wx of [-0.38, 0.38]) {
    b.add(new THREE.BoxGeometry(0.025, 0.36, 0.025), charcoal, [wx, 1.34, 0.98], [-0.24, 0, -0.45]);
  }
  for (const wz of [1.36, -1.28]) {
    for (const wx of [-0.96, 0.96]) {
      b.add(new THREE.BoxGeometry(0.12, 0.12, 0.96), charcoal, [wx, 0.88, wz]);
      b.add(new THREE.BoxGeometry(0.12, 0.36, 0.12), charcoal, [wx, 0.66, wz + 0.44]);
      b.add(new THREE.BoxGeometry(0.12, 0.36, 0.12), charcoal, [wx, 0.66, wz - 0.44]);
    }
  }

  // 6-slat grille, lamps, exhausts & plates
  b.add(new THREE.BoxGeometry(1.02, 0.36, 0.08), charcoal, [0, 0.96, 2.09]);
  for (let i = 0; i < 6; i++) {
    b.add(new THREE.BoxGeometry(0.045, 0.28, 0.04), COL_CHROME, [-0.38 + i * 0.152, 0.96, 2.13]);
  }
  for (const hx of [-0.70, 0.70]) {
    b.add(new THREE.BoxGeometry(0.32, 0.22, 0.06), charcoal, [hx, 0.96, 2.09]);
    b.add(
      new THREE.BoxGeometry(0.24, 0.16, 0.05),
      COL_HEAD_COOL,
      [hx - (hx > 0 ? 0.03 : -0.03), 0.96, 2.12],
      [0, 0, 0],
      undefined,
      GARAGE_PART.headlight,
    );
    b.add(new THREE.BoxGeometry(0.07, 0.16, 0.05), COL_AMBER, [hx + (hx > 0 ? 0.11 : -0.11), 0.96, 2.12]);
    b.add(new THREE.BoxGeometry(0.16, 0.46, 0.06), COL_TAIL, [hx * 1.16, 1.02, -2.09], [0, 0, 0], undefined, GARAGE_PART.tail);
  }
  for (const ex of [-0.64, 0.64]) {
    b.add(new THREE.CylinderGeometry(0.042, 0.042, 0.24, 8), COL_CHROME, [ex, 0.38, -2.14], [Math.PI / 2, 0, 0]);
  }
  b.add(new THREE.BoxGeometry(0.54, 0.18, 0.03), 0xffffff, [0, 0.56, 2.27], [0, 0, 0], 'plateBoss');
  b.add(new THREE.BoxGeometry(0.54, 0.18, 0.03), 0xffffff, [0, 0.56, -2.24], [0, Math.PI, 0], 'plateBoss');

  // Roof rack + 4 rally floodlights
  const rY = 2.06;
  for (const rx of [-0.74, 0.74]) {
    b.add(new THREE.CylinderGeometry(0.02, 0.02, 2.30, 6), charcoal, [rx, rY, -0.58], [Math.PI / 2, 0, 0]);
  }
  for (let rz = -1.68; rz <= 0.56; rz += 0.54) {
    b.add(new THREE.CylinderGeometry(0.018, 0.018, 1.48, 6), charcoal, [0, rY, rz], [0, 0, Math.PI / 2]);
  }
  for (const lx of [-0.48, -0.16, 0.16, 0.48]) {
    b.add(new THREE.BoxGeometry(0.18, 0.14, 0.12), charcoal, [lx, 2.08, 0.64]);
    b.add(new THREE.BoxGeometry(0.14, 0.10, 0.04), COL_CYAN, [lx, 2.08, 0.71]);
  }

  // Rear spare & 4 off-road wheels
  b.addWheel({ pos: [0, 1.08, -2.18], rot: [0, Math.PI / 2, 0], radius: 0.38, width: 0.24, spokes: 5, sideSign: 1 });
  for (const [wx, wy, wz] of [
    [-0.92, wheelR, 1.36],
    [0.92, wheelR, 1.36],
    [-0.92, wheelR, -1.28],
    [0.92, wheelR, -1.28],
  ] as const) {
    b.addWheel({
      pos: [wx, wy, wz],
      radius: wheelR,
      width: 0.30,
      spokes: 5,
      neonColor: COL_MAGENTA,
      sideSign: wx > 0 ? 1 : -1,
    });
  }

  // Neon accents
  b.add(new THREE.BoxGeometry(0.98, 0.03, 0.03), COL_CYAN, [0, 1.15, 2.13]);
  for (const nx of [-0.90, 0.90]) {
    b.add(new THREE.BoxGeometry(0.03, 0.03, 2.74), COL_MAGENTA, [nx, 1.93, -0.50]);
    b.add(new THREE.BoxGeometry(0.04, 0.025, 2.02), COL_CYAN, [nx, 0.40, 0]);
  }

  return b.finish('bossSuv');
}

function buildDriftCoupe(bodyColour: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const carbon = 0x23262c;
  const seat = 0x2b2e35;
  const glass = 0x1c2e3c;
  const wheelR = 0.34;

  // Lower fastback body + widebody flares
  b.addExtruded(
    [
      [-2.14, 0.24],
      [2.16, 0.22],
      [2.14, 0.56],
      [1.78, 0.76],
      [0.90, 0.84],
      [-1.72, 0.88],
      [-2.12, 0.84],
    ],
    1.82,
    bodyColour,
    0.05,
    GARAGE_PART.paint,
  );
  for (const wz of [1.30, -1.26]) {
    for (const wx of [-0.95, 0.95]) {
      b.add(new THREE.BoxGeometry(0.14, 0.34, 1.04), bodyColour, [wx, 0.54, wz], [0, 0, 0], undefined, GARAGE_PART.paint);
    }
  }

  // Carbon hood, roof, splitter, skirts & diffuser
  b.add(new THREE.BoxGeometry(1.26, 0.05, 1.08), carbon, [0, 0.81, 1.34], [0.09, 0, 0]);
  b.add(new THREE.BoxGeometry(0.46, 0.05, 0.28), carbon, [0, 0.85, 1.38]);
  b.add(new THREE.BoxGeometry(1.38, 0.06, 0.96), carbon, [0, 1.27, -0.32]);
  b.add(new THREE.BoxGeometry(1.98, 0.05, 0.36), carbon, [0, 0.20, 2.08]);
  b.add(new THREE.BoxGeometry(1.96, 0.07, 2.14), carbon, [0, 0.22, 0]);
  b.add(new THREE.BoxGeometry(1.90, 0.22, 0.24), carbon, [0, 0.31, -2.08]);
  for (let fx = -0.60; fx <= 0.61; fx += 0.30) {
    b.add(new THREE.BoxGeometry(0.03, 0.16, 0.16), carbon, [fx, 0.26, -2.18]);
  }

  // Pillars & glass
  for (const px of [-0.68, 0.68]) {
    b.add(new THREE.BoxGeometry(0.08, 0.54, 0.09), bodyColour, [px, 1.04, 0.48], [-0.88, 0, 0], undefined, GARAGE_PART.paint);
    b.add(new THREE.BoxGeometry(0.09, 0.56, 0.12), bodyColour, [px, 1.04, -1.16], [0.96, 0, 0], undefined, GARAGE_PART.paint);
  }
  b.add(new THREE.BoxGeometry(1.36, 0.04, 0.92), glass, [0, 1.05, 0.48], [0.50, 0, 0]);
  b.add(new THREE.BoxGeometry(1.34, 0.04, 0.94), glass, [0, 1.05, -1.18], [-0.40, 0, 0]);
  b.add(new THREE.BoxGeometry(0.04, 0.34, 1.32), glass, [-0.74, 1.04, -0.32]);
  b.add(new THREE.BoxGeometry(0.04, 0.34, 1.32), glass, [0.74, 1.04, -0.32]);

  // Interior & roll-bar
  b.add(new THREE.BoxGeometry(1.42, 0.20, 0.36), carbon, [0, 0.80, 0.54]);
  b.add(new THREE.TorusGeometry(0.14, 0.022, 6, 12), carbon, [-0.38, 0.92, 0.34], [0.45, 0, 0]);
  for (const sx of [-0.38, 0.38]) {
    b.add(new THREE.BoxGeometry(0.44, 0.10, 0.44), seat, [sx, 0.58, -0.14]);
    b.add(new THREE.BoxGeometry(0.44, 0.52, 0.10), seat, [sx, 0.86, -0.34], [-0.20, 0, 0]);
  }
  b.add(new THREE.CylinderGeometry(0.025, 0.025, 1.18, 6), bodyColour, [0, 1.12, -0.74], [0, 0, Math.PI / 2], undefined, GARAGE_PART.paint);
  for (const rx of [-0.56, 0.56]) {
    b.add(new THREE.CylinderGeometry(0.025, 0.025, 0.52, 6), bodyColour, [rx, 0.86, -0.74], [0, 0, 0], undefined, GARAGE_PART.paint);
  }

  // GT wing
  for (const sx of [-0.54, 0.54]) {
    b.add(new THREE.BoxGeometry(0.05, 0.32, 0.16), carbon, [sx, 1.04, -1.94], [-0.14, 0, 0]);
  }
  b.add(new THREE.BoxGeometry(1.90, 0.05, 0.30), carbon, [0, 1.20, -2.02], [0.10, 0, 0]);
  for (const ex of [-0.96, 0.96]) {
    b.add(new THREE.BoxGeometry(0.04, 0.20, 0.34), carbon, [ex, 1.20, -2.02]);
    b.add(new THREE.BoxGeometry(0.02, 0.18, 0.03), COL_MAGENTA, [ex + (ex > 0 ? 0.02 : -0.02), 1.20, -2.18]);
  }

  // Mirrors, exhausts, headlights, taillights & plates
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.18, 0.08, 0.12), bodyColour, [s * 0.98, 0.90, 0.58], [0, 0, 0], undefined, GARAGE_PART.paint);
  }
  for (const ex of [-0.54, 0.54]) {
    b.add(new THREE.CylinderGeometry(0.062, 0.062, 0.26, 10), COL_CHROME, [ex, 0.30, -2.20], [Math.PI / 2, 0, 0]);
  }
  for (const hx of [-0.66, 0.66]) {
    b.add(new THREE.BoxGeometry(0.44, 0.09, 0.08), COL_CYAN, [hx, 0.64, 2.15], [0, 0, 0], undefined, GARAGE_PART.headlight);
  }
  b.add(new THREE.BoxGeometry(1.68, 0.10, 0.06), COL_TAIL, [0, 0.72, -2.15], [0, 0, 0], undefined, GARAGE_PART.tail);
  b.add(new THREE.BoxGeometry(0.48, 0.15, 0.03), 0xffffff, [0, 0.38, 2.20], [0, 0, 0], 'plateDrift');
  b.add(new THREE.BoxGeometry(0.48, 0.15, 0.03), 0xffffff, [0, 0.52, -2.18], [0, Math.PI, 0], 'plateDrift');

  // 4 alloy wheels
  for (const [wx, wy, wz] of [
    [-0.92, wheelR, 1.30],
    [0.92, wheelR, 1.30],
    [-0.92, wheelR, -1.26],
    [0.92, wheelR, -1.26],
  ] as const) {
    b.addWheel({
      pos: [wx, wy, wz],
      radius: wheelR,
      width: 0.28,
      spokes: 5,
      rimColor: 0x454b54,
      caliperColor: 0xe62e2e,
      neonColor: COL_MAGENTA,
      sideSign: wx > 0 ? 1 : -1,
    });
  }

  // Neon strips
  for (const nx of [-0.94, 0.94]) {
    b.add(new THREE.BoxGeometry(0.04, 0.025, 2.02), COL_CYAN, [nx, 0.17, 0]);
  }
  b.add(new THREE.BoxGeometry(1.56, 0.025, 0.04), COL_MAGENTA, [0, 0.17, 2.04]);
  b.add(new THREE.BoxGeometry(1.56, 0.025, 0.04), COL_MAGENTA, [0, 0.17, -2.04]);

  return b.finish('driftCoupe');
}

function buildStreetfighter(bodyColour: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const charcoal = 0x25282e;
  const white = 0xeceff4;
  const gold = 0xd4a438;
  const steel = 0xb8c0ca;
  const seat = 0x1c1f24;
  const wheelR = 0.31;

  // Front & rear wheels
  b.addWheel({
    pos: [0, wheelR, 0.70],
    radius: wheelR,
    width: 0.13,
    spokes: 6,
    rimColor: 0x262930,
    caliperColor: 0xf2741f,
    neonColor: COL_ORANGE_NEON,
    neonBothSides: true,
    sideSign: 1,
  });
  b.addWheel({
    pos: [0, wheelR, -0.68],
    radius: wheelR,
    width: 0.18,
    spokes: 6,
    rimColor: 0x262930,
    caliperColor: 0xf2741f,
    neonColor: COL_CYAN,
    neonBothSides: true,
    sideSign: 1,
  });

  // Rear paddock display stand
  b.add(new THREE.BoxGeometry(0.42, 0.03, 0.24), charcoal, [0, 0.015, -0.68]);
  b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.30, 6), charcoal, [-0.15, 0.16, -0.68]);
  b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.30, 6), charcoal, [0.15, 0.16, -0.68]);

  // Gold inverted forks + front fender
  for (const fx of [-0.10, 0.10]) {
    b.add(new THREE.CylinderGeometry(0.028, 0.024, 0.42, 8), gold, [fx, 0.74, 0.49], [-0.38, 0, 0]);
    b.add(new THREE.CylinderGeometry(0.020, 0.020, 0.36, 8), steel, [fx, 0.46, 0.61], [-0.38, 0, 0]);
  }
  b.add(new THREE.BoxGeometry(0.16, 0.06, 0.38), bodyColour, [0, 0.64, 0.70], [0.22, 0, 0], undefined, GARAGE_PART.paint);

  // Engine block, cooling fins, clutch cover & radiator
  b.add(new THREE.BoxGeometry(0.28, 0.32, 0.44), charcoal, [0, 0.48, 0.04]);
  for (let fy = 0.42; fy <= 0.62; fy += 0.05) {
    b.add(new THREE.BoxGeometry(0.32, 0.018, 0.28), steel, [0, fy, 0.08]);
  }
  b.add(new THREE.CylinderGeometry(0.10, 0.10, 0.32, 10), charcoal, [0, 0.40, 0.04], [0, 0, Math.PI / 2]);
  b.add(new THREE.BoxGeometry(0.32, 0.26, 0.06), charcoal, [0, 0.56, 0.38], [-0.25, 0, 0]);

  // Trellis frame, subframe, swingarm, monoshock & sprocket
  for (const tx of [-0.14, 0.14]) {
    b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.64, 6), charcoal, [tx, 0.68, 0.08], [1.35, 0, 0]);
    b.add(new THREE.CylinderGeometry(0.015, 0.015, 0.52, 6), COL_ORANGE_NEON, [tx * 1.05, 0.62, 0.06], [1.85, 0, 0]);
    b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 6), white, [tx * 0.82, 0.76, -0.44], [1.32, 0, 0]);
  }
  b.add(new THREE.BoxGeometry(0.24, 0.08, 0.66), charcoal, [0, 0.34, -0.36], [0.06, 0, 0]);
  b.add(new THREE.CylinderGeometry(0.036, 0.036, 0.32, 8), white, [0, 0.54, -0.24], [-0.45, 0, 0]);
  b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12), steel, [-0.11, 0.31, -0.68], [0, 0, Math.PI / 2]);

  // Fuel tank & shrouds
  b.addExtruded(
    [
      [-0.16, 0.74],
      [0.40, 0.72],
      [0.46, 0.88],
      [0.22, 0.98],
      [-0.14, 0.84],
    ],
    0.32,
    bodyColour,
    0.03,
    GARAGE_PART.paint,
  );
  for (const sx of [-0.19, 0.19]) {
    b.add(new THREE.BoxGeometry(0.06, 0.24, 0.34), bodyColour, [sx, 0.78, 0.34], [0.36, 0, 0], undefined, GARAGE_PART.paint);
  }

  // Split seat, tail cowl, taillight & plate
  b.add(new THREE.BoxGeometry(0.26, 0.09, 0.36), seat, [0, 0.78, -0.24]);
  b.add(new THREE.BoxGeometry(0.22, 0.09, 0.32), seat, [0, 0.89, -0.58], [0.22, 0, 0]);
  b.add(new THREE.BoxGeometry(0.26, 0.12, 0.44), white, [0, 0.84, -0.56], [0.22, 0, 0]);
  b.add(new THREE.BoxGeometry(0.18, 0.05, 0.05), COL_TAIL, [0, 0.90, -0.78], [0, 0, 0], undefined, GARAGE_PART.tail);
  b.add(new THREE.BoxGeometry(0.22, 0.14, 0.03), 0xffffff, [0, 0.66, -0.84], [-0.35, Math.PI, 0], 'plateBike');

  // Headlight cowl, LED headlight, dash, handlebars & mirrors
  b.add(new THREE.BoxGeometry(0.24, 0.26, 0.16), bodyColour, [0, 0.88, 0.62], [-0.22, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(0.16, 0.19, 0.05), COL_CYAN, [0, 0.88, 0.70], [-0.22, 0, 0], undefined, GARAGE_PART.headlight);
  b.add(new THREE.BoxGeometry(0.16, 0.09, 0.04), COL_CYAN, [0, 1.02, 0.52], [-0.6, 0, 0]);
  b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.74, 8), charcoal, [0, 1.00, 0.44], [0, 0, Math.PI / 2]);
  for (const mx of [-0.32, 0.32]) {
    b.add(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), charcoal, [mx, 1.08, 0.44], [0, 0, mx > 0 ? -0.35 : 0.35]);
    b.add(new THREE.BoxGeometry(0.12, 0.06, 0.04), charcoal, [mx * 1.18, 1.16, 0.44]);
  }

  // Exhaust muffler & heat shield
  b.add(new THREE.CylinderGeometry(0.052, 0.042, 0.58, 8), steel, [0.19, 0.44, -0.44], [1.26, 0, 0]);
  b.add(new THREE.BoxGeometry(0.03, 0.07, 0.32), charcoal, [0.24, 0.44, -0.42], [-0.30, 0, 0]);

  return b.finish('streetfighter');
}

function buildPolice(): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const white = 0xf2f4f7;
  const charcoal = 0x262a30;
  const seat = 0x30343b;
  const glass = 0x1e303d;
  const wheelR = 0.40;

  // Chassis, bumpers & push-bar
  b.add(new THREE.BoxGeometry(1.80, 0.22, 4.22), charcoal, [0, 0.50, 0]);
  b.add(new THREE.BoxGeometry(1.94, 0.28, 0.28), charcoal, [0, 0.52, 2.12]);
  b.add(new THREE.BoxGeometry(1.94, 0.28, 0.26), charcoal, [0, 0.52, -2.10]);
  b.add(new THREE.BoxGeometry(1.52, 0.07, 0.07), charcoal, [0, 1.00, 2.30]);
  b.add(new THREE.BoxGeometry(1.52, 0.07, 0.07), charcoal, [0, 0.68, 2.30]);
  for (const bx of [-0.56, 0.56]) {
    b.add(new THREE.BoxGeometry(0.09, 0.50, 0.09), charcoal, [bx, 0.82, 2.28]);
  }

  // Body & side POLICE livery panels
  b.addExtruded(
    [
      [-2.06, 0.54],
      [2.08, 0.54],
      [2.10, 1.14],
      [1.96, 1.24],
      [0.98, 1.26],
      [-2.06, 1.24],
    ],
    1.80,
    white,
    0.04,
  );
  b.add(new THREE.PlaneGeometry(3.40, 0.58), 0xffffff, [0.942, 0.92, -0.10], [0, Math.PI / 2, 0], 'policeLivery');
  b.add(new THREE.PlaneGeometry(3.40, 0.58), 0xffffff, [-0.942, 0.92, -0.10], [0, -Math.PI / 2, 0], 'policeLivery');

  // Roof, pillars & glass
  b.add(new THREE.BoxGeometry(1.76, 0.14, 2.86), white, [0, 1.92, -0.48]);
  for (const px of [-0.84, 0.84]) {
    b.add(new THREE.BoxGeometry(0.10, 0.72, 0.12), white, [px, 1.56, 0.90], [-0.22, 0, 0]);
    b.add(new THREE.BoxGeometry(0.10, 0.68, 0.12), white, [px, 1.56, 0.12]);
    b.add(new THREE.BoxGeometry(0.10, 0.68, 0.12), white, [px, 1.56, -0.82]);
    b.add(new THREE.BoxGeometry(0.12, 0.68, 0.22), white, [px, 1.56, -1.84]);
  }
  b.add(new THREE.BoxGeometry(1.60, 0.62, 0.04), glass, [0, 1.56, 0.92], [-0.22, 0, 0]);
  b.add(new THREE.BoxGeometry(0.04, 0.58, 2.56), glass, [-0.86, 1.56, -0.46]);
  b.add(new THREE.BoxGeometry(0.04, 0.58, 2.56), glass, [0.86, 1.56, -0.46]);
  b.add(new THREE.BoxGeometry(1.54, 0.58, 0.04), glass, [0, 1.56, -1.90]);

  // Interior
  b.add(new THREE.BoxGeometry(1.60, 0.26, 0.40), charcoal, [0, 1.18, 0.68]);
  b.add(new THREE.TorusGeometry(0.15, 0.024, 6, 12), charcoal, [-0.46, 1.38, 0.46], [0.55, 0, 0]);
  for (const sz of [0.02, -0.86]) {
    for (const sx of [-0.44, 0.44]) {
      b.add(new THREE.BoxGeometry(0.50, 0.12, 0.42), seat, [sx, 1.04, sz]);
      b.add(new THREE.BoxGeometry(0.50, 0.50, 0.11), seat, [sx, 1.32, sz - 0.18], [-0.1, 0, 0]);
    }
  }

  // Flares, mirrors, whip antenna
  for (const wz of [1.36, -1.28]) {
    for (const wx of [-0.96, 0.96]) {
      b.add(new THREE.BoxGeometry(0.11, 0.12, 0.94), charcoal, [wx, 0.88, wz]);
    }
  }
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.18, 0.16, 0.12), charcoal, [s * 1.00, 1.38, 0.84]);
  }
  b.add(new THREE.CylinderGeometry(0.008, 0.012, 0.95, 6), charcoal, [0.80, 2.38, -1.68]);

  // Rear roof rack & lightbar base + white center pod (red/blue pods are in garageBeacon)
  for (const rx of [-0.70, 0.70]) {
    b.add(new THREE.BoxGeometry(0.04, 0.04, 1.48), charcoal, [rx, 2.04, -1.04]);
  }
  for (const rz of [-1.74, -1.24, -0.74, -0.32]) {
    b.add(new THREE.BoxGeometry(1.42, 0.04, 0.04), charcoal, [0, 2.04, rz]);
  }
  b.add(new THREE.BoxGeometry(1.28, 0.07, 0.26), charcoal, [0, 2.00, 0.34]);
  b.add(new THREE.BoxGeometry(0.20, 0.13, 0.22), white, [0, 2.08, 0.34]);

  // Grille, headlights, taillights, plates & spare
  b.add(new THREE.BoxGeometry(0.98, 0.34, 0.06), charcoal, [0, 0.96, 2.11]);
  for (const hx of [-0.70, 0.70]) {
    b.add(new THREE.BoxGeometry(0.32, 0.20, 0.06), COL_HEAD_COOL, [hx, 0.96, 2.11], [0, 0, 0], undefined, GARAGE_PART.headlight);
    b.add(new THREE.BoxGeometry(0.16, 0.44, 0.06), COL_TAIL, [hx * 1.16, 1.00, -2.10], [0, 0, 0], undefined, GARAGE_PART.tail);
  }
  b.add(new THREE.BoxGeometry(0.54, 0.18, 0.03), 0xffffff, [0, 0.54, 2.28], [0, 0, 0], 'platePolice');
  b.add(new THREE.BoxGeometry(0.54, 0.18, 0.03), 0xffffff, [0, 0.54, -2.24], [0, Math.PI, 0], 'platePolice');
  b.addWheel({ pos: [0, 1.08, -2.20], rot: [0, Math.PI / 2, 0], radius: 0.37, width: 0.22, spokes: 5, sideSign: 1 });

  // 4 alloy wheels
  for (const [wx, wy, wz] of [
    [-0.92, wheelR, 1.36],
    [0.92, wheelR, 1.36],
    [-0.92, wheelR, -1.28],
    [0.92, wheelR, -1.28],
  ] as const) {
    b.addWheel({
      pos: [wx, wy, wz],
      radius: wheelR,
      width: 0.28,
      spokes: 5,
      neonColor: COL_BLUE_GLOW,
      sideSign: wx > 0 ? 1 : -1,
    });
  }

  return b.finish('police');
}

function buildAmbulance(): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const white = 0xf5f7fa;
  const dark = 0x2b3038;
  const seat = 0x3d424b;
  const glass = 0x243a47;
  const wheelR = 0.37;

  // Chassis & bumpers
  b.add(new THREE.BoxGeometry(1.88, 0.22, 4.72), dark, [0, 0.46, 0]);
  b.add(new THREE.BoxGeometry(1.98, 0.28, 0.24), dark, [0, 0.48, 2.40]);
  b.add(new THREE.BoxGeometry(1.98, 0.24, 0.32), dark, [0, 0.46, -2.42]);

  // High-roof van body
  b.addExtruded(
    [
      [-2.34, 0.52],
      [2.36, 0.52],
      [2.38, 1.06],
      [1.94, 1.32],
      [1.46, 2.24],
      [1.14, 2.34],
      [-2.22, 2.34],
      [-2.34, 2.20],
    ],
    1.88,
    white,
    0.04,
  );

  // Side livery, crosses, side windows & wing mirrors
  for (const s of [-1, 1]) {
    b.add(new THREE.PlaneGeometry(3.80, 0.62), 0xffffff, [s * 0.985, 1.06, -0.24], [0, (s * Math.PI) / 2, 0], 'ambulanceSide');
    b.add(new THREE.PlaneGeometry(0.60, 0.60), 0xffffff, [s * 0.985, 1.72, -0.68], [0, (s * Math.PI) / 2, 0], 'cross');
    b.add(new THREE.BoxGeometry(0.04, 0.56, 0.82), glass, [s * 0.97, 1.72, -1.68]);
    b.add(new THREE.BoxGeometry(0.04, 0.62, 0.78), glass, [s * 0.97, 1.66, 1.32]);
    b.add(new THREE.BoxGeometry(0.14, 0.28, 0.10), dark, [s * 1.08, 1.56, 1.78]);
  }

  // Front windshield, wipers & cab interior
  b.add(new THREE.BoxGeometry(1.74, 0.86, 0.05), glass, [0, 1.72, 1.76], [-0.46, 0, 0]);
  for (const wx of [-0.42, 0.42]) {
    b.add(new THREE.BoxGeometry(0.025, 0.40, 0.025), dark, [wx, 1.48, 1.90], [-0.46, 0, -0.4]);
  }
  b.add(new THREE.BoxGeometry(1.66, 0.26, 0.42), dark, [0, 1.24, 1.50]);
  for (const sx of [-0.48, 0.48]) {
    b.add(new THREE.BoxGeometry(0.46, 0.52, 0.14), seat, [sx, 1.44, 0.96], [-0.1, 0, 0]);
  }

  // Front cross, grille, lamps, rear doors & plates
  b.add(new THREE.PlaneGeometry(0.40, 0.40), 0xffffff, [0, 1.22, 2.22], [-1.05, 0, 0], 'cross');
  b.add(new THREE.BoxGeometry(0.96, 0.28, 0.06), dark, [0, 0.84, 2.39]);
  for (const hx of [-0.72, 0.72]) {
    b.add(new THREE.BoxGeometry(0.32, 0.20, 0.06), 0xfff9e6, [hx, 0.86, 2.39], [0, 0, 0], undefined, GARAGE_PART.headlight);
    b.add(new THREE.BoxGeometry(0.16, 0.50, 0.06), COL_TAIL, [hx * 1.22, 1.00, -2.38], [0, 0, 0], undefined, GARAGE_PART.tail);
  }
  b.add(new THREE.BoxGeometry(0.04, 1.62, 0.04), dark, [0, 1.42, -2.37]);
  for (const rx of [-0.44, 0.44]) {
    b.add(new THREE.BoxGeometry(0.68, 0.56, 0.05), glass, [rx, 1.84, -2.37]);
  }
  b.add(new THREE.PlaneGeometry(0.46, 0.46), 0xffffff, [-0.46, 1.18, -2.385], [0, Math.PI, 0], 'cross');
  b.add(new THREE.BoxGeometry(0.54, 0.18, 0.03), 0xffffff, [0, 0.50, 2.53], [0, 0, 0], 'plateAmbu');
  b.add(new THREE.BoxGeometry(0.54, 0.18, 0.03), 0xffffff, [0, 0.50, -2.59], [0, Math.PI, 0], 'plateAmbu');

  // Roof AC unit & lightbar base (flashing pods in garageBeacon)
  b.add(new THREE.BoxGeometry(0.92, 0.18, 0.86), white, [0, 2.44, -0.78]);
  b.add(new THREE.BoxGeometry(1.32, 0.07, 0.26), dark, [0, 2.40, 1.12]);

  // 4 alloy wheels
  for (const [wx, wy, wz] of [
    [-0.94, wheelR, 1.54],
    [0.94, wheelR, 1.54],
    [-0.94, wheelR, -1.44],
    [0.94, wheelR, -1.44],
  ] as const) {
    b.addWheel({
      pos: [wx, wy, wz],
      radius: wheelR,
      width: 0.26,
      spokes: 6,
      neonColor: COL_TEAL_GLOW,
      sideSign: wx > 0 ? 1 : -1,
    });
  }

  return b.finish('ambulance');
}

function buildExpressBus(): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const crimson = 0xc6352e;
  const cream = 0xefe3c6;
  const charcoal = 0x2a2e35;
  const steel = 0x9aa3ae;
  const seat = 0x5b473c;
  const glass = 0x2e4757;
  const wheelR = 0.46;

  // Chassis & bumpers
  b.add(new THREE.BoxGeometry(2.18, 0.24, 6.58), charcoal, [0, 0.62, 0]);
  b.add(new THREE.BoxGeometry(2.32, 0.26, 0.26), charcoal, [0, 0.62, 3.34]);
  b.add(new THREE.BoxGeometry(2.32, 0.26, 0.24), charcoal, [0, 0.62, -3.32]);

  // Lower crimson body, cream waist stripe & side banners
  b.add(new THREE.BoxGeometry(2.28, 0.84, 6.56), crimson, [0, 1.14, 0]);
  b.add(new THREE.BoxGeometry(2.31, 0.24, 6.59), cream, [0, 1.44, 0]);
  b.add(new THREE.PlaneGeometry(3.20, 0.23), 0xffffff, [1.16, 1.44, -0.45], [0, Math.PI / 2, 0], 'busBanner');
  b.add(new THREE.PlaneGeometry(3.20, 0.23), 0xffffff, [-1.16, 1.44, -0.45], [0, -Math.PI / 2, 0], 'busBanner');

  // Cabin pillars, header & cream roof cap (NO SPOILER)
  b.add(new THREE.BoxGeometry(0.22, 0.96, 0.32), crimson, [-1.03, 2.04, -3.12]);
  b.add(new THREE.BoxGeometry(0.22, 0.96, 0.32), crimson, [1.03, 2.04, -3.12]);
  b.add(new THREE.BoxGeometry(0.16, 0.98, 0.16), crimson, [-1.06, 2.04, 3.16], [-0.14, 0, 0]);
  b.add(new THREE.BoxGeometry(0.16, 0.98, 0.16), crimson, [1.06, 2.04, 3.16], [-0.14, 0, 0]);
  for (const pz of [-2.25, -1.35, -0.45, 0.45, 1.35, 2.25]) {
    b.add(new THREE.BoxGeometry(0.11, 0.92, 0.10), crimson, [-1.08, 2.02, pz]);
    b.add(new THREE.BoxGeometry(0.11, 0.92, 0.10), crimson, [1.08, 2.02, pz]);
  }
  b.add(new THREE.BoxGeometry(2.28, 0.16, 6.48), crimson, [0, 2.52, -0.02]);
  b.add(new THREE.BoxGeometry(2.26, 0.22, 6.46), cream, [0, 2.71, -0.02]);
  b.add(new THREE.BoxGeometry(2.04, 0.10, 6.20), cream, [0, 2.86, -0.02]);

  // Interior floor, dash, steering wheel & seats
  b.add(new THREE.BoxGeometry(2.04, 0.08, 6.20), charcoal, [0, 1.08, -0.04]);
  b.add(new THREE.BoxGeometry(1.98, 0.34, 0.46), charcoal, [0, 1.42, 2.86]);
  b.add(new THREE.TorusGeometry(0.18, 0.028, 6, 12), charcoal, [-0.62, 1.66, 2.56], [0.65, 0, 0]);
  for (let sz = 1.60; sz >= -2.60; sz -= 0.78) {
    for (const sx of [-0.60, 0.60]) {
      b.add(new THREE.BoxGeometry(0.62, 0.12, 0.38), seat, [sx, 1.32, sz]);
      b.add(new THREE.BoxGeometry(0.62, 0.48, 0.10), seat, [sx, 1.58, sz - 0.16], [-0.1, 0, 0]);
    }
  }

  // Front fascia: grille, quad headlights, indicators, split windshield, mirrors & KURNOOL destination sign
  b.add(new THREE.BoxGeometry(1.12, 0.46, 0.08), charcoal, [0, 1.08, 3.29]);
  for (let i = 0; i < 4; i++) {
    b.add(new THREE.BoxGeometry(0.98, 0.035, 0.04), steel, [0, 0.93 + i * 0.095, 3.33]);
  }
  for (const hx of [-0.74, -0.94, 0.74, 0.94]) {
    b.add(
      new THREE.CylinderGeometry(0.078, 0.078, 0.06, 10),
      0xfff5d6,
      [hx, 1.00, 3.30],
      [Math.PI / 2, 0, 0],
      undefined,
      GARAGE_PART.headlight,
    );
  }
  for (const ax of [-1.06, 1.06]) {
    b.add(new THREE.BoxGeometry(0.10, 0.15, 0.06), COL_AMBER, [ax, 1.20, 3.30]);
  }
  b.add(new THREE.BoxGeometry(2.04, 0.90, 0.05), glass, [0, 2.02, 3.20], [-0.14, 0, 0]);
  b.add(new THREE.BoxGeometry(0.08, 0.92, 0.09), charcoal, [0, 2.02, 3.21], [-0.14, 0, 0]);
  for (const wx of [-0.48, 0.48]) {
    b.add(new THREE.BoxGeometry(0.028, 0.42, 0.028), charcoal, [wx, 1.78, 3.26], [-0.14, 0, -0.35]);
  }
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.26, 0.035, 0.035), steel, [s * 1.22, 2.30, 3.22]);
    b.add(new THREE.BoxGeometry(0.10, 0.40, 0.14), charcoal, [s * 1.34, 2.10, 3.24]);
  }
  b.add(new THREE.BoxGeometry(1.30, 0.26, 0.10), charcoal, [0, 2.68, 3.21], [-0.08, 0, 0]);
  b.add(new THREE.PlaneGeometry(1.20, 0.20), 0xffffff, [0, 2.68, 3.265], [-0.08, 0, 0], 'busDest');

  // Side windows & protective bars
  b.add(new THREE.BoxGeometry(0.05, 0.86, 6.02), glass, [-1.10, 2.02, -0.02]);
  b.add(new THREE.BoxGeometry(0.05, 0.86, 6.02), glass, [1.10, 2.02, -0.02]);
  for (const gy of [1.70, 1.84]) {
    b.add(new THREE.BoxGeometry(0.024, 0.020, 5.45), steel, [-1.155, gy, -0.28]);
    b.add(new THREE.BoxGeometry(0.024, 0.020, 4.75), steel, [1.155, gy, -0.62]);
  }

  // Roof luggage carrier + side & rear ladders
  const rY = 3.06;
  for (const ry of [rY, rY + 0.16]) {
    b.add(new THREE.BoxGeometry(0.04, 0.04, 3.90), steel, [-0.90, ry, -1.02]);
    b.add(new THREE.BoxGeometry(0.04, 0.04, 3.90), steel, [0.90, ry, -1.02]);
    b.add(new THREE.BoxGeometry(1.80, 0.04, 0.04), steel, [0, ry, 0.93]);
    b.add(new THREE.BoxGeometry(1.80, 0.04, 0.04), steel, [0, ry, -2.97]);
  }
  for (let z = -2.68; z <= 0.72; z += 0.48) {
    b.add(new THREE.BoxGeometry(1.80, 0.03, 0.03), steel, [0, rY, z]);
  }
  b.add(new THREE.CylinderGeometry(0.02, 0.02, 1.54, 6), steel, [1.20, 2.28, -1.96]);
  b.add(new THREE.CylinderGeometry(0.02, 0.02, 1.54, 6), steel, [1.20, 2.28, -1.62]);
  for (let i = 0; i < 6; i++) {
    b.add(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 6), steel, [1.20, 1.62 + i * 0.26, -1.79], [Math.PI / 2, 0, 0]);
  }
  b.add(new THREE.CylinderGeometry(0.022, 0.022, 2.54, 6), steel, [0.48, 1.94, -3.34]);
  b.add(new THREE.CylinderGeometry(0.022, 0.022, 2.54, 6), steel, [0.82, 1.94, -3.34]);
  for (let i = 0; i < 9; i++) {
    b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 6), steel, [0.65, 0.82 + i * 0.28, -3.34], [0, 0, Math.PI / 2]);
  }

  // Rear window, taillights, exhausts & plates
  b.add(new THREE.BoxGeometry(1.66, 0.82, 0.06), glass, [0, 2.02, -3.26]);
  for (const tx of [-0.96, 0.96]) {
    b.add(new THREE.BoxGeometry(0.18, 0.46, 0.06), COL_TAIL, [tx, 1.08, -3.30], [0, 0, 0], undefined, GARAGE_PART.tail);
  }
  for (const ex of [-0.72, -0.60, 0.60, 0.72]) {
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.30, 8), steel, [ex, 0.42, -3.34], [Math.PI / 2, 0, 0]);
  }
  b.add(new THREE.BoxGeometry(0.62, 0.20, 0.03), 0xffffff, [0, 0.62, 3.49], [0, 0, 0], 'plateBus');
  b.add(new THREE.BoxGeometry(0.56, 0.19, 0.03), 0xffffff, [-0.50, 0.94, -3.30], [0, Math.PI, 0], 'plateBus');

  // 4 bus wheels
  for (const [wx, wy, wz] of [
    [-1.06, wheelR, 2.12],
    [1.06, wheelR, 2.12],
    [-1.06, wheelR, -1.96],
    [1.06, wheelR, -1.96],
  ] as const) {
    b.addWheel({
      pos: [wx, wy, wz],
      radius: wheelR,
      width: 0.32,
      segments: 14,
      isBusHub: true,
      neonColor: COL_CYAN,
      sideSign: wx > 0 ? 1 : -1,
    });
  }

  // Neon roofline & side underglow strips
  for (const nx of [-1.14, 1.14]) {
    b.add(new THREE.BoxGeometry(0.03, 0.03, 6.42), COL_MAGENTA, [nx, 2.61, -0.02]);
    b.add(new THREE.BoxGeometry(0.04, 0.03, 3.20), COL_CYAN, [nx * 0.96, 0.52, 0.08]);
  }

  return b.finish('expressBus');
}

function buildLorry(bodyColour: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const charcoal = 0x262a30;
  const wood = 0x8a6a45;
  const plankDark = 0x6b4f33;
  const steel = 0x9aa3ae;
  const glass = 0x243a47;
  const seat = 0x3d3532;
  const sackA = 0xdcc8a1;
  const sackB = 0xc8b288;
  const wheelR = 0.48;

  // Ladder chassis, bumpers, fuel tanks & side underrun bars
  b.add(new THREE.BoxGeometry(1.94, 0.28, 7.18), charcoal, [0, 0.78, -0.10]);
  b.add(new THREE.BoxGeometry(2.48, 0.28, 0.26), charcoal, [0, 0.62, 3.64]);
  b.add(new THREE.BoxGeometry(2.44, 0.24, 0.22), charcoal, [0, 0.68, -3.70]);
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.24, 0.24, 1.04, 10), steel, [s * 0.96, 0.66, 0.72], [Math.PI / 2, 0, 0]);
    b.add(new THREE.BoxGeometry(0.06, 0.14, 2.10), charcoal, [s * 1.16, 0.58, 0.42]);
    // Wheel mudguard arches over rear dual axles
    b.add(new THREE.BoxGeometry(0.42, 0.06, 2.38), charcoal, [s * 1.08, 1.06, -2.28]);
    // Dual chrome vertical exhaust stacks behind cab
    b.add(new THREE.CylinderGeometry(0.045, 0.045, 1.85, 8), COL_CHROME, [s * 1.08, 2.10, 1.62]);
    b.add(new THREE.CylinderGeometry(0.068, 0.068, 0.78, 8), charcoal, [s * 1.08, 1.86, 1.62]);
  }

  // Sculpted beveled forward-control cab
  b.addExtruded(
    [
      [1.76, 0.88],
      [3.68, 0.88],
      [3.70, 1.72],
      [3.42, 2.02],
      [3.22, 2.86],
      [2.86, 2.98],
      [1.78, 2.98],
    ],
    2.38,
    bodyColour,
    0.05,
    GARAGE_PART.paint,
  );

  // Cab roof carrier brow + marker lights
  b.add(new THREE.BoxGeometry(2.20, 0.14, 1.12), bodyColour, [0, 3.04, 2.40], [0, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(1.96, 0.08, 0.08), charcoal, [0, 2.96, 3.24], [-0.15, 0, 0]);
  for (const mx of [-0.72, 0, 0.72]) {
    b.add(new THREE.BoxGeometry(0.14, 0.06, 0.06), COL_AMBER, [mx, 3.06, 3.00]);
  }

  // Front grille, quad headlamps, turn signals, split windshield & cab interior
  b.add(new THREE.BoxGeometry(1.56, 0.56, 0.08), charcoal, [0, 1.38, 3.72]);
  for (let i = 0; i < 4; i++) {
    b.add(new THREE.BoxGeometry(1.38, 0.04, 0.04), COL_CHROME, [0, 1.18 + i * 0.13, 3.76]);
  }
  for (const hx of [-0.94, -1.12, 0.94, 1.12]) {
    b.add(
      new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10),
      COL_HEAD,
      [hx, 1.14, 3.73],
      [Math.PI / 2, 0, 0],
      undefined,
      GARAGE_PART.headlight,
    );
  }
  for (const ax of [-1.14, 1.14]) {
    b.add(new THREE.BoxGeometry(0.14, 0.16, 0.06), COL_AMBER, [ax, 1.44, 3.72]);
  }

  // Windshield (clear of cab bevel) + center pillar + wipers + side cab glass + mirrors
  b.add(new THREE.BoxGeometry(2.14, 0.76, 0.05), glass, [0, 2.40, 3.38], [-0.22, 0, 0]);
  b.add(new THREE.BoxGeometry(0.10, 0.78, 0.08), bodyColour, [0, 2.40, 3.39], [-0.22, 0, 0], undefined, GARAGE_PART.paint);
  for (const wx of [-0.52, 0.52]) {
    b.add(new THREE.BoxGeometry(0.03, 0.38, 0.03), charcoal, [wx, 2.18, 3.44], [-0.22, 0, -0.35]);
  }
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.05, 0.68, 0.96), glass, [s * 1.23, 2.40, 2.52]);
    b.add(new THREE.BoxGeometry(0.24, 0.035, 0.035), steel, [s * 1.28, 2.60, 3.24]);
    b.add(new THREE.BoxGeometry(0.10, 0.42, 0.14), charcoal, [s * 1.36, 2.40, 3.26]);
  }
  // Cab dash, steering wheel & bench
  b.add(new THREE.BoxGeometry(2.04, 0.28, 0.42), charcoal, [0, 1.88, 3.04]);
  b.add(new THREE.TorusGeometry(0.18, 0.028, 6, 12), charcoal, [-0.62, 2.08, 2.78], [0.65, 0, 0]);
  b.add(new THREE.BoxGeometry(2.00, 0.44, 0.48), seat, [0, 1.72, 2.24]);

  // Wooden cargo bed + painted corner/side stakes & rails + rear tailgate sign
  b.add(new THREE.BoxGeometry(2.44, 0.16, 5.12), plankDark, [0, 1.02, -1.20]);
  for (const sx of [-1.17, 1.17]) {
    b.add(new THREE.BoxGeometry(0.08, 1.46, 5.06), wood, [sx, 1.82, -1.20]);
    b.add(new THREE.BoxGeometry(0.13, 0.16, 5.14), bodyColour, [sx + Math.sign(sx) * 0.02, 1.15, -1.20], [0, 0, 0], undefined, GARAGE_PART.paint);
    b.add(new THREE.BoxGeometry(0.13, 0.16, 5.14), bodyColour, [sx + Math.sign(sx) * 0.02, 2.56, -1.20], [0, 0, 0], undefined, GARAGE_PART.paint);
  }
  b.add(new THREE.BoxGeometry(2.46, 1.46, 0.10), wood, [0, 1.82, 1.31]);
  b.add(new THREE.BoxGeometry(2.46, 1.46, 0.10), wood, [0, 1.82, -3.71]);
  b.add(new THREE.BoxGeometry(2.48, 0.16, 0.13), bodyColour, [0, 2.56, -3.71], [0, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(2.48, 0.16, 0.13), bodyColour, [0, 1.15, -3.71], [0, 0, 0], undefined, GARAGE_PART.paint);
  for (const rz of [-3.71, -2.48, -1.20, 0.08, 1.31]) {
    b.add(new THREE.BoxGeometry(2.50, 1.54, 0.12), bodyColour, [0, 1.84, rz], [0, 0, 0], undefined, GARAGE_PART.paint);
  }
  b.add(new THREE.PlaneGeometry(1.76, 0.78), 0xffffff, [0, 1.86, -3.78], [0, Math.PI, 0], 'lorrySign');

  // Stacked Sona Masuri grain sacks inside open cargo bed
  for (let row = 0; row < 4; row++) {
    const sz = -3.0 + row * 1.16;
    for (const sx of [-0.62, 0.0, 0.62]) {
      b.add(new THREE.BoxGeometry(0.56, 0.42, 0.98), (row + Math.round(sx)) % 2 === 0 ? sackA : sackB, [sx, 1.32, sz]);
    }
    for (const sx of [-0.34, 0.34]) {
      b.add(new THREE.BoxGeometry(0.58, 0.40, 0.94), row % 2 === 0 ? sackB : sackA, [sx, 1.72, sz + 0.04], [0, 0.08, 0]);
    }
  }

  // Rear taillights & AP 21 LOAD plates
  for (const tx of [-0.96, 0.96]) {
    b.add(new THREE.BoxGeometry(0.30, 0.18, 0.06), COL_TAIL, [tx, 0.86, -3.78], [0, 0, 0], undefined, GARAGE_PART.tail);
    b.add(new THREE.BoxGeometry(0.14, 0.18, 0.06), COL_AMBER, [tx + (tx > 0 ? 0.22 : -0.22), 0.86, -3.78]);
  }
  b.add(new THREE.BoxGeometry(0.60, 0.20, 0.03), 0xffffff, [0, 0.62, 3.78], [0, 0, 0], 'plateLorry');
  b.add(new THREE.BoxGeometry(0.60, 0.20, 0.03), 0xffffff, [0, 0.88, -3.79], [0, Math.PI, 0], 'plateLorry');

  // 6 Heavy-duty truck wheels (front + tandem dual rear)
  for (const [wx, wy, wz] of [
    [-1.12, wheelR, 2.70],
    [1.12, wheelR, 2.70],
    [-1.12, wheelR, -1.70],
    [1.12, wheelR, -1.70],
    [-1.12, wheelR, -2.85],
    [1.12, wheelR, -2.85],
  ] as const) {
    b.addWheel({
      pos: [wx, wy, wz],
      radius: wheelR,
      width: 0.34,
      segments: 14,
      isBusHub: true,
      neonColor: COL_AMBER,
      sideSign: wx > 0 ? 1 : -1,
    });
  }

  // Subtle neon chassis & brow strips
  for (const nx of [-1.18, 1.18]) {
    b.add(new THREE.BoxGeometry(0.03, 0.03, 2.04), COL_CYAN, [nx, 0.56, 0.42]);
  }

  return b.finish('lorry');
}

function buildBicycle(bodyColour: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const dark = 0x22262c;
  const leather = 0x5c3d2e;
  const brass = 0xd4a438;
  const wheelR = 0.34;

  // Open-centered spoked bicycle wheel helper (front & rear at z = +-0.67)
  const addBicycleWheel = (wz: number): void => {
    b.push([0, wheelR, wz]);
    b.add(new THREE.TorusGeometry(wheelR - 0.026, 0.026, 8, 18).rotateY(Math.PI / 2), 0x181a1f);
    b.add(new THREE.TorusGeometry(wheelR - 0.052, 0.014, 6, 18).rotateY(Math.PI / 2), COL_CHROME);
    b.add(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10).rotateZ(Math.PI / 2), COL_CHROME);
    b.add(new THREE.TorusGeometry(wheelR - 0.068, 0.007, 5, 18).rotateY(Math.PI / 2), COL_CYAN, [0.016, 0, 0]);
    b.add(new THREE.TorusGeometry(wheelR - 0.068, 0.007, 5, 18).rotateY(Math.PI / 2), COL_CYAN, [-0.016, 0, 0]);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      b.add(new THREE.CylinderGeometry(0.005, 0.005, (wheelR - 0.05) * 2, 5), 0xaeb6c0, [0, 0, 0], [a, 0, 0]);
    }
    b.pop();
  };

  addBicycleWheel(0.67);
  addBicycleWheel(-0.67);

  // Sleek display kickstand at rear wheel
  b.add(new THREE.BoxGeometry(0.28, 0.024, 0.16), dark, [0, 0.012, -0.67]);
  for (const sx of [-0.09, 0.09]) {
    b.add(new THREE.CylinderGeometry(0.010, 0.010, 0.34, 6), dark, [sx, 0.18, -0.67]);
  }

  // Tubular diamond frame (matching models.ts layout)
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.84, 8), bodyColour, [0, 0.72, 0.08], [Math.PI / 2 - 0.06, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.CylinderGeometry(0.019, 0.019, 0.74, 8), bodyColour, [0, 0.52, 0.21], [0.92, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8), bodyColour, [0, 0.57, -0.22], [-0.30, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.20, 8), bodyColour, [0, 0.71, 0.52], [-0.26, 0, 0], undefined, GARAGE_PART.paint);
  for (const side of [-1, 1]) {
    // Dual front fork blades
    b.add(new THREE.CylinderGeometry(0.012, 0.010, 0.44, 6), bodyColour, [side * 0.044, 0.50, 0.61], [-0.26, 0, 0], undefined, GARAGE_PART.paint);
    // Rear seat stays & chain stays
    b.add(new THREE.CylinderGeometry(0.010, 0.009, 0.56, 6), bodyColour, [side * 0.042, 0.52, -0.49], [0.76, 0, 0], undefined, GARAGE_PART.paint);
    b.add(new THREE.CylinderGeometry(0.011, 0.010, 0.58, 6), bodyColour, [side * 0.042, 0.33, -0.39], [Math.PI / 2, 0, 0], undefined, GARAGE_PART.paint);
  }

  // Front & rear curved mudguards
  for (const wz of [0.67, -0.67]) {
    for (const ang of [-0.55, 0, 0.55]) {
      const r = wheelR + 0.035;
      b.add(
        new THREE.BoxGeometry(0.07, 0.018, 0.22),
        bodyColour,
        [0, wheelR + Math.cos(ang) * r, wz + Math.sin(ang) * r],
        [ang, 0, 0],
        undefined,
        GARAGE_PART.paint,
      );
    }
  }

  // Crankset, chainring, chainguard, crank arms & pedals
  b.add(new THREE.CylinderGeometry(0.095, 0.095, 0.018, 14).rotateZ(Math.PI / 2), COL_CHROME, [0.03, 0.31, -0.11]);
  b.add(new THREE.BoxGeometry(0.03, 0.09, 0.56), dark, [0.048, 0.33, -0.38]);
  b.add(new THREE.CylinderGeometry(0.010, 0.010, 0.24, 6).rotateZ(Math.PI / 2), COL_CHROME, [0, 0.31, -0.11]);
  for (const [sx, dy, dz] of [
    [-0.12, 0.09, 0.08],
    [0.12, -0.09, -0.08],
  ] as const) {
    b.add(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 6), COL_CHROME, [sx * 0.72, 0.31 + dy * 0.5, -0.11 + dz * 0.5], [0.75, 0, 0]);
    b.add(new THREE.BoxGeometry(0.08, 0.025, 0.08), dark, [sx, 0.31 + dy, -0.11 + dz]);
  }

  // Seatpost + sprung leather saddle
  b.add(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 8), COL_CHROME, [0, 0.85, -0.31], [-0.25, 0, 0]);
  b.add(new THREE.BoxGeometry(0.17, 0.055, 0.26), leather, [0, 0.92, -0.33], [0.06, 0, 0]);
  b.add(new THREE.BoxGeometry(0.11, 0.045, 0.10), leather, [0, 0.92, -0.22], [0.06, 0, 0]);

  // Stem, swept handlebars, grips, bell, front headlamp & front basket
  b.add(new THREE.CylinderGeometry(0.013, 0.013, 0.20, 8), COL_CHROME, [0, 0.88, 0.48], [-0.26, 0, 0]);
  b.add(new THREE.CylinderGeometry(0.013, 0.013, 0.52, 8).rotateZ(Math.PI / 2), COL_CHROME, [0, 0.98, 0.46]);
  for (const sx of [-0.24, 0.24]) {
    b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 8).rotateZ(Math.PI / 2), dark, [sx, 0.98, 0.44], [0, sx > 0 ? -0.25 : 0.25, 0]);
  }
  b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.022, 10), brass, [0.11, 1.01, 0.46]);
  b.add(new THREE.CylinderGeometry(0.042, 0.048, 0.08, 10).rotateX(Math.PI / 2), COL_CHROME, [0, 0.78, 0.62]);
  b.add(
    new THREE.CylinderGeometry(0.036, 0.036, 0.02, 10).rotateX(Math.PI / 2),
    COL_HEAD,
    [0, 0.78, 0.66],
    [0, 0, 0],
    undefined,
    GARAGE_PART.headlight,
  );

  // Rear carrier rack + tail reflector
  b.add(new THREE.BoxGeometry(0.20, 0.03, 0.40), dark, [0, 0.74, -0.66]);
  for (const sx of [-0.08, 0.08]) {
    b.add(new THREE.CylinderGeometry(0.008, 0.008, 0.44, 6), dark, [sx, 0.54, -0.66], [0.04, 0, 0]);
  }
  b.add(new THREE.BoxGeometry(0.07, 0.05, 0.03), COL_TAIL, [0, 0.72, -0.87], [0, 0, 0], undefined, GARAGE_PART.tail);

  return b.finish('bicycle');
}

function buildBullockCart(): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const wood = 0x9a6139;
  const woodDark = 0x764828;
  const plankA = 0xbe8550;
  const plankB = 0xac7542;
  const iron = 0x282c33;
  const rope = 0xd8c398;
  const brass = 0xd4a438;
  const sack = 0xcbb48a;
  const hornCol = 0xf1e7c5;
  const hornTip = 0xc6352e;
  const wheelR = 0.60;

  // Multi-plank cart bed + iron under-frame & axle
  for (let i = 0; i < 5; i++) {
    const px = -0.72 + i * 0.36;
    b.add(new THREE.BoxGeometry(0.34, 0.13, 2.24), i % 2 === 0 ? plankA : plankB, [px, 0.86, -1.42]);
  }
  for (const cz of [-2.36, -1.45, -0.52]) {
    b.add(new THREE.BoxGeometry(1.88, 0.11, 0.12), woodDark, [0, 0.74, cz]);
  }
  b.add(new THREE.BoxGeometry(2.14, 0.12, 0.14), iron, [0, 0.60, -1.45]);

  // Open slatted wooden side rails & vertical stakes
  for (const side of [-1, 1]) {
    const sx = side * 0.91;
    for (const ry of [1.02, 1.18, 1.34]) {
      b.add(new THREE.BoxGeometry(0.07, 0.07, 2.24), wood, [sx, ry, -1.42]);
    }
    for (const sz of [-2.48, -1.80, -1.10, -0.36]) {
      b.add(new THREE.BoxGeometry(0.09, 0.56, 0.09), woodDark, [sx, 1.14, sz]);
    }
  }
  // Slatted rear tailgate & raised driver plank seat with cushion
  for (const ry of [1.02, 1.22]) {
    b.add(new THREE.BoxGeometry(1.76, 0.08, 0.08), wood, [0, ry, -2.50]);
  }
  b.add(new THREE.BoxGeometry(1.78, 0.14, 0.36), plankA, [0, 1.16, -0.54]);
  b.add(new THREE.BoxGeometry(0.92, 0.06, 0.30), 0x8b3a2b, [0, 1.25, -0.54]);

  // Stacked burlap cargo sacks in the rear bed (behind driver seat)
  for (const [sx, sy, sz, rotY] of [
    [-0.42, 1.06, -1.68, 0.08],
    [0.36, 1.06, -1.72, -0.10],
    [0.0, 1.34, -1.76, 0.04],
  ] as const) {
    b.add(new THREE.BoxGeometry(0.72, 0.30, 0.88), sack, [sx, sy, sz], [0, rotY, 0]);
  }

  // Hanging lantern & rear red reflector
  b.add(new THREE.CylinderGeometry(0.045, 0.055, 0.14, 8), brass, [-0.94, 0.96, -2.56]);
  b.add(new THREE.CylinderGeometry(0.036, 0.036, 0.07, 8), COL_HEAD, [-0.94, 0.96, -2.56]);
  b.add(new THREE.BoxGeometry(0.10, 0.10, 0.04), COL_TAIL, [0.76, 1.02, -2.54]);

  // Two 12-spoke wooden cart wheels with iron tyres
  for (const side of [-1, 1]) {
    const wx = side * 1.04;
    b.push([wx, wheelR, -1.45]);
    b.add(new THREE.TorusGeometry(0.54, 0.052, 6, 18).rotateY(Math.PI / 2), woodDark);
    b.add(new THREE.TorusGeometry(0.588, 0.016, 5, 18).rotateY(Math.PI / 2), iron);
    b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 12).rotateZ(Math.PI / 2), woodDark);
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10).rotateZ(Math.PI / 2), brass);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.add(
        new THREE.BoxGeometry(0.042, 0.042, 0.48),
        plankA,
        [0, Math.sin(a) * 0.28, Math.cos(a) * 0.28],
        [-a, 0, 0],
      );
    }
    b.pop();
  }

  // Draw-pole, carved yoke & neck bows
  b.add(new THREE.BoxGeometry(0.14, 0.13, 2.86), woodDark, [0, 0.94, 0.72], [-0.15, 0, 0]);
  b.add(new THREE.BoxGeometry(2.04, 0.14, 0.14), wood, [0, 1.34, 1.38]);
  b.add(new THREE.BoxGeometry(0.26, 0.16, 0.22), rope, [0, 1.34, 1.38]);

  // Two sculpted Ongole bullocks (left cream-ivory, right warm ash-grey)
  for (const side of [-1, 1]) {
    const bx = side * 0.57;
    const hide = side === -1 ? 0xe4d6bb : 0xafa296;
    const muzzle = 0xab8179;

    // Sculpted body + Ongole hump + neck + head silhouette
    b.push([bx, 0, 0]);
    b.addExtruded(
      [
        [0.28, 0.66],
        [1.68, 0.66],
        [1.76, 1.06],
        [1.56, 1.46],
        [1.24, 1.48],
        [1.04, 1.30],
        [0.34, 1.28],
      ],
      0.52,
      hide,
      0.05,
    );
    // Neck, head & snout
    b.add(new THREE.BoxGeometry(0.32, 0.48, 0.44), hide, [0, 1.14, 1.76], [0.22, 0, 0]);
    b.add(new THREE.BoxGeometry(0.36, 0.38, 0.44), hide, [0, 1.34, 2.02], [0.10, 0, 0]);
    b.add(new THREE.BoxGeometry(0.28, 0.20, 0.24), muzzle, [0, 1.24, 2.22]);
    // Dewlap under chest
    b.add(new THREE.BoxGeometry(0.10, 0.26, 0.42), hide, [0, 0.68, 1.56], [0.35, 0, 0]);
    // Ears & eyes
    for (const ear of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.16, 0.10, 0.12), hide, [ear * 0.22, 1.42, 1.94], [0, 0, ear * -0.25]);
      b.add(new THREE.BoxGeometry(0.04, 0.06, 0.06), iron, [ear * 0.18, 1.40, 2.12]);
    }
    // Curved horns with painted festive crimson tips
    for (const horn of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.032, 0.048, 0.26, 7), hornCol, [horn * 0.15, 1.60, 1.94], [-0.30, 0, horn * -0.24]);
      b.add(new THREE.CylinderGeometry(0.016, 0.030, 0.14, 7), hornTip, [horn * 0.21, 1.76, 1.88], [-0.42, 0, horn * -0.15]);
    }
    // Yoke neck bow, rope collar & brass bell
    b.add(new THREE.TorusGeometry(0.20, 0.028, 6, 12), woodDark, [0, 1.24, 1.38], [0.18, 0, 0]);
    b.add(new THREE.TorusGeometry(0.22, 0.020, 5, 10), rope, [0, 1.24, 1.50], [0.22, 0, 0]);
    b.add(new THREE.CylinderGeometry(0.038, 0.048, 0.08, 8), brass, [0, 0.96, 1.62]);
    // Tail & dark tuft
    b.add(new THREE.CylinderGeometry(0.024, 0.016, 0.56, 6), hide, [0, 0.88, 0.24], [0.22, 0, 0]);
    b.add(new THREE.CylinderGeometry(0.030, 0.012, 0.14, 6), iron, [0, 0.58, 0.17], [0.22, 0, 0]);
    // 4 articulated legs & split hooves grounded at y = 0
    for (const lz of [0.46, 1.50]) {
      for (const lx of [-0.18, 0.18]) {
        b.add(new THREE.BoxGeometry(0.13, 0.34, 0.15), hide, [lx, 0.52, lz]);
        b.add(new THREE.BoxGeometry(0.10, 0.30, 0.11), hide, [lx, 0.24, lz]);
        b.add(new THREE.BoxGeometry(0.12, 0.11, 0.15), iron, [lx, 0.055, lz]);
      }
    }
    b.pop();
  }

  return b.finish('bullockCart');
}

function buildFamilyCar(bodyColour: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const charcoal = 0x262a30;
  const seat = 0x353942;
  const glass = 0x223645;
  const wheelR = 0.33;

  // Lower rocker chassis & bumpers
  b.add(new THREE.BoxGeometry(1.74, 0.14, 4.06), charcoal, [0, 0.26, 0]);
  b.add(new THREE.BoxGeometry(1.80, 0.14, 0.18), charcoal, [0, 0.28, 2.00]);
  b.add(new THREE.BoxGeometry(1.80, 0.14, 0.18), charcoal, [0, 0.28, -2.00]);

  // Sculpted 4-door city sedan lower body (extruded width 1.74 + bevel -> 1.81 m; len 4.30 m)
  b.addExtruded(
    [
      [-2.04, 0.28],
      [2.04, 0.28],
      [2.05, 0.64],
      [1.86, 0.78],
      [0.90, 0.86],
      [-1.66, 0.88],
      [-2.02, 0.82],
    ],
    1.74,
    bodyColour,
    0.04,
    GARAGE_PART.paint,
  );

  // Roof & 4-door A/B/C pillars
  b.add(new THREE.BoxGeometry(1.44, 0.08, 1.82), bodyColour, [0, 1.46, -0.22], [0, 0, 0], undefined, GARAGE_PART.paint);
  for (const px of [-0.70, 0.70]) {
    b.add(new THREE.BoxGeometry(0.08, 0.68, 0.10), bodyColour, [px, 1.16, 0.74], [-0.42, 0, 0], undefined, GARAGE_PART.paint);
    b.add(new THREE.BoxGeometry(0.08, 0.60, 0.10), bodyColour, [px, 1.16, -0.14], [0, 0, 0], undefined, GARAGE_PART.paint);
    b.add(new THREE.BoxGeometry(0.08, 0.68, 0.14), bodyColour, [px, 1.16, -1.16], [0.48, 0, 0], undefined, GARAGE_PART.paint);
  }

  // Tinted glass (side panes inset behind pillars)
  b.add(new THREE.BoxGeometry(1.36, 0.62, 0.04), glass, [0, 1.16, 0.75], [-0.42, 0, 0]);
  b.add(new THREE.BoxGeometry(1.36, 0.62, 0.04), glass, [0, 1.16, -1.17], [0.48, 0, 0]);
  b.add(new THREE.BoxGeometry(0.04, 0.52, 1.72), glass, [-0.71, 1.16, -0.22]);
  b.add(new THREE.BoxGeometry(0.04, 0.52, 1.72), glass, [0.71, 1.16, -0.22]);

  // Interior: dash, RHD steering wheel (-X), 4 seats
  b.add(new THREE.BoxGeometry(1.46, 0.22, 0.36), charcoal, [0, 0.80, 0.64]);
  b.add(new THREE.TorusGeometry(0.14, 0.022, 6, 12), charcoal, [-0.38, 0.94, 0.48], [0.50, 0, 0]);
  for (const sz of [0.08, -0.78]) {
    for (const sx of [-0.38, 0.38]) {
      b.add(new THREE.BoxGeometry(0.44, 0.10, 0.42), seat, [sx, 0.49, sz]);
      b.add(new THREE.BoxGeometry(0.44, 0.46, 0.10), seat, [sx, 0.75, sz - 0.18], [-0.14, 0, 0]);
    }
  }

  // Wing mirrors (total width 1.89 m), door handles, wipers & wheel arch trims
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.11, 0.09, 0.11), bodyColour, [s * 0.89, 0.94, 0.64], [0, 0, 0], undefined, GARAGE_PART.paint);
    for (const hz of [0.22, -0.58]) {
      b.add(new THREE.BoxGeometry(0.04, 0.04, 0.14), charcoal, [s * 0.905, 0.78, hz]);
    }
    for (const wz of [1.28, -1.26]) {
      b.add(new THREE.BoxGeometry(0.05, 0.09, 0.74), charcoal, [s * 0.895, 0.68, wz]);
    }
  }
  for (const wx of [-0.30, 0.30]) {
    b.add(new THREE.BoxGeometry(0.025, 0.34, 0.025), charcoal, [wx, 0.98, 0.84], [-0.42, 0, -0.40]);
  }

  // Front grille + chrome bar, headlights, taillights, exhaust & AP 21 CITY plates
  b.add(new THREE.BoxGeometry(0.92, 0.22, 0.06), charcoal, [0, 0.56, 2.07]);
  b.add(new THREE.BoxGeometry(0.84, 0.04, 0.04), COL_CHROME, [0, 0.58, 2.10]);
  for (const hx of [-0.66, 0.66]) {
    b.add(new THREE.BoxGeometry(0.28, 0.15, 0.06), COL_HEAD, [hx, 0.64, 2.07], [0, 0, 0], undefined, GARAGE_PART.headlight);
    b.add(new THREE.BoxGeometry(0.08, 0.15, 0.06), COL_AMBER, [hx + (hx > 0 ? 0.15 : -0.15), 0.64, 2.06]);
    b.add(new THREE.BoxGeometry(0.30, 0.16, 0.06), COL_TAIL, [hx, 0.70, -2.07], [0, 0, 0], undefined, GARAGE_PART.tail);
  }
  b.add(new THREE.CylinderGeometry(0.036, 0.036, 0.20, 8), COL_CHROME, [-0.54, 0.24, -2.08], [Math.PI / 2, 0, 0]);
  b.add(new THREE.BoxGeometry(0.48, 0.15, 0.03), 0xffffff, [0, 0.36, 2.11], [0, 0, 0], 'plateFamily');
  b.add(new THREE.BoxGeometry(0.48, 0.15, 0.03), 0xffffff, [0, 0.44, -2.11], [0, Math.PI, 0], 'plateFamily');

  // 4 detailed alloy wheels (no neon rings)
  for (const [wx, wy, wz] of [
    [-0.82, wheelR, 1.28],
    [0.82, wheelR, 1.28],
    [-0.82, wheelR, -1.26],
    [0.82, wheelR, -1.26],
  ] as const) {
    b.addWheel({
      pos: [wx, wy, wz],
      radius: wheelR,
      width: 0.22,
      segments: 12,
      spokes: 5,
      rimColor: 0xb8c0ca,
      caliperColor: 0x5c6370,
      neonColor: null,
      sideSign: wx > 0 ? 1 : -1,
    });
  }

  return b.finish('familyCar');
}

function buildCityBus(bodyColour: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const cream = 0xf2ead6;
  const gold = 0xd7a247;
  const charcoal = 0x282c34;
  const steel = 0x9aa3ae;
  const seat = 0x50443c;
  const glass = 0x2e4757;
  const wheelR = 0.48;

  // Chassis & front/rear steel bumpers (len 9.60 m: z = -4.80..+4.80)
  b.add(new THREE.BoxGeometry(2.34, 0.24, 9.36), charcoal, [0, 0.64, 0]);
  b.add(new THREE.BoxGeometry(2.50, 0.24, 0.22), charcoal, [0, 0.64, 4.68]);
  b.add(new THREE.BoxGeometry(2.50, 0.24, 0.22), charcoal, [0, 0.64, -4.68]);

  // Lower body (painted), gold lower trim & cream waist band + side city banners
  b.add(new THREE.BoxGeometry(2.46, 0.94, 9.42), bodyColour, [0, 1.16, 0], [0, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(2.48, 0.14, 9.44), gold, [0, 0.78, 0]);
  b.add(new THREE.BoxGeometry(2.49, 0.24, 9.46), cream, [0, 1.54, 0]);
  b.add(new THREE.PlaneGeometry(3.20, 0.24), 0xffffff, [1.255, 1.54, -0.20], [0, Math.PI / 2, 0], 'cityBusBanner');
  b.add(new THREE.PlaneGeometry(3.20, 0.24), 0xffffff, [-1.255, 1.54, -0.20], [0, -Math.PI / 2, 0], 'cityBusBanner');

  // Window pillars (painted), header & cream roof cap + roof vents (h = 3.20 m)
  b.add(new THREE.BoxGeometry(0.18, 1.00, 0.24), bodyColour, [-1.14, 2.14, -4.58], [0, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(0.18, 1.00, 0.24), bodyColour, [1.14, 2.14, -4.58], [0, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(0.16, 1.02, 0.16), bodyColour, [-1.14, 2.14, 4.58], [-0.12, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(0.16, 1.02, 0.16), bodyColour, [1.14, 2.14, 4.58], [-0.12, 0, 0], undefined, GARAGE_PART.paint);
  for (const pz of [-3.4, -2.1, -0.8, 0.5, 1.8, 3.1]) {
    b.add(new THREE.BoxGeometry(0.11, 0.96, 0.12), bodyColour, [-1.17, 2.14, pz], [0, 0, 0], undefined, GARAGE_PART.paint);
    b.add(new THREE.BoxGeometry(0.11, 0.96, 0.12), bodyColour, [1.17, 2.14, pz], [0, 0, 0], undefined, GARAGE_PART.paint);
  }
  b.add(new THREE.BoxGeometry(2.46, 0.18, 9.36), bodyColour, [0, 2.72, -0.02], [0, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(2.44, 0.22, 9.32), cream, [0, 2.92, -0.02]);
  b.add(new THREE.BoxGeometry(2.22, 0.10, 9.04), cream, [0, 3.07, -0.02]);
  for (const vz of [1.8, -1.8]) {
    b.add(new THREE.BoxGeometry(1.10, 0.09, 1.24), cream, [0, 3.16, vz]);
  }

  // Interior floor, RHD dash (-X), steering wheel, driver seat & 7 passenger rows
  b.add(new THREE.BoxGeometry(2.22, 0.08, 9.04), charcoal, [0, 1.12, -0.02]);
  b.add(new THREE.BoxGeometry(2.14, 0.34, 0.46), charcoal, [0, 1.46, 4.24]);
  b.add(new THREE.TorusGeometry(0.18, 0.028, 6, 12), charcoal, [-0.68, 1.72, 3.92], [0.65, 0, 0]);
  b.add(new THREE.BoxGeometry(0.56, 0.12, 0.42), seat, [-0.68, 1.38, 3.55]);
  b.add(new THREE.BoxGeometry(0.56, 0.50, 0.10), seat, [-0.68, 1.66, 3.36], [-0.1, 0, 0]);
  for (let sz = 2.40; sz >= -3.60; sz -= 1.00) {
    for (const sx of [-0.66, 0.66]) {
      b.add(new THREE.BoxGeometry(0.66, 0.12, 0.40), seat, [sx, 1.32, sz]);
      b.add(new THREE.BoxGeometry(0.66, 0.48, 0.10), seat, [sx, 1.58, sz - 0.17], [-0.1, 0, 0]);
    }
  }

  // Front fascia: grille, quad headlights, turn signals, split windshield, wipers, mirrors & destination board
  b.add(new THREE.BoxGeometry(1.24, 0.48, 0.08), charcoal, [0, 1.12, 4.70]);
  for (let i = 0; i < 4; i++) {
    b.add(new THREE.BoxGeometry(1.08, 0.038, 0.04), steel, [0, 0.96 + i * 0.10, 4.74]);
  }
  for (const hx of [-0.82, -1.04, 0.82, 1.04]) {
    b.add(
      new THREE.CylinderGeometry(0.082, 0.082, 0.06, 10),
      COL_HEAD,
      [hx, 1.02, 4.71],
      [Math.PI / 2, 0, 0],
      undefined,
      GARAGE_PART.headlight,
    );
  }
  for (const ax of [-1.14, 1.14]) {
    b.add(new THREE.BoxGeometry(0.11, 0.16, 0.06), COL_AMBER, [ax, 1.24, 4.71]);
  }
  b.add(new THREE.BoxGeometry(2.20, 0.96, 0.05), glass, [0, 2.14, 4.62], [-0.12, 0, 0]);
  b.add(new THREE.BoxGeometry(0.08, 0.98, 0.09), charcoal, [0, 2.14, 4.63], [-0.12, 0, 0]);
  for (const wx of [-0.52, 0.52]) {
    b.add(new THREE.BoxGeometry(0.028, 0.44, 0.028), charcoal, [wx, 1.88, 4.68], [-0.12, 0, -0.35]);
  }
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.14, 0.035, 0.035), steel, [s * 1.20, 2.40, 4.62]);
    b.add(new THREE.BoxGeometry(0.09, 0.40, 0.14), charcoal, [s * 1.245, 2.20, 4.64]);
  }
  b.add(new THREE.BoxGeometry(1.66, 0.34, 0.10), charcoal, [0, 2.84, 4.63], [-0.08, 0, 0]);
  b.add(new THREE.PlaneGeometry(1.56, 0.28), 0xffffff, [0, 2.84, 4.685], [-0.08, 0, 0], 'cityBusDest');

  // Side windows (inset behind pillars), protective window bars & +X folding curb doors
  b.add(new THREE.BoxGeometry(0.05, 0.90, 8.92), glass, [-1.19, 2.14, -0.02]);
  b.add(new THREE.BoxGeometry(0.05, 0.90, 8.92), glass, [1.19, 2.14, -0.02]);
  for (const gy of [1.80, 1.94]) {
    b.add(new THREE.BoxGeometry(0.024, 0.020, 8.30), steel, [-1.24, gy, -0.10]);
    b.add(new THREE.BoxGeometry(0.024, 0.020, 7.30), steel, [1.24, gy, -0.60]);
  }
  for (const dz of [3.72, -1.45]) {
    b.add(new THREE.BoxGeometry(0.04, 1.48, 0.78), charcoal, [1.24, 1.40, dz]);
    b.add(new THREE.BoxGeometry(0.05, 0.62, 0.62), glass, [1.245, 1.72, dz]);
  }

  // Rear window, taillights, ladder, quad exhausts & AP 21 TOWN plates
  b.add(new THREE.BoxGeometry(1.88, 0.86, 0.06), glass, [0, 2.14, -4.68]);
  for (const tx of [-1.04, 1.04]) {
    b.add(new THREE.BoxGeometry(0.18, 0.48, 0.06), COL_TAIL, [tx, 1.10, -4.72], [0, 0, 0], undefined, GARAGE_PART.tail);
  }
  for (const ex of [-0.76, -0.64, 0.64, 0.76]) {
    b.add(new THREE.CylinderGeometry(0.042, 0.042, 0.30, 8), steel, [ex, 0.44, -4.72], [Math.PI / 2, 0, 0]);
  }
  b.add(new THREE.CylinderGeometry(0.022, 0.022, 2.38, 6), steel, [0.56, 1.88, -4.73]);
  b.add(new THREE.CylinderGeometry(0.022, 0.022, 2.38, 6), steel, [0.88, 1.88, -4.73]);
  for (let i = 0; i < 8; i++) {
    b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.32, 6), steel, [0.72, 0.84 + i * 0.28, -4.73], [0, 0, Math.PI / 2]);
  }
  b.add(new THREE.BoxGeometry(0.62, 0.20, 0.03), 0xffffff, [0, 0.64, 4.80], [0, 0, 0], 'plateCityBus');
  b.add(new THREE.BoxGeometry(0.58, 0.19, 0.03), 0xffffff, [-0.48, 0.96, -4.72], [0, Math.PI, 0], 'plateCityBus');

  // 4 heavy-duty bus wheels (no neon rings)
  for (const [wx, wy, wz] of [
    [-1.12, wheelR, 3.10],
    [1.12, wheelR, 3.10],
    [-1.12, wheelR, -2.90],
    [1.12, wheelR, -2.90],
  ] as const) {
    b.addWheel({
      pos: [wx, wy, wz],
      radius: wheelR,
      width: 0.34,
      segments: 14,
      isBusHub: true,
      neonColor: null,
      sideSign: wx > 0 ? 1 : -1,
    });
  }

  return b.finish('cityBus');
}

function buildScooter(bodyColour: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const b = new GeometryBuilder();
  const dark = 0x22262c;
  const seat = 0x1c1f24;
  const boxGreen = 0x176d3b;
  const boxLid = 0x1e2228;
  const wheelR = 0.23;

  // Front & rear chunky scooter wheels
  b.addWheel({
    pos: [0, wheelR, 0.62],
    radius: wheelR,
    width: 0.11,
    segments: 12,
    spokes: 5,
    rimColor: 0x363b44,
    caliperColor: 0xd93829,
    neonColor: null,
    sideSign: 1,
  });
  b.addWheel({
    pos: [0, wheelR, -0.56],
    radius: wheelR,
    width: 0.12,
    segments: 12,
    spokes: 5,
    rimColor: 0x363b44,
    caliperColor: 0xd93829,
    neonColor: null,
    sideSign: 1,
  });

  // Center stand grounded at y = 0 & flat step-through floorboard
  b.add(new THREE.BoxGeometry(0.28, 0.024, 0.14), dark, [0, 0.012, -0.34]);
  for (const sx of [-0.10, 0.10]) {
    b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 6), dark, [sx, 0.13, -0.34]);
  }
  b.add(new THREE.BoxGeometry(0.38, 0.07, 0.56), dark, [0, 0.24, 0.06]);

  // Front telescopic fork & mudguard
  for (const fx of [-0.07, 0.07]) {
    b.add(new THREE.CylinderGeometry(0.020, 0.018, 0.42, 8), COL_CHROME, [fx, 0.44, 0.56], [-0.26, 0, 0]);
  }
  b.add(new THREE.BoxGeometry(0.15, 0.06, 0.34), bodyColour, [0, 0.49, 0.62], [0.22, 0, 0], undefined, GARAGE_PART.paint);

  // Sculpted front legshield apron
  b.addExtruded(
    [
      [0.30, 0.24],
      [0.64, 0.40],
      [0.64, 0.72],
      [0.48, 0.94],
      [0.30, 0.92],
      [0.24, 0.26],
    ],
    0.34,
    bodyColour,
    0.025,
    GARAGE_PART.paint,
  );
  b.add(new THREE.BoxGeometry(0.32, 0.44, 0.08), dark, [0, 0.66, 0.32], [-0.20, 0, 0]);

  // Rear scooter body panels + rear fender
  b.add(new THREE.BoxGeometry(0.42, 0.32, 0.68), bodyColour, [0, 0.56, -0.34], [0, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.BoxGeometry(0.30, 0.12, 0.26), dark, [0, 0.46, -0.68], [0.25, 0, 0]);

  // Long stepped seat (space for rider + pillion)
  b.add(new THREE.BoxGeometry(0.28, 0.10, 0.60), seat, [0, 0.74, -0.19]);

  // Handlebar cowl, swept bars, grips, mirrors & digital dash
  b.add(new THREE.BoxGeometry(0.24, 0.14, 0.16), bodyColour, [0, 1.00, 0.44], [-0.18, 0, 0], undefined, GARAGE_PART.paint);
  b.add(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 8), dark, [0, 1.00, 0.40], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8), dark, [s * 0.28, 1.00, 0.40], [0, 0, Math.PI / 2]);
    b.add(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), dark, [s * 0.24, 1.08, 0.40], [0, 0, s * -0.25]);
    b.add(new THREE.BoxGeometry(0.09, 0.055, 0.035), dark, [s * 0.30, 1.15, 0.40]);
  }
  b.add(new THREE.BoxGeometry(0.12, 0.06, 0.03), 0x00e5ff, [0, 1.06, 0.38], [-0.7, 0, 0]);

  // Front apron headlight, indicators, rear taillight, exhaust & AP 21 ZIPS plate
  b.add(new THREE.BoxGeometry(0.18, 0.13, 0.05), COL_HEAD, [0, 0.72, 0.65], [-0.12, 0, 0], undefined, GARAGE_PART.headlight);
  for (const sx of [-0.15, 0.15]) {
    b.add(new THREE.BoxGeometry(0.06, 0.08, 0.04), COL_AMBER, [sx, 0.72, 0.63]);
  }
  b.add(new THREE.BoxGeometry(0.18, 0.07, 0.04), COL_TAIL, [0, 0.66, -0.71], [0, 0, 0], undefined, GARAGE_PART.tail);
  b.add(new THREE.BoxGeometry(0.20, 0.12, 0.03), 0xffffff, [0, 0.46, -0.75], [-0.20, Math.PI, 0], 'plateScooter');
  b.add(new THREE.CylinderGeometry(0.045, 0.038, 0.46, 8), COL_CHROME, [0.19, 0.30, -0.44], [1.40, 0, 0]);

  // Rear carrier rack & SEEMA ZIP insulated delivery box (rear z = -1.00 -> total len ~1.85 m)
  b.add(new THREE.BoxGeometry(0.36, 0.04, 0.46), dark, [0, 0.76, -0.74]);
  b.add(new THREE.BoxGeometry(0.44, 0.36, 0.46), boxGreen, [0, 0.96, -0.76]);
  b.add(new THREE.BoxGeometry(0.46, 0.05, 0.48), boxLid, [0, 1.155, -0.76]);
  b.add(new THREE.PlaneGeometry(0.42, 0.28), 0xffffff, [0.222, 0.96, -0.76], [0, Math.PI / 2, 0], 'scooterBox');
  b.add(new THREE.PlaneGeometry(0.42, 0.28), 0xffffff, [-0.222, 0.96, -0.76], [0, -Math.PI / 2, 0], 'scooterBox');
  b.add(new THREE.PlaneGeometry(0.40, 0.28), 0xffffff, [0, 0.96, -0.992], [0, Math.PI, 0], 'scooterBox');

  return b.finish('scooter');
}

// =========================================================================
// 4. GEOMETRY CACHE & PUBLIC API
// =========================================================================

const DEFAULT_COLOUR: Record<GarageId, number> = {
  auto: GARAGE_COLOURS.auto[0],
  bossSuv: 0xffffff,
  driftCoupe: GARAGE_COLOURS.driftCoupe[0],
  streetfighter: GARAGE_COLOURS.streetfighter[0],
  police: GARAGE_COLOURS.police[0],
  ambulance: GARAGE_COLOURS.ambulance[0],
  expressBus: GARAGE_COLOURS.expressBus[0],
  lorry: GARAGE_COLOURS.lorry[0],
  bicycle: GARAGE_COLOURS.bicycle[0],
  bullockCart: GARAGE_COLOURS.bullockCart[0],
  familyCar: GARAGE_COLOURS.familyCar[0],
  cityBus: GARAGE_COLOURS.cityBus[0],
  scooter: GARAGE_COLOURS.scooter[0],
};

const FIXED_LIVERY_IDS = new Set<GarageId>(['police', 'ambulance', 'expressBus', 'bullockCart']);

const geoCache = new Map<string, { geometry: THREE.BufferGeometry; shift: THREE.Vector3 }>();
const baseGeoCache = new Map<GarageId, THREE.BufferGeometry>();

function buildModel(id: GarageId, resolved: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  switch (id) {
    case 'auto':
      return buildAuto(resolved);
    case 'bossSuv':
      return buildBossSuv(resolved);
    case 'driftCoupe':
      return buildDriftCoupe(resolved);
    case 'streetfighter':
      return buildStreetfighter(resolved);
    case 'police':
      return buildPolice();
    case 'ambulance':
      return buildAmbulance();
    case 'expressBus':
      return buildExpressBus();
    case 'lorry':
      return buildLorry(resolved);
    case 'bicycle':
      return buildBicycle(resolved);
    case 'bullockCart':
      return buildBullockCart();
    case 'familyCar':
      return buildFamilyCar(resolved);
    case 'cityBus':
      return buildCityBus(resolved);
    case 'scooter':
      return buildScooter(resolved);
    default: {
      const _exhaustive: never = id;
      throw new Error(`Unknown garage vehicle id: ${String(_exhaustive)}`);
    }
  }
}

function buildEntry(id: GarageId, colour?: number): { geometry: THREE.BufferGeometry; shift: THREE.Vector3 } {
  const isFixed = FIXED_LIVERY_IDS.has(id);
  const resolved = isFixed ? DEFAULT_COLOUR[id] : (colour ?? DEFAULT_COLOUR[id]);
  const key = isFixed ? `${id}:fixed` : `${id}:${resolved}`;
  let entry = geoCache.get(key);
  if (entry) return entry;

  entry = buildModel(id, resolved);
  geoCache.set(key, entry);
  return entry;
}

export function garageGeometry(id: GarageId, colour?: number): THREE.BufferGeometry {
  return buildEntry(id, colour).geometry;
}

/**
 * Same geometry as garageGeometry(id) but with body paint vertices (part === 1) in white (0xffffff)
 * so instanced / shader callers can tint them per vehicle.
 */
export function garageBaseGeometry(id: GarageId): THREE.BufferGeometry {
  let geo = baseGeoCache.get(id);
  if (geo) return geo;

  geo = FIXED_LIVERY_IDS.has(id) ? garageGeometry(id) : buildModel(id, 0xffffff).geometry;
  baseGeoCache.set(id, geo);
  return geo;
}

// =========================================================================
// 5. FLASHING BEACONS (POLICE & AMBULANCE — 1 EXTRA MESH)
// =========================================================================

type BeaconKind = 'police' | 'ambulance';

interface BeaconTextures {
  off: THREE.DataTexture;
  phaseA: THREE.DataTexture;
  phaseB: THREE.DataTexture;
}

function makeBeaconTex(left: readonly [number, number, number, number], right: readonly [number, number, number, number]): THREE.DataTexture {
  const data = new Uint8Array([...left, ...right]);
  const tex = new THREE.DataTexture(data, 2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

const BEACON_TEXTURES: Record<BeaconKind, BeaconTextures> = {
  police: {
    off: makeBeaconTex([166, 28, 28, 255], [22, 56, 138, 255]),
    phaseA: makeBeaconTex([255, 36, 36, 255], [16, 36, 92, 255]),
    phaseB: makeBeaconTex([100, 16, 16, 255], [40, 130, 255, 255]),
  },
  ambulance: {
    off: makeBeaconTex([179, 25, 25, 255], [14, 84, 102, 255]),
    phaseA: makeBeaconTex([255, 36, 36, 255], [12, 64, 78, 255]),
    phaseB: makeBeaconTex([105, 16, 16, 255], [0, 243, 255, 255]),
  },
};

const beaconGeoCache = new Map<BeaconKind, THREE.BufferGeometry>();

function buildBeaconPart(
  size: Vec3,
  pos: Vec3,
  uCoord: number,
  shift: THREE.Vector3,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
  g.translate(pos[0] + shift.x, pos[1] + shift.y, pos[2] + shift.z);
  const nonIdx = g.index ? g.toNonIndexed() : g;
  if (nonIdx !== g) g.dispose();
  const uv = nonIdx.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uCoord, 0.5);
  return nonIdx;
}

function beaconGeometry(kind: BeaconKind): THREE.BufferGeometry {
  let geo = beaconGeoCache.get(kind);
  if (geo) return geo;

  const { shift } = buildEntry(kind);
  const parts: THREE.BufferGeometry[] = [];
  const uLeft = 0.25;
  const uRight = 0.75;

  if (kind === 'police') {
    parts.push(buildBeaconPart([0.50, 0.14, 0.24], [-0.36, 2.09, 0.34], uLeft, shift));
    parts.push(buildBeaconPart([0.50, 0.14, 0.24], [0.36, 2.09, 0.34], uRight, shift));
    parts.push(buildBeaconPart([0.18, 0.08, 0.05], [-0.24, 0.98, 2.15], uLeft, shift));
    parts.push(buildBeaconPart([0.18, 0.08, 0.05], [0.24, 0.98, 2.15], uRight, shift));
  } else {
    parts.push(buildBeaconPart([0.50, 0.14, 0.24], [-0.36, 2.49, 1.12], uLeft, shift));
    parts.push(buildBeaconPart([0.50, 0.14, 0.24], [0.36, 2.49, 1.12], uRight, shift));
    for (const s of [-1, 1]) {
      parts.push(buildBeaconPart([0.06, 0.10, 0.20], [s * 0.99, 2.22, -1.94], uLeft, shift));
      parts.push(buildBeaconPart([0.06, 0.10, 0.20], [s * 0.99, 2.22, 0.54], uRight, shift));
    }
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error(`Could not merge beacon geometry for ${kind}`);
  beaconGeoCache.set(kind, merged);
  return merged;
}

export function garageBeacon(id: GarageId): THREE.Mesh | null {
  if (id !== 'police' && id !== 'ambulance') return null;
  const geo = beaconGeometry(id);
  const mat = new THREE.MeshBasicMaterial({ map: BEACON_TEXTURES[id].off });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'beacon';
  mesh.userData.beaconKind = id;
  return mesh;
}

export function setBeacon(mesh: THREE.Mesh, on: boolean, time: number): void {
  const kind = mesh.userData.beaconKind as BeaconKind | undefined;
  if (!kind || !(mesh.material instanceof THREE.MeshBasicMaterial)) return;
  const set = BEACON_TEXTURES[kind];
  let next: THREE.DataTexture;
  if (!on) {
    next = set.off;
  } else {
    const freq = kind === 'police' ? 13 : 11;
    const phase = kind === 'police' ? 0 : 1.2;
    next = Math.sin(time * freq + phase) > 0 ? set.phaseA : set.phaseB;
  }
  if (mesh.material.map !== next) {
    mesh.material.map = next;
  }
}

// =========================================================================
// 6. OPTIONAL UNDERGLOW / SHADOW PLANE (1 FLAT PLANE UNDER THE VEHICLE)
// =========================================================================

const UNDERGLOW_SPEC: Record<GarageId, { w: number; len: number; hex: number }> = {
  auto: { w: 2.4, len: 3.4, hex: 0x00f3ff },
  bossSuv: { w: 3.2, len: 5.4, hex: 0x00f3ff },
  driftCoupe: { w: 3.2, len: 5.4, hex: 0x00f3ff },
  streetfighter: { w: 1.8, len: 2.8, hex: 0x00f3ff },
  police: { w: 3.2, len: 5.4, hex: 0x2688ff },
  ambulance: { w: 3.3, len: 5.8, hex: 0x00e5d4 },
  expressBus: { w: 3.8, len: 7.8, hex: 0x00f3ff },
  lorry: { w: 3.6, len: 8.4, hex: 0xf59e0b },
  bicycle: { w: 1.4, len: 2.4, hex: 0x00f3ff },
  bullockCart: { w: 3.0, len: 5.6, hex: 0x140f24 },
  familyCar: { w: 2.6, len: 4.9, hex: 0x140f24 },
  cityBus: { w: 3.4, len: 10.2, hex: 0x140f24 },
  scooter: { w: 1.4, len: 2.4, hex: 0x140f24 },
};

const underglowGeoCache = new Map<GarageId, THREE.BufferGeometry>();
const underglowMatCache = new Map<number, THREE.MeshBasicMaterial>();

function getUnderglowMaterial(hex: number): THREE.MeshBasicMaterial {
  let mat = underglowMatCache.get(hex);
  if (mat) return mat;

  let tex: THREE.Texture;
  if (typeof document === 'undefined') {
    tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 180]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
  } else {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('2D canvas context not available for underglow');
    const col = new THREE.Color(hex);
    const r = Math.round(col.r * 255);
    const g = Math.round(col.g * 255);
    const bl = Math.round(col.b * 255);
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
    grad.addColorStop(0, `rgba(${r},${g},${bl},0.85)`);
    grad.addColorStop(0.45, `rgba(${r},${g},${bl},0.35)`);
    grad.addColorStop(1, `rgba(${r},${g},${bl},0.0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
  }

  mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  underglowMatCache.set(hex, mat);
  return mat;
}

/** Optional flat underglow plane under the vehicle (replaces the game's shadow plane). */
export function garageUnderglow(id: GarageId): THREE.Mesh {
  const spec = UNDERGLOW_SPEC[id];
  let geo = underglowGeoCache.get(id);
  if (!geo) {
    geo = new THREE.PlaneGeometry(spec.w, spec.len).rotateX(-Math.PI / 2);
    underglowGeoCache.set(id, geo);
  }
  const mesh = new THREE.Mesh(geo, getUnderglowMaterial(spec.hex));
  mesh.position.y = 0.012;
  mesh.name = 'underglow';
  return mesh;
}
