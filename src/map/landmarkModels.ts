import * as THREE from 'three';
import { surface } from '../world/surfaces';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Building, Landmark, MapData, Pt } from './types';
import { groundY, lowestGround } from './terrain';
import { BUS_BAYS_PER_WING, BUS_BENCHES, BUS_HALL_PIERS, BUS_PIER_SIZE, BUS_PLAZA_PLANTERS, BUS_WING_DEPTH, bayAcross, busShelter, concourse, terminalSpan } from './busShelter';
import { FlatMeshBuilder, drapePolygon } from './meshBuilder';
import { STATION_BRIDGE_WIDTH, stationRailRange, stationWalkway } from './stationWalkway';
import grounds from './transportGrounds.json';
import placeSigns from './signNames.json';
import { loadTeluguFont, TELUGU_FONT } from '../util/fonts';
import { makeRng, pointInRing } from '../util/rng';

export function fortBuilding(map: MapData): Building | undefined {
  const fort = map.landmarks.find(l => l.id === 'fort');
  return fort && map.buildings.find(b => Math.abs(b.pts[0][0]-fort.x) < 80 &&
    Math.abs(b.pts[0][1]-fort.z) < 80 && pointInRing(fort.x, fort.z, b.pts));
}

// Original bilingual boards, drawn at texture resolution just once per site.
function board(group: THREE.Group, english: string, telugu: string, w: number, h: number, x: number, y: number, z: number, bg: string, ink: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.max(160, Math.round(1024*h/w));
  const g = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const H = canvas.height;
    g.fillStyle = bg;
    g.fillRect(0,0,1024,H);
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.strokeRect(10,8,1004,H-16);
    g.fillStyle = ink;
    g.textAlign = 'center';
    const singleLine = !english || !telugu;
    g.font = '700 '+Math.round(H*(singleLine ? 0.58 : 0.35))+'px "'+TELUGU_FONT+'", sans-serif';
    g.fillText(telugu || english,512,H*(singleLine ? 0.72 : 0.46),944);
    if (!singleLine) {
      g.font = 'bold '+Math.round(H*.32)+'px sans-serif';
      g.fillText(english,512,H*.85,944);
    }
    texture.needsUpdate = true;
  };
  draw();
  void loadTeluguFont().then(ok => { if (ok) draw(); });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture}));
  face.position.set(x,y,z);
  group.add(face);
}

// Batch a site's architectural details into one culled mesh.
class Masonry {
  private pieces: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, x: number, y: number, z: number, colour: number) {
    const geometry = g.index ? g.toNonIndexed() : g;
    geometry.translate(x,y,z);
    const c = new THREE.Color(colour);
    const rgb = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i=0;i<rgb.length;i+=3) { rgb[i]=c.r; rgb[i+1]=c.g; rgb[i+2]=c.b; }
    geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    this.pieces.push(geometry);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,colour:number) {
    this.add(new THREE.BoxGeometry(w,h,d),x,y,z,colour);
  }
  attach(group: THREE.Group, map: THREE.Texture | null = null) {
    const geometry = mergeGeometries(this.pieces);
    group.add(new THREE.Mesh(geometry,surface(new THREE.MeshLambertMaterial({vertexColors:true, map}), 'wall')));
  }
}

// Repeat an original 4 m masonry sample in metre-based extrusion UVs.
// The stagger and slight colour variation keep the courses legible at street level.
function stoneCourses() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  const random = makeRng(142);
  g.fillStyle = '#b5a697';
  g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    const offset = row % 2 ? -32 : 0;
    for (let col = 0; col < 4; col++) {
      const value = 221 + Math.floor(random() * 30);
      g.fillStyle = 'rgb(' + [value, value - 4, value - 10].join(',') + ')';
      const x = offset + col * 64;
      const y = Math.round(row * 256 / 12);
      const height = Math.round((row + 1) * 256 / 12) - y - 1;
      g.fillRect(x, y, 62, height);
      if (x < 0) g.fillRect(x + 256, y, 62, height);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(.25, .25);
  return texture;
}

function fortModel(pin: Landmark, b: Building) {
  const group = new THREE.Group();
  group.position.set(pin.x,lowestGround(b.pts),pin.z);
  const stone = new Masonry();
  const ring: Pt[] = b.pts.map(([x,z]) => [x-pin.x,z-pin.z]);
  // Extrude each terrace along the same axis as the surveyed footprint.
  function terrace(scale:number, bottom:number, h:number, colour:number) {
    const shape = new THREE.Shape(ring.map(([x,z]) => new THREE.Vector2(x*scale,-z*scale)));
    const g = new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});
    stone.add(g.rotateX(-Math.PI/2),0,bottom,0,colour);
  }
  terrace(1,-.4,4.9,0x9e7052);
  terrace(.98,4.5,.4,0xc99b75);
  terrace(.86,4.9,3.6,0xb08260);
  terrace(.86,8.5,.35,0xd2a883);
  terrace(.6,8.85,3.1,0xa97754);
  stone.attach(group, stoneCourses());
  const details = new Masonry();
  // The stair climbs across the shoulder of the lower bastion.
  for (let i = 0; i < 16; i++) {
    const height = .25 * (i + 1);
    details.box(-4.5 + i * .52, 4.9 + height / 2, 12.7, .54, height, 2.2, 0xb88a69);
  }
  for (const [i,p] of ring.entries()) {
    const q = ring[(i+1)%ring.length];
    const dx=q[0]-p[0], dz=q[1]-p[1];
    const length = Math.hypot(dx, dz);
    const facing = Math.atan2(dz, -dx);
    const count=Math.floor(length*.6/2.1);
    for(let j=0;j<count;j++) {
      const f=(j+.5)/count;
      const merlon=new THREE.BoxGeometry(1.05,1,.7).rotateY(-Math.atan2(dz,dx));
      details.add(merlon,.6*(p[0]+dx*f),12.35,.6*(p[1]+dz*f),0xb88864);
    }
    if (length < 6) continue;
    const nx = dz / length, nz = -dx / length;
    const slit = new THREE.Shape();
    slit.moveTo(-0.15, 0);
    slit.lineTo(0.15, 0);
    slit.lineTo(0.15, 0.63);
    slit.lineTo(0, 0.83);
    slit.lineTo(-0.15, 0.63);
    slit.closePath();
    for (const f of [0.27, 0.73]) {
      const x = p[0] + dx * f, z = p[1] + dz * f;
      details.add(new THREE.ShapeGeometry(slit).rotateY(facing), x * 0.86 + nx * 0.035, 6.9, z * 0.86 + nz * 0.035, 0x503928);
    }
  }
  details.add(new THREE.CylinderGeometry(1.55,2,5.5,16),0,14.7,0,0xe5c88e);
  details.add(new THREE.CylinderGeometry(1.74, 1.76, 0.25, 16), 0, 16.17, 0, 0xd3ad6a);
  details.add(new THREE.CylinderGeometry(1.85,1.85,.45,16),0,17.65,0,0xf0dcab);
  details.attach(group);
  return group;
}

const CIVIC_PINS = {
  'college-library': [2110.8, -1302.1],
  'ii-town-police': [2692.6, -2787.1],
  'collectorate': [2369.2, -971.2],
  'municipal-office': [2219.4, -3071.7],
  'abdul-wahab-gumbaj': [2846.8, -2023.3],
  'district-court': [2995.1, -3057.3],
  'indoor-stadium': [1671.1, 5542.6],
  'raj-vihar-hotel': [1940, -2186],
} satisfies Record<string, Pt>;

