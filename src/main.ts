import * as THREE from 'three';
import { loadMap, loadTerrain, MapLoadError } from './map/loadMap';
import { setTerrain } from './map/terrain';
import { buildGround } from './map/ground';
import { buildWater } from './map/water';
import { buildRoads } from './map/roads';
import { buildLandmarkModels } from './map/landmarkModels';
import { buildBuildings } from './map/buildings';
import { buildParks } from './map/parks';
import { buildProps, setBoardGlow } from './map/props';
import { CityBoardMeshes } from './map/cityBoardsMesh';
import { CityBoardPictures } from './ui/cityBoards';
import { ShadeMeshes } from './map/shade';
import { buildRail } from './map/rail';
import { buildWaterways } from './map/waterways';
import { CivicMeshes } from './civic/meshes';
import { PoliceStations } from './map/police';
import { buildHospitals } from './map/hospitals';
import { VillaMeshes } from './map/villasMesh';
import { PalaceMeshes } from './map/palaceMesh';
import { RealPlaceMeshes } from './map/realPlacesMesh';
import { baseFov } from './player/chaseCamera';
import { setDriveLight } from './vehicles/driveFx';
import { setVehicleLamps, vehicleWarmup } from './vehicles/models';
import { setWeaponLamps, weaponWarmup } from './combat/arms';
import { peopleToBuild, peopleWarmup } from './people/cast';
import { setPeopleDetail } from './people/figure';
import { setPoliceDetail } from './police/fleet';
import { JunctionScenery } from './map/signals';
import { BorderMeshes } from './map/bordersMesh';
import { createSky } from './world/sky';
import { canGlow, GlowPainter, keepDistance } from './world/glow';
import { setHdr } from './world/hdr';
import { SpeedBlur } from './world/speedBlur';
import { Headlights } from './vehicles/headlights';
import { useGrade } from './world/grade';
import { SunShadow } from './world/sunShadow';
import { usePbr } from './world/surfaces';
import { detectQuality } from './world/quality';
import { FogCull } from './world/fogCull';
import { frameSteps } from './world/frameSteps';
import { Sharpness, SlowWatch, nextStep } from './world/autoQuality';
import { saveSettings, settings as currentSettings } from './ui/settings';
import { Game } from './game';
import { sound } from './audio/sound';
import { watchGraphics } from './ui/lostGraphics';
import { showLoading, showError, hideStatus } from './ui/status';
import { createFpsMeter } from './ui/fps';
import { readNetConfig, NetConfigError, MAIN_GAME, type NetConfig } from './net/config';
import { parseRoomCode, newPlayerId, playerIdFor, roomLink, kickedMinutesLeft } from './net/ids';
import { RoomError, playerColour } from './net/roomTypes';
import type { Room } from './net/room';
import { startRoomSession } from './net/roomSession';
import { startSolo } from './modes/solo';
import { runLobby } from './ui/lobby';
import { Menu } from './ui/menu';
import { goLandscape, watchLandscape } from './ui/landscape';
import { guidePage } from './ui/guide';
import { aboutPage, settingsPage, statsPage } from './ui/menuPages';
import { shopPage } from './ui/chitikelo';
import { garagePage } from './ui/shopPages';
import { phoneWidgets } from './ui/phoneWidgets';
import { wireFreeRoam } from './ui/roundUi';
import { EventPlay } from './events/play';
import { cheatsPage } from './ui/cheatsPage';
import { PhotoMode, galleryPage } from './ui/photos';
import type { MapData } from './map/types';
import { Flyover, hideFlatMap } from './ui/landing';
import { areaStart } from './world/areas';

// Boot: renderer, sky, map meshes, then the game loop (see game.ts).

const canvas = document.getElementById('gl');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Canvas #gl not found in index.html');

function goToStart(): void {
  location.href = location.pathname;
}

/** Supabase settings, or a clear error screen (no silent single-player fallback). */
function netConfigOrError(): NetConfig | null {
  try {
    return readNetConfig();
  } catch (err) {
    showError('Multiplayer is not set up', err instanceof NetConfigError ? err.message : String(err), [
      { label: 'Retry', run: () => location.reload() },
      { label: 'Back to start', run: goToStart },
    ]);
    return null;
  }
}

