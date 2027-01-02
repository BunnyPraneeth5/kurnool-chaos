import { MISSION_PAY } from '../missions/rules';
import { VILLAS_NAME, villaAt } from '../map/villas';
import { REAL_PLACES, hasPlaces } from '../map/realPlaces';
import { HALF_B, PALACE_NAME, palaceAt } from '../map/palace';
import { EARN, LOSS } from '../economy/rules';
import { KEYS, keyLabel, type Action } from '../player/actions';
import { FOODS, type FoodId } from '../combat/food';
import { WEAPONS, WEAPON_IDS } from '../combat/weapons';
import * as THREE from 'three';
import { btn, h, type MenuPage } from './menu';
import { VEHICLES, VEHICLE_TYPES, vehicleColour, type VehicleType } from '../vehicles/params';
import { buildVehicleMesh, setRider } from '../vehicles/models';
import type { MapData } from '../map/types';
import { collegeGate } from '../civic/sites';
import { LOBBY_NAME_EN, lobbyPin } from '../modes/lobby';

// The in-game guide (TASKS H.3): How to play, Vehicles, Controls, Places, People, Game
// modes and Other, as sub-pages of the menu (also opened from the start screen). Vehicle
// numbers come from params.ts and places from the map, so the guide stays true.

export interface GuideDeps {
  /** The map once it has loaded (places come from it). */
  map: () => MapData | null;
  /** Used to draw the vehicle pictures. */
  renderer: THREE.WebGLRenderer;
  /** In the game: close the menu, start the way there and show it on the city map. Null on the start screen. */
  showPlace: ((name: string, x: number, z: number) => void) | null;
}

type Section = { id: string; title: string; build: (d: GuideDeps) => HTMLElement[] };

const P = (text: string): HTMLParagraphElement => h('p', '', text);
const LIST = (items: string[]): HTMLUListElement => {
  const ul = h('ul');
  for (const t of items) ul.append(h('li', '', t));
  return ul;
};