type CivicFacade = keyof typeof CIVIC_PINS;
type FacadeId = 'station' | 'ggh' | 'museum' | CivicFacade;

const facadeCache = new WeakMap<MapData, Map<FacadeId, Building>>();

function museumPlace(map: MapData) {
  return map.cityPlaces?.find(place => place.kind === 'civic' && Math.hypot(place.x - 2067.4, place.z + 1727.1) < 10);
}

function facadeBuildings(map: MapData): Map<FacadeId, Building> {
  const cached = facadeCache.get(map);
  if (cached) return cached;
  const sites = new Map<FacadeId, Building>();
  for (const [id, kind] of [['station', 'train_station'], ['ggh', 'hospital']] as const) {
    const pin = map.landmarks.find((l) => l.id === id);
    const building = pin && map.buildings.find((b) => b.kind === kind && pointInRing(pin.x, pin.z, b.pts));
    if (building) sites.set(id, building);
  }
  const museum = museumPlace(map);
  // This map pin is in the recessed courtyard. The east wing is part of the mapped outline.
  const building = museum && map.buildings.find((b) =>
    Math.abs(b.pts[0][0] - museum.x) < 30 && Math.abs(b.pts[0][1] - museum.z) < 30 &&
    pointInRing(museum.x + 12, museum.z, b.pts)
  );
  if (building) sites.set('museum', building);
  for (const id of Object.keys(CIVIC_PINS) as CivicFacade[]) {
    const [x, z] = CIVIC_PINS[id];
    const shell = map.buildings.find((b) => Math.hypot(b.pts[0][0] - x, b.pts[0][1] - z) < 140 &&
      pointInRing(x, z, b.pts) && (id !== 'abdul-wahab-gumbaj' || b.kind === 'memorial'));
    if (shell) sites.set(id, shell);
  }
  facadeCache.set(map, sites);
  return sites;
}

/** Building colours for the modeled exteriors. Generic texture windows are omitted on these shells. */
export function landmarkWallColours(map: MapData): Map<Building, number> {
  const colours: Record<FacadeId, number> = {
    station: 0xe0d9c2, ggh: 0xf1d9aa, museum: 0xe6d49a,
    'college-library': 0xe2d9bb, 'ii-town-police': 0xe4d6c9, collectorate: 0xc9bb9b,
    'municipal-office': 0x40576b, 'abdul-wahab-gumbaj': 0xa69b87,
    'district-court': 0xe0d6c7, 'indoor-stadium': 0xe1d7c9,
    'raj-vihar-hotel': 0xe4e0cf,
  };
  return new Map([...facadeBuildings(map)].map(([id, b]) => [b, colours[id]]));
}

function buildingFront(b: Building, direction: Pt, nearZ?: number) {
  const edges = b.pts.map((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length];
    const dx = q[0] - p[0], dz = q[1] - p[1];
    const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
    return { x, z, dx, dz, width: Math.hypot(dx, dz) };
  }).filter((edge) => edge.width > 8 && (direction[0] * edge.dz - direction[1] * edge.dx) / edge.width > 0.74);
  const edge = edges.sort((a, b) => nearZ === undefined
    ? b.width - a.width : Math.abs(a.z - nearZ) - Math.abs(b.z - nearZ))[0];
  if (!edge) return null;
  const { x, z, dx, dz, width } = edge;
  const angle = Math.atan2(dz, -dx);
  const point = (across: number, out: number): Pt => [
    x + Math.cos(angle) * across + Math.sin(angle) * out,
    z - Math.sin(angle) * across + Math.cos(angle) * out,
  ];
  return { x, z, angle, width, point };
}

function eastFront(b: Building, nearZ?: number) {
  return buildingFront(b, [1, 0], nearZ);
}

type Front = NonNullable<ReturnType<typeof buildingFront>>;

function atFront(b: Building, front: Front): THREE.Group {
  const group = new THREE.Group();
  group.position.set(front.x, lowestGround(b.pts), front.z);
  group.rotation.y = front.angle;
  return group;
}

// Keep the glass canopy on the station-facing side of the forecourt.
const STATION_GATE = { setback: 4.4, halfSpan: 10.8, pier: 0.45 };
const MUSEUM_PORTICO = { outset: 2.3, halfSpan: 1.85, pier: 0.56 };
const COLLEGE_GATE = { halfSpan: 4.5, pier: 0.85, wingWidth: 3.5, wingDepth: 0.36 };

export function collegeApproach(map: MapData) {
  // The service entrance off the main road next to the geotagged gate photo.
  const road = map.roads.find((road) => road.id === 279946915 && road.pts.length > 1);
  if (!road) return null;
  const [[ax, az], [bx, bz]] = road.pts;
  const dx = ax - bx, dz = az - bz;
  const length = Math.hypot(dx, dz);
  if (length < 12) return null;
  const x = ax - dx / length * 11.5, z = az - dz / length * 11.5;
  const angle = Math.atan2(dx, dz);
  const point = (across: number, out: number): Pt => [
    x + Math.cos(angle) * across + Math.sin(angle) * out,
    z - Math.sin(angle) * across + Math.cos(angle) * out,
  ];
  return { x, z, angle, point };
}

function fixtureOutline(front: Pick<Front, 'point'>, x: number, z: number, width: number, depth: number): Pt[] {
  const u = width / 2, v = depth / 2;
  return [front.point(x - u, z - v), front.point(x + u, z - v), front.point(x + u, z + v), front.point(x - u, z + v), front.point(x - u, z - v)];
}

function pierWalls(front: Front, z: number, halfSpan: number, size: number): Pt[][] {
  return [-halfSpan, halfSpan].map((x) => fixtureOutline(front, x, z, size, size));
}

/** Ground-level entrance fixtures use the same transforms for rendering and collision. */
export function landmarkPierWalls(map: MapData): Pt[][] {
  const sites = facadeBuildings(map);
  const station = sites.get('station'), museum = sites.get('museum');
  const stationFront = station && eastFront(station);
  const museumFront = museum && eastFront(museum, museumPlace(map)?.z);
  const college = collegeApproach(map);
  const { halfSpan, pier, wingWidth, wingDepth } = COLLEGE_GATE;
  const wingCentre = halfSpan + (pier + wingWidth) / 2;
  return [
    ...(stationFront ? pierWalls(stationFront, STATION_GATE.setback, STATION_GATE.halfSpan, STATION_GATE.pier) : []),
    ...(museumFront ? pierWalls(museumFront, MUSEUM_PORTICO.outset, MUSEUM_PORTICO.halfSpan, MUSEUM_PORTICO.pier) : []),
    ...(college ? [-1, 1].flatMap((side) => [
      fixtureOutline(college, side * halfSpan, 0, pier, pier),
      fixtureOutline(college, side * wingCentre, 0, wingWidth, wingDepth),
    ]) : []),
  ];
}

