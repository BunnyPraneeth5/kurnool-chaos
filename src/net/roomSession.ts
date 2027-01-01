import type * as THREE from 'three';
import type { Game } from '../game';
import type { MapData } from '../map/types';
import { ChatUi } from '../ui/chat';
import { chatPage } from '../ui/chatPage';
import type { Menu } from '../ui/menu';
import { RoomHud } from '../ui/roomHud';
import { cleanNick, saveNick } from './ids';
import { RemotePlayers } from './remotePlayers';
import type { Room } from './room';
import { cssColour, playerColour, type PlayerInfo } from './roomTypes';
import { buildLobby, findLobby, lobbySpot, parkLobbyCars } from '../modes/lobby';
import { AREAS, areaStart, isArea } from '../world/areas';
import { NetSync } from './sync';
import { SharedWorld } from './sharedWorld';
import { interpDelayMs } from './interp';
import { LeftVehicles } from './leftVehicles';
import { ComeBack } from './comeBack';
import type { Member } from './owners';
import { LOBBY_CARS } from '../vehicles/parked';
import { VEHICLES } from '../vehicles/params';
import { setDamageLook } from '../vehicles/models';
import { mayHit } from '../combat/rules';
import { FIX_MS } from '../map/collision';
import { RoundController, parseRound } from '../modes/round';
import { GameUi } from '../modes/ui';
import { gamesPage } from '../ui/gamesPage';
import { Beacon, flashLightBars, setPoliceLook } from '../modes/visuals';
import { huntMode } from '../modes/hunt';
import { chorPoliceMode } from '../modes/chorPolice';
import { sound } from '../audio/sound';
import { finishTime, isRace, raceId, raceMode, wonRace } from '../modes/streetRace';
import { MAIN_GAME } from './config';
import type { ModeCtx, RoundState } from '../modes/types';
import { goToBlocked } from '../modes/goTo';
import { fightMode } from '../modes/fight';
import { fightCity } from '../modes/fightPlaces';
import { FightPlay } from '../modes/fightPlay';

// Everything that runs while you are in a room: spawn point, friends' models,
// sending our state, the room panel (go to, block, kick, rename, leave), chat,
// notices when people join, leave, get removed or the host changes, and game
// rounds (lobby card, modes, timer, results).

const GO_TO_BEHIND_M = 7;

export interface RoomSession {
  /** Before game.update: move friends and hand their cars to the game as bumpers. */
  before(dt: number): void;
  /** After game.update: send our state if due. */
  after(): void;
}

