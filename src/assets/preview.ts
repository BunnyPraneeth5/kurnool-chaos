import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildVehicleMesh } from '../vehicles/models';
import { vehicleColour, type VehicleType } from '../vehicles/params';
import {
  GARAGE_COLOURS,
  GARAGE_IDS,
  garageBeacon,
  garageGeometry,
  garageMaterial,
  garageUnderglow,
  setBeacon,
  type GarageId,
} from './garageVehicles';

type ViewMode = 'showroom' | 'compare' | 'tags' | 'stress-garage' | 'stress-current';

interface ShowroomSpec {
  id: GarageId;
  short: string;
  cam: [number, number, number];
  targetY: number;
  padR: number;
  arcPos: [number, number, number];
  arcRotY: number;
}

const SHOWROOM_SPECS: readonly ShowroomSpec[] = [
  { id: 'auto', short: '1 Auto', cam: [3.6, 1.85, 3.8], targetY: 0.92, padR: 2.0, arcPos: [-16.8, 0, 4.2], arcRotY: 0.42 },
  { id: 'familyCar', short: '2 Family', cam: [4.8, 1.85, 5.0], targetY: 0.78, padR: 2.8, arcPos: [-13.6, 0, 2.7], arcRotY: 0.34 },
  { id: 'bossSuv', short: '3 Boss SUV', cam: [5.2, 2.35, 5.4], targetY: 1.02, padR: 3.0, arcPos: [-10.4, 0, 1.6], arcRotY: 0.25 },
  { id: 'driftCoupe', short: '4 Drift', cam: [4.9, 1.85, 5.1], targetY: 0.72, padR: 2.9, arcPos: [-7.2, 0, 0.7], arcRotY: 0.16 },
  { id: 'streetfighter', short: '5 Bike', cam: [2.6, 1.25, 2.8], targetY: 0.60, padR: 1.6, arcPos: [-4.6, 0, 0.1], arcRotY: 0.10 },
  { id: 'scooter', short: '6 Scooter', cam: [2.4, 1.15, 2.6], targetY: 0.60, padR: 1.5, arcPos: [-2.8, 0, -0.2], arcRotY: 0.05 },
  { id: 'bicycle', short: '7 Cycle', cam: [2.5, 1.15, 2.7], targetY: 0.56, padR: 1.5, arcPos: [-1.1, 0, -0.3], arcRotY: 0.0 },
  { id: 'police', short: '8 Police', cam: [5.3, 2.45, 5.5], targetY: 1.05, padR: 3.1, arcPos: [1.3, 0, -0.2], arcRotY: -0.06 },
  { id: 'ambulance', short: '9 Ambu', cam: [5.9, 2.75, 6.2], targetY: 1.22, padR: 3.4, arcPos: [4.5, 0, 0.3], arcRotY: -0.14 },
  { id: 'bullockCart', short: '10 Cart', cam: [5.8, 2.4, 6.0], targetY: 0.90, padR: 3.4, arcPos: [7.8, 0, 1.1], arcRotY: -0.22 },
  { id: 'expressBus', short: '11 Express', cam: [7.6, 3.7, 8.0], targetY: 1.55, padR: 4.5, arcPos: [11.4, 0, 2.2], arcRotY: -0.30 },
  { id: 'cityBus', short: '12 CityBus', cam: [9.4, 4.1, 9.8], targetY: 1.60, padR: 5.4, arcPos: [15.4, 0, 3.6], arcRotY: -0.38 },
  { id: 'lorry', short: '13 Lorry', cam: [8.0, 3.8, 8.4], targetY: 1.55, padR: 4.8, arcPos: [19.4, 0, 5.4], arcRotY: -0.45 },
];

const STRESS_COUNT = 40;
const CURRENT_MAP: Record<GarageId, VehicleType> = {
  auto: 'auto',
  bossSuv: 'suv',
  driftCoupe: 'sports',
  streetfighter: 'bike',
  police: 'suv',
  ambulance: 'ambulance',
  expressBus: 'bus',
  lorry: 'lorry',
  bicycle: 'bicycle',
  bullockCart: 'bullockCart',
  familyCar: 'car',
  cityBus: 'bus',
  scooter: 'bike',
};