function collegeModel(map: MapData, pin: Landmark): THREE.Group | null {
  const entrance = collegeApproach(map);
  if (!entrance) return null;
  const { halfSpan, pier, wingWidth, wingDepth } = COLLEGE_GATE;
  const group = new THREE.Group();
  group.position.set(entrance.x, groundY(entrance.x, entrance.z), entrance.z);
  group.rotation.y = entrance.angle;
  const stone = new Masonry();
  const blue = 0x204487;
  const head = 5.6;
  for (const side of [-1, 1]) {
    const x = side * halfSpan;
    const wing = side * (halfSpan + (pier + wingWidth) / 2);
    const foot = groundY(...entrance.point(x, 0)) - group.position.y - 0.12;
    const wingFoot = groundY(...entrance.point(wing, 0)) - group.position.y - 0.15;
    stone.box(x, (foot + head) / 2, 0, pier, head - foot, pier, blue);
    stone.box(wing, wingFoot + 0.94, 0, wingWidth, 1.88, wingDepth, 0xd5d994);
    stone.box(wing, wingFoot + 1.86, 0, wingWidth, 0.13, wingDepth + 0.04, 0x799a57);
  }
  stone.box(0, head, 0, 2 * halfSpan + 1.1, 1.22, 0.92, blue);
  stone.attach(group);
  board(group, pin.nameEn, pin.nameTe, 9.75, 1.12, 0, head, 0.47, '#214788', '#ffffff');
  return group;
}

function stationModel(b: Building): THREE.Group | null {
  const front = eastFront(b);
  if (!front) return null;
  const group = atFront(b, front);
  const stone = new Masonry();
  const navy = 0x24516e;
  const width = front.width - 0.4;
  stone.box(0, b.h - 1.05, 0.12, width, 0.68, 0.24, navy);
  stone.box(0, 0.65, 0.12, width, 1.0, 0.24, navy);
  for (let bay = -3; bay <= 3; bay++) {
    stone.box(bay * width / 7.5, b.h / 2 + 0.2, 0.26, 0.46, b.h + 0.6, 0.5, 0xdadfdf);
  }
  for (const x of [-8.5, 0, 8.5]) {
    stone.box(x, 1.28, 0.15, 2.9, 2.56, 0.18, 0x18262f);
    stone.box(x, 2.65, 0.85, 3.8, 0.18, 1.7, 0x7e9ba5);
  }
  const { setback, halfSpan, pier } = STATION_GATE;
  const y = Math.max(...[-halfSpan, halfSpan].map((x) => groundY(...front.point(x, setback)))) - group.position.y;
  const beamY = y + 4.9;
  const canopyW = front.width - 1.0;
  for (const x of [-halfSpan, halfSpan]) {
    const foot = groundY(...front.point(x, setback)) - group.position.y - 0.12;
    stone.box(x, (foot + beamY) / 2, setback, pier, beamY - foot, pier, 0xe8e3d9);
    stone.box(x, foot + 0.35, setback, pier + 0.16, 0.7, pier + 0.16, 0x5c6565);
  }
  stone.box(0, beamY, 2.24, canopyW, 0.15, 4.6, 0x94b2bc);
  for (let x = -canopyW / 2 + 0.5; x < canopyW / 2; x += 1.4)
    stone.box(x, beamY - 0.09, 2.24, 0.085, 0.06, 4.65, 0xdad7cf);
  for (const z of [0.12, 1.18, 2.24, 3.3, 4.36])
    stone.box(0, beamY - 0.09, z, canopyW, 0.06, 0.08, 0xdad7cf);
  stone.box(0, beamY + 0.2, 4.5, canopyW, 0.48, 0.22, 0xe3ded0);
  for (const x of [-canopyW / 2 + 0.5, canopyW / 2 - 0.5])
    stone.box(x, beamY, 2.25, 0.32, 0.26, 4.6, 0xe3ded0);
  // The photographed entrance has four separate boards on steel stanchions.
  const stationNames = ['కర్నూలు సిటీ', 'कर्नूल सिटी', 'KURNOOL-CITY', 'کرنول سٹی'];
  stationNames.forEach((name, i) => {
    const x = (i - 1.5) * 7.1;
    for (const offset of [-1.7, 1.7]) stone.box(x + offset, b.h + 0.38, -0.36, 0.075, 0.88, 0.075, 0x545f64);
    stone.box(x, b.h + 1.18, -0.36, 5.6, 1.04, 0.12, navy);
    board(group, '', name, 5.6, 1.04, x, b.h + 1.18, -0.285, '#285070', '#fff8e8');
  });
  stone.attach(group);
  return group;
}

function hospitalModel(b: Building, pin: Landmark): THREE.Group | null {
  const front = eastFront(b, pin.z);
  if (!front) return null;
  const group = atFront(b, front);
  const concrete = new Masonry();
  const width = Math.min(front.width - 0.6, 24);
  const floorY = Math.max(0, groundY(...front.point(0, 0.6)) - group.position.y);
  const rose = 0xb8745f;
  const navy = 0x164c79;
  concrete.box(0, b.h * 0.56, 0.11, width * 0.48, b.h * 0.64, 0.23, rose);
  for (const floor of [0.41, 0.65]) {
    const y = b.h * floor;
    for (const [x, w] of [[-width * 0.36, width * 0.17], [0, width * 0.38], [width * 0.36, width * 0.17]]) {
      concrete.box(x, y, 0.19, w + 0.46, 2.13, 0.25, rose);
      concrete.box(x, y, 0.34, w, 1.79, 0.14, 0x444846);
      for (const fraction of [-0.25, 0, 0.25]) concrete.box(x + w * fraction, y, 0.44, 0.09, 1.79, 0.12, 0xe0d8bd);
      concrete.box(x, y + 0.53, 0.44, w, 0.09, 0.12, 0xe0d8bd);
    }
  }
  const canopyY = floorY + 3.7;
  concrete.box(0, floorY + 1.55, 0.21, width * 0.34, 3.1, 0.16, 0x382f32);
  concrete.box(0, canopyY, 1.2, width * 0.62, 0.85, 2.4, navy);
  concrete.box(0, canopyY - 0.48, 1.2, width * 0.63, 0.18, 2.42, rose);
  concrete.attach(group);
  board(group, pin.nameEn, pin.nameTe, width * 0.87, 1.6, 0, b.h - 1.72, 0.15, '#ead4ac', '#4d453e');
  board(group, 'ADMINISTRATIVE & OUT PATIENT BLOCK', 'పరిపాలన మరియు బయటి రోగుల విభాగం', width * 0.58, 0.72, 0, canopyY, 2.41, '#164c79', '#ffffff');
  return group;
}

function museumModel(b: Building, name: string, nameTe: string, z: number): THREE.Group | null {
  const front = eastFront(b, z);
  if (!front) return null;
  const group = atFront(b, front);
  const stone = new Masonry();
  const cream = 0xe1cd94;
  const basalt = 0x333635;
  const { outset, halfSpan, pier } = MUSEUM_PORTICO;
  const floor = Math.max(...[-halfSpan, halfSpan].map((x) => groundY(...front.point(x, outset)))) - group.position.y + 0.24;
  const porticoY = floor + 3.6;
  stone.box(0, floor - 0.12, 1.37, 6.1, 0.24, 2.9, 0x72746e);
  stone.box(0, porticoY, 1.42, 6.0, 0.42, 3.15, cream);
  stone.box(0, floor + 1.25, 0.12, 1.55, 2.5, 0.18, 0x332f27);
  for (const x of [-halfSpan, halfSpan]) {
    const foot = groundY(...front.point(x, outset)) - group.position.y;
    stone.box(x, (foot + porticoY) / 2, outset, pier, porticoY - foot, pier, basalt);
    for (const [dy, w] of [[0.12, 0.88], [0.28, 0.74], [0.52, 0.64], [3.25, 0.73]]) {
      stone.box(x, floor + dy, outset, w, 0.17, w, basalt);
    }
  }
  stone.attach(group);
  board(group, name, nameTe, 6.3, 1.03, 0, porticoY + 0.77, 0.15, '#e8d9ab', '#185a79');
  return group;
}