async function boot(gl: HTMLCanvasElement): Promise<void> {
  // Room link (?room=ABC123): check it and the Supabase settings before anything else.
  const roomParam = new URLSearchParams(location.search).get('room');
  const linkCode = roomParam === null ? null : parseRoomCode(roomParam);
  if (roomParam !== null && !linkCode) {
    showError('That room link looks wrong', `"${roomParam.slice(0, 20)}" is not a room code. Codes are 6 letters and digits, like K7MPQ2.`, [
      { label: 'Back to start', run: goToStart },
    ]);
    return;
  }
  if (linkCode && !netConfigOrError()) return;

  // High graphics: lamps brighter than white, with a glow (glow.ts). Phones draw straight to the screen.
  const quality = detectQuality();
  setPeopleDetail(quality.level);
  setPoliceDetail(quality.level);
  const glows = quality.level === 'high' && canGlow();
  if (quality.level === 'high' && !glows) console.warn('This graphics chip has no bright-light buffers: lamps are drawn without glow.');
  let renderer: THREE.WebGLRenderer;
  try {
    // The glow's own buffer has smooth edges already; doing it twice is slow.
    renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: !glows, powerPreference: 'high-performance' });
  } catch {
    showError('3D graphics not available', 'This browser or device could not start WebGL. Try Chrome, or turn on hardware acceleration.');
    return;
  }
  let roomCode = '';
  let graphicsLost = false;
  let holdPlayer = (): void => {}; // set once the game runs
  watchGraphics(gl, () => roomCode, (lost) => {
    graphicsLost = lost;
    holdPlayer(); // nobody drives blind
  });
  useGrade(renderer);
  if (quality.level === 'high') usePbr(renderer.capabilities.getMaxAnisotropy());
  // The glow's buffer costs most on ordinary 1.5x laptop screens; 1.25 looks the same there and pays for it.
  if (glows && quality.pixelRatio > 1.25 && quality.pixelRatio <= 1.5) quality.pixelRatio = 1.25;
  renderer.setPixelRatio(quality.pixelRatio);
  if (glows) keepDistance(renderer);
  const painter = glows ? new GlowPainter(renderer) : null;
  setHdr(glows);
  const headlights = new Headlights();
  const blur = new SpeedBlur();

  const scene = new THREE.Scene();
  scene.matrixAutoUpdate = false; // it never moves; see fogCull.ts
  const camera = new THREE.PerspectiveCamera(58, 1, 0.5, 1300);
  const sky = createSky(scene, renderer, quality.fogFar, quality.level === 'high');
  scene.add(headlights.group);
  const paint = (): void => {
    if (painter) painter.render(scene, camera, sky.look.lamps, headlights, blur.busy);
    else {
      renderer.render(scene, camera);
      blur.paint(renderer);
    }
  };

  const resize = (): void => {
    const w = window.innerWidth || 800;
    const h = window.innerHeight || 600;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = baseFov(camera.aspect);
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  // Dev builds can point at another map file to test the error screen: ?map=/map/missing.json
  const devMap = import.meta.env.DEV ? new URLSearchParams(location.search).get('map') : null;
  const mapUrl = devMap ?? `${import.meta.env.BASE_URL}map/kurnool.json`;

  // The menu exists from the start screen on (Guide, About); the game adds the rest.
  let mapForGuide: MapData | null = null;
  let showPlace: ((name: string, x: number, z: number) => void) | null = null;
  const menu = new Menu();
  menu.add(guidePage({ map: () => mapForGuide, renderer, get showPlace() { return showPlace; } }));
  menu.add(aboutPage());

  // The sound files download meanwhile; any that fail are named on screen.
  sound.load();
  sound.music.moment({ start: true }, 1);

  // Download the map and build the city while the player is on the start screen (task P.3):
  // once it is built a fly-over over the fort replaces the flat map behind the buttons.
  let lobbyOpen = true;
  let lastBytes = 0;
  const mapP = loadMap(mapUrl, (bytes) => {
    lastBytes = bytes;
    if (!lobbyOpen) showLoading(`Loading Kurnool… ${(bytes / 1e6).toFixed(1)} MB`);
  });
  const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
  let flyover: Flyover | null = null;
  let buildings: ReturnType<typeof buildBuildings> | undefined;
  let palace: PalaceMeshes | undefined;
  let villas: VillaMeshes | undefined;
  let realPlaces: RealPlaceMeshes | undefined;
  let civic: CivicMeshes | undefined;
  let oldCityBoards: CityBoardMeshes | undefined;
  const cityP = (async () => {
    const map = await mapP;
    mapForGuide = map;
    setTerrain(await loadTerrain(mapUrl, map.terrain));
    if (!lobbyOpen) showLoading('Building the city…');
    // One piece at a time, so the start screen keeps answering taps in between.
    const parts: (() => THREE.Object3D)[] = [
      () => buildGround(map),
      () => buildWater(map),
      () => buildWaterways(map),
      () => buildRail(map),
      () => buildRoads(map),
      () => buildParks(map),
      () => {
        const b = (buildings = buildBuildings(map, quality, quality.level === 'high' ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1));
        sky.onLook((l) => b.setWindows(l.windows)); // lit windows follow the time of day
        return b;
      },
      () => buildProps(map, quality, quality.level === 'high' ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1),
      () => {
        const s = new ShadeMeshes(map);
        sky.onLook((l) => {
          s.setNight(l.lamps);
          setBoardGlow(l.lamps * 0.75);
        });
        return s;
      },
      () => {
        const b = (oldCityBoards = new CityBoardMeshes(map, quality.level === 'high' ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 1));
        sky.onLook((l) => b.setGlow(l.lamps * 0.75));
        return b;
      },
      () => buildLandmarkModels(map),
      () => {
        const p = new PoliceStations(map);
        sky.onLook((l) => p.setGlow(l.windows));
        return p;
      },
      () => {
        const c = (civic = new CivicMeshes(map, (b) => sky.shadow && SunShadow.city(b)));
        sky.onLook((l) => c.setGlow(l.windows));
        return c;
      },
      () => buildHospitals(map),
      () => {
        const v = (villas = new VillaMeshes(map, quality));
        sky.onLook((l) => v.setGlow(l.windows, l.lamps));
        return v;
      },
      () => {
        const p = (palace = new PalaceMeshes(map, quality));
        sky.onLook((l) => p.setGlow(l.windows, l.lamps));
        return p;
      },
      () => {
        const p = (realPlaces = new RealPlaceMeshes(map, quality));
        sky.onLook((l) => p.setGlow(l.windows, l.lamps));
        return p;
      },
    ];
    const fixed: THREE.Object3D[] = [];
    for (const build of parts) {
      await pause();
      const part = build();
      if (sky.shadow) SunShadow.city(part);
      fixed.push(part);
      scene.add(part);
    }
    scene.add(vehicleWarmup()); // every vehicle model ready before play, no stutter on the road
    for (const build of peopleToBuild()) {
      await pause();
      build();
    }
    scene.add(peopleWarmup());
    await pause();
    scene.add(weaponWarmup());
    const cityCull = new FogCull(fixed);
    const junctionScene = new JunctionScenery(map);
    scene.add(junctionScene.group);
    if (sky.shadow) SunShadow.city(junctionScene.group);
    flyover = new Flyover(map, camera);
    if (lobbyOpen) {
      // The fly-over behind the start screen.
      const clock = new THREE.Timer();
      let first = true;
      renderer.setAnimationLoop((ts) => {
        clock.update(ts);
        flyover!.update(Math.min(clock.getDelta(), 1 / 20));
        junctionScene.update(Date.now());
        sky.update(camera);
        cityCull.update(camera);
        palace?.update(camera);
        villas?.update(camera);
        civic?.update(camera);
        realPlaces?.update(camera, performance.now());
        paint();
        if (first) {
          first = false;
          hideFlatMap();
        }
      });
    }
    return { map, junctionScene, cityCull };
  })().then(
    (c) => ({ ok: true as const, ...c }),
    (e: unknown) => ({ ok: false as const, e }),
  );

  const choice = await runLobby(linkCode, () => menu.open('guide'), () => void goLandscape());
  menu.close();
  lobbyOpen = false;
  let joinP: Promise<Room> | null = null;
  if (choice.kind === 'room') {
    const cfg = netConfigOrError();
    if (!cfg) return;
    roomCode = choice.code;
    history.replaceState(null, '', roomLink(roomCode));
    const wait = kickedMinutesLeft(roomCode);
    if (wait > 0) {
      showError('You were removed from this room', `The host removed you from room ${roomCode}. You can join again in ${wait} min.`, [
        { label: 'Back to start', run: goToStart },
      ]);
      return;
    }
    // Rooms on Cloudflare keep your place for a while: after a reload you are the same player.
    const myId = cfg.rooms ? playerIdFor(roomCode) : newPlayerId();
    joinP = import('./net/room').then(({ Room }) => Room.join(cfg, roomCode, choice.nick, myId));
    joinP.catch(() => {}); // handled below, after the city is built
  }

  // Still loading: say how far it got (the fly-over, if running, keeps going behind).
  let cityReady = false;
  void cityP.then(() => (cityReady = true));
  await pause();
  if (!cityReady) showLoading(`Loading Kurnool… ${(lastBytes / 1e6).toFixed(1)} MB`);
  else document.getElementById('status')?.classList.add('leaving');

  const city = await cityP;
  if (!city.ok) {
    const err = city.e;
    const detail = err instanceof MapLoadError ? err.message : `Unexpected error: ${String(err)}`;
    showError('Could not load the map', detail);
    return;
  }
  const { map, junctionScene, cityCull } = city;

  let room: Room | null = null;
  let beforeUpdate: (dt: number) => void = () => {};
  let afterUpdate: () => void = () => {};
  if (joinP) {
    showLoading(`Joining room ${roomCode}…`);
    try {
      room = await joinP;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const full = err instanceof RoomError && err.kind === 'full';
      showError(full ? 'Room full' : 'Could not connect to the room', msg, [
        { label: 'Try again', run: () => location.reload() },
        { label: 'Back to start', run: goToStart },
      ]);
      return;
    }
  }

  // Rooms on Cloudflare (test): show how late things arrive.
  if (room?.cloud && !MAIN_GAME) void import('./ui/netStat').then(({ showNetStat }) => showNetStat(room!));

  // Where the fly-over camera is now: the dive starts here.
  const flyPos = camera.position.clone();
  const flyQuat = camera.quaternion.clone();
  if (!flyover) throw new Error('City built without its fly-over');
  const fly: Flyover = flyover;
  const game = new Game(map, scene, camera, gl, room ? playerColour(room.self.slot) : undefined, { traffic: quality.traffic, pedestrians: quality.pedestrians, low: quality.level === 'low' });
  if (choice.kind === 'solo') {
    // Solo start area (task P.4).
    const sp = areaStart(map, game.roads, choice.area, 0, Date.now() & 0xffff);
    game.placeAt(sp.x, sp.z, sp.heading);
    // Your home keeps your money, weapons and vehicles, and its bed changes the time of day (A.7b).
    game.home.skipTo = (p) => sky.skipTo(p);
    game.home.start();
  }
  // Roads and borders (Phase R): drawn from the same data as the collision world's borders.
  const borderMeshes = new BorderMeshes(map, game.world, quality);
  scene.add(borderMeshes.group);
  if (sky.shadow) SunShadow.city(borderMeshes.group);
  const borderCull = new FogCull([borderMeshes.group]);
  headlights.setStreetLamps(borderMeshes.bulbs);
  sky.onLook((l) => borderMeshes.setLamps(l.lamps)); // street lamps glow at night
  sky.onLook((l) => setDriveLight(1 - l.lamps * 0.88)); // dust and smoke are dimmer at night
  sky.onLook((l) => setVehicleLamps(l.lamps)); // and so do vehicle head and tail lights
  sky.onLook((l) => setWeaponLamps(l.lamps)); // and the light lines on weapons
  menu.add(
    settingsPage(quality.level, {
      editControls: () => {
        menu.close();
        game.touch.startEdit(() => menu.open('settings'));
      },
      startTilt: () => game.startTilt(),
      centreTilt: () => game.tilt.calibrate(),
    }),
    'about',
  );
  if (!oldCityBoards) throw new Error('City built without the Old City boards');
  const boards = new CityBoardPictures(game, oldCityBoards, room ? () => room.self.nick : undefined);
  menu.add(statsPage(() => game.chaos), 'about');
  menu.add(shopPage(game, menu));
  menu.add({ ...garagePage(game, () => menu.refresh('garage')), badge: () => game.econ.garageNews });
  // Round 2: home-screen widgets and the free roam round (F.8).
  // Random city events (F.10): made before the room session, which adds friends to them.
  const events = new EventPlay(game, scene, camera);
  game.dayPhase = () => sky.phase;
  menu.setWidgets(phoneWidgets(game, menu, () => events.widget()));
  wireFreeRoam(game, menu);
  menu.add(cheatsPage(game, () => menu.refresh('cheats')));
  // Camera and gallery (F.12).
  const photo = new PhotoMode(game, menu);
  const gallery = galleryPage(photo.store, () => menu.refresh('gallery'), () => {
    menu.close();
    photo.open();
  });
  menu.add(gallery.page);
  photo.onSaved = gallery.reload;
  menu.addAction({ id: 'camera', title: 'Camera', icon: 'camera', run: () => photo.open() });
  showPlace = (name, x, z) => {
    menu.close();
    game.minimap.full.goTo(name, x, z);
  };
  if (room) {
    const code = room.code;
    const session = startRoomSession(room, game, map, scene, camera, {
      onLeave: goToStart,
      onKicked: () =>
        showError('You were removed from the room', `The host removed you from room ${code}.`, [{ label: 'Back to start', run: goToStart }]),
      onReplaced: () =>
        showError('Open in another tab', `You are playing in room ${code} in another tab or window. This one has stopped.`, [{ label: 'Play here', run: () => location.reload() }]),
      menu,
      event: () => events.widget(),
    });
    beforeUpdate = session.before;
    afterUpdate = session.after;
  } else {
    beforeUpdate = startSolo(game, map, scene, camera, menu, () => events.widget()).before;
    menu.start({ label: 'Exit', armed: 'Sure aa?', run: goToStart });
  }
  // SeemaFonu (F.4) never pauses: you can walk or drive on while you look at it (Phase L). The
  // full city map, the camera and an upright phone hold the player still.
  let upright = false;
  const hold = (): void => {
    game.isHeld = fullMap.isOpen || photo.isOn || upright || graphicsLost;
  };
  holdPlayer = hold;
  const fullMap = game.minimap.full;
  menu.addAction({ id: 'map', title: 'Map', icon: 'map', run: () => fullMap.open() });
  menu.onToggle = (open) => {
    if (open) fullMap.close();
    game.phoneOut = open;
  };
  fullMap.onToggle = hold;
  photo.onToggle = (on) => {
    game.wayArrows.hidden = on;
    hold();
  };
  watchLandscape((up) => {
    upright = up;
    hold();
  });
  fullMap.canOpen = () => !menu.isOpen && !photo.isOn;

  // The dive (task P.3): from the fly-over down to where you start, then the chase camera
  // takes over. The game was placed (and its camera snapped) above, so that is the end pose.
  renderer.setAnimationLoop(null);
  const toPos = camera.position.clone();
  const toQuat = camera.quaternion.clone();
  if (flyPos.lengthSq() < 1) fly.update(0); // Play was pressed before the city was built
  else {
    camera.position.copy(flyPos);
    camera.quaternion.copy(flyQuat);
  }
  hideStatus();
  hideFlatMap();
  const draw = (dt = 0): void => {
    blur.update(currentSettings().blur && !photo.isOn ? game.moving() : null, camera, dt);
    sky.update(camera);
    cityCull.update(camera);
    palace?.update(camera);
    villas?.update(camera);
    civic?.update(camera);
    realPlaces?.update(camera, performance.now());
    borderCull.update(camera);
    headlights.update(camera, !!painter?.glow, (x, z, near) => game.world.heightAt(x, z, near));
    paint();
  };
  await fly.dive(toPos, toQuat, () => {
    buildings?.updateSamples(game.car ?? game.player);
    junctionScene.update(Date.now());
    borderMeshes.update();
    draw();
  });

  if (import.meta.env.DEV) {
    // __frame(dt) runs one game step by hand (background tabs get no animation frames in tests).
    const frame = (dt: number): void => {
      beforeUpdate(dt);
      game.update(dt);
      afterUpdate();
      events.update(dt);
      boards.update(dt);
    };
    Object.assign(window, { __three: { renderer, scene, camera }, __game: game, __events: events, __room: room, __menu: menu, __frame: frame, __junctionScene: junctionScene, __slowStep: () => stepDown(), __sky: sky, __headlights: headlights, __blur: blur, __draw: draw, __paint: paint, __cull: [cityCull, borderCull] });
  }

  const fps = createFpsMeter(quality.level);
  const timer = new THREE.Timer();
  // Automatic slow-down (task M.13): under 25 fps for 10 s steps the graphics down, unless the
  // player picked High themselves or a ?quality= test link is in use.
  const slow = new SlowWatch();
  // Automatic sharpness comes first, also on High: it goes back up by itself. Not with a ?quality= test link.
  const sharp = new Sharpness(renderer.getPixelRatio()), fixed = new URLSearchParams(location.search).has('quality');
  const picked = new URLSearchParams(location.search).has('quality') || currentSettings().quality === 'high';
  let fewer = false;
  const startedAt = performance.now();
  const stepDown = (): void => {
    const step = nextStep({ shadow: !!sky.shadow?.on, blur: blur.busy, pixelRatio: sharp.limit, glow: !!painter?.glow, fewer });
    if (!step) return;
    if (step === 'noShadow') sky.dropShadow();
    else if (step === 'noBlur') blur.allowed = false;
    else if (step === 'ratio1') sharp.setLimit(1);
    else if (step === 'noGlow') {
      painter!.glow = false;
      setHdr(false);
    } else if (step === 'ratio075') sharp.setLimit(0.75);
    else {
      fewer = true;
      game.life.traffic.count = Math.ceil(game.life.traffic.count / 2);
      game.life.peds.count = Math.ceil(game.life.peds.count / 2);
    }
    renderer.setPixelRatio(sharp.ratio);
    resize();
    // Next time it loads on low (only if it was Auto, and going without shadows and blur was not enough).
    if (step !== 'noShadow' && step !== 'noBlur' && currentSettings().quality === null && quality.level === 'high') saveSettings({ quality: 'low' });
    game.toast('Running slowly: graphics lowered. Phone → Settings → Graphics quality to change');
  };
  renderer.setAnimationLoop((ts) => {
    timer.update(ts);
    const raw = timer.getDelta();
    const playing = !document.hidden && !menu.isOpen && !photo.isOn && performance.now() - startedAt > 8000;
    if (!fixed && sharp.frame(raw, playing)) renderer.setPixelRatio(sharp.ratio);
    if (!picked && slow.frame(raw, playing)) stepDown();
    // A slow frame runs two or three short game steps, so the game keeps its real speed and
    // nothing teleports; vehicles also sub-step.
    const { steps, dt } = frameSteps(raw);
    beforeUpdate(steps * dt);
    for (let i = 1; i <= steps; i++) game.update(dt, i === steps);
    afterUpdate();
    events.update(steps * dt);
    boards.update(steps * dt);
    junctionScene.update(Date.now());
    borderMeshes.update();
    buildings?.updateSamples(game.car ?? game.player);
    draw(raw);
    photo.afterRender(renderer.domElement);
    fps.frame(ts);
  });
}

void boot(canvas);