const app = document.getElementById('app')!;
const hudModeEl = document.getElementById('hud-mode')!;
const statFpsEl = document.getElementById('stat-fps')!;
const statMsEl = document.getElementById('stat-ms')!;
const statCallsEl = document.getElementById('stat-calls')!;
const statTrisEl = document.getElementById('stat-tris')!;
const statViewEl = document.getElementById('stat-view')!;

const showroomBar = document.getElementById('showroom-bar')!;
const swatchBar = document.getElementById('swatch-bar')!;
const btnShowroom = document.getElementById('btn-showroom')!;
const btnCompare = document.getElementById('btn-compare')!;
const btnTags = document.getElementById('btn-tags')!;
const btnStressGarage = document.getElementById('btn-stress-garage')!;
const btnStressCurrent = document.getElementById('btn-stress-current')!;
const btnLight = document.getElementById('btn-light')!;
const btnSpin = document.getElementById('btn-spin')!;

// =========================================================================
// SCENE, RENDERER & LIGHTING
// =========================================================================

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.2, 260);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
app.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI / 2 - 0.03;

const hemiLight = new THREE.HemisphereLight(0xf5f9ff, 0xcbd5e1, 1.4);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff6eb, 1.8);
keyLight.position.set(11, 16, 12);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xdcebff, 0.72);
rimLight.position.set(-11, 7, -10);
scene.add(rimLight);

const floorMat = new THREE.MeshLambertMaterial({ color: 0xe5ebf1 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), floorMat);
floor.position.y = -0.002;
scene.add(floor);

const turntable = new THREE.Group();
const padRim = new THREE.Mesh(
  new THREE.CylinderGeometry(1.0, 1.03, 0.055, 28),
  new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }),
);
padRim.position.y = -0.03;
const padTop = new THREE.Mesh(
  new THREE.CylinderGeometry(0.97, 0.99, 0.012, 28),
  new THREE.MeshLambertMaterial({ color: 0xf3f6fa }),
);
padTop.position.y = -0.005;
turntable.add(padRim, padTop);
scene.add(turntable);

const activeRoot = new THREE.Group();
scene.add(activeRoot);

// Debug material reading `attribute float part` to highlight headlights bright yellow and tails bright red.
const tagDebugMaterial = new THREE.MeshLambertMaterial({
  vertexColors: true,
  map: (garageMaterial as THREE.MeshLambertMaterial).map,
});
tagDebugMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float part;\nvarying float vGaragePart;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGaragePart = part;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vGaragePart;')
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      if (vGaragePart > 1.5 && vGaragePart < 2.5) {
        diffuseColor.rgb = vec3(1.0, 0.95, 0.0);
      } else if (vGaragePart > 2.5) {
        diffuseColor.rgb = vec3(1.0, 0.04, 0.04);
      }`,
    );
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>
    if (vGaragePart > 1.5 && vGaragePart < 2.5) {
      totalEmissiveRadiance += vec3(0.95, 0.88, 0.0);
    } else if (vGaragePart > 2.5) {
      totalEmissiveRadiance += vec3(0.95, 0.04, 0.04);
    }`,
  );
};

// =========================================================================
// STATE
// =========================================================================