const HOSPITAL_GATE = { x: 2155, z: -1055, angle: Math.PI / 2, halfSpan: 6.1 };
const RAJ_SHELTER = terminalSpan([2003,-2137], [2014,-2110]);
const RAJ_BENCHES = [-RAJ_SHELTER.width / 3, RAJ_SHELTER.width / 3];
const RAJ_ISLAND_CENTRE: Pt = [1969.3, -2176.8];
// Rounded triangular traffic island within the narrow mapped one-way loop.
const RAJ_ISLAND_RING: Pt[] = [
  [-2.38, -1.65], [-1.95, -2.15], [1.92, -2.15], [2.38, -1.65],
  [2.2, -0.83], [0.4, 2.17], [0, 2.33], [-0.4, 2.17], [-2.2, -0.83],
];
const OUTDOOR_STAND_CENTRE: Pt = [2124, -2928];
const POLICE_WALL_OUT = 1.6;
const POLICE_WALL_DEPTH = 0.22;

function policeWallPanels(front: Front) {
  return [-0.33, 0.33].map((f) => ({ x: f * front.width, width: front.width * 0.32 }));
}

/** The low curving concrete seating on the northern side of the outdoor field. */
function outdoorStandRow(radius: number): Pt[] {
  return Array.from({ length: 17 }, (_, i): Pt => {
    const heading = -0.82 + i * 0.086;
    return [OUTDOOR_STAND_CENTRE[0] + Math.sin(heading) * radius, OUTDOOR_STAND_CENTRE[1] - Math.cos(heading) * radius];
  });
}

function publicEntrance(map: MapData, name: 'ggh-gate' | 'raj-vihar-stop') {
  if (name === 'ggh-gate' && map.roads.some((r) => r.id === 620925958)) {
    const { x, z, angle, halfSpan } = HOSPITAL_GATE;
    return { x, z, angle, width: 2 * halfSpan + 1.35, depth: 1.05, height: 5.1,
      posts: [-halfSpan, halfSpan], point: (across: number, out: number): Pt => [x + out, z - across] };
  }
  if (name === 'raj-vihar-stop' && map.cityPlaces?.some((p) => p.kind === 'transit' && Math.hypot(p.x - 2024.4, p.z + 2131.5) < 20)) {
    const { x, z, angle, width, point } = RAJ_SHELTER;
    return { x, z, angle, width, depth: 5.6, height: 3.15, posts: [-width / 2 + 1.1, 0, width / 2 - 1.1], point };
  }
  return null;
}

function hasRajViharIsland(map: MapData): boolean {
  return map.roads.some(road => road.id === 1436494149 && road.width <= 6.6);
}

export function inRajViharIsland(map: MapData, x: number, z: number): boolean {
  return pointInRing(x - RAJ_ISLAND_CENTRE[0], z - RAJ_ISLAND_CENTRE[1], RAJ_ISLAND_RING) && hasRajViharIsland(map);
}

export function civicFixtureWalls(map: MapData): Pt[][] {
  const rings: Pt[][] = [];
  if (hasRajViharIsland(map)) {
    const [x, z] = RAJ_ISLAND_CENTRE;
    rings.push([...RAJ_ISLAND_RING, RAJ_ISLAND_RING[0]].map(([u, v]) => [x + u, z + v]));
  }
  for (const name of ['ggh-gate', 'raj-vihar-stop'] as const) {
    const entrance = publicEntrance(map, name);
    if (!entrance) continue;
    const gate = name === 'ggh-gate';
    for (const x of entrance.posts) {
      rings.push(fixtureOutline(entrance, x, 0, gate ? 0.72 : 0.34, gate ? 0.78 : 0.34));
    }
    if (!gate) for (const x of RAJ_BENCHES) rings.push(fixtureOutline(entrance, x, 0.5, 3, 0.5));
  }
  if (map.cityPlaces?.some((p) => p.name === 'Kurnool City Outdoor Stadium')) {
    const rear = outdoorStandRow(112);
    const front = outdoorStandRow(106);
    rings.push([...front, ...rear.reverse(), front[0]]);
  }
  const police = facadeBuildings(map).get('ii-town-police');
  const front = police && eastFront(police);
  if (front) for (const panel of policeWallPanels(front)) {
    rings.push(fixtureOutline(front, panel.x, POLICE_WALL_OUT, panel.width, POLICE_WALL_DEPTH));
  }
  return rings;
}

function rajViharIslandModel(map: MapData): THREE.Group | null {
  if (!hasRajViharIsland(map)) return null;
  const [x, z] = RAJ_ISLAND_CENTRE;
  const group = new THREE.Group();
  group.name = 'raj-vihar-island';
  group.position.set(x, groundY(x, z), z);
  const masonry = new Masonry();
  const layer = (scale: number, base: number, depth: number, tint: number) => {
    const path = new THREE.Shape(RAJ_ISLAND_RING.map(([u, v]) => new THREE.Vector2(u * scale, -v * scale)));
    const geometry = new THREE.ExtrudeGeometry(path, { depth, bevelEnabled: false }).rotateX(-Math.PI / 2);
    masonry.add(geometry, 0, base, 0, tint);
  };
  // Follow the slope under the central gap between the approach ribbons.
  const apron = new THREE.CylinderGeometry(5.6, 5.6, 0.36, 32);
  const p = apron.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setY(i, p.getY(i) + groundY(x + p.getX(i), z + p.getZ(i)) - group.position.y);
  }
  masonry.add(apron, 0, -0.10, 0, 0x626373);
  layer(1, -0.32, 0.79, 0xaa553b);
  layer(1, 0.47, 0.08, 0xffe0a4);
  layer(0.91, 0.55, 0.04, 0x66904a);
  for (const [i, a] of RAJ_ISLAND_RING.entries()) {
    const b = RAJ_ISLAND_RING[(i + 1) % RAJ_ISLAND_RING.length];
    const side = terminalSpan(a, b);
    const count = Math.max(1, Math.floor(side.width / 0.65));
    for (let k = 0; k < count; k++) {
      const across = ((k + 0.5) / count - 0.5) * side.width;
      const [u, v] = side.point(across, -0.005);
      const diamond = new THREE.PlaneGeometry(0.245, 0.245).rotateZ(Math.PI / 4).rotateY(side.angle + Math.PI);
      masonry.add(diamond, u, 0.24, v, 0xe8e1cc);
    }
    const [u, v] = side.point(0, 0.09);
    const rail = new THREE.BoxGeometry(side.width, 0.036, 0.032).rotateY(side.angle);
    masonry.add(rail, u, 0.94, v, 0x627168);
    masonry.box(a[0] * 0.96, 0.74, a[1] * 0.96, 0.036, 0.41, 0.036, 0x627168);
  }
  // A miniature openwork tower behind the traffic officer, clear of the stand.
  masonry.box(0, 0.78, -1.53, 1.08, 0.38, 0.79, 0x806651);
  for (const u of [-0.33, 0.33]) for (const v of [-1.77, -1.29]) {
    masonry.box(u, 2.27, v, 0.075, 2.62, 0.075, 0x394344);
  }
  for (const y of [1.04, 1.81, 2.6, 3.53]) masonry.box(0, y, -1.53, 0.88, 0.105, 0.74, 0xb48043);
  masonry.add(new THREE.ConeGeometry(0.6, 0.83, 4).rotateY(Math.PI / 4), 0, 3.99, -1.53, 0x475956);
  for (const u of [-1.57, 1.57]) {
    masonry.add(new THREE.IcosahedronGeometry(0.38), u, 0.79, -1.25, 0x386341);
  }
  masonry.attach(group);
  return group;
}

