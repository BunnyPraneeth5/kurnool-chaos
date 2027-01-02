# Tasks

One task at a time. Tick it only when every acceptance check passes. Bunny check = stop and wait for Bunny to confirm before moving on.

Order: core game first (map, driving, playing together), extras after. If time runs out, extras get cut, not the core.

Now (2026-12-05): everything built so far is in `main`: Phases K, G, H, R, M, S, P and U, Codex's races (PR #6) and landmark models (PR #7). Old branches are deleted; only `main` and Codex's `codex/kurnool-landmarks` are left. What is open is mostly Bunny checks on a real phone and with friends (K, M, S, P, U, 5.1, 5.4, 6.x), then P.5 (friends playtest). After that Phase B, Phase V last.

Now (2026-12-06): after the friends playtest, **Phase F (free roam chaos) is next**, before Phase B. Claude builds the mechanics (F.x), Codex builds the world and models (FC.x) and keeps doing Phase V realism.

## Gameplay, January 2027 (plan: `docs/design/game-plan-2027.md`, 10 to 13)
- [x] **12 Aiming from vehicles.** Live 2027-01-02.
  - **Bunny check:** on a phone: shoot straight ahead while driving, Gas then Shoot on pedal buttons, aim as a friend riding along; does the weapon button sit well?
- [ ] **11 Aiming on foot, guns and throwing.** Built on `bunny/gameplay`, not live.
  - **Bunny check:** on a phone: shoot, throw, Cancel, Aim button; is the help too strong or too weak, the view too fast or too slow?

### Hospital Side (order and details: `docs/design/hospital-side-build.md`)

- [x] **HS.9 Real campus: wall all round, real vehicles, people at work, arrow buttons.** (2027-01-02, live)
  - **Bunny check:** steer with the arrows; take a bike from a row and a car from the car park; watch the cricket game, the tea seller and the constable; is anybody in the way or stuck?
- [x] **HS.1 Collectorate and groundwork.** (2027-01-02, live)
  - **Bunny check:** drive in at gate F, take the Collector’s car, a friend sees the same car, smooth on the phone.
- [x] **HS.2 Hospital front.** (2027-01-02, live)
  - **Bunny check:** drive in at gate B, along the front, out at gate C; take the ambulance; lose all health near the hospital.
- [x] **HS.3 Emergency side.** (2027-01-02, live)
  - **Bunny check:** do you like the look of Emergency, Mother and child, and the wards?
- [x] **HS.4 Medical College front.** (2027-01-02, live)
  - **Bunny check:** set a way to the Medical College, does it end at gate D; take the college bus out.
- [x] **HS.5 College behind it.** (live 2027-01-02)
- [x] **HS.6 Rest of the hospital.** (live 2027-01-02)
- [x] **HS.7 Homes and trees.** (live 2027-01-02)
- [x] **HS.8 Fun.** Food, the skeleton, drivers who shout, the area's name. (live 2027-01-02)

## After the friends playtest of 2026-12-29 (plan: `docs/design/areas-and-missions.md`)
- [ ] **A.1 Race on the real way.** Main road or long way, blue line on both maps, one question at a time. Branch `bunny/race-phone-marker`, merged into `main` 2026-12-29.
  - **Bunny check:** race with friends; are the checkpoints where they should be?
- [ ] **A.2 SeemaFonu stays upright.** Same shape in every app, up and down scrolling only. Same branch.
  - **Bunny check:** on your own phone, open every app.
- [ ] **A.3 Marking page** (`/mark.html`): road types, widths, dividers, missing roads, wrong places. Same branch.
  - **Bunny check:** mark the roads you know and send the file.
- [x] **A.4 Looks and feel:** colours and light, soft shade, lamp glow, skid marks, dust, sparks, wider view at speed. No spray: vehicles cannot reach water. Bunny checks it on a phone.
- [ ] **A.5 Vehicle sounds.** Done: gears, revs, engines of nearby vehicles; new recordings Bunny chose, bikes at random, tyres, air brakes (live 2026-12-30). Horns, bells and sirens per vehicle are live (2026-12-30). Left: Bunny listens on a phone and laptop.
- [x] **A.6 Real roads, dividers and roadside** from Bunny's marks. Merged into `main` 2026-12-29: marks, 3-lane highways, three dividers, footpaths, lane lines, laid-out junctions with new signals and zebras. Left: Bunny's phone check.
- [ ] **A.7 Old City area** (`docs/design/areas-and-missions.md`, "Old City"): free roam, nothing locked.
  - [x] A.7a Boss's palace, played by Bunny part by part, live only after a yes (live 2026-12-30; phone and two-player check open):
    - [x] Part 1: the palace itself, inside and outside (`bunny/boss-palace`).
    - [x] Part 2: guards and the boss fight inside (`bunny/boss-palace`).
    - [x] Part 3: his SUV escape and the chase (`bunny/boss-palace`).
  - [x] A.7b One villa you can enter (Raja Bhavanam): bed, weapon cupboard, garage for 3, money saved. Live 2026-12-31; phone check open.
  - [ ] A.7c Gang in the streets and four optional missions. Live 2026-12-31 except the thief; phone check open.
    - [x] Gang in the streets round the fort: a warning first, then a fight.
    - [x] Race (Speed Seenu), meals delivery (Muvva Meals), save the auto driver (Auto Ramana). Only when playing alone.
    - [ ] Catch the thief: built and tried, but not offered until the SP's phone call has a voice (Bunny's audio), then the call itself on SeemaFonu.
  - [x] A.7d Billboards: 12 with the boss, then the player; 2 score boards. Live 2026-12-31; phone check open. Stains on posters: later.
  - [x] A.7e Real places (police training centre, Kids World, grounds, colleges, school) and two parking lots. Done and live 2026-12-31; phone check open.
  - [ ] A.7f New building designs (not discussed yet).