let viewMode: ViewMode = 'showroom';
let selectedIndex: number | 'all' = 'all';
let useDuskLight = false;
let spinEnabled = false;
let showTags = false;
const selectedColours: Record<GarageId, number> = {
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

interface MovingUnit {
  obj: THREE.Object3D;
  beacon: THREE.Mesh | null;
  laneX: number;
  zOffset: number;
  speed: number;
}

const activeBeacons: THREE.Mesh[] = [];
const movingUnits: MovingUnit[] = [];

function applyLighting(): void {
  const dusk = viewMode === 'stress-garage' || viewMode === 'stress-current' || useDuskLight;
  if (dusk) {
    scene.background = new THREE.Color(0xf0a584);
    scene.fog = new THREE.Fog(0xf0a584, 75, 190);
    hemiLight.color.setHex(0x9a96e0);
    hemiLight.groundColor.setHex(0xd68f6c);
    hemiLight.intensity = 2.4;
    keyLight.color.setHex(0xffc49a);
    keyLight.intensity = 2.2;
    keyLight.position.set(-15, 10.5, -25.5);
    rimLight.intensity = 0.35;
    floorMat.color.setHex(0x3a3d46);
  } else {
    scene.background = new THREE.Color(0xe7ecf2);
    scene.fog = new THREE.Fog(0xe7ecf2, 36, 120);
    hemiLight.color.setHex(0xf5f9ff);
    hemiLight.groundColor.setHex(0xcbd5e1);
    hemiLight.intensity = 1.45;
    keyLight.color.setHex(0xfff6eb);
    keyLight.intensity = 1.8;
    keyLight.position.set(11, 16, 12);
    rimLight.intensity = 0.72;
    floorMat.color.setHex(0xe5ebf1);
  }
  btnLight.textContent = `Light: ${useDuskLight ? 'Dusk' : 'Studio'}`;
}

function clearStage(): void {
  activeRoot.clear();
  activeBeacons.length = 0;
  movingUnits.length = 0;
}

function buildGarageUnit(id: GarageId, colour: number, includeUnderglow: boolean): { obj: THREE.Object3D; beacon: THREE.Mesh | null } {
  const mat = showTags ? tagDebugMaterial : garageMaterial;
  const body = new THREE.Mesh(garageGeometry(id, colour), mat);
  const beacon = garageBeacon(id);
  if (beacon) {
    body.add(beacon);
    activeBeacons.push(beacon);
  }
  if (includeUnderglow) {
    body.add(garageUnderglow(id));
  }
  return { obj: body, beacon };
}

function populateShowroom(): void {
  clearStage();
  turntable.visible = selectedIndex !== 'all';
  camera.fov = 38;
  camera.updateProjectionMatrix();

  if (selectedIndex === 'all') {
    for (const spec of SHOWROOM_SPECS) {
      const { obj } = buildGarageUnit(spec.id, selectedColours[spec.id], useDuskLight);
      obj.position.set(spec.arcPos[0], spec.arcPos[1], spec.arcPos[2]);
      obj.rotation.y = spec.arcRotY;
      activeRoot.add(obj);
    }
    camera.position.set(1.0, 10.8, 41.0);
    controls.target.set(1.2, 1.3, 1.0);
  } else {
    const spec = SHOWROOM_SPECS[selectedIndex];
    const { obj } = buildGarageUnit(spec.id, selectedColours[spec.id], useDuskLight);
    activeRoot.add(obj);
    turntable.scale.set(spec.padR, 1, spec.padR);
    camera.position.set(spec.cam[0], spec.cam[1], spec.cam[2]);
    controls.target.set(0, spec.targetY, 0);
  }
  controls.autoRotate = spinEnabled;
  controls.update();
}

function populateCompare(): void {
  clearStage();
  turntable.visible = false;
  camera.fov = 40;
  camera.updateProjectionMatrix();
  controls.autoRotate = spinEnabled;

  // 3 new models next to the old game car, bus, and bike (nose along +Z to match)
  const pairs: readonly [GarageId, number, VehicleType, number, number][] = [
    ['familyCar', 0x3d8fd6, 'car', 0x3d8fd6, -9.0],
    ['cityBus', 0xc7392f, 'bus', 0xc7392f, -0.5],
    ['scooter', 0x1e8f4e, 'bike', 0x1e8f4e, 8.2],
  ];

  for (const [newId, newCol, oldType, oldCol, xBase] of pairs) {
    const { obj: newObj } = buildGarageUnit(newId, newCol, false);
    newObj.position.set(xBase - 1.6, 0, 1.2);
    newObj.rotation.y = 0.25;
    activeRoot.add(newObj);

    const oldObj = buildVehicleMesh(oldType, oldCol, true);
    oldObj.position.set(xBase + 1.6, 0, -1.2);
    oldObj.rotation.y = 0.25;
    activeRoot.add(oldObj);
  }

  camera.position.set(0, 6.4, 23.0);
  controls.target.set(0, 1.1, 0);
  controls.update();
}

function populateTagsView(): void {
  clearStage();
  turntable.visible = false;
  camera.fov = 40;
  camera.updateProjectionMatrix();
  controls.autoRotate = false;

  // Front-facing row (+Z) and rear-facing row (-Z) with cityBus on the right so tails show clearly
  const ids: readonly GarageId[] = ['familyCar', 'scooter', 'auto', 'police', 'driftCoupe', 'cityBus'];
  const xs = [-9.4, -6.4, -3.6, -0.4, 3.6, 8.2];
  ids.forEach((id, i) => {
    const front = buildGarageUnit(id, selectedColours[id], false).obj;
    front.position.set(xs[i], 0, 4.6);
    front.rotation.y = 0.22;
    activeRoot.add(front);

    const rear = buildGarageUnit(id, selectedColours[id], false).obj;
    rear.position.set(xs[i] + 0.5, 0, -5.2);
    rear.rotation.y = Math.PI + 0.22;
    activeRoot.add(rear);
  });

  camera.position.set(0, 9.2, 25.5);
  controls.target.set(0, 1.0, -0.3);
  controls.update();
}

const LOOP_SPAN = 96;

function populateStress(kind: 'garage' | 'current'): void {
  clearStage();
  turntable.visible = false;
  camera.fov = 54;
  camera.updateProjectionMatrix();
  controls.autoRotate = false;

  const lanes = [-10.5, -3.5, 3.5, 10.5];
  for (let i = 0; i < STRESS_COUNT; i++) {
    const gid = GARAGE_IDS[i % GARAGE_IDS.length];
    const laneIdx = i % lanes.length;
    const row = Math.floor(i / lanes.length);
    const laneX = lanes[laneIdx];
    const zOffset = -LOOP_SPAN * 0.5 + (row + 0.5) * (LOOP_SPAN / 10);
    const speed = 3.2 + (laneIdx % 2) * 1.1;

    let obj: THREE.Object3D;
    let beacon: THREE.Mesh | null = null;
    if (kind === 'garage') {
      const palette = GARAGE_COLOURS[gid];
      const colour = palette[i % palette.length];
      const built = buildGarageUnit(gid, colour, true);
      obj = built.obj;
      beacon = built.beacon;
    } else {
      const vtype = CURRENT_MAP[gid];
      obj = buildVehicleMesh(vtype, vehicleColour(vtype, i), true);
    }

    obj.position.set(laneX, 0, zOffset);
    activeRoot.add(obj);
    movingUnits.push({ obj, beacon, laneX, zOffset, speed });
  }

  camera.position.set(0, 34, 68);
  controls.target.set(0, 0, -2);
  controls.update();
}

function refreshSwatches(): void {
  swatchBar.innerHTML = '';
  if (viewMode !== 'showroom' || selectedIndex === 'all') {
    swatchBar.classList.add('hidden');
    return;
  }
  const id = SHOWROOM_SPECS[selectedIndex].id;
  const palette = GARAGE_COLOURS[id];
  if (palette.length <= 1) {
    swatchBar.classList.add('hidden');
    return;
  }
  swatchBar.classList.remove('hidden');
  for (const hex of palette) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch' + (selectedColours[id] === hex ? ' active' : '');
    b.style.backgroundColor = `#${hex.toString(16).padStart(6, '0')}`;
    b.title = `0x${hex.toString(16)}`;
    b.addEventListener('click', () => {
      selectedColours[id] = hex;
      refreshSwatches();
      populateShowroom();
    });
    swatchBar.appendChild(b);
  }
}