function outdoorStadiumModel(map: MapData): THREE.Group | null {
  if (!map.cityPlaces?.some((p) => p.name === 'Kurnool City Outdoor Stadium')) return null;
  const group = new THREE.Group();
  group.name = 'outdoor-stadium';
  const masonry = new Masonry();
  for (let row = 0; row < 5; row++) {
    const path = outdoorStandRow(106.6 + 1.16 * row);
    for (let i = 1; i < path.length; i++) {
      const s = terminalSpan(path[i - 1], path[i]);
      const foot = Math.min(groundY(...path[i - 1]), groundY(...path[i])) - 0.16;
      const top = Math.max(groundY(...path[i - 1]), groundY(...path[i])) + (row + 1) * 0.3;
      masonry.add(new THREE.BoxGeometry(s.width + 0.16, top - foot, 1.24).rotateY(s.angle),
        s.x, (top + foot) / 2, s.z, row % 2 === 0 ? 0xa89c87 : 0x948878);
    }
  }
  masonry.attach(group);
  return group;
}

function entranceModel(map: MapData, name: 'ggh-gate' | 'raj-vihar-stop'): THREE.Group | null {
  const entrance = publicEntrance(map, name);
  if (!entrance) return null;
  const { x, z, angle, width, depth, height, posts, point } = entrance;
  const gate = name === 'ggh-gate';
  const group = new THREE.Group();
  group.name = name;
  group.rotation.y = angle;
  group.position.set(x, groundY(x, z), z);
  const mesh = new Masonry();
  const pier = gate ? 0.7 : 0.32;
  for (const u of posts) {
    const bottom = groundY(...point(u, 0)) - group.position.y - 0.16;
    mesh.box(u, (height + bottom) / 2, 0, pier, height - bottom, pier, gate ? 0xc6beae : 0xadb3aa);
  }
  mesh.box(0, height, 0, width, gate ? 0.95 : 0.20, depth, gate ? 0x234c7b : 0xc8c4b7);
  mesh.box(0, height + (gate ? 0.52 : 0.13), 0, gate ? width : width - 0.14, gate ? 0.12 : 0.08, depth + 0.1, gate ? 0xd1bfa3 : 0x5f6868);
  if (gate) {
    const hospital = map.landmarks.find(pin => pin.id === 'ggh');
    board(group, hospital?.nameEn ?? 'Hospital', hospital?.nameTe ?? 'ఆసుపత్రి',
      width - 0.6, 0.84, 0, height, depth / 2 + 0.025, '#1f4475', '#fff7e8');
  } else {
    mesh.box(0, height - 0.09, depth / 2 - 0.02, width, 0.26, 0.09, 0x758982);
    for (const u of RAJ_BENCHES) {
      const y = groundY(...point(u, 0.5)) - group.position.y;
      mesh.box(u, y + 0.46, 0.5, 3, 0.14, 0.5, 0x747b73);
      for (const dx of [-1.1, 1.1]) mesh.box(u + dx, y + 0.2, 0.5, 0.22, 0.48, 0.36, 0x918572);
    }
    const apron = new FlatMeshBuilder();
    drapePolygon(() => apron, grounds.rajViharApron as Pt[], [], (px, pz) => groundY(px, pz) + 0.045, new THREE.Color(0x746861), 4);
    const apronMesh = new THREE.Mesh(apron.build(), surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall'));
    apronMesh.position.set(-x, -group.position.y, -z);
    const paving = new THREE.Group();
    paving.rotation.y = -angle;
    paving.add(apronMesh);
    group.add(paving);
    const label = placeSigns.civic['raj-vihar-stop'];
    board(group, label.name, label.nameTe, 5.8, 0.58,
      0, height - 0.20, depth / 2 + 0.04, '#e6e0cb', '#315451');
  }
  mesh.attach(group);
  return group;
}

/** A shallow arch overlay, framed with masonry, on the collision footprint. */
function arch(m: Masonry, x: number, y: number, w: number, h: number, trim: number, ink: number) {
  const make = (width: number, height: number) => {
    const r = width / 2, spring = height - r;
    const shape = new THREE.Shape();
    shape.moveTo(-r, 0);
    shape.lineTo(r, 0);
    shape.lineTo(r, spring);
    shape.absarc(0, spring, r, 0, Math.PI, false);
    shape.lineTo(-r, 0);
    return new THREE.ShapeGeometry(shape, 6);
  };
  m.add(make(w, h), x, y, 0.085, trim);
  m.add(make(w - 0.32, h - 0.22), x, y, 0.10, ink);
}

function tombModel(b: Building): THREE.Group {
  const group = new THREE.Group();
  const centre: Pt = [2850.1, -2023.0];
  const base = lowestGround(b.pts);
  const m = new Masonry();
  const profile = [[6.8, 0], [7.3, 1.15], [7.0, 3.1], [6.1, 5.0], [4.7, 6.75], [2.55, 8.0], [0, 8.8]];
  m.add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 24), centre[0], base + b.h + 1.3, centre[1], 0xd9d3bb);
  m.add(new THREE.CylinderGeometry(6.8, 6.7, 1.24, 24), centre[0], base + b.h + 0.67, centre[1], 0xa69a81);
  m.add(new THREE.ConeGeometry(0.26, 1.35, 8), centre[0], base + b.h + 10.45, centre[1], 0x8a7758);
  for (const x of [-8.0, 8.0]) for (const z of [-7.4, 7.4]) {
    m.add(new THREE.CylinderGeometry(0.68, 0.76, 3.1, 10), centre[0] + x, base + b.h + 1.4, centre[1] + z, 0xbeb19a);
    m.add(new THREE.SphereGeometry(0.92, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2),
      centre[0] + x, base + b.h + 2.95, centre[1] + z, 0xcfc8b3);
  }
  m.attach(group);
  for (const direction of [[-1,0], [0,1], [0,-1], [1,0]] as Pt[]) {
    const front = buildingFront(b, direction);
    if (!front) continue;
    const wall = atFront(b, front);
    const relief = new Masonry();
    for (const f of [-0.31, 0, 0.31]) {
      arch(relief, f * front.width, 0.6, 2.9, 4.55, 0xbbaa90, 0x534d43);
      arch(relief, f * front.width, 6.2, 1.45, 1.7, 0xbbaa90, 0x5f574b);
    }
    relief.box(0, 5.6, 0.09, front.width - 0.35, 0.23, 0.22, 0xb4a588);
    for (let u = 1 - front.width / 2; u < front.width / 2 - 0.5; u += 1.18)
      relief.box(u, b.h + 0.49, -0.19, 0.54, 0.98, 0.48, 0xb0a189);
    relief.attach(wall);
    group.add(wall);
  }
  return group;
}