export function startRoomSession(
  r: Room,
  game: Game,
  map: MapData,
  scene: THREE.Scene,
  camera: THREE.Camera,
  exits: { onLeave: () => void; onKicked: () => void; onReplaced: () => void; menu: Menu; event: () => { value: string; sub: string } | null },
): RoomSession {
  // Rooms gather on Jagannatha Gattu (G.1): plaza and sign, the shared cars parked
  // around it, and everyone spread over the plaza. Rounds start down in the city.
  const lobby = findLobby(map);
  scene.add(buildLobby(lobby));
  parkLobbyCars(lobby, game.vehicles.slice(0, LOBBY_CARS), game.world);
  const sp = lobbySpot(lobby, r.self.slot);
  game.placeAt(sp.x, sp.z, sp.heading);

  const remotes = new RemotePlayers(scene, camera, r.myId, game.shared, () => game.car, () => game.ride, game.world);
  game.setFriendSirens(remotes.sirens); // the live list: refilled every frame in remotes.update
  // The shared world (Phase S): our phone runs the life around us, friends' phones theirs.
  game.life.setSlot(r.self.slot);
  game.home.inRoom(r.self.slot);
  const members = (): Member[] => {
    const out: Member[] = [];
    for (const p of r.players) {
      const at = p.id === r.myId ? game.netState() : remotes.posOf(p.id);
      if (at) out.push({ id: p.id, joinedAt: p.joinedAt, x: at.x, z: at.z });
    }
    return out;
  };
  /** How far in the past a friend's things are drawn: as their own vehicle is. */
  const drawDelay = (from?: string): number => (from ? remotes.delayOf(from) : null) ?? interpDelayMs(r.players.length);
  r.drawDelay = drawDelay;
  const world = new SharedWorld(scene, game, r.myId, {
    members,
    senderTime: (id, now) => remotes.senderTime(id, now),
    delayMs: drawDelay,
    joinedAt: (id) => r.players.find((p) => p.id === id)?.joinedAt ?? null,
  });
  game.combat.ghosts = () => world.carBumpers;
  game.combat.report = (rep) => world.report(rep);
  game.combat.ghostPeds = () => world.pedList;
  game.combat.knockGhost = (p, x, z) => world.knockPed(p, x, z);
  // Friends' chases (task S.5): their cops and officers, stars on their name tags, sirens.
  game.combat.ghostOfficers = () => world.officerList;
  world.onHeat = (id, stars) => remotes.setStars(id, stars);
  world.onOfficerShot = (x, y, z, a) => game.combat.friendShot(x, y, z, a);
  game.extraCops = () => world.copCars();
  // Friends' traffic can be borrowed and carjacked; gunfire scares people on every screen.
  game.ghostTraffic = () => world.carBumpers;
  game.takeGhost = (g) => world.take(g);
  world.onLostTake = (nid) => game.lostTake(nid);
  game.combat.scareFriends = (x, z, rad) => world.scare(x, z, rad);
  // Vehicles somebody drove and left: the same on every screen, for late joiners too.
  const left = new LeftVehicles(scene, game, r.myId, {
    players: () => r.players,
    posOf: (id) => remotes.posOf(id),
    shownTime: (id, now) => remotes.shownTime(id, now),
    drivenHere: (i) => remotes.drivenHere(i),
    isHost: () => r.isHost,
    held: (id) => r.held.get(id),
    poseOf: (id) => remotes.poseOf(id),
    inRound: (id) => (rounds.state.phase === 'countdown' || rounds.state.phase === 'playing') && rounds.state.players.includes(id),
    forRound: (v) => game.isRoundCar(v),
  });
  const sync = new NetSync(r, game, world, left);
  const byId = (id: string): PlayerInfo | undefined => r.players.find((p) => p.id === id);
  const colourOf = (p: PlayerInfo): string => cssColour(playerColour(p.slot));

  const chat = new ChatUi({
    send: (text, emote) => {
      if (!r.chat(text, emote)) return false;
      chat.line(`${r.self.nick} (you)`, colourOf(r.self), text);
      return true;
    },
  });

  const goToOff = (): string | null => goToBlocked(rounds.inRound, game.events.live);
  const hud = new RoomHud(r.code, r.myId, {
    hostId: () => r.hostId,
    goTo: (id) => {
      // Checked here too, not only on the button: the menu may have been open when a game started.
      const off = goToOff();
      if (off) {
        chat.notice(off);
        return;
      }
      const p = byId(id);
      const pose = remotes.poseOf(id);
      if (!p || !pose) {
        chat.notice(`Can't see ${p?.nick ?? 'them'} right now`);
        return;
      }
      // A few metres behind them, on the road if there is one close by.
      const tx = pose.x - Math.sin(pose.h) * GO_TO_BEHIND_M;
      const tz = pose.z - Math.cos(pose.h) * GO_TO_BEHIND_M;
      const road = game.roads.nearest(tx, tz, pose.h, 30);
      const to = road && road.dist < 15 ? road : { x: tx, z: tz, heading: pose.h };
      game.teleport(to.x, to.z, to.heading);
      chat.notice(`Went to ${p.nick}`);
    },
    goToBlocked: () => goToOff(),
    setBlocked: (id, blocked) => remotes.setBlocked(id, blocked),
    kick: (id) => {
      if (!r.kick(id)) chat.notice('Could not remove them right now');
    },
    rename: async (nick) => {
      const ok = await r.rename(nick);
      if (ok) saveNick(cleanNick(nick));
      return ok;
    },
    openChat: () => chat.open(),
    openRoom: () => exits.menu.open('room'),
    toast: (m) => game.toast(m),
    moneyOf: (id) => (id === r.myId ? game.econ.wallet.own : (moneyOf.get(id) ?? null)),
  });
  // Money, delivery riders and robbing them (F.5).
  const moneyOf = new Map<string, number>();
  game.econ.myId = r.myId;
  game.econ.nickOf = (id) => byId(id)?.nick ?? 'a friend';
  // Free roam rounds (F.8): the host keeps the clock; a Phase G round holds the results card.
  const fr = game.freeRound;
  fr.myId = r.myId;
  fr.isHost = () => r.isHost;
  fr.hostId = () => r.hostId;
  fr.nickOf = (id) => byId(id)?.nick ?? nicks.get(id) ?? 'Someone';
  fr.quiet = () => rounds.inRound;
  // Random city events (F.10): the host starts them; everyone in the room can take part.
  const evd = game.events;
  evd.myId = r.myId;
  evd.isHost = () => r.isHost;
  evd.hostId = () => r.hostId;
  const soloPlayers = evd.players;
  evd.players = () => {
    const out = soloPlayers().map((p) => ({ ...p, id: r.myId }));
    for (const p of r.players) {
      if (p.id === r.myId) continue;
      const pose = remotes.poseOf(p.id);
      if (pose) out.push({ id: p.id, x: pose.x, z: pose.z });
    }
    return out;
  };
  // Cheats (F.11): off in a room until the host turns them on; big heads show on every screen.
  fr.cheatsOn = false;
  fr.onCheats = (on) => {
    const msg = on ? 'The host turned cheats on: Phone → Dongaata (Cheats)' : 'The host turned cheats off';
    chat.notice(msg);
    game.toast(msg);
  };
  game.cheats.onShare = (id) => fr.shareCheat(id);
  fr.onFriendCheat = (from, id) => {
    if (id !== 'heads') return;
    game.cheats.friend('heads');
    game.toast(`${byId(from)?.nick ?? 'A friend'} typed a cheat: big heads for everyone!`);
  };
  // F.9: a friend wrecked a cop hunting us (their hit counts on both screens, Phase S).
  world.onFriendCop = (from) => game.toast(`${byId(from)?.nick ?? 'A friend'} wrecked a cop that was after you!`);
  const showMoney = game.econ.wallet.onChange;
  game.econ.wallet.onChange = (m, d) => {
    showMoney(m, d);
    if (exits.menu.isOpen) hud.redraw();
  };

  // The room page of the menu, and Leave in the menu.
  exits.menu.add({ id: 'room', title: `Room ${r.code}`, render: () => {
    hud.redraw(); // money may have changed while it was closed
    return hud.panel;
  } }, 'stats');
  exits.menu.add(chatPage(chat, () => void hud.share(), () => exits.menu.refresh('chat')));
  exits.menu.start({ label: 'Leave', armed: 'Sure aa?', run: () => void r.leave().then(exits.onLeave) });

  // Game rounds (Phase G). Between rounds everyone is back on the Jagannatha Gattu plaza.
  // A player who drops out briefly (phone lock, reconnect) still counts as present for
  // a while, so a round does not end the moment the only police reconnects.
  const PRESENT_GRACE_MS = 15000;
  /** Longer if the room keeps their place (Cloudflare): a reload takes a while. */
  const HELD_GRACE_MS = 45000;
  const lastSeen = new Map<string, number>();
  /** Names of everyone seen in this room, so results still name players who left. */
  const nicks = new Map<string, string>();
  const markSeen = (): void => {
    const now = performance.now();
    for (const p of r.players) {
      lastSeen.set(p.id, now);
      nicks.set(p.id, p.nick);
    }
  };
  markSeen();
  const ctx: ModeCtx = {
    map,
    roads: game.roads,
    myId: r.myId,
    posOf: (id) => {
      if (id !== r.myId) return remotes.posOf(id);
      const st = game.netState();
      return { x: st.x, z: st.z };
    },
    present: (id) => r.players.some((p) => p.id === id) || performance.now() - (lastSeen.get(id) ?? -Infinity) < (r.held.has(id) ? HELD_GRACE_MS : PRESENT_GRACE_MS),
    slotOf: (id) => byId(id)?.slot ?? 0,
    nickOf: (id) => byId(id)?.nick ?? nicks.get(id) ?? 'Someone',
    chaos: () => game.chaos.round,
    rideOf: (id) => (id === r.myId ? (game.ride?.driver ?? null) : (remotes.poseOf(id)?.ride ?? null)),
  };
  // Back from a round: to the room's start area if it went to one (task P.4), else the plaza.
  const homeSpot = (id: string): { x: number; z: number; heading: number } => {
    const st = rounds.state;
    return isArea(st.area) ? areaStart(map, game.roads, st.area, ctx.slotOf(id), st.areaRev) : lobbySpot(lobby, ctx.slotOf(id));
  };
  const race = raceMode(map, game.life.graph);
  const arena = fightCity(game.life.graph, game.world);
  const rounds: RoundController = new RoundController(r, game, ctx, { brawl: fightMode('brawl', arena), tdm: fightMode('tdm', arena), race, hunt: huntMode, chor: chorPoliceMode }, homeSpot);
  game.roomRace = () => (isRace(rounds.state.mode) ? race.places(rounds.state, ctx) : []);
  rounds.onArea = (area, rev) => {
    const sp = areaStart(map, game.roads, area, r.self.slot, rev);
    game.toFoot(sp.x, sp.z, sp.heading);
    game.toast(area === 'villas' ? `Mee illu: ${game.home.name}` : `Starting in ${AREAS[area].name}`);
  };
  const gameUi = new GameUi(rounds, r, camera);
  // Brawl and Team Deathmatch: the host's phone runs the bots and sends them with its state.
  const fight = new FightPlay(game, scene, camera, rounds, arena, {
    myId: r.myId,
    isHost: () => r.isHost,
    hostId: () => r.hostId,
    nickOf: ctx.nickOf,
    friends: () => remotes.bodies(),
    posOf: (id) => remotes.posOf(id),
    senderTime: (id, now) => remotes.senderTime(id, now),
    delayMs: () => drawDelay(r.hostId),
  });
  sync.onSent = () => fight.sent();
  // F.10: games are proposed and joined from the Aatalu app; whoever does not join keeps free roaming.
  exits.menu.add(gamesPage(rounds, r, exits.event, () => exits.menu.refresh('games'), race.courseFor, game.minimap.city), 'shop');
  const beacon = new Beacon(scene);
  const gateBeacon = new Beacon(scene, 0x6fe3d6);
  let lastPhase = rounds.state.phase;
  let lastChorSeen = '';
  let lookCar: THREE.Object3D | null = null;
  const badges = (s: RoundState): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const p of r.players) {
      if (s.phase === 'lobby') {
        if (s.by && rounds.isReady(p.id)) out[p.id] = 'joined';
      } else if (s.players.includes(p.id)) {
        const role = s.roles[p.id];
        out[p.id] = `${role ? `${role} · ` : ''}${s.scores[p.id] ?? 0}`;
      }
    }
    return out;
  };
  let savedRound = -1, toldRound = -1, freshRound = -1;
  rounds.onChange = () => {
    const s = rounds.state;
    if (s.phase === 'countdown' && s.round !== freshRound) {
      freshRound = s.round;
      game.cheats.god.used = false;
    }
    if (isRace(s.mode) && s.phase !== 'lobby' && s.round !== savedRound) {
      const ms = finishTime(s, r.myId);
      if (ms !== undefined) {
        savedRound = s.round;
        if (game.cheats.god.used || game.cheats.god.on) game.toast('This time is not saved online');
        else if (!MAIN_GAME) game.toast('Test link: this time is not saved online');
        else void r.saveRace(raceId(s.data), game.car?.type ?? game.ride?.type ?? 'foot', ms)
          .catch(() => chat.notice('Your finish time could not be saved online.'));
      }
    }
    if (isRace(s.mode) && s.phase === 'results' && s.round !== toldRound) {
      toldRound = s.round;
      if (wonRace(s, r.myId)) sound.radio.news.note('race-won');
    }
    gameUi.refresh();
    exits.menu.refresh('games');
    exits.menu.redrawHome();
    hud.setBadges(badges(s));
    // Chor–Police: one chor left.
    const lc = (s.data as { lastChor?: string }).lastChor;
    if (s.mode === 'chor' && s.phase === 'playing' && lc && lc !== lastChorSeen) {
      lastChorSeen = lc;
      const who = lc === r.myId ? 'You are' : `${ctx.nickOf(lc)} is`;
      chat.notice(`${who} the last chor!`);
      game.toast(`${who} the last chor!`);
    }
    if (s.phase !== lastPhase) {
      if (s.phase === 'countdown') chat.notice(`${rounds.mode.name} starting!`);
      if (s.phase === 'lobby' && lastPhase === 'results') chat.notice('Back in the lobby. The host can start the next game.');
      lastPhase = s.phase;
    }
  };
  r.onGame = (p, from) => rounds.receive(p, from);

  // Broken railings, fences and barricades are the same for everyone (Phase R.1).
  game.onBreak = (ids) => void r.sendBreaks(ids.map((id) => [id, FIX_MS]));
  r.onBreaks = (list) => {
    for (const [id, left] of list) game.world.breakPieces([id], left);
  };

  // Riding along (task H.4): seats, and same team only during a round.
  const rideRule = (driver: string): string | null => {
    const s = rounds.state;
    const meIn = rounds.inRound;
    const themIn = (s.phase === 'countdown' || s.phase === 'playing') && s.players.includes(driver);
    if (meIn !== themIn) return meIn ? 'You are in a round' : 'They are in a round';
    if (meIn && (s.roles[driver] ?? '') !== (s.roles[r.myId] ?? '')) return 'Only your own team';
    return null;
  };
  const freeSeat = (driver: string, type: keyof typeof VEHICLES, skip: number[] = []): number => {
    const taken = new Set([...remotes.seatsTaken(driver, r.myId), ...skip]);
    for (let s = 1; s < VEHICLES[type].seats; s++) if (!taken.has(s)) return s;
    return -1;
  };
  game.posePf = (id) => remotes.poseOf(id);
  game.askRide = (driver) => {
    const pose = remotes.poseOf(driver);
    if (!pose || pose.mode === 'foot' || pose.mode === 'ride') return 'They are not driving';
    const rule = rideRule(driver);
    if (rule) return rule;
    const seat = freeSeat(driver, pose.mode);
    if (seat < 0) return `${VEHICLES[pose.mode].name} is full`;
    chat.notice(`Riding with ${byId(driver)?.nick ?? 'a friend'}`);
    return seat;
  };
  const checkRide = (): void => {
    const ride = game.ride;
    if (!ride) return;
    const rule = rideRule(ride.driver);
    if (rule) {
      game.stopRiding(rule);
      return;
    }
    // Two of us took the same seat: the earlier joiner keeps it, the other moves or gets out.
    const mine = r.self.joinedAt;
    const rival = remotes.seatRivals(ride.driver, ride.seat, r.myId).some((p) => p.joinedAt < mine || (p.joinedAt === mine && p.id < r.myId));
    if (!rival) return;
    const seat = freeSeat(ride.driver, ride.type, [ride.seat]);
    if (seat < 0) game.stopRiding('Someone took that seat');
    else ride.seat = seat;
  };

  // Notices: compare each new member list with the last one.
  let known = new Map(r.players.map((p) => [p.id, p.nick] as const));
  let lastHost = r.hostId;
  const removed = new Set<string>();
  const dropped = new Set<string>();
  const onPlayers = (players: PlayerInfo[]): void => {
    // Everyone in the previous list was here until just now.
    const t = performance.now();
    for (const id of known.keys()) lastSeen.set(id, t);
    markSeen();
    hud.setPlayers(players);
    remotes.setPlayers(players);
    const now = new Map(players.map((p) => [p.id, p.nick] as const));
    for (const [id, nick] of now) {
      const before = known.get(id);
      if (before === undefined) chat.notice(`${nick} ${dropped.delete(id) ? 'is back' : 'joined'}`);
      else if (before !== nick) chat.notice(`${before} is now ${nick}`);
    }
    for (const [id, nick] of known) {
      if (now.has(id) || removed.has(id)) continue;
      if (r.held.has(id)) dropped.add(id);
      chat.notice(r.held.has(id) ? `${nick} dropped out. Their place is kept for 2 minutes` : `${nick} left`);
    }
    for (const id of known.keys()) if (!now.has(id)) {
      world.forget(id);
      game.econ.forget(id);
      game.freeRound.forget(id);
      moneyOf.delete(id);
    }
    const arrived = [...now.keys()].some((id) => !known.has(id));
    known = now;
    if (arrived) {
      rounds.welcome();
      // The host tells newcomers which pieces are still broken.
      if (r.isHost) r.sendBreaks(game.world.openBreaks());
    }
    gameUi.refresh();
    hud.setBadges(badges(rounds.state));
    if (r.hostId !== lastHost) {
      lastHost = r.hostId;
      if (r.cloud) {
        rounds.resync();
        r.onNeedState(); // the new host's clocks go out at once
      }
      chat.notice(lastHost === r.myId ? 'You are now the host' : `${byId(lastHost)?.nick ?? 'Someone'} is now the host`);
    }
  };
  hud.setPlayers(r.players);
  remotes.setPlayers(r.players);
  r.onPlayers = onPlayers;
  r.onStatus = (st) => {
    hud.setStatus(st);
    if (st === 'online' && r.cloud) rounds.resync();
  };
  // Fighting (tasks M.6 to M.12): hits ride on state messages; each is applied once.
  const lastHitT = new Map<string, number>();
  r.onState = (st, recv) => {
    world.receive(st.id, st.t, st.world, recv);
    left.receive(st.id, st.t, st.lv);
    const { world: _w, econ, fround, events, bots, lv: _lv, ...pose } = st;
    void _lv;
    void _w;
    if (fround) game.freeRound.receive(st.id, fround);
    if (events) game.events.receive(st.id, events);
    remotes.push(pose, recv);
    if (bots) fight.receive(st.id, bots, st.t);
    const blocked = hud.isBlocked(st.id);
    game.econ.receive(st.id, blocked ? {} : (econ ?? {}), remotes.posOf(st.id));
    if (econ?.m !== undefined && moneyOf.get(st.id) !== econ.m) {
      moneyOf.set(st.id, econ.m);
      if (exits.menu.isOpen) hud.redraw();
    }
    if (!st.hits || hud.isBlocked(st.id)) return;
    if (st.t <= (lastHitT.get(st.id) ?? -Infinity)) return;
    lastHitT.set(st.id, st.t);
    for (const [to, d, k] of st.hits) {
      if (to.startsWith('bot:')) fight.friendHit(st.id, to, d, k);
      if (to !== r.myId || !canHit(st.id)) continue;
      game.combat.takeFriendHit(remotes.posOf(st.id), d, k, st.id);
    }
  };
  /** May these two players hit each other now? Free roam yes; in rounds the mode decides. */
  const canHit = (other: string): boolean => !hud.isBlocked(other) && mayHit(rounds.state, r.myId, other);
  game.combat.friends = () => [...remotes.bodies(), ...fight.bodies()];
  game.combat.canHitFriend = canHit;
  game.combat.onStun = (id) => rounds.stun(id);
  game.combat.onSharedWreck = (i, blown) => void r.sendWreck(i, blown);
  r.onWreck = (i, blown) => {
    const v = game.shared[i];
    if (!v || v === game.car) return;
    if (v.wreck <= 0) v.wreck = 0.001;
    v.hp = 0;
    if (blown && !v.blown && v.mesh.visible) game.combat.effects.blast(v.x, v.y, v.z, 5);
    v.blown = v.blown || blown;
    setDamageLook(v.mesh, 0, v.blown);
  };
  remotes.onShot = (x, y, z, a) => game.combat.friendShot(x, y, z, a);
  r.onChat = (m) => {
    const p = byId(m.id);
    if (!p || hud.isBlocked(m.id)) return;
    chat.line(p.nick, colourOf(p), m.text);
    remotes.say(m.id, m.text, performance.now());
  };
  r.onKick = (p) => {
    removed.add(p.id);
    chat.notice(`${p.nick} was removed by the host`);
  };
  r.onKicked = exits.onKicked;
  r.onReplaced = exits.onReplaced;
  // Rooms on Cloudflare: back after a drop or a reload, we carry on where we were.
  const comeBack = r.cloud ? new ComeBack(r, game, rounds, left) : null;
  if (comeBack) {
    const from = Math.floor(Date.now() / 1000) % 500_000_000;
    fr.countFrom(from);
    evd.countFrom(from);
    game.econ.deliveries.nextId = from;
    const kept = parseRound((r.memory?.room?.v as { round?: unknown } | undefined)?.round, rounds.modes);
    if (kept && isRace(kept.mode) && finishTime(kept, r.myId) !== undefined) savedRound = kept.round; // that time is online already
  }
  if (comeBack?.restore()) {
    chat.notice(`Welcome back to room ${r.code}`);
    game.toast('Welcome back! You carry on where you were');
  } else chat.notice(r.players.length <= 1 ? `Room ${r.code} is ready on Jagannatha Gattu: tap Share to invite friends. You are the host.` : `You joined room ${r.code} on Jagannatha Gattu`);

  if (import.meta.env.DEV) Object.assign(window, { __remotes: remotes, __sync: sync, __world: world, __chat: chat, __hud: hud, __rounds: rounds, __gameUi: gameUi, __fight: fight });

  return {
    before: (dt) => {
      const now = performance.now();
      rounds.update();
      const s = rounds.state;
      for (const p of r.players) {
        const police = rounds.mode.isPolice(s, p.id);
        if (p.id !== r.myId) {
          remotes.setPolice(p.id, police);
          continue;
        }
        // Our own car: the bar follows us into another car and comes off after the round.
        const mesh = game.car?.mesh ?? null;
        if (lookCar && lookCar !== mesh) setPoliceLook(lookCar, false);
        setPoliceLook(mesh, police);
        lookCar = mesh;
      }
      flashLightBars(now);
      const target = gameUi.beaconTarget();
      beacon.set(target, now);
      // Rounds have their own police: no local cops while one runs for us.
      game.life.calm = (s.phase === 'countdown' || s.phase === 'playing') && s.players.includes(r.myId);
      game.minimap.target = gameUi.mapTarget() ?? (rounds.inRound ? null : game.minimap.target);
      game.minimap.route = gameUi.route();
      game.racing.round = isRace(s.mode) && !!game.minimap.route; // no way left to drive: finished
      gateBeacon.set(gameUi.marker(), now);
      game.minimap.friends = [];
      for (const p of r.players) {
        if (p.id === r.myId) continue;
        const pose = remotes.poseOf(p.id);
        if (pose) game.minimap.friends.push({ x: pose.x, z: pose.z, colour: colourOf(p), rampage: fr.isRampage(p.id) || evd.isWanted(p.id) });
        remotes.setTeam(p.id, fight.colourOf(p.id));
      }
      game.minimap.friends.push(...fight.dots());
      remotes.ambulances = !fight.on;
      gameUi.update();
      document.body.classList.toggle('inround', rounds.inRound);
      remotes.update(dt, now, r.players.length);
      left.update(now);
      fight.update(dt, now);
      sync.extra = fight.wire;
      world.update(dt, now);
      checkRide();
      game.extraCars = [...remotes.carColliders, ...world.carBumpers];
      remotes.setBigHeads(game.cheats.headsT > 0);
    },
    after: () => {
      const now = performance.now();
      sync.update(now);
      comeBack?.save(now);
    },
  };
}