function refreshShowroomButtons(): void {
  const buttons = showroomBar.querySelectorAll('button');
  buttons.forEach((b) => {
    const val = b.dataset.pick;
    const isSel = (val === 'all' && selectedIndex === 'all') || val === String(selectedIndex);
    b.classList.toggle('active', isSel);
  });
}

function setMode(next: ViewMode): void {
  viewMode = next;
  if (next === 'tags') showTags = true;
  btnShowroom.classList.toggle('active', next === 'showroom');
  btnCompare.classList.toggle('active', next === 'compare');
  btnTags.classList.toggle('active', showTags);
  btnTags.textContent = `Tags: ${showTags ? 'On' : 'Off'}`;
  btnStressGarage.classList.toggle('active', next === 'stress-garage');
  btnStressCurrent.classList.toggle('active', next === 'stress-current');
  showroomBar.classList.toggle('hidden', next !== 'showroom');
  btnLight.classList.toggle('hidden', next === 'stress-garage' || next === 'stress-current');

  applyLighting();
  if (next === 'showroom') {
    hudModeEl.textContent =
      selectedIndex === 'all'
        ? `Showroom · All ${SHOWROOM_SPECS.length}${showTags ? ' (Tags)' : ''}`
        : `Showroom · ${SHOWROOM_SPECS[selectedIndex].short}${showTags ? ' (Tags)' : ''}`;
    populateShowroom();
  } else if (next === 'compare') {
    hudModeEl.textContent = `Compare · New 3 vs Old 3${showTags ? ' (Tags)' : ''}`;
    populateCompare();
  } else if (next === 'tags') {
    hudModeEl.textContent = 'Part Tags · Headlights Yellow / Tails Red';
    populateTagsView();
  } else if (next === 'stress-garage') {
    hudModeEl.textContent = 'Stress · Garage (40 vehicles)';
    populateStress('garage');
  } else {
    hudModeEl.textContent = 'Stress · Current game models (40 vehicles)';
    populateStress('current');
  }
  refreshSwatches();
}