function civicFacadeModel(id: CivicFacade, b: Building): THREE.Group | null {
  if (id === 'abdul-wahab-gumbaj') return tombModel(b);
  const label = placeSigns.civic[id];
  const front = id === 'college-library' || id === 'raj-vihar-hotel' ? buildingFront(b, [0, 1]) :
    id === 'indoor-stadium' ? buildingFront(b, [1, 1]) :
    eastFront(b, id === 'district-court' ? -3047 : id === 'collectorate' ? -968 : undefined);
  if (!front) return null;
  const group = atFront(b, front);
  const m = new Masonry();
  const width = front.width - 0.5;
  const h = b.h;
  const glass = 0x3a4748;
  if (id === 'raj-vihar-hotel') {
    const bays = Math.max(4, Math.round(width / 4.7));
    const stride = width / bays;
    for (const floor of [1, 2]) {
      const sill = h * (floor + 0.5) / 3;
      for (let i = 0; i < bays; i++) {
        const x = (i + 0.5 - bays / 2) * stride;
        m.box(x, sill, 0.04, stride * 0.80, 1.28, 0.12, 0xb8bcae);
        for (const u of [-0.24, 0, 0.24]) m.box(x + stride * u, sill, 0.12, stride * 0.216, 0.89, 0.07, 0x3a4545);
        m.box(x + stride * 0.29, sill - 0.84, 0.16, 0.60, 0.31, 0.18, 0xa6a69e);
      }
    }
    // Shop displays are part of the building atlas. Keep this canopy over the lobby.
    m.box(0.13 * width, 3.41, 0.69, 8.2, 0.18, 1.4, 0x87483a);
    m.box(0, h - 0.16, 0.06, width, 0.28, 0.17, 0x9ea79e);
    for (const u of [-6, 0, 6]) m.box(u, h + 0.8, -0.75, 0.14, 1.85, 0.14, 0x44404a);
    m.box(0, h + 1.6, -0.6, 14.3, 2.15, 0.18, 0x452e2a);
    board(group, label.name, label.nameTe, 14, 2, 0, h + 1.6, -0.49, '#862e28', '#fff2d5');
  } else if (id === 'district-court') {
    for (const x of [-width * 0.29, 0, width * 0.29]) {
      arch(m, x, 0.48, width * 0.23, 3.45, 0xb37865, 0x55483f);
      arch(m, x, 5.10, width * 0.23, 2.70, 0xdac9b6, 0x5d544b);
    }
    m.box(0, 4.87, 0.25, width, 0.31, 0.55, 0xd8c9bc);
    m.box(0, 5.87, 0.48, width, 0.12, 0.18, 0xf0e4d4);
    for (let x = -width / 2 + 0.25; x < width / 2; x += 0.55)
      m.box(x, 5.38, 0.48, 0.13, 0.94, 0.18, 0xe1d2bf);
    m.box(0, h - 0.27, 0.15, width, 0.24, 0.31, 0xeadac5);
    board(group, label.name, label.nameTe, Math.min(width - 1, 9.8), 1.18, 0, h - 1.28, 0.20, '#35536b', '#fff9e8');
  } else if (id === 'college-library') {
    for (const floor of [0.34, 0.65]) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const x = side * width * (0.18 + i * 0.052);
          m.box(x, h * floor, 0.10, width * 0.035, 1.2, 0.16, 0x696a5c);
        }
      }
    }
    m.box(0, 1.5, 0.11, 3.2, 2.6, 0.18, glass);
    m.box(0, 3.09, 0.68, 5.1, 0.28, 1.42, 0xc6b891);
    board(group, label.name, label.nameTe, Math.min(11.3, width - 1), 1.24, 0, h - 1.16, 0.19, '#3e5a6e', '#fff8e8');
  } else if (id === 'ii-town-police') {
    m.box(0, h - 0.24, 0.15, width, 0.46, 0.42, 0xe5d9c5);
    m.box(0, 3.14, 0.29, width, 0.30, 0.69, 0xd5c1af);
    for (const x of [-0.38, -0.17, 0.13, 0.36]) {
      m.box(x * width, 4.49, 0.08, 2.28, 1.22, 0.1, glass);
      m.box(x * width, 1.97, 0.08, 1.97, 0.91, 0.1, 0x57554b);
    }
    m.box(0, 1.39, 0.13, 2.15, 2.56, 0.21, 0x544941);
    for (const panel of policeWallPanels(front)) {
      const y = groundY(...front.point(panel.x, POLICE_WALL_OUT)) - group.position.y;
      m.box(panel.x, y + 0.47, POLICE_WALL_OUT, panel.width, 1.02, POLICE_WALL_DEPTH, 0xcdc2a7);
      m.box(panel.x, y + 1.36, POLICE_WALL_OUT, panel.width, 0.065, 0.09, 0x465452);
      for (let dx = 0.22 - panel.width / 2; dx < panel.width / 2; dx += 0.38)
        m.box(panel.x + dx, y + 1.16, POLICE_WALL_OUT, 0.05, 0.43, 0.07, 0x465452);
    }
    board(group, label.name, label.nameTe, 6.2, 1.04, 0, 3.67, 0.66, '#224760', '#fff8e8');
  } else if (id === 'municipal-office') {
    for (const y of [2.5, 5.13, h - 0.82]) m.box(0, y, 0.17, width, 0.22, 0.49, 0xddd7c9);
    m.box(0, h - 0.28, 0.11, width, 0.55, 0.34, 0x758798);
    for (const x of [-0.42, -0.28, -0.14, 0.15, 0.29, 0.42]) {
      m.box(x * width, 3.73, 0.09, width * 0.10, 1.67, 0.15, 0x2b3943);
      m.box(x * width, 6.23, 0.09, width * 0.10, 1.44, 0.15, 0x293942);
    }
    m.box(0, 1.38, 0.11, 4.25, 2.7, 0.19, glass);
    m.box(0, 3.17, 1.0, 8.8, 0.48, 2.0, 0xd3cdbe);
    board(group, label.name, label.nameTe, 8.8, 0.84, 0, 3.53, 2.04, '#385e70', '#fffbe9');
  } else if (id === 'collectorate') {
    m.box(0, h - 0.21, 0.10, width, 0.27, 0.24, 0xd2c1a1);
    for (const x of [-0.36, -0.22, 0.22, 0.36]) m.box(width * x, 2.24, 0.12, 2.2, 1.5, 0.12, glass);
    m.box(0, 1.58, 0.11, width * 0.28, 2.85, 0.18, 0x51483d);
    board(group, label.name, label.nameTe, 7.6, 0.83, 0, 3.93, 0.24, '#525e58', '#fff8e6');
  } else {
    m.box(0, h - 0.75, 0.17, width, 1.54, 0.36, 0x344e69);
    for (let x = 1 - width / 2; x < width / 2 - 0.5; x += 2.7) {
      m.box(x, h * 0.66, 0.10, 1.77, 1.28, 0.12, 0x60777e);
    }
    m.box(0, 1.28, 0.08, 4.25, 2.55, 0.15, glass);
    m.box(0, 3.02, 0.76, 7.0, 0.24, 1.54, 0xd5cec0);
    board(group, label.name, label.nameTe, width - 0.8, 1.13, 0, h - 0.75, 0.37, '#344e69', '#dfc17a');
  }
  m.attach(group);
  return group;
}