- [ ] **A.8 The other areas; area fight in rooms.**
- [ ] **A.9 Playable start.**
- [ ] **A.10 Buildings, area by area.**
- [ ] **A.11 God mode** (needs Bunny's choice).
- [x] **A.12 Route line on the map:** tap a place, press Go, see the way. Done and live 2026-12-30.
  - [x] A.12b The way starts when you pick a place (no Go), also from the Places list, with arrows on the road ahead. Done and live 2026-12-31; phone check open.
  - [x] Government and official places are called Kurnool plus what they are. Done and live 2026-12-31.
- [x] **New sky:** clouds, sun, moon and stars. Done and live 2026-12-31; phone check open.
- [x] **A.15 Music for the big moments:** Bunny's four Gemini tracks on the start screen, in races, at Sultan Mahal, and in SUV and 3-star police chases. Done and live 2026-12-30.
- [x] **A.13 Vehicle radio:** news about traffic and the city, not songs (Bunny, 2026-12-30). 25 lines, all approved by Bunny: `docs/design/radio-lines.html`. Voice clips by Bunny (Sarvam AI). Built and live (2026-12-30), after Bunny listened and said yes.
- [x] **A.14 Light PBR, sun shadows, better collisions** (Bunny, 2026-12-31): done and live 2026-12-31, High only for the looks. Phone check on High open.
- [ ] **A.15 Redesigns, talk first** (Bunny, 2026-12-31): characters (player, people, police), weapons, phone shop, buildings by type, police levels with "Kurnool Police" and black from level 4. Nothing is built before we agree.
  - [x] A.15a Characters: 16 new people, live since 2026-12-31.
    - **Bunny check:** phone and a room with friends: smooth, animations great (Bunny, 2026-12-31). Open: school kid: cannot be hurt, or left out?
  - [x] A.15b After Bunny's test with friends: people seen in open vehicles, messages and mission lines small in the lower middle, smaller names, motion blur at speed. Live 2026-12-31; phone check open.
  - [x] A.15b Star rules (Bunny, 2026-12-31): a witness rings the police for 10 seconds, stars one at a time, no star for a red light. Live 2026-12-31; phone check open.
  - [x] A.15b Police vehicles, officers and the black team from level 4. Live 2026-12-31; phone check open.
    - Pictures of vehicles, officers and all 8 stations made 2026-12-31 (`docs/design/police/looks/`); Bunny said to put them in the game.
  - [x] A.15b Police stations: three styles over the 8 spots. Live 2026-12-31.
  - [x] A.15f The other vehicles in the same style (Bunny, 2026-12-31). With light lines, the auto's spoiler and funny lines behind autos. Live 2026-12-31; phone check open.
  - [x] A.15c Weapons, also the ones lying around. All 14 in the game: in the hand, lying around, in the air (`docs/design/weapons/in-game/`). Live 2026-12-31; phone check open.
  - [x] A.15d Phone shop: Chitikelo (bag, one rider, tip, half price, tracking map, whole bag robbed). Live 2027-01-01; phone and two-player check open.
  - [ ] A.15e Buildings by type.
- [x] **A.16 Night lights:** beams in the air, glowing lamps, better headlights; radio also in chases and room games. Done and live 2026-12-30; phone and two-player check open.
- [x] **A.17 Tougher vehicles:** friends said they blow up within 2 hits. Done and live 2026-12-30; friends' verdict open.
- **A.14 Race ghosts: scrapped** (Bunny, 2026-12-31). Do not propose it again.

## Bunny's plan (2026-12-12, `C:\Users\karup\Downloads\Kurnool_Chaos_Design_Discussion.md`)
- [ ] **D.1 Day and night (item 9).** Dawn, day, dusk and night over 10 minutes, the same in a room; lamps and windows glow at night; night stays easy to see. Branch `bunny/day-night` (built 2026-12-13, merged into `main` 2026-12-13).
  - Accept: tests for the looks and the sun (`tests/daytime.test.ts`); the four times checked in the game on high and low; draw calls reported.
  - **Bunny check:** cycle length and how dark the night is, on the phone.

- [ ] **D.2 Only the new vehicle models.** Antigravity's garage models at every distance and when damaged, painted and dented on the graphics chip, built once at loading; cop cars are the garage police car. (First step, detail only within 40 m: `bunny/garage-lod`, merged 2026-12-14.) Branch `bunny/vehicles-new`, merged into `main` 2026-12-14.
  - Accept: tests for bodies, paint, damage, cop car and warm-up (`tests/vehicleBodies.test.ts`); no model built mid-game; damage and cop car checked in the game; draw calls and triangles reported.
  - Antigravity's family car, 9.6 m city bus, scooter, lamp and paint tags and seat spots merged into this branch; vehicle lamps glow at night.
  - **Bunny check:** fps on the phone in busy traffic; the damaged looks.

- [ ] **Bus Stand development pilot (2026-12-13).** Review the 600 m road, façade and terminal upgrade with Bunny after the car, lorry, footpath and phone-size performance checks. Hold the citywide rollout for Bunny's review.

- [x] **D.3 Cut the empty east strip** (Bunny, 2026-12-28, merged into `main`). The map ends at the city's own edge; the airport and its road are gone from the map, the city map, the minimap and the guide.
  - Accept: every other road, junction, building, tree and ground height identical to before; no airport anywhere in the game; the edge stops you with ground still in view.
  - **Bunny check:** the city map and the new east edge.

## Phase 1: Setup
- [x] **1.1 Scaffold.** Vite + TypeScript + Three.js, `npm run dev`, `build`, `typecheck` scripts, `.gitignore`, `.env.example`. git init, first commit.
  - Accept: `npm run dev -- --host` shows a spinning cube on laptop and phone. Build and typecheck pass.
- [x] **1.2 GitHub repo.** Create public repo `kurnool-chaos` on BunnyPraneeth5 (use `gh repo create` if available, else ask Bunny to create it on github.com) and push.
  - Accept: repo is visible on GitHub with the docs.
- [x] **1.3 OSM fetch.** `scripts/osm/fetch.mjs` with the bbox from MAP-SPEC. Find every landmark in the data and print their positions. Print counts: roads by type, buildings, water areas, bridges. Check whether the Handri river and KC Canal are inside the area.
  - Accept: raw.json saved and a gzipped snapshot committed. A list of landmarks with found/not found. Counts printed.
  - **Bunny check:** show the landmark list and a simple top-down PNG or HTML preview of roads, water and buildings. Bunny confirms the area is right.

## Phase 2: The city
- [x] **2.1 Map build script.** `build.mjs` producing `public/map/kurnool.json` per ARCHITECTURE: seeded heights, buildings overlapping roads removed or shrunk, parks and simple filler buildings where OSM is empty, bridges cross water, validation at the end.
  - Accept: file under 3 MB (raised to 6 MB after the map expansion). Counts of roads, buildings, parks, landmarks printed. Re-running gives an identical file. Validation passes.
- [x] **2.2 Render roads, ground, water.** Load the JSON, chunked road meshes, river, dusk sky and fog.
  - Accept: free camera fly-over shows recognizable Kurnool roads and the river. 50+ fps on laptop.
- [x] **2.3 Buildings and parks.** Extruded, merged per chunk, colour palette, parks and filler where OSM is empty.
  - Accept: city looks dense, no z-fighting, 30+ fps on Bunny's phone on low quality.
- [x] **2.4 Collision grid + on-foot player + camera.** Port from the demo.
  - Accept: can walk around Rajvihar, cannot walk through buildings or into water, can cross bridges.
- [x] **2.5 Car driving + touch controls.** Port demo handling, retune for narrow streets. Enter/exit. Parked cars near spawn. Unstuck button (R key and touch). Touch joystick and buttons from the demo. Capped physics time step.
  - Accept: drive from Rajvihar to the fort without getting stuck on geometry, on laptop and on phone with thumbs. Unstuck puts you on the nearest road.
- [x] **2.6 Deploy.** Connect repo to Vercel. Live link. Loading screen, and a clear error screen if the map fails to load.
  - Accept: link works on phone and laptop. A broken map URL shows a clear error, not a blank screen.
  - **Bunny check:** Bunny drives around and reports streets that look wrong.

## Phase 3: Friends
- [x] **3.1 Supabase project.** Create project, add env vars locally and on Vercel. Check the current free-plan Realtime limits (messages per month and per second) and log them in DECISIONS.md.
  - Accept: the app joins a Realtime channel with the publishable key. Missing env vars or a failed connection show a clear error.
- [x] **3.2 Rooms.** Create room, share link, nickname prompt, presence list, soft 8-player cap, spread-out spawn.
  - Accept: 2 browser tabs join the same room, both see the player list, and they spawn apart.
- [x] **3.3 Live sync.** 5 Hz broadcast (heartbeat only while idle), 200 ms interpolation, remote vehicle models, name tags, bounce off friends' cars, recover after phone lock or app switch.
  - Accept: phone and laptop in one room see each other move smoothly at normal driving speed. Locking the phone for 10 s and coming back recovers without a refresh.
- [x] **3.4 Room controls (Bunny, 2026-11-25).** Leave button in rooms and Exit in solo, join/leave/host notices, player menu (Go to, Block on your screen, Rename yourself), host controls (Kick; host = first to join, passes on when they leave), quick emotes and short text chat with speech bubbles. No report button (useless without logins).
  - Accept: works with 2 tabs and on phone + laptop; a kicked player sees a clear screen and cannot rejoin the same room for 10 min.

## Phase K: Kurnool accuracy (runs in parallel with Phase 3, on its own branch)
Goal (Bunny, 2026-11-25): the street layout matches, but the city must look and feel like real Kurnool in low poly.
- [ ] **K.1 Real building outlines.** Download Overture Maps buildings for the map box with the `overturemaps` Python tool (approved by Bunny) into a committed snapshot. In `build.mjs`, keep OSM buildings, add Overture buildings that do not overlap them, use real heights where Overture has them, and only generate filler where neither source has buildings. Same road clean-up rules. Update the in-game credit for any new data licence.
  - Accept: building counts printed per source, rebuild identical, file size reported (ask Bunny if it goes over 6 MB), street-level triangles and laptop fps reported, Bunny checks 30+ fps on his phone on low.
- [ ] **K.2 Kurnool-style buildings by area.** Pick a style per building from OSM land use, shops and density: dense 2 to 3 floor old city (Peta, Budhwarpet), colony houses with compound walls, market streets with shop fronts, shutters and colourful signboards on the ground floor (Park Road, Raj Vihar, bus stand road), campuses, outskirts.
  - Accept: the named areas look clearly different; phone still 30+ fps on low.
- [ ] **K.3 Street details.** Black-and-yellow kerbs and dividers on main roads, electric poles, temples, mosques and churches where OSM has places of worship, hoardings, auto stands, roadside neem trees. Instanced or merged so phones stay fast.
  - Accept: visible on main roads and at places of worship; phone still 30+ fps on low.
- [x] **K.4 Corrections file.** `scripts/osm/corrections.json` applies map corrections on rebuild. Records the Raj Vihar hotel and aisle, verified road classes and mapped gates. Bunny's reported wrong spots go here.
  - Accept: at least one real correction applied and visible; rebuild identical.
- [ ] **K.5 Railway, KC Canal and rivers.** (Bunny, 2026-11-25) Draw the OSM railway (main line, sidings, bridges, overhead line on the electrified line, level crossings); KC Canal with walls, its aqueduct over the Handri; river banks. Widths of the KC Canal and the Handri from satellite water maps (Google Earth Engine, Bunny registering).
  - Accept: tracks visible and in the right place, the Tungabhadra rail bridge on piers, canal and aqueduct visible; driving routes still pass; phone still 30+ fps on low.
- Status (checked 2026-12-11): K.4 has sourced corrections on the building-samples branch. K.1, K.2, K.3 and K.5 still need Bunny's phone check (30+ fps on Low). Current road alignment, campus bounds and grade-separation measurements with incomplete evidence are listed in the December map review.
- Landmark models from Bunny's photos are task 4.1.

## Phase G: Lobby and game modes (Bunny, 2026-11-26; on the multiplayer branch)
Goal: rooms gather in a lobby, the host picks a game mode, everyone plays a timed round, sees results, and goes back to the lobby. Our own look: the "gather in a lobby" idea only, nothing copied from other games. Order: G.2 to G.4 now (lobby spot is Raj Vihar Circle for now), G.1 after Phase K is merged. Races (Phase 6) reuse G.2 later.
- [x] **G.1 Jagannatha Gattu lobby.** Use the real hill from the accuracy track's terrain (summit about 153 m above Raj Vihar, IIITDM road drivable): flat summit plaza, English + Telugu signboard, parked cars for rounds. Room spawns, the lobby spot and round start spots move there; check start spots, Go to and back-to-lobby on slopes (heights from `groundY`). Waits for the accuracy branch (claude/accuracy-dab84d) to be merged into `main`.
  - Accept: everyone in a room starts on the summit; drive down into the city and back up without getting stuck; rounds start and end correctly from there; phone 30+ fps on low.
  - **Bunny check:** Telugu spelling of the signboard (proposed: జగన్నాథ గట్టు).
- [x] **G.2 Lobby and round flow.** Lobby board (HUD panel) with mode, settings and Ready ticks; host picks mode and round length (3/5/10 min) and starts (2+ players); host's game is the referee. Countdown 3-2-1-Go with cars held, round timer, role banner, results card, everyone back to the lobby spot after 10 s. Late joiners wait for the next round; if the host leaves mid-round the next host carries on. Free roam the whole city between rounds.
  - Accept: 2 tabs run a full round (start, countdown, timer, results, back to lobby); a third tab joining mid-round waits and joins the next one; host leaving mid-round does not break it.
- [x] **G.3 Chor–Police.** 1 police (2 with 5+ players) chases the chors; a bump catches a chor, who turns police. Chors score by survival time; police by catches. Police car gets a light bar and "POLICE" text.
  - Accept: 2 tabs + bot: catches count once, roles switch, round ends when all are caught or time runs out, scores shown.
- [x] **G.4 Landmark hunt.** 3 to 5 landmarks one after another; first to reach each scores; arrow and distance to the current target on screen.
  - Accept: 2 tabs: targets advance for everyone, the first arrival gets the point, results rank by points.
- [ ] **G.5 King of the circle.** Score by time inside a zone that moves every minute. (After G.4, if Bunny still wants it.)

## Phase H: Menu, guide, riders and a livelier city (Bunny, 2026-11-27)
Goal: friends understand the game from inside it, ride together, and the city reacts to them. Includes ChatGPT's review points Bunny picked (small fixes, Chor–Police balance, landmark challenges, driving feel). Order: H.1 to H.11; H.12 waits for the friends playtest notes. The guide (H.3) is updated by every later task.
- [x] **H.1 Review fixes.** Fair police shuffle (Fisher–Yates); round timers resync the moment a phone wakes; Noto Sans Telugu bundled in `public/fonts/` (OFL licence, credited) and loaded before Telugu text is drawn; Vitest added as a dev dependency (Bunny approved) with tests for scoring, role changes, claims, duplicate claims, host hand-over and `parseState`; `npm test` script.
  - Accept: `npm test` passes; a phone without a Telugu font shows the lobby sign correctly; a 30 s sleep mid-round shows the right time on wake.
- [x] **H.2 Menu screen.** Menu button (top left, also Esc) opens a full-screen menu over the game (the game keeps running in rooms, pauses in solo): Resume; Leave room / Exit; Guide (H.3); Settings: quality low/high, sound on/off and volume, camera distance, steering sensitivity, minimap show/hide (saved per device); Room: code, Share, player list with Go to / Block / Kick / Rename (the room panel moves here, only a small player count stays on screen); Stats: chaos points, best chaos round, cops escaped, times busted, distance driven per vehicle (this session); About: version, how sync works in one line, data credits and licences.
  - Accept: everything reachable with thumbs only and with the keyboard; settings survive a reload; Leave/Kick/Rename still work from the menu.
- [x] **H.3 Game guide.** Pages inside the menu, and a Guide button on the start screen: How to play; Vehicles (each type with picture, seats, top speed, handling notes, read from `params.ts` so it stays true); Controls (keyboard and touch, with the keys drawn); Places (landmarks with English + Telugu names, Jagannatha Gattu lobby, airport, police stations; tap one to see it on the map); People (you, friends and their colours, the host, traffic drivers and riders, pedestrians, cops, traffic police, police and chors in rounds); Game modes (Chor–Police, Landmark hunt with challenges, Chaos, Hill climb); Other (heat and stars, busted, unstuck, map view, riding along, chaos points, credits). English text, place names also in Telugu.
  - Accept: every page readable on a 375x812 phone; numbers match the game.
- [x] **H.4 Seats and riding along.** Seats including the driver: bike 2, auto 3, car 4, lorry 3 (cab), bus 8. In a room, walk up to a friend's vehicle and press Get in to take a free seat; riders are drawn sitting in their seat on every screen, their camera follows the vehicle, and Get out drops them beside it. Driver gets out or leaves: riders get out too. Rounds: same team only (a chor cannot get into a police vehicle); in Landmark hunt riders score with the driver. Network: state `s` gets `mode: 'ride'`, `ride: driverId`, `seat`; when two take the same seat the earlier joiner keeps it.
  - Accept: 3 tabs: two ride with one driver in a car, a fourth refused when full; bike takes 1 rider; get out works at low speed; riders follow smoothly at driving speed; round rules hold.
- [x] **H.5 Police stations and busted.** Build exports the OSM police stations (`map.police`: 5 after leaving out police quarters and a radio station; rebuild identical, size under 6 MB); the real buildings stay, a POLICE STATION signboard (English + Telugu) stands at the road in front of each. Busted: put on foot outside the nearest police station; a vehicle borrowed from traffic is taken away, a shared one stays where you were caught (on every screen); chaos points lost (H.10).
  - Accept: busted anywhere lands you at the nearest station; shared vehicles stay where you were caught for everyone.
- [x] **H.6 Junctions.** Traffic lights (poles with red/amber/green, solid) at the busiest junctions (4+ ways on trunk, primary or secondary roads), and a traffic policeman on a stand waving lanes through at Raj Vihar and C-Camp. Traffic stops on red and for the policeman's hand; running a red light seen by a cop or the traffic policeman adds heat. Lights are local but timed from the clock so friends see the same colour.
  - Accept: traffic queues and moves through 5 minutes without jams; running a red near the traffic policeman gives a star.
- [x] **H.7 Livelier drivers and sound.** Basic sound with Web Audio (no files): engine pitch per vehicle type, horn (H key and a touch button), siren on cops, beeps. Traffic honks when blocked, overtakes slow autos and bikes on the right on wide two-way roads, buses pull in every 300 m on main roads (the map file has no bus stops), autos pull in at auto stands, a few traffic vehicles carry riders.
  - Accept: sounds on phone and laptop, Sound setting mutes them; overtakes and stops seen; still no pile-ups in 5 minutes; phone 30+ fps on low.
- [x] **H.8 Pedestrians.** People walking on the road edges near you (instanced, fewer on low), crossing now and then at junctions; they run out of the way of fast vehicles and are never hurt; traffic stops for them; driving fast along the roadside near them adds heat.
  - Accept: pedestrians around Raj Vihar, bus stand and the old city; none hurt; phone 30+ fps on low.
- [x] **H.9 Smarter cops.** At 2+ stars cops aim ahead of you to cut you off and ram; at 3 stars a roadblock (two cop cars across the road on your likely route); bike cops in narrow old-city lanes. Escaping (losing a star) gives chaos points.
  - Accept: a roadblock appears ahead at 3 stars; bike cops follow into lanes cars cannot; you can still escape.
- [x] **H.10 Chaos.** Chaos points always count in free roam (small counter by the stars, in Stats): crashing into traffic (more at speed), near misses at speed, drifting, holding heat (per second per star), escaping cops; busted loses them. New room mode **Chaos** (3/5/10 min): local cops on, everyone scores, each player reports their own points (friends' game, no cheat check), leaderboard at the end.
  - Accept: 2 tabs run a Chaos round with points rising, a bust taking points away, and the right winner.
- [x] **H.11 Mode upgrades.** Chor–Police: police see chors as radar pings every 12 s (arrow and minimap show the last ping) instead of a constant arrow; each player has 2 boosts per round (3 s faster, B key and a touch button); a chor who gets away from police within 15 m to 60 m+ scores a bonus; when one chor is left everyone gets an announcement and the last chor scores double. Landmark hunt: some targets become challenges (Konda Reddy Fort: arrive through the marked approach road for a bonus; Raj Vihar: pass 3 checkpoints round the circle in order). New mode **Hill climb**: everyone starts at the foot of Jagannatha Gattu, first to the summit wins, times shown.
  - Accept: 2 tabs + bot: pings, boosts, escape bonus and last-chor bonus each happen once and score right; a Raj Vihar checkpoint challenge and a hill climb run end to end.
- [ ] **H.12 Driving and camera feel.** Tune steering, braking, wall recovery and the chase camera from Bunny's friends-playtest notes; touch steering curve for thumbs.
  - **Bunny check:** feels better on the phone. Waits for the playtest notes.
- **Bunny check (H.6 to H.11):** phone 30+ fps on low with traffic, pedestrians and junctions; sounds on the phone; a Chaos round and a Hill climb with friends.

## Phase R: Roads and borders (Bunny, 2026-11-27)
Goal: proper dividers on the main roads, raised edges where Kurnool has them, and borders along the railway, rivers and canals only where they belong. Some borders break when hit hard and the break is shared with friends. H.12 waits for Bunny's feedback. Everything is built in the game from the map's road, rail and water shapes (no new data), except speed-breaker spots (R.3), which need a small map rebuild.
- [x] **R.1 Breakable borders (the base for R.2 to R.6).** A breakable layer in the collision world: railings, fence panels and barricades each have a fixed id (same on every screen). Hit at over 30 km/h (buses and lorries over 15 km/h): it breaks, you lose some speed, pieces fall over; slower, it stops you like a wall. A break is sent to the room (one small message), everyone sees the gap; the host remembers open gaps and tells people who join; everything is fixed 2 minutes after it broke. Solo play: the same, on your screen.
  - Accept: 2 tabs: a break on one shows on the other; a late joiner sees it; it is fixed after 2 min on both; slow bumps do not break.
- [x] **R.2 Dividers.** (a) Between twin one-way roads (NH44, NH40, Bellary Road and others drawn as two parallel one-way roads): fill the gap with a divider. (b) Wide two-way trunk, primary and secondary roads. (c) Flyovers and big bridges (a centre barrier). Look, the Kurnool mix: a raised concrete strip painted black-and-yellow with small plants and street lights; on the busiest roads a metal railing on top (breakable). Gaps at junctions and U-turn openings; some openings closed by barricades (R.6).
  - Accept: dividers along NH44, NH40 and Bellary Road with no gaps except junctions and openings; traffic still flows 5 minutes; phone 30+ fps on low.
- [x] **R.3 Raised edges.** Taller kerbs (stop you below about 25 km/h, you mount them above). Raised footpaths (about 15 cm, with kerbs) on main roads in busy areas: market streets, the old city, round the station and the bus stand; vehicles bump up onto them; pedestrians walk on them. Raised islands at big junctions and small roundabout centres. Speed breakers near schools, hospitals and some colony roads (spots exported by the map build from OSM schools and hospitals) that bump your vehicle.
  - Accept: footpaths and speed breakers seen in the busy areas; driving over a breaker bumps the vehicle; the kerb stops a slow car and lets a fast one up; file under 6 MB, rebuild identical.
- [x] **R.4 Railway borders.** Boundary walls round Kurnool City station and its yard; fences along the line where it runs through the city (houses or roads close by), open in the fields outside. Crossing only at level crossings, underpasses and bridges, or by smashing through a fence panel at speed (breakable, R.1); station walls do not break.
  - Accept: you cannot drive onto the tracks in the city except at crossings or through a broken panel; routes across the railway still work.
- [x] **R.5 Rivers and canals.** KC Canal walls kept, with railings on top where the canal runs through the city next to roads (breakable). Raised earth embankments along the Tungabhadra and the Handri near the city, with stone steps (ghats) at a few places. Visible railings on every road bridge over water (now invisible walls; bridge railings do not break, nobody falls in the river). A low stone edge where a road runs right next to water.
  - Accept: the borders are visible where you hit them; no invisible walls left along roads by the water; the Tungabhadra bridge has railings.
- [x] **R.6 Barricades and cones.** Orange and white plastic barricades and cones: at the lit junctions and traffic police stands (channelling turns), at a few made-up road-works spots on main roads (one lane closed, a dug patch), at police checkposts (at the stations and where the highways enter the city), and closing some divider openings. (None round the traffic police stands: they blocked the junction.) They fly away when hit and come back with the R.1 timer (shared with friends).
  - Accept: barricades in all four kinds of places; hitting one knocks it away on both tabs; back after 2 min.
- **R.7 Phone check and guide.** Moved on 2026-11-28: performance into M.13, guide pages into M.14. (Not a task any more.)
- Ghats: two on the Tungabhadra near the old city and one on the Handri (Bunny OK'd the proposal).

## Phase M: Phone controls, moves and fighting (Bunny, 2026-11-28; merged into `main` 2026-11-28)
Goal: the game feels made for phones (icon buttons that change with what you are doing, swipe to look, your own button layout, steering choices, smooth on a mid-range Android), and on foot you can jump, crouch, roll, emote and fight. Weapons, health and vehicle damage join v1 (PRD changed, Bunny 2026-11-28). Cartoon style: low-poly, no blood. Friends can hurt each other in free roam; in rounds the mode decides. Order: M.1 is the base for everything; then the phone UI (M.2 to M.5) and moves (M.6); fighting M.7 to M.12 in order; M.13 and M.14 last. The guide (H.3) is updated by every task. Takes over R.7 and task 7.1.
- [x] **M.1 Actions layer (the base).** One list of actions (move, look, run, jump, crouch, attack, aim, next/previous weapon, get in/out, horn, boost, handbrake, emote, unstuck, map) that keyboard and touch both feed, so new moves are added in one place. A key for every action, shown on the Controls guide page. Short phone buzz (`navigator.vibrate`) on presses, hits and crashes, with a Vibration setting.
  - Accept: every existing control still works on keyboard and touch; `npm test` covers the key and button mapping.
- [x] **M.2 Buttons that change with what you are doing.** Big round icon buttons (thumb-sized, short English label under each icon) for the right thumb. On foot: Attack (biggest), Jump, Crouch, Run, Get in (only near a vehicle), weapon icon (tap: next weapon, hold: weapon wheel), Emote. Driving: Gas, Brake/Reverse, Handbrake, Horn, Boost (rounds), Get out, and Shoot when holding a gun (M.9). Unstuck and Map move to a small top-right row. Buttons that cannot be used right now are hidden, not greyed. Portrait and landscape; safe areas (notch, gesture bar) respected.
  - Accept: on a 375x812 phone and a landscape phone nothing overlaps the minimap, chat, HUD or credit; on foot and driving show the right sets.
- [x] **M.3 Swipe to look.** Drag on the free right half of the screen turns the camera around you (on foot and driving); while driving it eases back behind you a moment after you let go. Laptop: mouse drag (no pointer lock, so the menu stays easy). Look sensitivity in Settings.
  - Accept: look behind while driving and look around on foot with one thumb while the other steers or walks; buttons still work during a drag.
- [x] **M.4 Edit layout.** Settings → Edit controls: drag any touch button or the joystick, resize with pinch or a slider, opacity slider, Reset to default. Saved per device, separate for portrait and landscape.
  - Accept: a moved and resized layout survives a reload; Reset brings back the default; nothing can be dragged off screen.
- [ ] **M.5 Steering choices.** Settings → Steering: joystick (now), left/right arrow buttons with separate Gas and Brake, or tilt the phone (Device Orientation, with a centre calibration button; a clear message where the browser refuses it or asks permission).
  - Accept: all three drive a car round Raj Vihar Circle on the phone; the choice survives a reload.
  - **Bunny check:** tilt steering on a real Android phone (built and checked in the browser; a browser has no motion sensor, so tilt itself is untested).
- [x] **M.6 Jump, crouch, roll, emotes.** Jump (about 1 m) clears kerbs, speed breakers, low walls and dividers, and lands on footpaths and vehicle roofs (riding a moving roof not needed). Crouch: slower and smaller; cops on foot lose sight of you faster when you crouch behind something. Roll: quick dodge (Run + Crouch), no hits taken while rolling. Emotes: wave, dance, point, namaste from a small wheel. Friends see jumps, crouches, rolls and emotes (state `s` gets a small `act` field; ARCHITECTURE updated).
  - Accept: jump clears an NH44 divider and lands on a parked bus; 2 tabs see each other's emotes and crouch; building walls still stop you.
  - Built (2026-11-28): a jump is about 1.4 m, so you get onto a bus by jumping against it (climb, up to 3.4 m). Keys: Space jump, Z crouch, Shift+Z roll, X emote.
- [x] **M.7 Health and hospitals.** Health bar on the HUD (on foot; vehicles get theirs in M.12). Health comes back slowly after 8 s without a hit. At zero you fall over, lose some chaos points and get up at the nearest hospital after 5 s, like busted (H.5). The map build exports OSM hospitals (GGH and others) the way H.5 did police stations, with a HOSPITAL signboard (English + Telugu); rebuild identical, file under 6 MB. Health and falls sent to friends.
  - Accept: falling to zero anywhere lands you at the nearest hospital; friends see you fall and reappear.
  - **Bunny check:** Telugu text for the hospital signboard.
- [x] **M.8 Punches and melee weapons.** Punch and kick combo on Attack; cricket bat and lathi (longer reach, more damage). Hits knock pedestrians and traffic drivers over; they get up and run away (pedestrians still never die). Attack a traffic vehicle's driver: pull them out and take it (carjack). Low-poly swing, hit flash, buzz on hit.
  - Accept: fists, bat and lathi each hit within their reach; carjack works on traffic cars, autos and bikes; no hits through walls.
- [x] **M.9 Cartoon guns.** Pistol and one bigger gun (proposal: a toy-looking shotgun), low-poly, bright tracer, no blood. Phone: aim assist picks the nearest target in front, tap Attack to shoot. Laptop: aim with the mouse, click to shoot. Ammo. From a vehicle: driver shoots sideways only (proposal), riders aim freely.
  - Accept: shoot a cop, a friend and a traffic car on foot and from a car; aim assist picks the right target on the phone.
  - **Bunny check:** how weapons are got. Proposal: everyone starts with fists, bat and pistol; the bigger gun, lathi and throwables from pickups round the city (on the minimap); ammo refills at police stations and on respawn.
- [x] **M.10 Throwables.** Water balloons and tomatoes (splash, no damage, a friend's screen gets splattered for 2 s, pedestrians look round) and firecrackers (small blast, knocks people over, small damage, traffic swerves). Throw in an arc; hold to throw farther, with the arc drawn while held.
  - Accept: each lands where the arc showed; a firecracker near traffic makes it swerve; friends see the splatter.
- [x] **M.11 Fighting friends and cops.** The attacker's screen decides a hit on a friend and sends one small `hit` message (who, damage, direction); the victim's game applies it with a hit marker. Rules: free roam on; Chor–Police only police can stun chors (a stun counts as a catch); Chaos rounds on; Landmark hunt and Hill climb off. Heat: hitting pedestrians or traffic adds a star, hitting a cop two; at 3+ stars cops get out and chase on foot, at 4+ they shoot back (cartoon; dodge by rolling and cover). Message budget checked and written in ARCHITECTURE.
  - Accept: 2 tabs: a hit on one shows on the other once; rounds follow their rules; cops shoot at 4 stars; 8 players fighting stay inside the free-plan message budget.
  - Built (2026-11-28): heat stops at 3 stars, so officers get out at 2 and shoot at 3 (DECISIONS). Hits ride on the state message: no extra messages.
- [x] **M.12 Vehicle damage.** Damage from crashes (by speed and weight) and from shots and firecrackers: dents, smoke at half, fire when low, then it stops and can blow up (small blast, knocks people nearby). Vehicle health on the HUD while driving. Traffic and cops take damage too. A shared vehicle's damage is sent to friends; a wrecked shared vehicle comes back at its parked spot after 2 minutes (like R.1).
  - Accept: a car crashed hard several times smokes, then stops; 2 tabs see the same damage on a shared car; it is back after 2 min.
- [ ] **M.13 Phone performance pass (was the R.7 phone check and 7.1).** Low/high quality toggle with a pixel ratio cap on low; drops to low by itself (with a message) when fps stays under 25 for 10 s; everything merged per chunk; low keeps fewer details (borders, props, pedestrians, effects, tracers); chunk culling checked; effects reuse pooled meshes (nothing new per shot or hit). Draw calls and triangles measured at Raj Vihar, on NH44 and in a fight, before and after.
  - Accept: numbers written in PROGRESS.md; no garbage-collection stutter in a fight with the laptop CPU throttled 4x.
  - Built (2026-11-28), not ticked: waits for the Bunny check on the phone; the throttled-CPU stutter check was not done.
  - **Bunny check:** 30+ fps on the phone on low at Raj Vihar, on NH44 and in a 4-player fight; borders look right.
- [ ] **M.14 Guide and friends check.** Guide pages: Controls (new buttons, steering choices, edit layout), Fighting (weapons, health, hospitals, heat, friend rules per mode), Vehicles (damage), plus R.7's pages (dividers, breaking things, footpaths, railway crossings).
  - Accept: every page readable on a 375x812 phone; numbers match the game.
  - Built (2026-11-28), not ticked: pages checked at 375x812; waits for the friends playtest.
  - **Bunny check:** 20 minutes with friends on phones: controls feel good, fights are fun, nothing desyncs.

## Phase S: Shared world (Bunny, 2026-12-02; its own branch)
Goal: everyone in a room sees and plays in the same world: the same traffic, people, cops, throws and blasts. Found in the first friends playtest: only the wanted player saw their cops, and only the thrower saw a water balloon. Design (DECISIONS 2026-12-02): bubbles. Each player's phone runs the life around them (vehicles 300 m, people 150 m); the nearest player runs each car or person; the chased player runs their own cops; it rides on the state message `s` (no extra messages), sent only to friends within about 450 m. ARCHITECTURE gets a "Shared world" section when S.2 starts. Order: S.1 and S.2 first, then S.3 to S.6, S.7 and S.8 last.
- Status: S.1 to S.8 built (2026-12-03) and merged into `main` (PR #1), plus friends' traffic borrowing and carjacking, and scares on every screen. Not ticked: none of S.1 to S.7 is browser-tested with two tabs or phones yet (budget measured, see ARCHITECTURE "Shared world").
- **Bunny check (all of Phase S):** two tabs or phones in one room: same traffic and people, crashes, knocks, chases and throws seen by both; meeting from 1 km apart and closing the host tab; phone fps.
- [ ] **S.1 Room limit 6.** `ROOM_CAP` 6 (was 8), the room-full message and the guide say so.
  - Accept: a seventh tab gets the room-full message; message budget in ARCHITECTURE redone for 6.
- [ ] **S.2 Who runs what.** One pure, tested module decides who runs each vehicle, person and cop: the nearest player; hand-over when someone moves away or leaves; the earlier joiner wins ties; ids that stay the same across hand-overs.
  - Accept: `npm test` covers nearest, ties, someone leaving, the host leaving and two bubbles meeting.
- [ ] **S.3 Shared traffic.** Each phone packs the vehicles it runs into its state message; friends draw them smoothly (interpolated like players). A friend crashing into one reports the crash to the phone running it, which applies it.
  - Accept: 2 tabs side by side see the same cars in the same places; a crash on one tab moves the car on both.
- [ ] **S.4 Shared people.** The same for pedestrians: walking, crossing, running away, knocked over and getting up.
  - Accept: 2 tabs see the same people; one knocked over on one tab falls on both.
- [ ] **S.5 Shared cops.** Stars, cop cars, officers on foot, sirens and roadblocks seen by everyone near the chase; a friend can ram or hit your cops.
  - Accept: a wanted player's chase, roadblock and officers show on the other tab; stars show on the wanted player's name tag.
- [ ] **S.6 Shared throws and blasts.** Each throw is sent as one small record (weapon, start point, speed); friends work out the same arc and see the flight, splash, puddle and firecracker blast.
  - Accept: a balloon thrown on one tab flies and splashes in the same spot on the other; a firecracker blast knocks over the same people on both.
- [ ] **S.7 Merging and hand-over.** When friends meet, two bubbles become one with no vehicles doubling or vanishing; a merged group keeps about one bubble's worth of traffic. When the host or anyone leaves, their part of the world carries on with the next player, no reset.
  - Accept: 2 tabs drive towards each other from 1 km apart with no doubled or popping cars; closing the host tab mid-chase keeps the cops chasing.
- [ ] **S.8 Budget and phone check.** Messages per second and message size measured with 4 and 6 players; phone fps no worse than before Phase S.
  - Accept: numbers in PROGRESS.md and ARCHITECTURE stay inside the free plan (2 million a month, 100 a second); tested with 2 to 4 tabs.
  - **Bunny check:** a room with friends on phones: everyone sees the same cops, traffic and throws.

## Phase P: Playtest fixes (Bunny, 2026-12-02; after Phase S)
- Status: P.1 to P.4 built (2026-12-04) and merged into `main` (PR #4). P.2 and P.4 ticked; P.1 and P.3 wait for the phone and WhatsApp checks.
Goal: fix what the first friends playtest showed, then play again.
- [ ] **P.1 Throwing rework.** Bunny could not tell where or what they were throwing. Crosshair while a throwable is out; the item big in hand and its icon, name and count on the button ("🎈 Water balloon ×5"). Laptop: the mouse aims, a click throws. Phone: the camera aims, a tap throws at the crosshair. A friend, car or person near the crosshair gets a lock-on ring. Hold to see the arc and a landing circle, release to throw. Bigger balloon with a trail, big splash with droplets, a puddle that stays a while, a sound.
  - Accept: on phone and laptop, a first-time player hits a friend 10 m away within three tries; everyone in the room sees the throw (S.6).
  - **Bunny check:** throwing feels clear on phone and laptop.
  - Built (2026-12-04), not ticked: on a laptop 3 of 3 throws hit a friend 10 m away; not tried on a phone or by a first-time player; the room-wide throw (S.6) is not tested with two tabs.
- [x] **P.2 Hospital comeback spot.** At the General Hospital you come back inside the campus, boxed in by buildings (the spot uses the nearest road to the campus centre, an inside lane). Use only public roads (the main gate if OSM has one), check each spot is clear of buildings and walls and joined to the city's roads; in game, move a blocked spot to the nearest open road.
  - Accept: all 84 hospital spots checked by a test or script; at the General Hospital you come back on the road outside.
  - Done (2026-12-04): `tests/hospitals.test.ts` checks all 84; 35 spots moved; GGH now on the primary road outside.
- [ ] **P.3 Landing page.** Our own Kurnool map from above at dusk (from `kurnool.json`, no Google), a slow fly-over of the fort and the Tungabhadra, title in English and Telugu. Buttons: Play, Create room, Join with code, How to play. On Play the camera dives down to your spawn and hands over to the chase camera (hides the loading). Phones get a light flat map first and the 3D one fades in. A link preview (picture and text) for WhatsApp.
  - Accept: first screen within 2 s on a phone; the dive lands on the spawn; the room link shows a preview in WhatsApp.
  - **Bunny check:** looks professional on phone and laptop; the Telugu title spelling (కర్నూల్ కేయాస్); the WhatsApp preview once deployed.
  - Built (2026-12-04), not ticked: the dive lands at the spawn and the layout fits 375x812 in the browser; not checked: first screen within 2 s on a real phone, the WhatsApp preview (needs the live deploy). Pictures come from `npm run landing:build`.
- [x] **P.4 Choosing where to start.** Solo: pick an area or the whole city. Rooms: everyone votes in the lobby, and the room starts in the winning area. A few rough areas for now; the real list comes in Phase V.
  - Accept: solo start in each area works; a 3-tab vote starts everyone in the winning area.
  - Done (2026-12-04): areas are Raj Vihar, Old city & fort, Station, Bus stand, C-Camp, Tungabhadra bridge, or the whole city; each starts on a road clear of walls; a 3-tab room (two votes for Bus stand, the host for C-Camp) all started at the Bus stand.
- [ ] **P.5 Fresh friends playtest.** Bunny and friends play again; the new list goes into PROGRESS.md.
  - **Bunny check:** collect the new list.
- Also done, outside the plan (Bunny's requests):
  - [x] Getting into traffic with E crashed: fixed (2026-12-03, PR #2).
  - [x] Bus flagging: stand still at the roadside and a bus pulls in and waits 10 s (2026-12-03, PR #3). Bunny check: on a phone and with friends.
  - [x] Softer cops: slower to bust, quicker to give up, slower cars, fewer road blocks, at most 2 weaker officers (2026-12-04, in PR #4).
  - [x] Fewer traffic lights: 84 down to 27, only where big roads meet, at least 450 m apart (2026-12-04, in PR #4).

## Phase U: Professional look (Bunny, 2026-12-04; merged into `main` with PR #8, 2026-12-05)
- Status: U.1, U.3 and U.5 ticked; U.2, U.4 and U.6 built and checked in the browser, waiting for Bunny's checks on a real phone.
Goal: the game looks and feels professional on phone and laptop. Bunny's picks: the "auto-rickshaw" palette (black, auto yellow, green, red for danger, cream text), a game-menu style start screen (one screen over the 3D city, no scrolling page), one free font (Baloo 2, OFL, two small files in `public/fonts`).
- [x] **U.1 Palette, font and tokens.** One set of CSS variables (colours, panel, radius, shadows, font) used everywhere instead of hard-coded colours; Baloo 2 for titles, buttons and numbers; one button style family (primary yellow, secondary green, ghost, danger).
  - Accept: no old purple/indigo colours left in the UI; every screen uses the variables.
- [ ] **U.2 Start screen.** Over the 3D city: logo (English + Telugu) and tagline, a panel with your name, a big Play with area chips, Play with friends (Create room, Join with code), How to play; a strip of what you can do (drive anything, run from cops, up to 6 friends, game modes). Phones: the panel sits low for thumbs; laptops: panel on the left, city on the right.
  - Accept: fits 375x812 and 1280x800 without scrolling; works with a room link; keyboard Enter still works.
  - Redo (Bunny 2026-12-05): laptops get a website-style page (top bar, hero with the card and the city, features, game modes, how to play, footer); the hero fits 1024x768 and 1280x800 without scrolling.
  - Built 2026-12-05; accept checked in the browser. Waiting for the Bunny check.
  - **Bunny check:** looks professional on phone and laptop.
- [x] **U.3 HUD.** Top bar: menu button, health (and vehicle health while driving), stars and chaos with the minimap; toasts and the speedo in the new style; laptop key hints short and tidy.
  - Accept: nothing overlaps at 375x812, 812x375 and 1280x800.
- [ ] **U.4 Phone controls rearranged.** Main action biggest at the thumb, the next most used around it, rarely used ones smaller and further out; on-foot and driving sets reassigned so each button is where the thumb expects it; same look as the rest of the UI. Saved custom layouts keep working.
  - Accept: on foot and driving, portrait and landscape, no button overlaps another or the minimap; Edit controls still works.
  - Built 2026-12-05; accept checked in the browser and by the layout test. Waiting for the Bunny check.
  - **Bunny check:** buttons feel right under the thumbs on the phone.
- [x] **U.5 Menu.** A real pause menu: big Resume, then Guide, Settings, Stats, About as tiles, Exit set apart; guide pages easier to read; same style as the start screen.
  - Accept: every page readable at 375x812; Esc and the menu button open and close it.
  - Redo (Bunny 2026-12-05): a centred window on laptops over the dimmed game; click outside closes; keyboard focus stays inside.
- [ ] **U.6 City map and classic HUD (Bunny, 2026-12-05).** A tap on the minimap or M opens a full city map with place names and waypoints; weapon box with ammo, place and vehicle name popups, classic laptop layout (radar bottom left, status top right).
  - Accept: map opens and closes (tap, M, Esc), labels readable and not overlapping, a waypoint shows on the minimap with its distance; weapon box shows the weapon and ammo; arriving at a landmark shows its name.
  - Built 2026-12-05; checked in the browser. **Bunny check:** map and HUD on the phone (pinch), and in a room.

## Phase F: Free roam chaos (Bunny, 2026-12-06; next, before Phase B)
Goal: free roam is the game (the friends playtest ignored the modes and just fought). Make it intense and funny: floppy bodies, money and a shop on our own in-game phone, a live scoreboard, tougher cops to fight together, random events, better vehicles, people who stay off the road. Full design and numbers: `docs/design/free-roam.md`. Claude builds the mechanics (F.x); Codex builds the world and models (FC.x). Each task on its own branch, merged by the coordinator; Bunny phone check with friends after each group.

Claude (mechanics, in this order):
- [x] **F.1 People and traffic.** People stay on the pavement, cross only at junctions with no fast vehicle near, dive away from the road when scared; traffic no longer stops dead for someone at the edge. Traffic moderate by road size, none on the Jagannatha Gattu hill road, fewer empty roads.
  - Accept: 5 minutes of driving on Bellary Road and in the old city: no person steps in front of a fast car; no traffic on the hill road; main roads never empty; test for the crossing rule.
- [x] **F.2 Floppy bodies.** Ragdoll tumble for people and players when hit, run over or blown up; camera shake and a short slow motion on big hits; back up after a few seconds. Network sends only the hit, each screen plays the body.
  - Accept: punch, car hit and firecracker each throw a person in the right direction; a friend sees the same fall; phone stays 30+ fps on low with 5 bodies down.
- [x] **F.3 Money: Kasu / Dabbulu.** Chaos points become money; per session, 200 at join; money and score kept apart; earning and loss tables, 200 cap, never below 0; stealing 50 from a knocked-down friend; last-hit credit within 10 s; the arrest challan and the GGH bill with officer counts; arrest respawn at the nearest police station, death at the nearest hospital; lose the weapon in hand; 5 s spawn protection.
  - Accept: unit tests for the tables, cap and credit rule; 2 tabs: a knock-down moves 50 between them; an arrest shows the challan and puts you at the nearest station.
- [x] **F.4 SeemaFonu.** The in-game phone replaces the pause menu (map, chat, settings, guide, scoreboard, exit), never pauses, one tap on phones, a key on laptops; English with Telugu touches.
  - Accept: every old menu page reachable from the phone at 375x812 and 1280x800; the game keeps running while it is open.
- [x] **F.5 Shop, delivery and garage.** Buy weapons, food and vehicles with money; a delivery rider brings weapons and food (can be robbed); vehicles spawn on a road near you; the garage notification for a vehicle that survived your death.
  - Accept: buy each item type in solo and in a 2-tab room; money changes on both screens; a robbed delivery goes to the robber.
- [x] **F.6 Weapons and food.** New: slipper (free to get back), tomatoes 1 kg (random 5 to 10), coconuts, kandana grease, karam bomb, grenades, rifle, rocket launcher; ragi sangati heal, natukodi pulusu boost (red player, steam).
  - Accept: each weapon works on foot, hits friends and people, is seen in the room; the guide lists them.
- [x] **F.7 Vehicle rebalance.** (Built 2026-12-08, Bunny check open.) New speeds and pick-up from the design; lorry and bus as battering rams that break roadblocks; bicycle, bullock cart and white SUV handling (models from FC.2).
  - Accept: a lorry and a bus are fun to drive (Bunny check); a bus pushes through a 3-star roadblock; tests for the collision rule.
- [x] **F.8 Scoreboard, rampage, results.** Live scoreboard in free roam; rampage banner and map marker after 3 knock-downs; 5 or 10 minute rounds with a results card, then free roam goes on.
  - Accept: 3 tabs: knock-downs and rampage show on all; results at the end; score resets, money stays.
- [x] **F.9 Cops by stars, fight together.** Star ladder from bike cop to all-out chase; line-of-sight escape with a bonus; friends can ram and knock out cops hunting a friend.
  - Accept: each star level shows its cops; escaping pays; a friend's hits damage your cops on both screens.
- [x] **F.10 Events and modes from the phone.** Random events every few minutes (weapon drop, festival night, cows, most wanted, Sona Masuri lorry, faction convoy, race to the station); existing modes started from SeemaFonu, opt-in, never forcing others out of free roam.
  - Accept: each event starts, ends and pays in a 2-tab room; a mode proposed on one phone can be joined from the other; a player who does not join keeps free roam.
  - Built (2026-12-10, branch `bunny/f10-events`, merged into `main` 2026-12-10): six events (no cows yet: needs the cow model, FC.6) and the Aatalu app. Market and drop spot are stand-ins until FC.4. Bunny's phone check open.
  - Cows (2026-12-12, branch `bunny/cows-autos`): seventh event, 'Cows on Bellary Road'. Eight cows (FC.6 model) wander the FC.4 stretch; first to drive it end to end in a vehicle gets 120 Kasulu. Cows are solid for players and traffic.
- [ ] **F.10b Games choice** (Bunny, 2026-12-11, branch `bunny/games-choice`). Only three games: Race, Landmark hunt, Chor–Police (Chaos and Hill climb removed; Fort Run and Station Sprint became one Race). The proposer picks where: race start and finish, the hunt's landmarks in order (or random), a Chor–Police play area. Weapon drop at a random road spot near the players; festival night held until day and night exist.
  - Accept: in a 2-tab room each game can be set up, proposed, joined and played with the picked places; a chor leaving the area is out; the drop lands in a different place each time; festival night never comes up.
  - Built and checked in a 2-tab room 2026-12-11, merged into `main` 2026-12-11; Bunny's phone check open.
- [x] **F.11 Cheats.** Typed codes in SeemaFonu, host on/off (solo always), each paid: big heads, low gravity, full health, tomato rain, cops forget you.
  - Accept: each cheat works and costs its price; with the host switch off, codes are refused in the room.
- [x] **F.12 Camera and gallery.** Photo mode from the phone; pictures saved on the device; share button.
  - Accept: a photo is taken, shown in the gallery after a reload, and shared through the phone's share sheet.
- [ ] **F.13 Driving extras.** (Drift, nitro and damage stages built 2026-12-08; ramps and jumps on FC.4's 8 ramps built 2026-12-11, merged into `main` 2026-12-11. Bunny check open.) Handbrake drift, nitro, ramps and jumps at spots from FC.4, visible car damage before a blast.
  - Accept: drift and nitro on touch and keys; damage shows in stages; Bunny check: driving feels better.

- [ ] **F.14 Ambulance and sports car** (Bunny, 2026-12-14, branch `bunny/vehicles-finish`, merged into `main` 2026-12-14; spec `docs/design/ambulance-sports-car.md`). Two new vehicle types `sports` and `ambulance`. Built: params, models (ambulance roof pods `ambubar`, red and white at 300 ms), traffic (rare spawns, ambulance ignores red lights, traffic gives way to any siren), siren sound (hi-lo), Horn toggles the siren, healing inside, parked and shop sports car, stats, guide and lobby text. Network (`sn` key, friends' sirens, ghost ambulance lights) and the knock-out pick-up (`src/combat/pickup.ts`) are other sessions' steps.
  - Accept: both appear in traffic and can be taken; sports car drifts longer than the car; in an ambulance Horn turns the siren on and off, traffic pulls over, red lights are not a crime, you heal; the sports car is in the shop for 450. Bunny check: the sports car and ambulance feel right (numbers in the design note are starting values).
- [x] F.15 Street fixes from Bunny's playtest: no star without a hit, no walkers on dividers, stuck traffic goes round or shoves instead of driving through, real autos at auto stands (merged: no, branch bunny/street-fixes)

Codex (world, realism and models; hand over these):
- [x] **FC.1 Police stations.** All public Kurnool police stations (I, II, III, IV Town, Taluk, Rural, Traffic, Women) in `map.police` with their roadside spot and heading; remove non-public offices (battalion, SC/ST cell) from the respawn list. Needed by F.3.
- [x] **FC.2 New vehicle models.** Bicycle, bullock cart (with bulls) and white SUV, low-poly from references, same style and budget as today's vehicles; parked ones in fitting places (carts in the old city). Needed by F.7.
- [x] **FC.3 Food stalls.** Roadside tea, tiffin and meals stalls with bilingual parody signs, merged into props. F.6 owns sales.
- [x] **FC.4 Places for play.** Market Yard delivery bay, Bellary Road cow stretch and eight verge ramps exported by the map build. F.10 and F.13 own event and stunt mechanics.
- [x] **FC.5 Traffic roads.** Mark the Jagannatha Gattu hill road and other roads that should have no traffic in the map data; check road classes so main roads are tagged as main. Needed by F.1.
- [ ] **FC.6 Rayalaseema look.** Pedestrians, the standalone cow model, longer parked auto rows and bilingual food and rice hoardings are ready for review. Moving auto mix and cow event done on `bunny/cows-autos` (2026-12-12).
- [ ] **Compound walls and banks.** Extended house walls, added two imagery-reviewed campus segments and added solid barriers to mapped named banks. Remaining campus boundaries and access points need verification.

- [x] **Building review samples.** One old-city lane, one colony lane, and one market frontage, using the existing building and road data. Review wider rollout with Bunny.

## Phase L: Landscape, slim phone, new wording (Bunny, 2026-12-08)
- [x] **L.1 Landscape play on mobiles.** Play and Join go full screen sideways on Android; an upright mobile in the game shows "Phone thippu ra!". Start screen and guide still work upright. Buttons laid out for 740x360, rare ones under More.
- [x] **L.2 Slim SeemaFonu.** A tall, narrow phone with smaller text, the same on mobiles and laptops; you can walk and drive with it out. Settings and the guide turn it sideways.
- [x] **L.3 Wording.** English letters only in the UI: everyday spoken Telugu plus proper English. Telugu script only on the city's signboards.
- [x] **L.4 Other screens.** Start screen, room pieces, game card (starts folded on mobiles), round bar, results and camera fitted to a mobile held sideways.
- [ ] Bunny: check on a real Android phone (auto turn, full screen, fps, button sizes) and on an iPhone when one is around.

## Phase N: Smooth phones, then the villas (Bunny, 2026-12-28)
- [ ] **N.1 Smooth on phones.** Skip map pieces the fog hides, real speed under 30 fps, a reload message when the graphics stop.
  - Merged into `main` 2026-12-29 (Bunny: put it live). Same picture, tests pass.
  - **Bunny check:** on the phone with `?fps` at Raj Vihar: fps, and does driving feel right?
- [ ] **N.2 Villas.** On the empty point where the Handri meets the Tungabhadra (about 240 x 180 m, centre x 4250, z -1360), outside the old city gang circle: gate and guard, wall, inner road, lamps, trees, 6 villas, start at your door, safe zone. Outsides only at first.
  - Merged into `main` 2026-12-29. Name: Seema Villas (Bunny can change it).
  - **Bunny check:** does it look right as the place the game starts, on the phone too?
- [ ] **N.3 Crazier villas.** Six different houses, decorations and infrastructure, everything in the villas solid.
  - Merged into `main` 2026-12-29. House names are Claude's picks; Bunny can change them.
  - **Bunny check:** the looks, and fps on the phone with `?fps` in the villas.
- [ ] **N.4 Missing collisions in the city** (list from a walk-through check on High, 2026-12-29; Bunny decides which):
  - [x] The big ones (Bunny, 2026-12-29): park trees, low sides of flyover ramps, bridges and the aqueduct, checkpost booths, sides and lips of the 8 stunt ramps, canal walls. The stadium stands and the banks behind the canal walls were already solid.
  - Left of the big ones: some rail embankment and track pieces, and a few ramp sides that stay open because another road runs there.
  - Posts and small things: hospital sign posts (84 hospitals), railway station columns and boards (about 75), 8 food stalls, auto-stand sign posts, street-light poles on dividers (about 180).
  - Best left soft: small bushes on dividers (about 1,800).
  - Moving: friends on foot walk through each other; the camera can end up with a wall between it and you.
  - Already solid: buildings, temples, mosques, street trees, electric poles, hoardings, vehicles, cows.
- Proposed after that, not agreed yet: gang areas in the open map (Old City first), then the rest.

## Phase Q: Fights with bots (Bunny, 2026-12-31; live 2027-01-01)
- [x] **Q.1 City events out.** Gang convoy, rice lorry, cows and the race to the railway station are gone; left: weapon drop, most wanted, festival.
- [ ] **Q.2 Brawl.** Up to 10, everyone for themselves, 5 minutes; bots fill the empty places; alone or in a room; place, level, weapons and ammo by whoever starts it.
  - Built, tests pass, played alone for about a minute on a laptop. **Bunny check:** alone, then in a room; is each level right; the end of the game.
- [ ] **Q.3 Team Deathmatch.** 4 against 4, first to 30 or 8 minutes, same choices.
  - Built, tests pass, never played. **Bunny check:** the same.
- [ ] **Q.4 Race vehicle.** Whoever starts a race also picks the vehicle for everyone.
  - Built, tests pass, never played. **Bunny check:** a race of two in autos.
- [ ] **Q.5 Bunny's own cheat.** Built, tests pass, never played.

## Phase T: Villas and public buildings (Bunny, 2027-01-01; live)
- [x] **T.1 Villas.** All six open, each with its own rooms; one villa for each player in a room.
- [x] **T.2 Hospitals.** Ten instead of 84, each with its own building; an auto or a bike waits where you get up.
- [x] **T.3 Government buildings, schools and colleges.** 17 of them, designed by their work.
  - **Bunny check:** drive past them on a phone; is it still smooth near the Government Hospital?
- [ ] **T.4 Normal houses.** A few house types. Not approved yet: Bunny decides after T.1 to T.3.

## Phase B: Bank heist (later; details decided when it is built)
A multiplayer bank robbery mode: rob a bank and escape. Needs shared cops (Phase S). First ideas (DECISIONS will record the choices): a hideout with roles, a fictional bank on a real Kurnool road, a vault to crack, the alarm and cops, loot bags, an escape to a safe house, a score card.

## Phase V: Realism (last priority)
The city feels like the real Kurnool: "this is where I travel, where's my home". Recognisable, not exact, and still fast on phones (Benglooru looks real but lags). Bunny's photos plus web references (only as references unless the licence allows more), the final area list, landmark models, building styles by area. Builds on Phase 4 and tasks K.2 and K.3.

- [x] **V.1 Source-backed streets and places.** Use mapped parks, pedestrian paths, bus stops, road widths and carriageways. Add mapped civic and recreation destinations, Abdullah Khan Estate and II Town Police Station. Check the data build and the Places guide in the game.
- [ ] **V.2 Local accuracy review.** Confirm street furniture where the snapshots have gaps, the other town police station buildings, more landmark façades, and performance on a physical phone.
- [x] Rebuild the main APSRTC bus terminal, including the passenger hall, boarding bays, courtyard and bus loop.
- [x] Rebuild Kurnool City railway station, including the entrance canopy, forecourt, platforms and footbridge.
- [x] Rework lane markings, medians and fixed obstruction placement on the three transport corridors.
- [x] Clear conflicting imported footprints at both transport sites and along street-level road bends. Refine the railway frontage and connect the footbridge to the island platform.
- [ ] Bunny's transport milestone playtest and approval before the next set of city locations.
- [x] Model the GGH gate, KMC library, Raj Vihar shelter, II Town police façade, Collectorate, municipal office, Abdul Wahab Gumbaj, District Court and the two stadiums.
- [ ] Confirm the KMC administrative-block footprint and obtain matching street-level views for the unmodeled GGH blocks, the other Town police stations, the District Science Museum and the outdoor stadium entrance.

## Phase 4: Kurnool feel
- [ ] **4.1 Landmarks.** Fort, Tungabhadra bridge, station, bus stand, GGH + KMC, junction markers at Rajvihar and C-Camp, Abdullah Khan Estate sign. Low-poly models based on 2 or 3 photos per landmark from Bunny, so they look like the real ones.
  - [x] First recognisability pass on the fort, APSRTC stand, Kurnool City station and GGH. The remaining locations and local photo review are open.
  - [x] Photo-based exterior pass on the fort, APSRTC stand, Kurnool City station, GGH, the medical college gate and the District Archaeological Museum. Source credits are in MAP-SPEC.
  - Accept: each landmark visible, in the right place, and recognizable to Bunny.
- [ ] **4.2 Signboards.** English + Telugu boards at the 10 landmarks, using Noto Sans Telugu. Wait for the font to load before drawing.
  - Accept: Telugu renders correctly (no boxes or broken conjuncts) on phone and laptop.
  - Partly there: English + Telugu boards at Jagannatha Gattu, the police stations and hospitals, and Codex's facades on the station and GGH (2026-12-04); place names pop up in both languages (U.6). Not yet a board at each of the 10 landmarks.
  - **Bunny check:** Bunny verifies Telugu spellings.
- **4.3 Airport.** Parked by Bunny on 2026-12-28 and taken out of the game and the map. (Not a task any more; a checked spot for later is in MAP-SPEC.)

## Phase 5: Vehicles and life
- [ ] **5.1 Vehicle types.** Auto and bike/scooter models with params (bike lean, auto body roll). Bus and lorry as simple box shapes with their own params.
  - Accept: each type feels different. All can be entered and driven.
  - **Bunny check:** do the five feel different on phone and laptop?
- [x] **5.2 Traffic.** Road-graph traffic, left lane, mixed types, density by quality setting.
  - Accept: 20 to 40 traffic vehicles moving without piling up for 5 minutes.
- [x] **5.3 Cops and heat.** Port from demo onto the road graph. Cops path along roads with a shortest-path search.
  - Accept: stealing from traffic gives heat, cops chase without getting stuck at dead ends, bust and escape both work.
- [ ] **5.4 HUD and minimap.** Port from demo. Minimap draws real roads and landmarks.
  - Accept: full game playable on phone with thumbs only.
  - Built (2026-11-27), not ticked; the minimap now opens a full city map with place names and waypoints (U.6).
  - **Bunny check:** play on the phone with thumbs only.

## Phase 6: Races (secondary)
- Status (checked 2026-12-05): Codex's races are in `main` (PR #6): Fort Run and Station Sprint as room modes (`src/modes/streetRace.ts`) with an eight-car grid, checkpoints, a finish clock, DNF for racers who do not finish, and each finisher's time saved to `race_results` (`src/net/room.ts`). Tested with two simulated racers only. Open: Bunny picks the routes (6.1), `supabase/schema.sql` run in Supabase with the access checks (6.2), a live race on two devices (6.3).
- [ ] **6.1 Pick race routes.** Propose 2 or 3 preset routes from the built map.
  - Proposed and playable: Fort Run (Raj Vihar to Konda Reddy Fort) and Station Sprint (bus stand to railway station).
  - **Bunny check:** Bunny picks the routes.
- [x] **6.2 Results table.** (2027-01-02) Run `supabase/schema.sql`.
  - Accept: insert and select on `race_results` work with the publishable key. Update and delete are refused.
- [ ] **6.3 Races.** Presets, countdown that starts when the start message arrives, checkpoints, finish, DNF for players who leave, late joiners get race state, results table.
  - Accept: 2-player race on a preset route finishes and saves both times.

## Phase 7: Ship
- **7.1 Performance pass.** Moved into M.13 on 2026-11-28. (Not a task any more.)
- [ ] **7.2 Friends play-test.** Bunny plus 3 or more friends, 20 minutes.
  - **Bunny check:** collect bugs into PROGRESS.md and fix the top ones.
- [ ] **7.3 README + credits.** What it is, how to play, how to run locally, how sync works, OSM credit.
  - Accept: a friend could clone and run it from the README alone.
  - Now (2026-12-05): README.md is 7 lines (name, one line, OSM credit); the rest is still to write.