// Build showroom selector pills
{
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.dataset.pick = 'all';
  allBtn.textContent = `All ${SHOWROOM_SPECS.length}`;
  allBtn.addEventListener('click', () => {
    selectedIndex = 'all';
    refreshShowroomButtons();
    setMode('showroom');
  });
  showroomBar.appendChild(allBtn);

  SHOWROOM_SPECS.forEach((spec, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.pick = String(idx);
    b.textContent = spec.short;
    b.addEventListener('click', () => {
      selectedIndex = idx;
      refreshShowroomButtons();
      setMode('showroom');
    });
    showroomBar.appendChild(b);
  });
}

btnShowroom.addEventListener('click', () => setMode('showroom'));
btnCompare.addEventListener('click', () => setMode('compare'));
btnTags.addEventListener('click', () => {
  showTags = !showTags;
  setMode(showTags && viewMode === 'showroom' && selectedIndex === 'all' ? 'tags' : viewMode === 'tags' ? 'showroom' : viewMode);
});
btnStressGarage.addEventListener('click', () => setMode('stress-garage'));
btnStressCurrent.addEventListener('click', () => setMode('stress-current'));
btnLight.addEventListener('click', () => {
  useDuskLight = !useDuskLight;
  setMode(viewMode);
});
btnSpin.addEventListener('click', () => {
  spinEnabled = !spinEnabled;
  btnSpin.textContent = `Spin: ${spinEnabled ? 'On' : 'Off'}`;
  controls.autoRotate = (viewMode === 'showroom' || viewMode === 'compare') && spinEnabled;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const params = new URLSearchParams(window.location.search);
const paramVeh = params.get('veh');
if (paramVeh !== null) {
  const n = Number(paramVeh);
  if (Number.isInteger(n) && n >= 0 && n < SHOWROOM_SPECS.length) selectedIndex = n;
}
if (params.get('dusk') === '1') useDuskLight = true;
if (params.get('tags') === '1') showTags = true;
const paramMode = params.get('mode');
const initialMode: ViewMode =
  paramMode === 'compare' ||
  paramMode === 'tags' ||
  paramMode === 'stress-garage' ||
  paramMode === 'stress-current'
    ? paramMode
    : 'showroom';
refreshShowroomButtons();
setMode(initialMode);

// =========================================================================
// ANIMATION & TELEMETRY LOOP
// =========================================================================

const clock = new THREE.Clock();
let frames = 0;
let accum = 0;

function tick(): void {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.elapsedTime;

  for (const beacon of activeBeacons) {
    setBeacon(beacon, true, elapsed);
  }
  for (const unit of movingUnits) {
    const z = ((((unit.zOffset + elapsed * unit.speed) + LOOP_SPAN * 0.5) % LOOP_SPAN) + LOOP_SPAN) % LOOP_SPAN - LOOP_SPAN * 0.5;
    unit.obj.position.set(unit.laneX, 0, z);
  }

  controls.update();
  renderer.render(scene, camera);

  frames++;
  accum += dt;
  if (accum >= 0.4) {
    const fps = frames / accum;
    const ms = (accum / frames) * 1000;
    statFpsEl.textContent = fps.toFixed(1);
    statMsEl.textContent = `${ms.toFixed(1)} ms`;
    statCallsEl.textContent = String(renderer.info.render.calls);
    statTrisEl.textContent = renderer.info.render.triangles.toLocaleString();
    statViewEl.textContent = `${window.innerWidth}×${window.innerHeight} @${renderer.getPixelRatio()}x`;
    frames = 0;
    accum = 0;
  }
}

tick();