function stationConnections(map: MapData): THREE.Group {
  const group = new THREE.Group();
  const walkway = stationWalkway(map);
  if (!walkway.length) return group;
  group.name = 'station-forecourt-and-footbridge';
  const paving = new FlatMeshBuilder();
  const forecourt = grounds.stationForecourt as Pt[];
  drapePolygon(() => paving, forecourt, [], (x,z) => groundY(x,z)+0.055, new THREE.Color(0xb8ac97), 4);
  group.add(new THREE.Mesh(paving.build(), surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall')));

  const masonry = new Masonry();
  const blue = 0x47768d, steel = 0xb8c0bd;
  const width = STATION_BRIDGE_WIDTH;
  // The tall flagpole in the station photographs sits on the mapped forecourt island.
  const flagX = 1403, flagZ = -2640, flagY = groundY(flagX, flagZ) + 17;
  masonry.box(flagX, flagY - 8.5, flagZ, 0.18, 17, 0.18, 0xcac9c0);
  for (const [i, colour] of [0xff9933, 0xfff8e8, 0x138808].entries()) {
    masonry.box(flagX + 1.5, flagY - 0.3 - 0.6*i, flagZ, 3, 0.6, 0.025, colour);
  }
  masonry.add(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 24).rotateX(Math.PI / 2),
    flagX + 1.5, flagY - 0.9, flagZ, 0x182c69);
  for (const span of walkway) {
    const { a,b,ya,yb,ramp } = span;
    const dx=b[0]-a[0], dz=b[1]-a[1], dy=yb-ya;
    const run=Math.hypot(dx,dz);
    const slope = new THREE.Vector3(dx,dy,dz);
    const length = slope.length();
    const nx=-dz/run, nz=dx/run;
    const lateral = new THREE.Vector3(nx, 0, nz);
    const along = slope.normalize();
    const basis = new THREE.Matrix4().makeBasis(along, new THREE.Vector3().crossVectors(lateral, along), lateral);
    const strip = (thickness: number, across: number, lift: number, side: number, colour: number, from = 0, to = 1): void => {
      const t = (from + to) / 2;
      const slab = new THREE.BoxGeometry(length * (to - from) + 0.06, thickness, across).applyMatrix4(basis);
      masonry.add(slab, a[0]+dx*t+nx*side, ya+dy*t+lift, a[1]+dz*t+nz*side, colour);
    };
    strip(0.29,width,-0.16,0,0x9b9a8c);
    strip(0.24,width+0.46,2.85,0,blue);
    for (const side of [-1,1]) {
      const [from, to] = stationRailRange(span, side);
      strip(0.08,0.095,1.08,side*width/2,steel,from,to);
      strip(0.06,0.07,0.52,side*width/2,steel,from,to);
      const count = Math.ceil(run * (to - from) / (ramp ? 1.8 : 3.1));
      for (let i=0;i<=count;i++) {
        const t=from+(to-from)*i/count, px=a[0]+dx*t+nx*side*width/2,pz=a[1]+dz*t+nz*side*width/2;
        const py=ya+dy*t;
        const h=2.83;
        masonry.box(px,py+h/2,pz,0.105,h,0.105,steel);
      }
    }
    if (ramp) {
      const treads = Math.ceil(Math.abs(dy) / 0.21);
      for (let i = 1; i < treads; i++) {
        const t = i / treads;
        const tread = new THREE.BoxGeometry(0.06,0.018,width-0.14).rotateY(Math.atan2(-dz,dx));
        masonry.add(tread,a[0]+dx*t,ya+dy*t+0.017,a[1]+dz*t,0xbcbdb2);
      }
    }
  }
  masonry.attach(group);
  return group;
}

// Overlap the boarding roofs but leave the outer bus bays clear.
function passengerConcourse(slab: Masonry, base: number) {
  const roof = base + 5.4;
  const shape = new THREE.Shape(concourse.roof.map(([x,z]) => new THREE.Vector2(x,-z)));
  const layer = (y: number, depth: number, colour: number) => {
    const sheet = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    slab.add(sheet.rotateX(-Math.PI/2), 0, y, 0, colour);
  };
  layer(roof, 0.19, 0xb4693d);
  layer(roof + 0.19, 0.37, 0xe0cfaf);
  for (const [x,z] of concourse.posts) {
    const foot = groundY(x,z) - 0.1;
    slab.box(x,(foot+roof)/2,z,0.55,roof-foot,0.55,0xdec9a1);
  }
  for (const [x,z] of concourse.screens) {
    const foot = groundY(x,z) - 0.1;
    slab.box(x,(foot+roof)/2,z,11,roof-foot,0.2,0x467582);
    slab.box(x,roof-1.15,z,11,0.62,0.22,0x86b2b0);
    for (const dx of [-5.4,-1.8,1.8,5.4])
      slab.box(x+dx,(foot+roof)/2,z,0.2,roof-foot,0.36,0xe1d2b8);
    slab.box(x,roof-0.1,z,11.5,0.2,0.9,0xffdc92);
  }
  // Raised blue-glass roof monitors with projecting cream caps.
  for (const x of [815,835,855]) {
    slab.box(x,roof+1.17,-1702.5,12,1.24,10,0x467582);
    slab.box(x,roof+1.89,-1702.5,13,0.24,11,0xf1e1bf);
    for (const dx of [-3,3]) {
      slab.box(x+dx,roof+2.05,-1702.5,4.8,0.1,9,0x709caa);
      slab.box(x+dx,roof-0.06,-1702.5,0.24,0.12,8,0xffdf99);
    }
  }
  for (const [x,z] of concourse.planters) {
    const y = groundY(x,z);
    slab.box(x,y+0.35,z,2,0.7,2,0xbc7753);
    slab.add(new THREE.IcosahedronGeometry(1,0),x,y+1.1,z,0x748847);
  }
}

function busTerminalModel(map: MapData): THREE.Group | null {
  const terminal = busShelter(map);
  if (!terminal) return null;
  const group = new THREE.Group();
  const apron = new FlatMeshBuilder();
  const paving = (ring: Pt[], colour: number, lift: number): void => {
    drapePolygon(() => apron, ring, [], (x, z) => groundY(x, z) + lift, new THREE.Color(colour), 4);
  };
  paving(terminal.apron, 0x706b64, 0.045);
  paving(terminal.forecourt, 0xbcb2a0, 0.065);
  const developed = map.pilot?.landmark === 'busstand';
  if (developed) paving(concourse.roof, 0xc7b799, 0.085);
  else paving(terminal.courtyard, 0x596047, 0.07);
  const slab = new Masonry();
  const base = lowestGround(terminal.hall);
  const hall = new THREE.Shape(terminal.hall.map(([x, z]) => new THREE.Vector2(x, -z)));
  const upper = new THREE.ExtrudeGeometry(hall, { depth: 3.15, bevelEnabled: false });
  slab.add(upper.rotateX(-Math.PI / 2), 0, base + 4.1, 0, 0xb8ad98);
  for (const [x, z] of BUS_HALL_PIERS) {
    const foot = groundY(x, z) - 0.16;
    slab.box(x, (foot + base + 4.18) / 2, z, 0.66, base + 4.18 - foot, 0.66, 0xd6c8ae);
  }
  if (developed) passengerConcourse(slab, base);
  for (const [x,z] of developed ? [...BUS_BENCHES, ...concourse.seats] : BUS_BENCHES) {
    const back = developed && z > -1702 ? 0.27 : -0.27;
    const y = groundY(x,z);
    slab.box(x, y + 0.53, z, 2.8, 0.14, 0.6, 0x6b7372);
    slab.box(x, y + 0.81, z + back, 2.8, 0.48, 0.06, 0x6b7372);
    for (const dx of [-1.03, 1.03]) slab.box(x + dx, y + 0.25, z, 0.12, 0.5, 0.48, 0x4a514f);
  }
  const facade = new THREE.Group();
  facade.position.set(terminal.front.x, base, terminal.front.z);
  facade.rotation.y = terminal.front.angle;
  const panels = new Masonry();
  const width = terminal.front.width;
  panels.box(0, 5.6, 0.15, width - 0.3, 2.73, 0.32, developed ? 0x477481 : 0x494743);
  if (developed) {
    panels.box(0, 6.19, 0.33, width - 0.38, 0.47, 0.04, 0x83a8aa);
    panels.box(0, 5.18, 0.33, width - 0.38, 0.08, 0.04, 0xbed1bd);
    panels.box(0, 4.56, 2.05, width + 0.4, 0.23, 4.18, 0xcfc2a9);
    panels.box(0, 4.43, 4.01, width + 0.35, 0.17, 0.12, 0xd49856);
    for (const x of [-15, -7.5, 0, 7.5, 15]) panels.box(x, 4.41, 2.4, 2.7, 0.07, 0.17, 0xffe4ac);
    const point = terminal.front.point;
    paving([point(-19.5, 4.6), point(19.5, 4.6), point(19.5, 12), point(-19.5, 12)], 0xd0b69a, 0.079);
    for (const [x, z] of BUS_PLAZA_PLANTERS) {
      const y = groundY(...point(x, z)) - base;
      panels.box(x, y + 0.18, z, 2.5, 0.36, 2.5, 0xb99a80);
      panels.box(x, y + 1.35, z, 0.19, 2.5, 0.19, 0x745544);
      panels.add(new THREE.IcosahedronGeometry(1.35, 0), x, y + 2.64, z, 0x6f8045);
      panels.box(x + 0.75, y + 1.6, z + 0.65, 0.15, 3.2, 0.15, 0x504d53);
      panels.box(x + 0.75, y + 3.22, z + 0.65, 0.38, 0.14, 0.38, 0xffdf9b);
    }
  } else {
    for (let y = 4.45; y < 6.85; y += 0.31) panels.box(0, y, 0.35, width - 0.32, 0.075, 0.16, 0x827d70);
  }
  for (let k = 0; k <= 10; k++) panels.box(width * (k / 10 - 0.5), 5.61, 0.43, developed ? 0.15 : 0.34, 2.85, 0.67, 0xc2b8a4);
  panels.box(0, 7.0, 0.52, width + 0.3, 0.62, 1.3, 0xc7baa1);
  panels.attach(facade);
  const terminalLabel = placeSigns.civic.busstand;
  board(facade, terminalLabel.name, terminalLabel.nameTe, 16, 1.5, 0, 7.0, 1.18, '#963538', '#fff2d6');
  group.add(facade);

  const numbers = document.createElement('canvas');
  const tile = 96;
  numbers.width = tile * BUS_BAYS_PER_WING;
  numbers.height = tile * terminal.wings.length;
  const ctx = numbers.getContext('2d');
  if (!ctx) throw new Error('2D canvas is required for the APSRTC platform signs');
  const signs: THREE.BufferGeometry[] = [];
  terminal.wings.forEach((wing, section) => {
    const depth = BUS_WING_DEPTH;
    const y = Math.max(groundY(...wing.point(-wing.width / 2, 0)), groundY(...wing.point(wing.width / 2, 0))) + 3.85;
    const roof = new THREE.BoxGeometry(wing.width + 0.55, 0.38, depth);
    const [roofX, roofZ] = wing.point(0, -depth / 2);
    slab.add(roof.rotateY(wing.angle), roofX, y, roofZ, 0xbcb29d);
    paving([wing.point(-wing.width/2, 0),wing.point(wing.width/2, 0),wing.point(wing.width/2,-depth),wing.point(-wing.width/2,-depth)], 0xc0b6a4, 0.10);
    for (let k = 0; k <= BUS_BAYS_PER_WING; k++) {
      const across = bayAcross(wing, k);
      if (k % 2 === 0) {
        for (const out of [-1.3, -6.8]) {
          const [x,z] = wing.point(across, out);
          const foot = groundY(x,z) - 0.15;
          slab.add(new THREE.BoxGeometry(BUS_PIER_SIZE, y-foot, BUS_PIER_SIZE).rotateY(wing.angle), x, (foot+y)/2,z,0xcdc1a8);
        }
      }
      // Paint bay lines on the actual grade of the apron, below the access road surface.
      paving([wing.point(across - 0.08, 0.4),wing.point(across + 0.08, 0.4),wing.point(across + 0.08,12),wing.point(across - 0.08,12)], 0xe4c372, 0.075);
      if (k === BUS_BAYS_PER_WING) continue;
      const u = k * tile, v = section * tile;
      ctx.fillStyle = '#fff3d9';
      ctx.fillRect(u,v,tile,tile);
      ctx.fillStyle = '#8c332f';
      ctx.fillRect(u+3,v+3,tile-6,24);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff9e6';
      ctx.font = '700 13px sans-serif';
      ctx.fillText('PLATFORM',u+tile/2,v+20);
      ctx.fillStyle = '#253545';
      ctx.font = '700 44px sans-serif';
      ctx.fillText(String(section * BUS_BAYS_PER_WING + k + 1),u+tile/2,v+72);
      const sign = new THREE.PlaneGeometry(1.0, 1.0);
      const uv = sign.attributes.uv;
      for (let j = 0; j < uv.count; j++) {
        uv.setXY(j,(k + 0.02 + uv.getX(j)*0.96)/BUS_BAYS_PER_WING,1-(section + 0.98 - uv.getY(j)*0.96)/terminal.wings.length);
      }
      const [x,z] = wing.point(bayAcross(wing, k + 0.5), 0.05);
      signs.push(sign.rotateY(wing.angle).translate(x,y-0.68,z));
    }
  });
  const signsTex = new THREE.CanvasTexture(numbers);
  signsTex.colorSpace = THREE.SRGBColorSpace;
  const signMesh = mergeGeometries(signs);
  if (signMesh) group.add(new THREE.Mesh(signMesh, new THREE.MeshBasicMaterial({ map: signsTex, side: THREE.DoubleSide })));
  group.add(new THREE.Mesh(apron.build(), surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall')));
  slab.attach(group);
  return group;
}

export function buildLandmarkModels(map: MapData) {
  const all=new THREE.Group();
  all.name='Kurnool landmarks';
  const fort=fortBuilding(map);
  const sites = facadeBuildings(map);
  all.add(stationConnections(map));
  const outdoorStadium = outdoorStadiumModel(map);
  if (outdoorStadium) all.add(outdoorStadium);
  const rajVihar = rajViharIslandModel(map);
  if (rajVihar) all.add(rajVihar);
  for (const name of ['ggh-gate', 'raj-vihar-stop'] as const) {
    const entrance = entranceModel(map, name);
    if (entrance) all.add(entrance);
  }
  for (const id of Object.keys(CIVIC_PINS) as CivicFacade[]) {
    const building = sites.get(id);
    const facade = building && civicFacadeModel(id, building);
    if (facade) {
      facade.name = id;
      all.add(facade);
    }
  }
  const museum = museumPlace(map);
  const museumBuilding = sites.get('museum');
  const modeledMuseum = museum && museumBuilding && museumModel(museumBuilding, museum.name, museum.nameTe ?? '', museum.z);
  if (modeledMuseum) {
    modeledMuseum.name = 'museum';
    all.add(modeledMuseum);
  }
  for(const pin of map.landmarks) {
    let model: THREE.Group | null = null;
    if(pin.id==='fort' && fort) model=fortModel(pin,fort);
    if (pin.id === 'station' || pin.id === 'ggh') {
      const b = sites.get(pin.id);
      if (b) model = pin.id === 'station' ? stationModel(b) : hospitalModel(b, pin);
    }
    if (pin.id === 'kmc') model = collegeModel(map, pin);
    if (pin.id === 'busstand') model = busTerminalModel(map);
    if(model) { model.name=pin.id; all.add(model); }
  }
  return all;
}