const SECTIONS: Section[] = [
  {
    id: 'play',
    title: 'How to play',
    build: () => [
      h('h2', '', 'How to play'),
      P('Kurnool Chaos is the real Kurnool street map in low poly, at dusk. Walk, borrow any vehicle and do what you like: race your friends, explore the city, or make trouble and run from the cops.'),
      LIST([
        'Play alone, or create a room and share the link: up to 6 players in a room, no login.',
        'Rooms meet on top of Jagannatha Gattu. The host picks a game mode, everyone taps Ready, and a timed round starts down in the city. After the results you are back on the hill.',
        'Between rounds it is free roam: drive anywhere in the city.',
        'Walk up to a parked vehicle or one in traffic and get in. If someone sees you take one from traffic, they may ring the police.',
        'A lorry, bus, ambulance or SUV at speed knocks lighter vehicles away, friends too, and breaks through roadblocks. Parked vehicles do not move.',
        'A friend who drives into you on foot hurts you: more with speed and weight.',
        'Drift: hold the handbrake with the gas on and steer. Let go and the tyres grip again.',
        'Stuck? Unstuck puts you back on the nearest road.',
        'The minimap turns with your view (top right on phones, bottom left on laptops). Tap it or press M for the full city map with place names; tap a place there and the way starts: a blue line on both maps and blue arrows on the road, until you arrive. Turn another way and they change with you. Stop on the city map ends it.',
      ]),
    ],
  },
  {
    id: 'vehicles',
    title: 'Vehicles',
    build: (d) => [
      h('h2', '', 'Vehicles'),
      P('Ten kinds, each with its own handling. Seats include the driver; in a room, friends can ride in the other seats.'),
      ...VEHICLE_TYPES.map((t) => vehicleCard(t, d.renderer)),
      P('At Seema Villas: a car or an SUV on each drive. Near Raj Vihar: 8 cars (rooms park them on Jagannatha Gattu), 2 autos, 2 bikes, a bus, a lorry and a sports car. Traffic has them all; the sports car and the ambulance are rare, and the ambulance is not in the shop, you have to find one and borrow it. In an ambulance the Horn button turns the siren on and off (H on a laptop): with the siren on, traffic gives way and red lights are free. Everyone inside heals.'),
    ],
  },
  {
    id: 'controls',
    title: 'Controls',
    build: () => {
      const k = (a: Action): string => [...new Set(KEYS[a].map(keyLabel))].join(' / ');
      const keys: [string, string][] = [
        [k('gas'), 'Walk forward, or accelerate'],
        [k('brake'), 'Walk back, or brake and reverse'],
        [`${k('left')}  ${k('right')}`, 'Turn or steer'],
        [k('hand'), 'Run (on foot), handbrake and drift (in a vehicle)'],
        [k('jump'), 'Jump (on foot; jump at a vehicle to climb onto its roof), handbrake in a vehicle'],
        [k('crouch'), 'Crouch or stand up; while running: a dodge roll'],
        [k('attack'), 'Punch, swing, shoot or throw. With a gun or something to throw, click once to aim with the mouse, then click'],
        [k('aim'), 'Gun: closer view, slower walk (or hold the right mouse button)'],
        [k('weapon'), 'Next weapon (1 to 9 pick from the weapon wheel when it is open)'],
        [k('emote'), 'Emote wheel: wave, dance, point, namaste (1 to 4)'],
        [k('horn'), 'Horn (in a vehicle)'],
        [k('boost'), 'Nitro: a 2.5 s burst in free roam. It fills up again in 20 s, faster with drifts and near misses (in Chor–Police: Boost, 2 per round)'],
        [k('act'), 'Get in or out, or ride with a friend'],
        [k('unstuck'), 'Unstuck: back to the nearest road'],
        [k('map'), 'Map view (fly over the city), again to go back'],
        ['Mouse drag', 'Look around (swings back behind you while driving)'],
        ['T / Enter', 'Kaburulu (Chat), in a room'],
        ['M', 'Full city map (tap a place for the way there)'],
        ['P / Esc', 'SeemaFonu phone (map, chat, settings, guide). You can keep moving while it is out'],
        ['G', 'This guide'],
      ];
      const table = h('table', 'keys');
      for (const [k, what] of keys) {
        const tr = h('tr');
        const th = h('th');
        th.append(h('kbd', '', k));
        tr.append(th, h('td', '', what));
        table.append(tr);
      }
      return [
        h('h2', '', 'Controls'),
        h('h3', '', 'Keyboard'),
        table,
        h('h3', '', 'Phone'),
        LIST([
          'Left thumb: on foot the joystick, in a vehicle the left and right arrow buttons. Gas and Brake are on the right.',
          'Right thumb: round buttons that change with what you are doing. On foot: Attack (it says Punch, Swing, Shoot or Throw), Jump, Crouch, Run, Aim (only with a gun: a closer, calmer view), the weapon button (tap: next weapon, hold: weapon wheel) and Get in (gold, only when a vehicle or a friend is close). Driving: Drift, Horn, Get out, the weapon button, Shoot when you hold a gun, and Boost in Chor–Police rounds. Riding with a friend: Get out, the weapon button and Shoot.',
          'Mobiles play sideways. On Android, Play goes full screen and turns the screen by itself; on an iPhone turn it yourself.',
          'On foot and driving have their own button layouts.',
          'Drag anywhere on the right side of the screen to look around. While driving the view swings back behind you a moment after you let go.',
          'More (the dots beside the minimap): Unstuck, Map view (Back returns from it) and Emote.',
          'Phone steering (Phone → Settings): arrow buttons (left and right on the left, Gas and Brake on the right), the joystick, or tilting the phone like a steering wheel. Tilt centres itself each time you get in.',
          'Edit controls (Phone → Settings): drag buttons and the joystick where you like, pinch or use Size to resize, change the opacity. On foot and driving are saved separately.',
          'Android phones buzz on presses and crashes (Vibration setting).',
          'Phone button top left opens SeemaFonu (the game keeps going, and the joystick still works); tap the minimap for the full city map.',
        ]),
        P('The Steering setting (Phone → Settings) makes turning gentler or quicker.'),
      ];
    },
  },
  {
    id: 'fighting',
    title: 'Fighting',
    build: () => {
      const list = h('div', 'places');
      for (const id of WEAPON_IDS) {
        const w = WEAPONS[id];
        const card = h('div', 'place');
        const nums = w.kind === 'throw' ? (w.damage ? `${w.lands === 'impact' ? 'hit' : 'blast'} ${w.damage}` : 'no damage') : `${w.damage}${w.pellets ? ` x ${w.pellets}` : ''} damage`;
        card.append(h('b', '', `${w.symbol} ${w.name}`), h('small', '', `${w.start ? 'You start with it' : w.shopOnly ? 'SeemaFonu shop' : 'Pickup or shop'} · ${nums}${w.ammo ? ` · ${w.ammo} ${w.kind === 'gun' ? 'rounds' : 'to throw'}` : ''}. ${w.about}`));
        list.append(card);
      }
      const food = h('div', 'places');
      for (const id of Object.keys(FOODS) as FoodId[]) {
        const f = FOODS[id];
        const card = h('div', 'place');
        card.append(h('b', '', `${{ ragi: '🍚', pulusu: '🍲', chai: '☕', idli: '🍽️', fruit: '🍊' }[id]} ${f.name}`), h('small', '', `${id === 'ragi' || id === 'pulusu' ? 'SeemaFonu shop · ' : ''}${f.about}`));
        food.append(card);
      }
      return [
        h('h2', '', 'Fighting'),
        P('Cartoon style with a little blood, no gore. Everyone starts with fists, a cricket bat and a pistol; buy the rest in Chitikelo (Phone → Shop): put things in your bag and one delivery rider brings them all, twice as fast for a tip of 10. Anyone who knocks the rider off can take the whole bag. One thing is at half price, and it changes every four minutes.'),
        list,
        h('h3', '', 'Food'),
        food,
        LIST([
          `Pickups: spinning crates round the city (diamonds on the minimap) give a lathi, shotgun, water balloons, tomatoes or firecrackers. Walk over one to take it; it is back after 90 s. ${'Ammo refills at the police stations (walk up to the sign) and when you get up after being knocked out.'}`,
          'Aim: shots and throws go to the crosshair in the middle, up and down too. With a gun or something to throw in hand you step sideways and backwards, and the view stays where you put it. Phones: hold Shoot or Throw and slide the same thumb to aim, or drag on the right of the screen. Laptops: click once and the mouse aims; the left button attacks, the right one brings the view closer, Esc frees the mouse. The crosshair turns gold on somebody it will hit, and red when a wall is in the way of your gun. Close to an enemy it helps a little.',
          'Driving with a gun: shots go straight ahead of your vehicle, wherever you look. The crosshair sits where the shot will land and turns gold when it will hit. With pedal buttons, go from Gas to Shoot and the gas stays on; Brake still stops you. Riding with a friend: aim all round with the crosshair in the middle, like on foot. Laptops: F shoots.',
          'Throwing: hold to see the arc and the landing circle, let go to throw. The gold ring is who it goes to, a little ahead if they run. Changed your mind? Phones: slide to Cancel. Laptops: right click.',
          'Health: the bar under the stars. It comes back slowly after 8 s without a hit. At zero you are knocked out, lose the weapon in your hand, get a hospital bill and get up at the nearest hospital (white HOSPITAL signs) with full health. There are ten hospitals, and an auto or a bike always waits where you get up. After an arrest or a knock-out nobody can hurt you for 5 s, until you attack.',
          'People on the street are knocked over and run away; they are never hurt for good. Punch a traffic driver through their door (slow vehicle, fists) to pull them out and take the vehicle.',
          'Police stars (up to 5): 1 star is one bike cop, at 2 a jeep joins and officers get out with lathis, at 3 they have pistols and block the road ahead, at 4 the black team comes, at 5 their armoured van too. To escape, break their line of sight and hide: the stars blink while they cool, one at a time. Losing them all pays an escape bonus for the highest star you reached. In a room, friends can ram and wreck the cops chasing you.',
          'Police: hurting people, shooting at vehicles or wrecking them gives a star only if someone sees it (Other has the rules). At 2 stars a cop gets out and chases you on foot: keep moving or you are busted; crouch out of sight and they lose you faster. At 3 stars they shoot back: a roll (run + crouch) dodges, walls block.',
          'Vehicles: crashes and hits damage them. They get scratched, dented, then battered. Even a full-speed crash takes only a part, and scraping a wall very little. Smoke at half, then wrecked: it stops and burns for about 8 s, then it blows up, knocking people over. Get out in that time. Shooting an empty burning one blows it up at once. The bar shows your vehicle while you drive. Shared parked vehicles come back where they started 2 minutes after a wreck, for everyone.',
          'Sultan Mahal: the old palace by the river, home of Sultan Bhai and his 12 guards. The front gate is loud; the small back gate is quiet if you crouch and wait for the guards to walk past. Take the guns of guards you put down. His room is upstairs. When you beat him he jumps off the balcony and escapes in his black SUV: take the bike in the yard or the car outside the gate, follow the yellow ring on the map and ram him until the SUV stops. Take a run-up; pushing does nothing. Lose him for too long and he gets away. Stopping him pays 1,000 Kasulu the first time and 200 after that; he and his guards are back after 5 minutes. No police stars for fighting them.',
          'Old City streets: a few of Sultan Bhai\'s men (maroon shirts) stand about near the fort. Come close and they warn you; walk on and nothing happens, stay or hit one and they fight. No police stars for them. Once you beat Sultan Bhai they are gone from the streets on your phone.',
          `Old City missions, when you play alone: always a question, never a must, in any order. Speed Seenu honks beside you for a race (${MISSION_PAY.race} Kasulu), Muvva Meals by the fort has 3 hot meals to deliver (up to ${3 * (MISSION_PAY.meal + MISSION_PAY.tip)}), and Auto Ramana at the auto stand by the fort needs help against the gang (${MISSION_PAY.rescue}). Stop one with ✕ any time.`,
          'Friends: free roam, you can hit each other. In rounds: Chor–Police only police and chors (a police hit on a chor is a catch), Chaos everyone, Landmark hunt and Hill climb nobody. A water balloon or tomato on a friend wets or reddens their screen for 2 s.',
        ]),
      ];
    },
  },
  {
    id: 'places',
    title: 'Places',
    build: (d) => {
      const map = d.map();
      const out: HTMLElement[] = [h('h2', '', 'Places'), P('Explore Kurnool’s landmarks, parks and public services.' + (d.showPlace ? ' Tap a place and the way there starts.' : ''))];
      if (!map) {
        out.push(P('Places appear once the map has loaded.'));
        return out;
      }
      const list = h('div', 'places');
      const listed = new Set<string>();
      const place = (en: string, note: string, x: number, z: number): void => {
        listed.add(en);
        const b = h(d.showPlace ? 'button' : 'div', 'place');
        if (b instanceof HTMLButtonElement) {
          b.type = 'button';
          b.addEventListener('click', () => d.showPlace?.(en, x, z));
        }
        b.append(h('b', '', en));
        if (note) b.append(h('small', '', note));
        list.append(b);
      };
      for (const l of map.landmarks) {
        const gate = l.id === 'kmc' ? collegeGate(map) : null;
        place(l.nameEn, gate ? 'Campus entrance' : PLACE_NOTES[l.id] ?? '', gate?.x ?? l.x, gate?.z ?? l.z);
      }
      if (map.villas) place(VILLAS_NAME, 'Home: where you start when you play alone. All six villas are open, each in its own style. Yours is villa 1, Raja Bhavanam, and in a room each player has their own: the bed gives full health and takes you to morning or night, the cupboard keeps your weapons and the garage beside it three vehicles. Alone, your money, weapons and vehicles are saved on this phone; in a room the cupboard keeps weapons until you leave and the garage repairs. Nobody can hurt you inside the walls and the police lose you, but if you attack someone you are not safe for 10 seconds.', ...villaAt(map, 6, 0));
      if (map.palace) place(PALACE_NAME, 'The old palace by the river, in the Old City. The gate is open: walk in and go up to the balcony.', ...palaceAt(map, 0, HALF_B - 4));
      if (hasPlaces(map)) for (const p of REAL_PLACES) place(p.name, p.note, ...p.gate);
      place(LOBBY_NAME_EN, 'The hill where rooms meet, 153 m above Raj Vihar. Drive down the IIITDM road into the city.', ...lobbyPin(map));
      for (const s of map.police ?? []) place(s.name, 'Police station: after an arrest you come out at its gate.', s.x, s.z);
      const placeNotes = { park: 'Park', sport: 'Sports ground', civic: 'Civic landmark', heritage: 'Historic site', transit: 'Bus station' };
      for (const p of map.cityPlaces ?? []) place(p.name, placeNotes[p.kind], p.x, p.z);
      // Public buildings with no pin of their own: the way there ends in front of them.
      const civicNotes = { hospital: 'Hospital', office: 'Government office', school: 'Government school or college', campus: '' };
      for (const s of map.civic ?? []) if (s.group !== 'hospital' && s.group !== 'campus' && !listed.has(s.name)) place(s.name, civicNotes[s.group], s.x, s.z);
      for (const s of map.busStops ?? []) place(s.name, 'Bus stop', s.x, s.z);
      // The government hospital is a landmark already.
      for (const s of map.hospitals ?? []) if (!listed.has(s.name)) place(s.name, 'Hospital: if you are knocked out near it you get up here, and an auto or a bike is always waiting.', s.x, s.z);
      out.push(list);
      return out;
    },
  },
  {
    id: 'people',
    title: 'People',
    build: () => [
      h('h2', '', 'People'),
      LIST([
        'You: a figure in your colour on foot; your colour also marks you on friends’ screens.',
        'Friends: name tags over their heads or vehicles and dots on the minimap, each in their colour. Chat and emotes show as speech bubbles.',
        'The host: the first to join a room (badge in the player list). Picks and starts game modes and can remove a player. If the host leaves, the next one takes over.',
        'Traffic drives on the left. Buses pull in at mapped stops and autos at auto stands. To flag down a bus, stand still at the roadside ahead of it. It pulls in beside you and waits 10 seconds.',
        'Kurnool Police: khaki officers on white bikes and in open white jeeps, all with red and blue lamps. They come when you have stars, follow the roads to you and bust you if you stop near them. One may also come to search a place where a crime was reported. From 2 stars they get out: constables with a lathi, and from 3 stars an inspector with a pistol. Busted players come out at the gate of the nearest police station.',
        'The black team: from 4 stars they come in place of the normal police, in black SUVs with their own siren. They wear black helmets and vests and carry rifles.',
        'Pedestrians: people walking along the roadsides and crossing at the ends of roads. They jump out of the way and are never hurt for good: hit one and they fall over, get up and run. If they see a crime they ring the police.',
        'Traffic police: at Raj Vihar and C-Camp, on a stand under an umbrella. They see crimes near them, but do not mind a red light.',
        'Police and chors (Chor–Police rounds): police have a light bar and a blue name tag.',
        'Your traffic, pedestrians and cops are your own: friends have their own.',
      ]),
    ],
  },
  {
    id: 'modes',
    title: 'Game modes',
    build: () => [
      h('h2', '', 'Game modes'),
      P('In a room the host picks a mode and a length (3, 5 or 10 minutes) on the card at the bottom and taps Start (2 players or more). Everyone gets a car in the city, a 3-2-1-GO countdown, then plays.'),
      h('h3', '', 'Free roam'),
      P('Always on between rounds and when playing alone: the whole city, traffic and cops.'),
      h('h3', '', 'Brawl and Team Deathmatch'),
      LIST([
        'Start them from Phone → Aatalu (Games), alone or in a room. Bots fill the empty places: 10 fighters in Brawl, 4 against 4 in Team Deathmatch.',
        'Whoever starts it picks the place, how hard the bots fight, the extra weapons and the ammo, the same for everyone. Everyone has fists and the bat.',
        'You start and come back in that place, but you can roam and fight anywhere. The ring on the map shows where it is.',
        'Brawl: most knock-outs in 5 minutes; back after 3 seconds. Team Deathmatch: first team to 30 knock-outs or the most after 8 minutes; back after 5 seconds; you cannot hurt your own team.',
        'No police meanwhile. Your own weapons, ammo and money are as before when it ends.',
      ]),
      h('h3', '', 'Chor–Police'),
      LIST([
        'One police (two with 5 or more players) chases the chors. Police wait 10 s while the chors get away.',
        'Touch a chor to catch them: they join the police (and wait 3 s before they can catch).',
        'Police see chors only on a radar ping every 12 s (the arrow and the minimap ring show where they were), or live when within 50 m.',
        'Everyone has 2 boosts per round (B, or the red Boost button): 3 s of extra speed.',
        'Chors score 1 point a second while free, plus 60 if never caught; a chor who gets away from police within 15 m to more than 60 m scores 15. Police score 30 per catch.',
        'When only one chor is left everyone is told, and that chor\'s survival points count double.',
        'The round ends when everyone is caught or time runs out.',
      ]),
      h('h3', '', 'Chaos'),
      LIST([
        'A timed round of free roam with the cops switched on. Earn chaos points (see Other); being busted costs points.',
        'Your points and the leader show at the top; most points when time runs out wins.',
      ]),
      h('h3', '', 'Landmark hunt'),
      LIST([
        '3, 4 or 5 Kurnool landmarks, one after another.',
        'Follow the arrow, the light pillar and the gold ring on the minimap. First to get within 30 m scores a point, then everyone heads for the next one. Everyone riding in the same vehicle scores.',
        'Challenges: at Rajvihar Centre pass the 3 checkpoints round the circle in order first; at Konda Reddy Fort coming in through the blue ring on the approach road scores a bonus point.',
      ]),
      h('h3', '', 'Street races'),
      LIST([
        'From Phone → Aatalu (Games) pick the start, the finish, the way and the vehicle. Everyone races in the same one.',
        'Drive through the marked checkpoints in order. Follow the arrow and minimap to the next one. The final checkpoint stops your clock.',
        'Fastest finish wins. Racers who leave or run out of time show as DNF on the results board.',
      ]),
      h('h3', '', 'Hill climb'),
      LIST([
        'Everyone starts in a line on the road at the foot of Jagannatha Gattu and races about 2 km up to the summit plaza.',
        'Places score 10, 7, 5, 3, 2, then 1. The round ends when everyone is up or time runs out.',
      ]),
    ],
  },
  {
    id: 'other',
    title: 'Other',
    build: () => [
      h('h2', '', 'Other things to know'),
      h('h3', '', 'Heat and cops'),
      LIST([
        'Stars (next to the minimap on phones, top right on laptops) show police heat, up to 5. 1 star: one officer on a bike. 2 stars: a white jeep joins, and officers get out with lathis. 3 stars: more jeeps, an inspector with a pistol, and roadblocks. 4 stars: the black team in two black SUVs. 5 stars: their armoured van comes too.',
        'At 2 stars cops try to cut you off and ram you; at 3 stars they also block the road ahead, with a STOP board and cones. In narrow old-city lanes some come on bikes.',
        'The black team works together: one SUV stays behind you and one comes in ahead. On foot, two come from the front and one from the side. The armoured van is slow and very strong; it blocks the road and lets four officers out at the back. You get away from them as from the others, by staying out of sight, and earn extra for it.',
        'When the black team is out of an SUV you can take it. They know their own SUV: your stars stay at 4 or more while you drive it.',
        'A star needs a real crime: hurting or running over a person, taking a vehicle from traffic, shooting at a vehicle or wrecking one. Red lights, bumps, near misses, speeding, tomatoes and water balloons do not count, and neither do fights with friends or Sultan Bhai\'s men.',
        'Someone must see it. A person on the street within 45 m rings the police (a phone sign over their head and a line at the bottom); the call takes 10 seconds. Knock the caller down and the call is cut, unless someone else saw that. If nobody saw it, nothing happens.',
        'When the call ends you get a star if you are still within 70 m. Further away, one cop comes to search the place: stay out of sight and you get no star.',
        'Police who see it themselves shout, and the star comes 2 seconds later. You get one star at a time.',
        'Crimes against people and traffic go up to 2 stars, and so does hitting an officer. Shooting at the police gives a third. The fourth comes when you wreck a police vehicle at 3 stars, or they chase you for 30 seconds at 3 stars. The fifth comes when you go on fighting the police at 4.',
        'From 2 stars a cop near you gets out and chases you on foot with a lathi; from 3 stars they also shoot. Keep moving, or crouch out of sight. See Fighting.',
        'Stop within 5.5 m of a cop for about 2 s and you are busted: the stars go, and you are taken on foot to the nearest police station (8 in the city, under Places). Your vehicle stays where you were caught; one borrowed from traffic is taken away. The stars pulse while a bust is building.',
        'Stay more than 45 m from every cop for 7 s to drop a star (new cops get 12 s to reach you first). Cops top out at about 80 km/h, so a fast car can get away.',
        'No cops chase you while you play a game round.',
      ]),
      h('h3', '', 'Chaos points'),
      LIST([
        'Always counting (💥 next to the stars), in free roam and in Chaos rounds.',
        'Crash into traffic or a cop: 10 plus your speed. Near miss at speed: 15. Drift (Space while turning fast): 10 a second. Every second with stars: 2 per star. Losing a star: 50. Red light: 10. Smashing a railing, fence panel or barricade: 5. A hit on a person: 5. Wrecking a vehicle: 25. A blast: 20.',
        'Busted: you lose a quarter of your points (at least 50). Knocked out: a tenth (at least 20).',
      ]),
      h('h3', '', 'Money'),
      LIST([
        'Kasu or Dabbulu: you start with 200 each time you join. It is apart from your points: points are the score of the round, money buys things in the shop and stays until you leave.',
        `You earn: a person knocked over ${EARN.person}, crashing into or wrecking a vehicle ${EARN.smash}, a near miss or drift ${EARN.stuntMin} to ${EARN.stuntMax}, each minute with stars ${EARN.starMinute}, losing the cops ${EARN.escapePerStar} per star (and ${EARN.escapeBlackTeam} more after the black team), a rampage ${EARN.rampage}.`,
        `Knock a friend out and you take ${LOSS.friend} from them (or all they have). It counts for whoever hurt them last in the 10 s before: grease, karam and crashes too.`,
        `You lose: arrested ${LOSS.police}; knocked out by the police ${LOSS.police}, plus ${LOSS.officerHurt} per officer hurt and ${LOSS.officerOut} per officer knocked out, at most ${LOSS.policeMax}; knocked out by your own doing ${LOSS.accident}. You never go below 0.`,
      ]),
      h('h3', '', 'Roads and borders'),
      LIST([
        'Main roads have dividers: black-and-yellow concrete with plants and street lights; the busiest ones have a metal railing on top. NH44, NH40 and the other twin roads have a divider between the two sides too. Flyovers have a concrete barrier down the middle.',
        'Kerbs stop you below about 25 km/h; faster, you bump up over them. Busy market streets, the old city and the roads round the station and bus stand have raised footpaths.',
        'Speed breakers near schools and hospitals bump your vehicle. The Raj Vihar circle has a raised island.',
        'The railway is fenced through the city, with walls round the station: cross at level crossings, underpasses and bridges.',
        'Railings, railway fence panels, barricades and cones break if you hit them faster than 30 km/h (buses and lorries 15 km/h): 5 chaos points each. Friends see the gap too; everything is fixed 2 minutes later. Walls, bridge railings and canal walls do not break.',
        'On foot you can jump over planted dividers, railings, barricades and cones, but not fences, walls or buildings.',
        'Look out for road works (one lane closed), police checkposts where the highways leave the city, and stone steps (ghats) down to the Tungabhadra and the Handri.',
      ]),
      h('h3', '', 'Junctions'),
      LIST([
        'The busiest junctions (27 in the city, never closer than 450 m) have traffic lights; traffic stops on red and waits its turn.',
        'At Raj Vihar and C-Camp a traffic policeman on a stand waves each direction through.',
        'Driving through a red light gives chaos points. The police do not come for it.',
      ]),
      h('h3', '', 'Getting about'),
      LIST([
        'Unstuck (R or the button) puts you on the nearest road, facing along it.',
        'Map view (C) flies over the city; drag to move, scroll or pinch to zoom.',
        'You can walk into anything that is not a building, wall or water. Bridges and flyovers can be driven over and under.',
      ]),
      h('h3', '', 'Phones'),
      LIST([
        'Phones use low quality automatically; change it in Phone → Settings.',
        'If the game runs slowly for 10 seconds it lowers the graphics by itself (sharpness first, then fewer cars and people) and says so. Picking High in Settings turns this off.',
        'Sound starts after your first tap; turn it off or down in Phone → Settings.',
        'After the phone sleeps, the game reconnects to your room by itself.',
      ]),
      P('Credits and data licences are under Phone → About.'),
    ],
  },
];

const PLACE_NOTES: Record<string, string> = {
  fort: 'Konda Reddy Buruju, the old fort tower in the middle of the old city.',
  river: 'The Tungabhadra along the north of the city.',
  bridge: 'The NH44 bridges over the Tungabhadra to the north.',
  station: 'Kurnool City railway station, with its platforms and tracks.',
  busstand: 'The main bus station.',
  ccamp: 'C-Camp Centre, a busy junction.',
  ggh: 'The big government hospital near C-Camp.',
  kmc: 'The medical college next to the hospital.',
  rajvihar: 'Raj Vihar Centre, the middle of the city.',
  akestate: 'Abdullah Khan Estate.',
};

function vehicleCard(t: VehicleType, renderer: THREE.WebGLRenderer): HTMLElement {
  const v = VEHICLES[t];
  const card = h('div', 'vcard');
  card.append(vehiclePicture(t, renderer));
  const info = h('div');
  info.append(
    h('b', '', v.name),
    h('small', '', `${v.seats} seats · top ${Math.round(v.top * 3.6)} km/h · ${v.len} m long`),
    h('p', '', v.about),
  );
  card.append(info);
  return card;
}

const pictures = new Map<VehicleType, string>();

/** A small picture of a vehicle, drawn once with the game's renderer. */
function vehiclePicture(t: VehicleType, renderer: THREE.WebGLRenderer): HTMLElement {
  const img = h('img', 'vpic');
  img.alt = VEHICLES[t].name;
  let url = pictures.get(t);
  if (!url) {
    const W = 240, H = 150;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xb8b2ff, 0xd68f6c, 2.2));
    const sun = new THREE.DirectionalLight(0xffd9b0, 2.4);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    const mesh = buildVehicleMesh(t, vehicleColour(t, 0), false);
    setRider(mesh, 0xffc247);
    mesh.rotation.y = -0.75;
    scene.add(mesh);
    // Fit the vehicle: further back for long ones, never closer than for a small one.
    const size = Math.max(VEHICLES[t].len, 2.4);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
    cam.position.set(0.62, 0.42, 0.66).multiplyScalar(size * 1.45 + 1.2);
    cam.lookAt(0, 0.8, 0);
    const rt = new THREE.WebGLRenderTarget(W, H);
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x2b2740, 1);
    renderer.clear();
    renderer.render(scene, cam);
    const px = new Uint8Array(W * H * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
    renderer.setRenderTarget(before);
    rt.dispose();
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    if (g) {
      const data = g.createImageData(W, H);
      for (let y = 0; y < H; y++) data.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
      g.putImageData(data, 0, 0);
    }
    url = c.toDataURL();
    pictures.set(t, url);
  }
  img.src = url;
  return img;
}

/** The guide as one menu page with its own sub-tabs. */
export function guidePage(deps: GuideDeps): MenuPage {
  let section = SECTIONS[0].id;
  return {
    id: 'guide',
    title: 'Guide',
    render: () => {
      const wrap = h('div', 'guide');
      const tabs = h('div', 'gtabs');
      const body = h('div', 'gbody');
      const show = (id: string): void => {
        section = id;
        for (const b of tabs.children) b.classList.toggle('on', (b as HTMLElement).dataset.id === id);
        const s = SECTIONS.find((x) => x.id === id) ?? SECTIONS[0];
        body.replaceChildren(...s.build(deps));
        body.scrollTop = 0;
      };
      for (const s of SECTIONS) {
        const b = btn(s.title, '', () => show(s.id));
        b.dataset.id = s.id;
        tabs.append(b);
      }
      wrap.append(tabs, body);
      show(section);
      return wrap;
    },
  };
}
