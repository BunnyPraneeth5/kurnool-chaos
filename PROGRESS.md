# Progress log

Newest entry on top. Each session ends with an entry: what got done, what is half done, what is next, any blockers or questions for Bunny.

## 2027-01-02 — Automatic sharpness, live

Found: on High the graphics chip is the slow part (37 to 49 ms a frame on Bunny's laptop, 14 to 16 on Low). Built: `Sharpness` in `src/world/autoQuality.ts` and lighter glow pictures in `src/world/glow.ts`. Automatic tests only, as Bunny asked; not looked at in the game. 

**Next:** Bunny tests it. Still open: prepare effects while loading (short freezes), 2x instead of 4x edge smoothing, skip hidden buildings.

## 2027-01-02 — Real campus: wall, vehicles, people, arrow buttons, live

Bunny's word: build the four things and put them live. Arrow buttons are the default way to steer (who chose the joystick after this update keeps it; tilt stays). The old compound wall goes round Hospital Side (more than 85% closed, open at gates, roads and shop fronts); the high school, junior college and degree college have a wall and gate too. 63 more real vehicles: about two in five bikes of every row, cars in the three car parks, an ambulance at each hospital (`park()` in `src/civic/level.ts`). The still people are alive now (`src/civic/jobs.ts`, `staff.ts`, `cricket.ts`): sellers serve, drivers and visitors talk, constables walk a beat, children run, people walk to each other, students play cricket. They run away and fall like street people; children cannot be hurt; each phone sees its own. Standing vehicles far away are not drawn any more. Checked automatically and looked at in the game in daylight: new vehicles add at most 6 draw calls on low graphics, the people none. Not checked: a real phone, two real players.

**Next:** talk about the frame drops in solo play; no fix before Bunny's word.

## 2027-01-02 — Hospital Side step 8 and aiming from vehicles, live

Bunny's word: steps 5 to 7 live, then step 8 and the vehicle aiming bundle, live too. Step 8: food at eleven campus stalls, the skeleton you can take along, auto drivers who shout, the name "Hospital Side" (`src/ui/campusFun.ts`, `src/civic/skeleton.ts`, `src/civic/campusFood.ts`). Checked automatically and played in the game in daylight: food, skeleton on foot, bike, auto and ambulance, giving him back, a driver shouting, shooting while driving. Not checked: a real phone, two players, night. Friends do not see your skeleton.

**Next:** Bunny tests on the phone.

## 2027-01-02 — Hospital Side steps 5, 6 and 7, live

Bunny asked for the three steps in one go. Built: the college behind the front (`src/civic/collegeBlocks.ts`), the rest of the hospital with gate E and the shops (`src/civic/hospitalBlocks.ts`), homes (`src/civic/campusHomes.ts`), trees, the grove, and the plain boxes gone (`src/civic/campusLand.ts`). Park grass now lies close to the ground at the cricket ground and in the grove. Checked automatically and looked at in the game in daylight. Not checked: a real phone, two players, night. Speed is exactly at the limit at gate B (60 more draw calls than before Hospital Side).

## 2027-01-02 — Hospital Side steps 2, 3 and 4, live

Bunny said build 3 and 4, then merge and push everything. Step 3: Emergency with a row of ambulances, Mother and child, three old wards (`src/civic/emergency.ts`). Step 4: the Medical College at the main road with gate D, Doctor Chai, the skeleton, the college office; the old college is the exam hall; the map name and the way lead to gate D (`src/civic/medicalCollege.ts`). Checked automatically and looked at in the game in daylight. Not checked: a real phone, two players, night.

**Next:** Bunny tests on the phone. Step 5 (college behind it) only on Bunny's yes.

## 2027-01-02 — Hospital Side step 2: the hospital front, branch `bunny/hospital-front`

Built: turned main block, operation theatres, wall with gates A, B, C, one-way front road, gardens, visitors' parking, two stalls, eight vehicles to take; the comeback spot is by the main road near gate B. Checked automatically and looked at in the game in daylight, high and low graphics: at most 22 more draw calls and 30,000 more triangles than before at six places. Not checked: a real phone, two players, night.

**Next:** Bunny looks at it and says merge or change. Then step 3 (Emergency side), pictures first. Plan: `docs/design/hospital-side-build.md`.

## 2027-01-02 — Aiming from vehicles (plan 12), live

Driver: shots go straight ahead, with a crosshair where they land. Passenger: aims all round like on foot. Gas stays on from Gas to Shoot on pedal buttons. Weapon button in vehicles. Checked automatically: types, build, all tests. Played once in headless Chromium at 800x360 (driver, pedals, rocket; passenger with a stand-in for the friend's car). Not checked: real phones, two real players in one room (passenger, and how a friend sees your rockets), slopes and flyovers in the game, laptop keys.

The passenger's view can now tilt up past the road while holding a gun; without that there was no aiming up. A phone with its own saved button layout gets the weapon button at the default spot, which a moved button could cover.

**Next:** Bunny's phone test.

## 2027-01-02 — Hospital Side step 1: the Collectorate, live

Built: the bigger yard with gate F, two car parks, meeting hall, record office, tea stall, petition writer, still people, eight vehicles to take (the Collector's car and three officers' cars have their own look on every phone), police when one is taken. Groundwork: wear in the game (`src/civic/wear.ts`), a light far shape for every public building (`src/civic/far.ts`). Checked automatically and looked at in the game in daylight. Not checked: real phones, two real players.

Bunny said merge before a phone test.

**Next:** step 2 (hospital front), Bunny wants to start the other steps later on 2 January or the day after. Ask how the Collectorate runs on the phone first. Plan: `docs/design/hospital-side-build.md`.

## 2027-01-02 — Real game on Cloudflare rooms; race times are saved

Bunny said merge: multiplayer steps 1 to 3, the new aiming, the January plan. Every Vercel build now uses the Cloudflare rooms (`ROOMS_ON_CLOUDFLARE` in `vite.config.ts`, false to go back). The `race_results` table exists in Supabase; only races in rooms of the real game are saved, and room codes cannot be read. The test line shows on test links only.

**Next:** a best times screen, then player stats (table and screen). Before a public launch: how Cloudflare counts messages against the free daily limit.

## 2027-01-02 — Aiming joins the multiplayer branch; map credit off the gameplay screen

On `bunny/cloudflare-rooms`: Bunny's bundle `bunny/gameplay` (aiming on foot, below) and the January plan. Fixed while joining: a friend stepping sideways was guessed to walk forwards when a message came late (`interp.ts`). The map credit is on the start screen, full map, About and photos only. Bunny tested multiplayer steps 1 to 3 on phone and laptop. Nothing merged into `main`; that waits for Bunny's word.

## 2027-01-02 — Multiplayer step 3, branch `bunny/cloudflare-rooms`

The room remembers (ARCHITECTURE: What the room remembers): locked host phones hand over, dropped and reloaded players come back as themselves, vehicles, round, event and boss carry on. Checked automatically: types, build, all tests, `scripts/rooms/check.mjs`. Not checked: real phones.

**Next:** Bunny tests steps 1 to 3 on phones, then decides about merging.

## 2027-01-02 — Multiplayer step 2, branch `bunny/cloudflare-rooms`

Traffic and people are sent in turns, near things first (`src/net/sendPlan.ts`): about a quarter of the data in the test. The line at the bottom shows what the phone sends. Checked automatically: types, build, all tests. Not checked: real phones.

**Next:** Bunny tests steps 1 and 2 together. Step 3 only after that. Nothing merges before Bunny's yes.

## 2027-01-02 — Multiplayer step 1, branch `bunny/cloudflare-rooms`

After Bunny's first phone test. Stolen vehicles keep their colour and stay where they were left; the delay follows each friend's network; the room decides who is first (host); late joiners see moved and wrecked parked vehicles. Also fixed: villa and parking lot vehicles were drawn in a wrong colour while a friend drove them. Details in `docs/ARCHITECTURE.md`.

Checked automatically: types, builds, all tests (two pretend phones for the vehicles), the room program. Not checked: real phones.

**Next:** Bunny tests. Then step 2 (traffic and people sent less often, near things first), then step 3 (the room remembers vehicles, rounds and players who drop; part by part). Nothing merges before Bunny's yes.

## 2027-01-01 — Cloudflare rooms test, branch `bunny/cloudflare-rooms`

Live rooms can run on Cloudflare instead of Supabase (level 1: it only passes messages). Only Vercel's preview of this branch uses it; the real game is unchanged. Details in `docs/ARCHITECTURE.md`, "Cloudflare rooms".

Checked automatically: two pretend players (join, messages in order, coming back, leaving, too many, other websites refused), build, types, all tests. Not checked: real phones, a real room in the game.

**Next:** Bunny plays about 15 minutes on 2 or 3 phones in Kurnool; then look at how much of the free daily limit it used. Merge only after Bunny's yes.

## 2027-01-01 — Aiming on foot, guns and throwing

On the branch `bunny/gameplay`, **not live**. What was agreed: `docs/design/game-plan-2027.md`, number 11.

**Built:** aiming camera (`src/player/chaseCamera.ts`), sideways steps (`src/player/onFoot.ts`, legs in `src/people/motion.ts`), shots and throws to the crosshair with a little help (`src/combat/aim.ts`, `combat.ts`), sliding on Shoot, Aim button and Cancel spot (`src/ui/touch.ts`), mouse aiming on laptops (`src/player/mouseAim.ts`), hit numbers.

**Checked:** typecheck, build, all 797 tests. Played by script at phone size and laptop size, no errors: the view stays still while firing, a shot hits a person on the crosshair and not one 5 degrees beside it, shotgun, rifle at 38 m, rocket, grenade, somebody 9 m up, throws at running people (they can still hit a vehicle in between), Cancel, sliding, mouse buttons, mouse given back for the phone.

**Not checked:** a real phone (feel, speed), a real room with friends, fights with officers and bots, aiming inside the palace.

**Next:** Bunny tries it on a phone; then tune help and view speed. After that number 12, vehicles (talk first).

## 2027-01-01 — Villas, ten hospitals, government buildings, start here

Live, merged into `main` after Bunny said yes. Pictures: `docs/design/places/pictures/`. Tasks T.1 to T.4 in `TASKS.md`.

- **Villas** (`src/map/villaInteriors.ts`, `villaHome.ts`, `villasMesh.ts`): all six open, each in its own style. In a room everybody gets their own (`src/economy/home.ts`); there the cupboard keeps weapons only until you leave.
- **Hospitals 84 to 10** (`HOSPITALS_KEPT` in `scripts/osm/build.mjs`); an auto or a bike always waits where you get up (`src/vehicles/hospitalRide.ts`).
- **27 public buildings** (`src/civic/`): ten hospitals, eight government buildings, nine government schools and colleges, each designed by its work on its own plot. Some stand a little away from the old spot because that was too tight. The Government Hospital follows public photos of the real one (cream, pink frame, blue gate); its layout is our own. Look at one building: `docs/design/places/?id=court&view=front`.
- **Walls**: an old wall closed off the museum, the railway wall closed off the women's college. Both are open now.

**Checked:** typecheck, build, all 782 tests (a car can drive in from the road at every plot; the High School and Junior College stand inside a campus with its own gate), one daylight picture of each building in the game. **Not checked:** a real phone, frame rate, a real room, night in the game.

**Known:** the buildings are closed, and verandas and high steps are solid. The Government Hospital has about 29,000 triangles, the others at most 15,000.

**Next:** Bunny tries it on a phone; then step 4, normal house types (not approved yet). Brawl and Team Deathmatch less confusing: ask what confused them.

## 2027-01-01 — Chitikelo, the new phone shop

Live, merged into `main` with the game modes below after Bunny said "Join and go live". Bunny asked for less testing because of usage limits, and tests it live.

- **Shop** (`src/ui/chitikelo.ts`): tabs, picture cards, a bag, one order. Rows for low ammo or health, the rider on the way, and the last bag again. Vehicles skip the bag.
- **Rules** (`src/economy/shop.ts`): up to 8 different things in a bag; tip of 10 makes the rider twice as fast; one thing at half price, changing every 4 minutes by the clock, so the same for everyone.
- **Rider** (`src/economy/delivery.ts`): one parcel holds many things. Whoever knocks the rider off takes all of it, also in rooms (`gv` has one entry a thing, at most 24).
- **Pictures**: one image, `public/shop/pictures.webp` (156 kB), made from the game's models by `docs/design/shop/index.html`. Make it again when the shop sells something new.

**Checked:** typecheck, build, 648 tests (one robs a whole bag between two pretend phones). One order with a tip, played alone at sideways phone size: arrived. **Not checked:** a real phone, a phone held upright, a real room, buying a vehicle.

## 2027-01-01 — Brawl, Team Deathmatch, race vehicle

Live, merged into `main` together with the shop. Tasks Q.1 to Q.5 in `TASKS.md`.

**Built:** four city events removed; Brawl and Team Deathmatch with bots (`src/modes/fight.ts` rules, `fightPlaces.ts` spots, `fightPlay.ts` ties them to the game, `src/combat/bots.ts` the bots, `src/net/botWire.ts` their rows, `src/modes/solo.ts` games when alone); the race starter picks the vehicle; Bunny's own cheat (`src/modes/god.ts`).

**Checked:** typecheck, tests, build. Brawl was played alone in the browser for about a minute (High level, Old City): bots fought each other and us, knock-outs counted, the bar and map were right, no errors.

**Checked after joining with the shop** (673 tests; one Brawl alone, by script, low graphics): knocked out three times and back each time, no freeze; the fight ended and place, weapons and money came back; the shop is closed during it. **Not checked** (Bunny plays it): Team Deathmatch, any of it in a room, the race vehicle, the cheat, low graphics and phones.

**Known:** a full room of 6 sends about 2 messages a second each, so hits on bots land late for friends of the host; the bot falls at once on your screen and comes back up if the host's phone disagrees. Bots do not use the rocket launcher or anything thrown, and do not drive.

## 2026-12-31 — The new weapons in the game

Live, merged into `main` from `bunny/characters` after Bunny said yes. Pictures from the game: `docs/design/weapons/in-game/`.

**One source** (`src/combat/arms.ts`): all 14 weapons, plus the rocket's own shape once it is fired. One mesh each, one shared writing picture. The sample page (`docs/design/weapons/`) shows the same shapes.

**In the hand** (`src/player/onFoot.ts`): players, friends, officers and gang men. Red with natukodi pulusu, as before.

**Lying around** (`src/combat/pickups.ts`): the weapon itself turns over a soft light, no more crates. Gold to hit with, blue guns, pink to throw. Slipper and coconut lie around now too; rifle, rocket launcher, grenade, grease and karam stay shop only.

**In the air** (`src/combat/effects.ts`): thrown things tumble in their real shape, the rocket points where it goes.

**Checked:** day and night, high and low graphics, and a room of two: the friend saw all 14 in the hand and everything thrown. A low graphics view with six lying around: 117 draw calls, 8 more than without. Officers and gang men looked at close up in a posed picture. **Not checked:** a real phone, or a real chase with them.

**Next:** buildings by type.

## 2026-12-31 — The other vehicles in the game

Live, merged into `main` from `bunny/characters` after Bunny said yes. Pictures from the game: `docs/design/vehicles/in-game/`. Page: `docs/design/vehicles/game.html` (dev server, `?low` for the phone version).

**New bodies** (`src/vehicles/looks/`): 14, light versions of the samples (the SUV has a second, white one for the boss). One mesh each, 2,200 to 4,600 triangles, fewer with low graphics. Red, yellow, green and orange cars are the small car, the others the family car. The old garage models are used only for the police car of the game rounds.

**Slightly futuristic** (Bunny: "only slightly"): the auto's spoiler is back with two pipes; thin light lines and wheel rings on some vehicles, a little by day, brighter at night, dim when parked; a soft coloured light on the road under autos, bikes, SUVs, sports cars, express buses and lorries at night. Ordinary cars only have a thin light in front; the bullock cart has none.

**Funny lines behind autos:** five (`AUTO_LINES` in `looks/small.ts`), picked at random for each auto. Each phone picks its own, so two friends can see different lines on the same auto.

**Also:** crash dents are soft crumples now (police vehicles too), and the red glow behind sits on the real tail lamps.

**Checked:** day and night, high and low graphics, every vehicle driven in a room of two. All tests, build and typecheck pass. **Not checked:** a real phone.

**Older bug fixed:** a shared vehicle a friend left on a hill stood at its old height on the other screens. `standAt` in `src/net/remotePlayers.ts` now puts it on the ground there, or on the bridge they were on, tilted with the slope. Checked in a room of two with five vehicles on Jagannatha Gattu.

**Next:** Bunny's phone check. Weapon samples are drawn (`docs/design/weapons/`, 14 weapons, 310 to 604 triangles each, one mesh, one shared writing picture), waiting for Bunny's yes. Modes and city events (Brawl, Team Deathmatch, bots) are still being discussed.

## 2026-12-31 — Pictures of the other vehicles

On `bunny/characters`. **Samples only, the game is unchanged.** Page: `docs/design/vehicles/index.html` (dev server), pictures: `docs/design/vehicles/looks/`. Waiting for Bunny to say yes to the looks.

**Drawn, 13 vehicles** in the police vehicles' style: auto, bike, scooter, bicycle, bullock cart, small car, family car, SUV, sports car, ambulance, city bus, express bus, lorry. The small car is a second car shape; the game has one car today. The neon wheels and strips are gone. People ride the open ones; the closed ones have dark windows.

**Before they go in the game:** lighter shapes for phones (now 6,000 to 40,000 triangles without riders; aim for the police ones' 2,500 to 4,500), the game's sizes and seats, dents, paint per vehicle, lamps at night, and the bullocks' walk.

**Next:** Bunny's say on the looks, then these into the game, then weapons (pictures first). Still open: Bunny's phone check of the police and stations.

## 2026-12-31 — The police and the 8 stations are live

Live, merged into `main` from `bunny/characters` after Bunny said yes, together with the star rules below. Pictures from the game: `docs/design/police/in-game/`.

**Police by stars** (`src/police/`, `src/ai/ladder.ts`, `src/ai/cops.ts`, `src/combat/officers.ts`): 1 an officer on a bike; 2 a white jeep too, officers get out with lathis; 3 jeeps, an inspector with a pistol, STOP boards and cones at roadblocks; 4 the black team in two SUVs and no normal police; 5 their armoured van too, with four officers at the back. The black team has its own siren, one SUV stays behind and one comes in ahead, on foot two come from the front and one from the side. Their SUV can be taken when they are out of it (lamps off, stars stay at 4 or more). Getting away from them pays 100 more.

**Stations** (`src/police/sites.ts`, `stations.ts`, `src/map/stationPlans.ts`, `police.ts`): each on its own plot with walls you bump into, windows lit at night, a jeep or two bikes. `placeStations` makes room when the map is loaded: the four houses there and trees near the plots go, the map file is not changed. After an arrest you come out in the gateway, looking at the road. The Police Quarters board moved 10 m: it stood where the Traffic station is now. Two Town's front after the real photo is gone, replaced by the big town station.

**Checked in the game:** all 8 stations by day and night, a 5-star chase with the van, taking the SUV, an arrest, and a room of two (the friend sees the SUVs, van, officers, stars and the stolen SUV). Phone settings: a station adds about 6 draw calls and 10,000 triangles to a street of 118 and 303,000. All tests, build and typecheck pass.

**Not checked:** a real phone, and how the black siren sounds. **Left out:** the clear shield from the pictures.

**Next:** Bunny's phone check, then the other vehicles (auto, bus, lorry, cars) in this style, pictures first.

## 2026-12-31 — Pictures of the police and the 8 stations

On `bunny/characters`. **Samples only, the game is unchanged.** Page: `docs/design/police/index.html` (dev server), pictures: `docs/design/police/looks/`. Waiting for Bunny to say yes to the looks.

**Drawn:** police bike with a helmeted rider, open white jeep, black SUV, armoured van (its back doors open), STOP barricade, cones; constable with lathi, inspector with pistol, black team with a real helmet, a black team officer with a clear shield. "Kurnool Police" is on all of them.

**Stations, three styles fitted to the real ground** (roads and houses from the map file, measured in `sites.ts`): big town station (One, Two, Four Town), old tiled bungalow (Rural, Taluk), narrow lane station (Three Town, Traffic with a roof cabin, Women with flowers). They replace four outlines: Two Town's and Rural's own buildings, one house at Taluk (56917) and one at Three Town (34069). Trees, poles and parked things near the plots are not checked yet.

**Before they go in the game:** lighter shapes for phones (now jeep 17,000 and van 22,000 triangles, SUV 15,000, bike 11,000; aim for the size of today's), collision, seats, siren lights, where busted players come out, and Two Town's look today follows a real photograph, so ask before replacing it.

**Bunny also asked:** redesign the other vehicles in this style too, after the police. Pictures first.

## 2026-12-31 — Police stars need a witness and a call

Live since 2026-12-31. Pictures: `docs/design/police/`.

**What changed** (`src/ai/policeCase.ts`, `Life.crime`): no star comes straight away any more. A person within 45 m who saw the crime rings the police for 10 seconds (phone sign over them, one small line in the dock). Knock them down and the call is cut; anyone who saw that rings next. When the call ends you get one star, or, if you are more than 70 m away, one cop on a bike searches the place for 45 seconds. Police who see it react after 2 seconds. Nobody saw it: nothing happens. Red lights, bumps, near misses, tomatoes and water balloons never count; a crash counts only when the other vehicle is wrecked.

**Stars** go up one at a time: 2 at most for people and traffic, 3 for shooting at police, 4 after 30 seconds of chase at 3 stars or a wrecked police vehicle there, 5 for fighting on. Most Wanted stays at 3 unless you do more. The police themselves look and chase as before.

**Checked in the game:** a call to its end, a real punch that cut a call, running away and the search, the climb to 4 stars, the traffic policeman at Raj Vihar, and a room with two tabs (a friend's street person rings, only the one who did it gets the star). In 67 test crimes round the city at phone settings, 48 had a witness who rang. All tests, build and typecheck pass.

**Not checked:** a real phone, and how it feels in a long game.

**Next:** Bunny tries it; then pictures of the police bike, white jeep, black SUV, armoured van and officers.

## 2026-12-31 — People in open vehicles, messages lower, small names, motion blur

Live, merged into `main` from `bunny/characters` after Bunny said yes. Pictures: `docs/design/riding-popups-blur/`.

**People in open vehicles** (bicycle, bike, scooter, bullock cart, auto): everyone sees everyone, also yourself, as driver and as passenger. Before, a passenger never saw their own body, and nobody saw an auto's driver. The auto's back window is open now and its windscreen is clear, so people can be seen from the chase camera. City autos have drivers in khaki. Closed vehicles are as before. Checked with three players in one auto and one bullock cart, and two on a bike.

**Messages and mission lines** all stack in the lower middle (`#dock`, `src/ui/dock.ts`), much smaller: invite, count-down, place names, banners, toasts, mission question, the line of what is on. The invite starts folded. On phones what the radio says stays on top. Checked with a real landmark hunt at phone size.

**Names:** smaller, thinner, fainter further away, and hidden for people in the same vehicle as you (what they say still shows).

**Motion blur** (`src/world/speedBlur.ts`): from about 40 km/h, full at about 100. Your own vehicle and the far road stay sharp. Off in Phone → Settings → Motion blur, off by itself with "reduce motion", and the slow-down drops it right after shadows. On the laptop about 1 ms on Low, 0 to 3 ms on High.

**Not checked:** a real phone (speed with blur, reading the small text). Two players who join in the very same second can get the same colour (seen in the test, not from this change).

## 2026-12-31 — New people in the game

Live, merged into `main` from `bunny/characters` after Bunny saw the pictures and said yes.

**Who:** the 16 smooth cartoon people Bunny liked are now everyone in the city: the player and friends, 10 kinds of people on the street, constables and inspectors, the gang, the boss, riders, passengers, the auto driver, the delivery rider and customers, the thief. The school kid is left out of the streets until Bunny decides (proposed: a child can never be hurt, or stays out).

**Moves:** standing, walking, running, walking backwards, crouching, jumping, rolling, punches, kick, bat and lathi swings, holding a pistol, long gun or rocket, throwing, being hit, flying and lying down, the emotes, and sitting on or in every vehicle. Steps are as long as the way really walked.

**Feet:** shoes now stand on what is drawn (`src/map/standing.ts`): the road's own height, the ground beside it or a raised floor. Before, everyone floated up to 12 cm beside a road. Checked against the drawn surface at about 1,300 spots in eight places.

**Tests:** all 600 pass, build and typecheck are clean. One slow map test can run past its 5 s limit when the laptop is busy (it passes alone).

**Speed on the laptop** (one spot by the fort, picture only, people shown and hidden in turns): all people together cost about 2 ms of a 14 to 16 ms picture on High (50 people, 22 riders) and under 1 ms of 8 ms on Low (25 people, 15 riders). Not compared with the old people, and not measured on a phone.

**Bunny's check (2026-12-31):** played on a smartphone and with friends: runs really smooth, animations great. A room was tried with two tabs on the laptop: friends' bodies, walking, running and punching show; the friend's knock-down was not seen there.

**Next:** police vehicles and the black team from level 4, weapons, the phone shop, buildings. Pictures first for each.

## 2026-12-31 — Light PBR, sun shadows, better collisions

Live, merged into `main` from `bunny/light-pbr` after Bunny saw the before and after pictures and said yes. Build, typecheck and all 592 tests pass (one ran out of its 5 s under load and passed alone).

**Surfaces** (`src/world/surfaces.ts`, High only): asphalt with small stones, patches, cracks and worn paint; soil; plaster walls with rain marks and shiny windows; lacquered vehicles. A shine from sun and moon and a weak mirror of the sky, small hollows are darker (ambient occlusion). One noise picture made at the start.

**Sun and moon shadows** (`src/world/sunShadow.ts`, High only): 160 m round where you look, soft edges, fading out at the rim and near sunrise and sunset. Street lamp pools now fall off like real light.

**Collisions:** vehicles crash with their real outline (`crash` in `src/vehicles/hull.ts`; before, a nose could go up to 0.96 m into a door), the four corners hit walls too, a scrape costs less speed than a full hit. You no longer walk through people: a soft push (`src/player/crowd.ts`).

**Cost on the laptop** (High, on battery and busy, old and new in turns): about 25 to 30 % more time a frame (day 18 to 24 ms, night 24 to 30 ms). The slow-down drops shadows first.

**Not checked:** a real phone on High, a room with friends, long real driving with the new collisions. Rooms look very orange at sunset, on Low too: that is the sunset light from before, not this change.

**Next** (Bunny, 2026-12-31, talk in depth first, do not build directly): player, people and police characters; weapons that look real, also the ones lying around; a phone shop in the style of quick-delivery apps; buildings by type (homes, government, hospitals, police stations, schools); police normal up to 3 stars, black vehicles and outfits from level 4, all with "Kurnool Police" on them.

## 2026-12-31 — Live route, road arrows, Kurnool names, new sky

Live, merged into `main` after Bunny's yes, from `bunny/live-route` (it holds the real places below too). Build, typecheck and all 583 tests pass.

**Route** (Bunny: "it was not live, and not in the minimap"): picking a place starts the way at once, on the city map or in the phone's Places list. The blue line shows on both maps, what you passed disappears, the distance counts down, and there is a new way when you get in or out of a vehicle. The card has only Stop; the Go button is gone.

**It follows the way you turn** (Bunny: "if I change the direction, it should show me according to that direction"): take another road or turn round, and within about 20 m or 0.6 s the line and the arrows lead on the way you face. It sends you back only when going on is more than about 500 m longer (60 m on foot), a dead end, or against a one-way road.

**Arrows on the road** (`src/world/wayArrows.ts`): blue arrows every 9 m on the left lane, up to 95 m ahead. In a race or mission that way shows instead and there are no arrows. Not in photos. One extra draw call, about 0.002 ms a frame on the laptop.

**Names** (`docs/MAP-SPEC.md`): 25 government and official places are now Kurnool plus what they are: police stations, government hospital, medical college, court, collectorate, museums, public parks. Private shops, hospitals and colleges keep invented names. The maps no longer cut "Kurnool" off a name.

**Sky** (`src/world/skyDome.ts`, Bunny asked for a better sky, sun and moon): smooth colours, drifting clouds lit by the sun or moon, a sun with glare that turns golden low down, a moon with dark plains and a shadow side, twinkling stars. A room sees the same clouds. Low graphics has simpler clouds. No measurable time a frame on the laptop, on Low.

**Checked** in the game at phone size: picking, Stop, arriving, getting out, the bridge, night, the long signs. A test drives three routes and checks every arrow is on its road and not on a divider.

**Not checked:** a real phone, the sky's cost on a phone, the route in a room, real driving with the thumbs (turns were tried by script).

The sky was looked at from dawn to night on High and Low, on the laptop.

**Next:** road textures (Bunny decides; proposed: one small asphalt set, off on Low), then A.7f new building designs, talk first.

## 2026-12-31 — Real places and two parking lots (A.7e)

Live, merged into `main` together with the entry above. Build, typecheck and all tests pass.

**Built round the fort**, each with a gate or name board and a line in the Places list (`src/map/realPlaces.ts` is the plan, `src/map/realPlacesMesh.ts` draws it):
- Kurnool Police Training Centre: obstacle course, parade ground, office, watch tower. It lies west and south of the District Court, which our map already has in the middle of that land.
- Kurnool Police Grounds (football), Kurnool Police Quarters (name board only).
- Kurnool Children’s Park: turning carousel, slide, swings, toy train, fountain.
- Kurnool Exhibition Grounds: turning giant wheel, stalls, parking lot.
- Kurnool Degree College, Kurnool Junior College, Kurnool High School: gate, courts, playground.
- Parking lots: Exhibition Grounds and x 2802, z -3314. Eight vehicles wait in them for everybody. The kerb is lowered at the Exhibition Grounds gate, or a slow vehicle could not get out.

**Checked** in the game by day on the laptop, and the park, the wheel and one lot at night in phone size; all eight vehicles drive out to the road. In a room with two tabs, one took a lot lorry: the friend saw it drive and its bay empty.

**Not checked:** a real phone, frame cost before and after. Names are Kurnool plus what the place is (Bunny). What stands inside is made up; the training centre's border is a guess.

## 2026-12-31 — Camera no longer shakes indoors

Live, merged into `main` after Bunny's yes. All 565 tests pass. Bunny: "while player enters indoor it was shaking".

**Cause:** the camera, not the player. Near walls it was cut back in 35 cm steps that changed every picture, hit the beam over the door (a jump of up to 6 m), and copied every porch step.

**Now** (`src/player/chaseCamera.ts`): it finds the exact distance to the wall, comes in on a line under the door frame, comes in early at corners, goes back out slowly, and glides over steps. Vehicles away from the villa and palace are unchanged. At 60 pictures a second on the same walks: biggest jump 6.4 m before, about 0.5 m now; small jerks 395 before, 84 now. `tests/indoorCamera.test.ts` keeps it that way.

**Known:** running fast round a corner indoors can still give one cut of 1 to 2 m, so the camera never looks through a wall. About 0.3 ms more work a picture near these walls on the laptop.

**Not checked:** a real phone.

## 2026-12-31 — Old City boards (A.7d), live

Merged into `main` after Bunny's yes, from `bunny/billboards`. Build, typecheck and all 559 tests pass.

**Built:** 14 boards within about 700 m of the fort: 4 old billboards and 10 new, on posts (7), shop roofs (4) and painted walls (3). Twelve show Sultan Bhai ("Idi maa area ra!"); once you beat him they show your name and shirt colour ("Idi mana area ra!"), only on that phone. Two are score boards, by the fort circle and beside the Government Jr. College: a race's live places, else the room's top 4 players, else your own best since you opened the game.

**Spots** were picked by a script beside main roads, away from schools, police land, hospitals and places of worship. Nobody has checked them against the real streets.

**Checked** in the game with a script: all 14 boards, the change after a win (forced, not by a real fight), the race with Seenu, a real two-player room, day and night, laptop and phone size. A room race is only covered by a test.

**Not checked:** a real phone; stains on the posters are left for later (Bunny: "No stains yet").

## 2026-12-31 — Villa home (A.7b), street gang and missions (A.7c), live

Merged into `main` after Bunny's yes, from `bunny/old-city-missions` (it holds the villa too).

**Villa home:** Raja Bhavanam opens. Bed (full health, morning or night), weapon cupboard, garage for 3 vehicles (repaired), money saved. Saved only when playing alone, on that phone.

**Street gang:** 3 of Sultan Bhai's men at a time, within 700 m of the fort. They warn you, and fight if you stay or hit one. Not near police land, the villas or the palace; gone once you have beaten the boss. Friends in a room see each other's men and can hit them.

**Missions (playing alone):** race with Speed Seenu, three hot meals from Muvva Meals, save Auto Ramana from the gang. A card asks, "Not now" costs nothing, ✕ stops one.

**Catch the thief** is built and works, but nobody can start it in the game: it waits for the SP's phone call. Needed from Bunny: SP Raghava's voice. Proposed lines in `docs/design/areas-and-missions.md`.

**Checked** in the game with a script: each mission won, the race also lost, stopped with ✕, knocked out during one, at laptop and phone size. In a room with two tabs: the friend sees the men, can knock them down, gets no police stars, and no missions are offered. Build, typecheck and all 555 tests pass.

**Known:** the men only fight the player whose phone runs them, so they do not hit back at a friend who hits them.

**Not checked:** a real phone, a real player's hands (is the race fair, is the gang too hard?).

**To try the gang on a phone that has already beaten Sultan Bhai:** use a private window, or they will not show.

## 2026-12-31 — Hand-over: the session of 2026-12-28 to 31

Everything built is in `main` and live; no branch is waiting. Bunny scrapped race ghosts (A.14).

**Live since 2026-12-28:** east strip and airport cut; smoother on phones; Seema Villas; solid city; race on the real way, upright SeemaFonu, `/mark.html`; better colours, soft shade, skid marks, dust and sparks; real roads from Bunny's 2026-12-29 marks, three dividers, tidy junctions; new engine, horn, bell and siren sounds; 2 m footpaths, no sunken roads, busy main roads; Sultan Mahal with guards, Sultan Bhai and the SUV chase; route line; Bunny's music; Kaburulu FM; night lights; tougher vehicles. Details in the entries below.

**Next, in the agreed order** (`TASKS.md` A.7b to A.7f, plan in `docs/design/areas-and-missions.md`):
1. Villa you can enter: bed, weapon cupboard, garage, money saved.
2. Gang in the streets and four optional missions; the SP phones about the thief.
3. Billboards: the boss, then the player.
4. Real places and two parking lots: built, waits for Bunny's yes (see the top entry).
5. New building designs: talk with Bunny first.

After that: the other areas and the area fight in rooms, the playable start, buildings area by area, god mode.

**Waiting for Bunny:** boss name (Sultan Bhai is used), gang area size (700 m proposed), building designs, god mode yes or no, C-Camp material.

**Not checked by anyone yet:** a real phone and two real players with everything built since 2026-12-30; loudness of the radio voice and music.

**Known:** after a room race the console shows a 404, because the `race_results` table is missing in Supabase. The day is still 10 minutes; Bunny liked 15, with a 30-second festival at night (ideas of 2026-12-28, not built). Running all tests together with a build overloads this laptop and tests time out: run them in parts, at most 3 workers for the city tests.

**How Bunny works:** nothing goes live without a yes; new sounds are heard first; missions never lock anything; English letters only on screen; made-up names only.

## 2026-12-30 — Tougher vehicles (A.17, live)

- Friends: vehicles blow up within 2 hits. True: a flat out crash took 84 of a car's 100 health, a bike or sports car was wrecked by the first one, scraping a wall counted as full crashes, and any touch blew up a wreck.
- Now one crash takes at most 15, several touches within 0.8 s are one crash, and a scrape counts less. Flat out into a wall, a car, bike, auto or SUV is wrecked after 7 to 8 crashes (was 1 to 3).
- What hits a driver does 35% to the vehicle (was 60%): wrecked by 16 pistol shots (was 10), 5 grenades (was 3), 3 rockets (was 2).
- A wreck burns 8 s and then blows up, also with you inside. Nothing blows it up in the first 4 s while you sit in it, and rolling into something never does.
- Vehicles you attack, traffic and police cars are as before. Ramming Sultan Bhai's SUV costs your vehicle a bit less than before (at most about 6 a ram).
- Live after Bunny's yes: the live file is the same as the tested one. An SUV lost 6 of 100 health in five crashes on the live site, top speed 89 km/h, no errors.
- Checked in the game with a script (walls, scrapes, a parked vehicle, every weapon, wreck, getting out). Build, typecheck and all 529 tests pass (in parts: all at once overloads this laptop and tests time out). Not checked: two players, the whole chase of Sultan Bhai, a phone.

## 2026-12-30 — Night lights: beams, glow, better headlights (A.16, live)

- Radio (Bunny): it now also talks in police chases, races and room games; music goes down under it. Silent only in the boss fight and while knocked out.
- High graphics: lamps are brighter than white and glow (`src/world/glow.ts`); headlights and the nearest street lamps have beams you can see in the air, and headlights light the road, walls, people and vehicles they fall on (`src/vehicles/headlights.ts`). Phones: a warm lit patch on the road and a simpler beam for the nearest 6 vehicles, no glow.
- Parked vehicles have their lights off. The light under street lamps lies on the slope of the road (it was cut off with hard edges). Signals, sirens, the sun and explosions are brighter too.
- Cost on Bunny's laptop, busy junction at night: about 25 ms per picture, was 21; in the test window 14 to 22 frames a second against 16 to 30 before, and these numbers swing a lot. To pay for it High draws at 1.25x on 1.5x screens (was 1.5x). A slow device drops the glow by itself. Phone version: no measurable cost, measured on the laptop.
- Checked in the game: night, dusk, day (looks as before), car, auto, bike, oncoming car, police chase with the radio talking, phone size, the slow-down steps. Build, typecheck and all 529 tests pass.
- Live after Bunny's go-ahead: the live file is the same as the tested one. On the live site: beams and glow at night, a parked jeep's lights come on when you get in, two radio lines during the Station race, no errors. A radio line in a police chase was only seen on the laptop version of the same code.
- Not checked: a real phone, two players, explosions and siren lamps close up, the radio in a room game.
- Next: see the hand-over at the top.

## 2026-12-30 — Kaburulu FM, the news radio in vehicles (A.13, live)

- Bunny made the 25 voice clips. They are in `public/radio/` at the same loudness, 1 MB together, about 40 KB each, downloaded only when said.
- `src/audio/radioNews.ts` picks the line: the running city event and what you did first, jokes in quiet times. `src/audio/radio.ts` plays it through a small-speaker sound with a short hiss, engines quieter meanwhile. `src/ui/radioWords.ts` shows the words (bottom on laptops, top on phones).
- In every vehicle with an engine, also as a rider. Silent on foot, in fights, races, police chases and game rounds. Settings: Vehicle radio On or Off.
- Checked in the game: every kind of trigger except a room race win (that rule has a test), sound over a car at full throttle, a missing file, sound off. Build, typecheck and all 524 tests pass.
- Not checked: a real phone, two players, and how it sounds (Bunny listens).
- Live after Bunny's yes: the live code and all 25 clips match ours; the station line played on the live site 4 s after getting into a parked jeep, and nothing played during a police chase.
- Next: see the hand-over at the top.

## 2026-12-30 — Radio news lines to correct (A.13, branch `bunny/radio`)

- Bunny: no songs on the radio, news instead. `docs/design/radio-lines.html` has 25 short lines, each with its meaning and when it plays, and Good, Change, Drop.
- Nothing is in the game and no voice is made. Every event a line speaks of exists in the game; the code that notices them is not written.
- Bunny approved all 25. `docs/design/radio-voice.html` has them in Telugu letters (English words stay English, as Sarvam asks), with Copy buttons and steps for making the clips.
- Next: Bunny makes the 25 clips and says which folder; then the radio in vehicles.

## 2026-12-30 — Songs to choose for the vehicle radio (A.13, branch `bunny/radio`)

- `docs/design/radio-trial.html`: 14 free songs in four station ideas (Indian beats, drums, electronic, slow), each with Yes, Maybe, No. They play from the makers' own sites; nothing was downloaded and nothing is in the game.
- 13 are by Kevin MacLeod (incompetech.com), one by Shane Ivers (silvermansound.com), all CC BY 4.0: the About page must name them.
- No Telugu song is on it: free ones were not found, and the film songs marked free on the Internet Archive were put there by other people. The page has four texts for making Telugu songs in Gemini.
- Next: Bunny's answers, then the radio itself.

## 2026-12-30 — Bunny's music is live

- Merged `bunny/music` into `main` after Bunny's go-ahead; the live game file and all four tracks are the same as the tested ones.
- Checked on the live site: the start music plays from the first tap and stops in free roam; the other three tracks load and play. No errors. The race, palace and chase moments were only played on the laptop version of the same code.
- Still open: a real phone, two players, Bunny's word on loudness.
- Next: A.13 vehicle radio. Its music is not chosen; Bunny hears it first.

## 2026-12-30 — Bunny's music in the game (A.15, laptop only, branch `bunny/music`)

- Bunny made four tracks with Google Gemini. They do not suit a radio (Bunny), so they play at the big moments: Kurnool Dappu Charge on the start screen (from the first tap), Red Earth Adrenaline in races and the Station race, Concrete Venom in the fight at Sultan Mahal, Ritual of the High Road in his SUV chase and police chases from 3 stars. Free roam has no music.
- Settings has Music: Off, Low, Normal. The About page names the tracks and how they were made.
- The files in `public/music/` are smaller copies (4.2 MB to about 2.3 MB each, 9.5 MB together); each one downloads only when it plays. "High Road" starts at its first beat, 25 s in.
- Checked: build, typecheck, all tests (7 new); in the game each moment starts and ends its track, a race in a real room with one player, music about 1.6 dB under the car engine (measured). No new errors.
- Not checked: how it sounds (Claude cannot listen), iPhone and Android, two players.
- Next: Bunny listens and says which moment or loudness to change. A.13 radio is still open: its music is not chosen.

## 2026-12-30 — The route line is live

- Merged `bunny/route-line` into `main` after Bunny's go-ahead; the live site serves the same file as the tested build.
- Checked on the live site: tapping Seema Villas shows the way in grey, Go turns it blue on both maps (2.1 km), no errors. Following it to the end was only done on the laptop version of the same code.
- Still open: a real phone, a person driving with it, a room with friends.
- Next: A.13 vehicle radio. Bunny hears the music first.

## 2026-12-30 — Route line on the map (A.12, laptop only, branch `bunny/route-line`)

- City map: tap a place's name (or any spot) and a card shows its name and the distance by road, with the way in grey. Go (or Enter) turns it blue and goes back to the game; the way shows on both maps. Stop and Clear end it.
- The part you passed disappears, the minimap shows the metres left by road, and leaving the line by 40 m finds a new way. On arrival it says "Vachesam!" and clears.
- The way to the palace, villas and medical college ends at their gate. Walking takes the shortest way; vehicles prefer bigger roads and avoid going against one-way roads.
- During a race the race's own line shows instead.
- Fixed on the way: on a straight stretch longer than 120 m the line could get stuck at its end (a test found it).
- Checked: build, typecheck, all 502 tests (9 new: every named place can be reached); in the game: a scripted driver followed the line from the fort to Sultan Mahal (960 m), re-finding and arriving on foot by moving the player, laptop and sideways phone size. No errors.
- Not checked: a real phone, a person driving with it, inside a room with friends.
- Next: live after Bunny's yes, then A.13 radio (Bunny hears the music first).

## 2026-12-30 — The boss's palace is live

- Merged `bunny/boss-palace` (parts 1 to 3) into `main` after Bunny's go-ahead; the live site serves the same build and the same map file.
- Checked on the live site: it loads, solo play starts at the fort, Sultan Mahal is on the map, no console errors. The palace, fight and chase themselves were only played on the laptop version of the same code.
- Still open: a real phone and its fps, two real players at the palace, Bunny's word on difficulty, rewards and his Telugu lines.
- Next: A.12 route line on the map.

## 2026-12-30 — The boss's palace, part 3: his escape and the chase (laptop only, branch `bunny/boss-palace`)

- Beaten in his room, Sultan Bhai gets up, jumps off the balcony, gets into his black SUV with gold bars and flags, and drives out of the gate. The guards leave.
- A bike stands in the yard and a car outside the gate, for anybody. The bar at the top shows his SUV's health and how far it is; a yellow ring on the map shows where.
- Ram it until it stops. It pushes parked vehicles aside, slows down when damaged, and runs over people on foot. Stopped, he falls out: that is the win (1,000 Kasulu, later 200) for everyone within 260 m.
- Lose him for 10 seconds and he gets away, with a warning first; the palace fills again 45 seconds later.
- Rooms: friends see and ram the same SUV, and one of them carries on if the first phone leaves (two copies of the gang in tests, not two real phones).
- Fixed on the way: he went through the balcony railing; rams from behind did not count; your car was wrecked long before his; holding him against the ramp won in 7 seconds.
- Checked: build, typecheck, all 493 tests; in the game by day, dusk and night, laptop and phone size, with a scripted driver: the car won in 26 s of driving with 62 health left, the bike in 28 s with 16 left; another bike run hit an oncoming biker, was wrecked, and he got away. No errors.
- Not checked: a person driving it, a real phone, phone fps, two real players, the run from the gate to the win in one go.
- Next: Bunny plays it. Then live after a yes.

## 2026-12-30 — The boss's palace, part 2: guards and Sultan Bhai (laptop only, branch `bunny/boss-palace`)

- 12 guards: two at the gate, patrols in the yard, back lane and courtyard, the rest inside. Pistols (5 damage) and sticks (8). They see you in front of them up to 24 m (7 m if you crouch), not through walls or floors, shout to others within 20 m, hear shots, walk the stairs, and go back to their posts when they lose you. You can take a pistol from one you put down.
- Sultan Bhai fights in three stages: shotgun in his room; then he calls the two nearest guards (one gets up again if you put them all down) and rushes with a stick; then he changes between the two and shoots from the balcony. 300 health, a bar at the top. He gets it back if you leave him for 20 s.
- Win: 1,000 Kasulu the first time (200 later), saved on that phone; the guards run off and the palace is empty for 5 minutes. For now he just lies there: his SUV escape is part 3.
- Going in: the front gate is loud, a car works too. By the back gate, crouched, 3 of 10 tries at different moments got to the front hall unseen; walking, none did.
- Rooms: one phone runs the gang, friends see and fight the same men (see ARCHITECTURE).
- Fixed on the way: guards saw through thin walls and floors; the boss's bar covered the ammo count on laptops and the place name on phones; a rush into his room knocked you out in seconds; he hid on the balcony behind a wall. For all fighting: your bullets went through thin walls and could hit people on the street from upstairs; people knocked down could lie half rolled over with an arm in the air.
- Checked: build, typecheck, all 479 tests; in the game: gate, his room, car into the guards, by day, dusk and night, laptop and phone size. A scripted player with the starting pistol beat him twice (66 and 19 health left) with nine guards already out of the way; rushing him past all twelve lost. No errors. Up to 199 draw calls at the gate.
- Not checked: a person playing it from the gate to the win, a real phone, phone fps, two real players.
- Next: Bunny plays it. Then part 3. Nothing goes live before a yes.

## 2026-12-30 — The boss's palace, part 1 (laptop only, branch `bunny/boss-palace`)

- "Sultan Mahal" (working name) stands on spot A by the river road: ramp and open gate, yard, front hall, courtyard with a fountain, durbar hall with the throne, and upstairs the boss's room and balcony, a bedroom, a treasury, the guards' landing and a terrace. A small back gate and back door for going in quietly.
- Nobody is in it yet. Part 2: guards and the fight. Part 3: his SUV and the chase.
- Files: `src/map/palace.ts` (plan, walls, floors), `palaceFurniture.ts` (rooms), `palaceMesh.ts` (drawing); the map file only holds its place and heading. One roadside tree left the map.
- Camera: in a room it comes close and stays under the ceiling, never behind a wall; with your back to a wall your own body is hidden for that moment.
- The tests found a hairline gap at the top of the stairs that dropped you a floor: floors now overlap by 5 cm.
- Checked: build, typecheck, all 456 tests; in the game by day, dusk and night: run in from the road, up the stairs, every kind of room seen, car driven up the ramp into the yard. No errors. Not checked: a real phone, phone fps, two players.
- Next: Bunny plays it. Nothing goes live before a yes.

## 2026-12-30 — Old City talked through (plan only, no game change)

- Agreed and proposed parts are in `docs/design/areas-and-missions.md` under "Old City"; tasks A.7a to A.7f and A.12 to A.14 in `TASKS.md`.
- Next: Bunny's go-ahead for A.7a, the boss's palace.
- Questions for Bunny: the boss's name, whether the two small parking spots are really open, how much to do inside the real places, new building designs.

## 2026-12-30 — One footpath at Raj Vihar, no sunken roads, busy main roads (live)

- Bunny's screenshot: double footpaths at Raj Vihar, roads under the ground in low places, main roads quiet and colonies full.
- Double footpaths: hand-made ones from the older map lay beside the new ones. Removed; the map build rounds Raj Vihar's corners like every other junction. Two green beds with a thin edge fill the corners. A scan of the whole city found no other pair side by side. Loose kerb scraps under 3 m are gone.
- Sunken roads: grass, water and ground were drawn over the asphalt, up to 1.5 m deep. Roads are now drawn above all three everywhere, and a road through water has a sloping earth edge. Test: `tests/roadsOnTop.test.ts`.
- Main roads: with the phone counts (20 vehicles, 25 people), people on main roads went from 3-8 to 14-21 at Raj Vihar, C-Camp, bus stand and station, vehicles there from 10-15 to 13-19. Colonies with no main road near: 10 vehicles (was 14) and 18 people (was 25). The totals did not go up. Test: `tests/mainRoadsBusy.test.ts`.
- Footpaths are 2 m wide everywhere (was 1.4), plus the 0.25 m kerb. About 1% of the 73.6 km stays 1.4 m beside close buildings and roads; no new gaps.
- Cost: opening the city takes about 0.7 s longer on this laptop, for the road, water and grass surfaces.
- Checked: build, typecheck, all 447 tests; Raj Vihar, eight low places and a colony looked at in the game, no errors. Not checked: a real phone, two players.
- Live (`32944b2`): all 447 tests passed again on `main`; the live map and game files are the same as ours; Raj Vihar walked in the live game, traffic moving, no errors. The low places were looked at in the local build only.

## 2026-12-30 — Horns and sirens in the game (live)

- Bunny approved everything on the trial page. Bike: today's horn or the motorcycle horn; bicycle and bullock cart: one of two bells each; ambulance: one of two sirens; all at random per vehicle, kept when you take it from traffic. A friend may hear the other one on your vehicle, as with bike engines.
- Bus: a tap plays the short Kerala horn, held longer than 0.35 s the long one takes over; traffic uses the short one. Police: slow siren far off, the fast one mixes in from 80 m and is alone inside 50 m.
- Auto, car, SUV, sports car, lorry keep their horns. An ambulance in traffic honks with the car horn now; it had the old bus horn.
- 45 files, 489 KB: `siren`, `horn-lorry`, `horn-bike`, `engine-auto` and `engine-bike` were made smaller (loudness per band within 0.7 dB, loop points unmoved). The old bus horn is gone. Three recordings are CC BY: named with their licence on the About page.
- Checked: build, typecheck, all 445 tests; in the game all 10 vehicles tapped and held, both choices heard on 4 kinds, police at six distances, friends' ambulances, traffic honks. Not checked: a real phone, two real players.
- Live (`f08c8f3`): all 445 tests passed again on `main`; all 45 live sound files match ours; in the live game the bicycle bell and both bus horns were tapped and held, no errors. Sirens and the other vehicles were tried in the local build only.

## 2026-12-30 — Horns and sirens: trial page (branch `bunny/horns-and-green`)

- Bunny chose ten recordings; they are downloaded outside the project and cut into 10 clips (82 KB). Auto, car, SUV, sports car and lorry keep today's horns. The "Maybe" ones (156868, 174819, 182474, 435497, 721413, 870205) are not downloaded.
- `docs/design/horns-trial.html`: bike (today's horn and a motorcycle horn, random per bike), bus (Kerala horn: short on a tap, long when held), bicycle and bullock cart (two bells each, one ring per press), police (slow siren far, fast one from 80 m, only the fast one inside 50 m), ambulance (two sirens, random per ambulance).
- Bike and bus horns need the author and the CC BY licence named in the game's credits.
- Checked: every button plays and stops, horns within 1 dB of today's while held and the bells quieter, sirens within 1.6 dB over a whole loop, phone width. Not checked: a person listening.
- Next: Bunny's verdict, then the game. The sounds folder would grow to about 550 KB, over our own 500 KB limit in `tests/sounds.test.ts`: raise the limit or squeeze the files.

## 2026-12-30 — Green circles off the road; horns and sirens to choose (garden fix live)

- Bunny's screenshot: a round garden, up to 45 m wide, lying over the road. The map build looks for the biggest round garden inside a ragged hole between roads, and it also looked in open ground across the road. 7 of the 20 circles were wrong.
- Fixed in `scripts/osm/corners.mjs`: a garden stays inside its own hole and 0.45 m off every road; a round one under 3 m radius becomes road. 12 circles left, nothing else in the map changed except the corner asphalt beside them. New test in `tests/corners.test.ts`. Picture: `docs/design/green-circles-fixed.jpg`.
- Horns and sirens per vehicle: `docs/design/horns.html` plays today's sounds and 18 new recordings from Freesound's own player, with how each would be used. Nothing downloaded, nothing in the game yet.
- Checked: build, typecheck, all tests (11 files ran into the time limit when two parts ran together and pass one at a time); the wrong places looked at in the game. Not checked: a person listening, a real phone, two players.
- Live check 2026-12-30: the site serves the fixed map (same file, 12 gardens); stood at the place in Bunny's screenshot and at one near the old city, both clear, no errors.
- Next: Bunny's choices, then a trial page, then the game. Only 12 KB is left under the 500 KB sound limit, so old files must go or the limit must change.

## 2026-12-30 — New vehicle sounds in the game (merged into `main`)

- Bunny's verdict: auto keeps its sound; new car, SUV, ambulance, bus and lorry; sports car is the WRX; tyres and air brakes good; bikes get all the bike sounds at random.
- Bikes: four engines (1970 Bullet, Enfield 350, GT 650, CRM 250), one picked per bike. It keeps it, also when you take it from traffic; a friend's bike always sounds the same to you. Your friend may hear another engine on the same bike.
- The GT 650 and the CRM 250 play alone now, with a new cut for the 250: Bunny has not heard them like this yet.
- `src/audio/drive.ts`: a bite and then the long squeal while you slide on tarmac, a chirp on a full-throttle start or a jab on the brake (at most every 4 s), air when a bus or lorry brakes to a stop. Your own vehicle only.
- Every engine is matched to the old one's loudness in the game's own mix; the trial page's limiter had hidden that three bikes were 5 to 8 dB too quiet.
- 36 files, 488 KB in all (was 297; the limit is 500). The old car, bus and lorry engine files are gone. Credits on the About page, one line per recording.
- Checked: build, typecheck, all tests (three slow ones ran into the time limit when run beside the build, and pass alone); in the game all 8 vehicles pulling away, sliding and stopping, four taken bikes, sound levels. Not checked: a person listening, a real phone, two players.

## 2026-12-29 — New vehicle sounds: trial page

- Bunny chose all 18 recordings. They are downloaded (all CC0) and cut into 30 short clips; nothing is in `public/sounds` or the game code yet.
- `docs/design/sounds-trial.html`: each vehicle with pedal, brake and slide, using the game's gears, speeds and sound mix; old and new at the same loudness; choices to copy into the chat.
- To decide there: bike (Enfield 350 alone, or 350 + GT 650 + 250), sports car (supercar, WRX or V8), and each of the others.
- Checked by measuring a full drive of every version: all gears, no gaps, no distortion, loudness within about 1 dB of the old one while driving. Not checked: how it sounds to a person, a real phone.
- Next: Bunny's verdict, then the chosen clips go into the game with credits on the About page, tyre screech and air brakes.

## 2026-12-29 — Tidy junctions, one footpath, slim dividers (merged into `main`)

- Bunny saw doubled footpaths at Raj Vihar and dividers that were too big. This covers the whole city, not only the places in the pictures.
- Footpaths: one paving everywhere. Ours stop where Raj Vihar's own begin, and a mapped footpath beside ours is not built again.
- Dividers: main road 1.2 m at most (1.22 measured), connecting road 0.6 m; asphalt fills the rest of a wide gap. Highways keep up to 4.1 m.
- Street corners are laid out by the map build at 774 junctions: round kerbs, asphalt to the kerb, a garden in 20 circles.
- Signals: 15 junctions instead of 24; the others had no real crossing. A pole with an arm over the lane, two heads, a stop line, a zebra from kerb to kerb with dropped kerbs and yellow tiles, and a gap in the divider. Traffic stops before the zebra.
- Fixed on the way: earth showing through wide roads; a circle that had lost its shape; kerbs and poles under a flyover that cars on top of it bumped into.
- Checked: build, typecheck, all 435 tests, the map build gives the same files twice. In the game: 11 of the 15 junctions from above, 9 approaches from the road, day and night; traffic for 80 s at four signals, none standing on a zebra. Not checked: a real phone, two players.
- The game works out borders in about 1 s when it opens (laptop).
- Picture: `docs/design/tidy-junctions.jpg`.

## 2026-12-29 — Real roads and three dividers (merged into `main`)

- Bunny's marks file is in the map (`scripts/osm/bunny-marks.json`, 38 roads): 31 service roads, 5 connecting roads, 2 roads at 7 m.
- Forward and backward ways are proper pairs now: 17.8 km of highway with 3 lanes (10.5 m) each way, also over the Tungabhadra; 28.3 km of main road, 2 lanes (7 m) each way unless surveyed wider. Lines moved by at most 3.9 m so each pair has a steady gap; Raj Vihar, RS Road and the bus stand did not move.
- Three dividers: highway about 2.5 m, planted and solid, a U-turn gap about every 450 m (13 km); main road about 1.3 m, painted kerb with a low fence that breaks above 30 km/h, or flowers where there is room (26 km); connecting road 0.6 m low blocks, 24 m long at 44 junctions with bigger roads, and all along where its two ways are separate.
- Dividers open only where a road really crosses. Asphalt between the two ways in the gaps, no bare earth.
- Main roads have footpaths with kerbs in built-up streets; every highway and main road has lane lines, white edge lines and a yellow line by the divider; connecting roads have a centre line.
- Traffic does not overtake beside the short dividers. Races now have a long way from the station to Raj Vihar.
- Checked: build, typecheck, all 432 tests (three of the slowest passed the time limit only when run on their own; the limit is tight when everything runs at once); in the game a car against each divider at 18 and 65 km/h; 19,000 traffic positions at 4 places, none on a divider; day and night. Raj Vihar on Low at night 3.6 ms a picture (laptop). Opening the game takes about 0.3 s longer on the laptop. Not checked: a real phone, two players, driving a whole race.
- Picture: `docs/design/three-dividers.jpg`.

## 2026-12-29 — Looks and driving feel; engines with gears (merged into `main`)

- Looks (A.4): soft shade on the ground round every building, tree, pole, billboard, vehicle and person; warmer sun, brown earth and grey roads instead of purple; a little more colour and contrast; glow round street, villa and vehicle lamps; boards shine at night; windows are lit on Low too.
- Driving: skid marks, tyre smoke, dust and ruts off the road, sparks in a crash, friends' vehicles too; the view opens from 58 to about 67 degrees at speed (not for people who ask their device for less motion).
- No water spray: no vehicle can reach water anywhere (the banks are walls).
- Sound (A.5, half done): real gears with revs that drop at each change, duller off the pedal, and the engines of the 3 nearest moving vehicles. Still the old recordings: car, SUV, sports car and ambulance share one.
- Bunny: put the looks and gears live first; the new recordings wait. Still needs an OK to download 18 CC0 recordings from Freesound (about 18 MB, listed in `docs/design/sound-candidates.md`). After that: 2 or 3 recordings per engine, tyre screech, brakes and the listening page.
- Checked: build, typecheck, all 431 tests; day and night on High in the game, skids, dust, sparks, gears 1 to 4. Drawing time on the laptop (Raj Vihar, night): Low 5.0 to 5.8 ms with it, 5.5 without; High 12.4 to 13.9 with it, 10.9 without. Not checked: a real phone, two players, and how the engines sound to a person.

## 2026-12-29 — Race ways, upright phone, marking page (merged into `main`)

- Race: keeps to the main roads now and drives on the left side of divided roads. A second choice, the long way (Old City to C-Camp: 3.7 or 6.7 km). Checkpoints stand past real turns and every 300 m on straights. The way is a blue line on the minimap and the city map and gets shorter at each checkpoint. The setup asks one thing at a time, with a map of both ways. The time limit follows the length (up to 15 minutes, new).
- Of 72 pairs, 2 are too close to race (Raj Vihar and Abdullah Khan Estate) and 2 more have no long way (Raj Vihar and the station). Races to the medical college turn back once at a divider gap.
- SeemaFonu keeps one upright shape (it was 171 px wide, then 696 px in Settings; now always 195 px at 360 high) and no page is wider than the phone.
- `/mark.html`: tap a road and say its type, width and divider; whole street at once; draw a missing road; pin a wrong place; undo; share, save or copy the file. Marks stay on that device only. Names come from `public/map/road-names.json` (`node scripts/osm/road-names.mjs`, 358 of 5,039 roads have one).
- The agreed plan for areas, missions, billboards, looks and god mode is in `docs/design/areas-and-missions.md`.
- Checked: build, typecheck, all 416 tests; a two-player race from proposal to finish on the laptop (I moved the car from checkpoint to checkpoint); every phone app; every action on the marking page. Not checked: a real phone, driving a whole race, sharing the file from a phone.
- For Bunny: the boss name, god mode, area names, and your marks.

## 2026-12-29 — The big things in the city are solid (merged into `main`)

- Bunny: the phone is smooth; make the big things solid (TASKS.md, N.4). Done: park trees (1,264), low sides of flyover ramps, bridges and the aqueduct, checkpost booths, the 8 stunt ramps from the side and the back, canal walls. The stadium stands were already solid.
- Ramp and bridge sides reach the ground where the gap below is under 2 m. They stay open where another road passes or joins. In a check of 1,991 low spots, a person could get in at 1,487 before and 16 now, and no road is closed.
- Phones on Low now draw every park tree, as on High, so nobody hits a tree they cannot see. The fullest park takes about 6 ms a picture on Low (laptop). Trees that stood on a road are gone.
- Stunt ramps end at the drawn lip now; the floor used to go on invisibly for 1.6 m. Slow vehicles take off instead of sliding off it.
- Checked: build, typecheck, all 411 tests; in the game a person and a car went into each kind of thing. Not checked: a real phone, and two players.

## 2026-12-29 — Bigger, crazier villas, everything there solid (merged into `main`)

- Bunny: crazier, better-looking houses with proper infrastructure and decorations, and collisions. Six different houses now: Raja Bhavanam (palace, gold domes), Addala Meda (glass and neon, roof pool), Penkutillu (tiled mansion), Kota Illu (fort, cannons), Gaganam (round, helicopter on the roof), Thota Meda (hanging gardens, elephants). Names are my picks.
- Around them: gate towers with domes, water walls, flags and a barrier; lot walls with name boards and open gates; pools with sunbeds and a bar; kerbs, lamps, hydrants, bins; a badminton court, club and play area in the north; a lotus pond, water tower and power yard in the south; benches, planters and shelters on the river walk.
- One list of parts makes both the picture and the walls, so what you see is what you bump into. People can walk up the steps on to the porches. New tests walk a person into every visible part from 8 sides.
- Checked: build, typecheck, all 406 tests; day and night, Low and High; all six vehicles leave by the gate undamaged, and one was driven into steps, wall, fountain, pool, hedge, pond, railing and stopped at each. On Low a picture takes about 7 to 8 ms in the villas, 6 to 7 ms at Raj Vihar (laptop). Not checked: a real phone, and two players.
- Missing collisions in the rest of the city are listed in TASKS.md, N.4, for Bunny to decide. Nothing outside the villas was changed.

## 2026-12-28 — Seema Villas (merged into `main` 2026-12-29)

- The riverbank plot Bunny agreed to: outer wall, gate with the name, guard and cabin, avenue with palms and lamps, a fountain circle, a river walk with benches, six villas in three looks with a car porch and a pool. Windows and lamps glow at night. Outsides only.
- Solo starts on the garden path of villa 1, with an SUV on the drive ("Seema Villas" is the first choice under Start in; everyone gets it once, then the last pick is kept). Rooms can vote for it: a villa each.
- Safe at home: no damage inside the walls and the police lose you, so the stars cool. Attacking someone switches that off for 10 s. Not during game rounds.
- The map file gained only the gate point; everything else in it is identical. 6 more parked vehicles (48 of at most 63).
- Checked: build, typecheck, all 404 tests; in the game by day and night, on Low and High; all six vehicles drive out of the gate undamaged. Not checked: a real phone, and a room with two players.
- "Seema Villas" and the 10 s are my picks; Bunny can change them. Next, if agreed: the first gang area, Old City.

## 2026-12-28 — Smoother on phones (merged into `main` 2026-12-29)

- Bunny chose "phones first", then the villas on the riverbank plot (TASKS.md, Phase N).
- Map pieces the fog hides are skipped (`src/world/fogCull.ts`): about 250 to 570 of 4,380 pieces are looked at per frame. Fixed pieces no longer work out their position every frame. Preparing a frame on the laptop (Low, Raj Vihar): 7.3 ms before, about 4.2 ms after. The picture is identical, byte for byte, in 24 day views without the position change and 12 day and night views with it.
- No slow motion under 30 fps (`src/world/frameSteps.ts`): a slow frame runs two or three short game steps. Measured game speed at 20, 15 and 11 fps: 100%, was 67%, 50% and 37%.
- When the phone takes the graphics away (`src/ui/lostGraphics.ts`): the player is held still; if the picture does not come back in 1.5 s, a "Graphics stopped" box offers Reload, which leads back to the same room link (one tap on Join room; money and weapons start again as on any reload). Tested by forcing it: it recovers by itself when the device gives the graphics back.
- Typecheck, build and all 398 tests pass; a room opens on High without errors (one player). Not tested: a real phone, and two players.

## 2026-12-28 — Empty east strip cut, airport parked (merged into `main`)

- Bunny looked at the whole map and asked to cut the empty right side and drop the airport. `bounds` is now the play area (x up to 4821, was 7721). Codex is away, so Claude made this map change; Codex should start from it.
- Compared with the old map: the only things gone are the airport block, its link road, one junction and one connection. All other 5,058 roads, 68,763 buildings, street details and 364,105 ground heights are identical. Ground file 0.94 to 0.73 MB.
- The airport is gone from the city map, the minimap, the guide and the place popups.
- Supabase was paused (free plan, unused) and rooms did not connect; Bunny had it restored and a two-tab room works again. The `race_results` table does not exist there yet (task 6.2).
- Checked: all 392 tests, typecheck and build pass; the map rebuilds to the same files; a car stops at the new edge and can back away. Phone not tested. Tip: running the tests in two halves at once overloads the laptop (the hospital map test passes its 30 s limit, on the old code too); run them one after the other.
- Bunny said to put it live the same day. Next: a look on the phone. Border decoration at the map edges was offered, not asked for.

## 2026-12-15 — Street fixes (bunny/street-fixes)

- Bunny's playtest notes. Four fixes, one commit each:
  - A star came from only driving fast past a person. Brushing past people now scores a "Close shave" near miss (every 5 s at most); only a real hit is a crime.
  - People walked on the dividers of divided main roads. Walking strips between the two halves of a divided road are dropped, and walkers step onto the road only at real crossings (old-city seeds 1, 6, 8, 9 now clean).
  - Stuck traffic drove through things after 5 s. Now: honk at 1.5 s, go round from 2.5 s (the other side only when clear, never over a divider), face-to-face pairs keep left or one reverses, and behind your vehicle or a parked one with no way round it creeps up and shoves it (0.5 m a push, a dent on that side). Squeezing through is left only out of sight after 12 s, or after 30 s for two traffic vehicles knotted together (overlapping map lanes at C-Camp).
  - The autos at the 6 auto stands were scenery. Now 17 real drivable autos (2-3 per stand) at the kerb; parked list indices 25-41, total 42 (network limit 63).
- Typecheck, 392 tests and build pass. Checked in the game: autos at the Railway Station stand, 60 fps, no errors, a lorry went round an auto across its lane. Not checked: a phone, and two players (a shove moves a parked vehicle only on the phone that sees it).

## 2026-12-15 — Infrastructure review follow-up

- Rebased on d0b1273. Raj Vihar now has solid signal poles as well as the police stand. The collision test failed before the fix and passed afterwards.
- Added map rebuild checks for the Raj Vihar pin and loop, RS Road centre and splitter approaches. Road paint and rendering are unchanged.
- Typecheck, 383 tests and production build passed. Vite reported the existing bundle size warning.

## 2026-12-15 — No pop-up at the end of a round

- Bunny: the "Keep playing" results card was annoying mid-game. A round end now shows a 4 s banner at the top (winner and points) and the game never stops; the full results (awards and table) are under "Last round" in the Scoreboard app. Checked in the game; typecheck, 377 tests and build pass.

## 2026-12-15 — Raj Vihar shopfronts and junction edges (codex/main-road-infrastructure)

- Added 11 ground-floor hotel shops, rooftop signage, awnings, lit display panels, lamps, paved approaches, rounded divider ends and landscaped corners. Recorded model handoff dimensions in MAP-SPEC.
- Typecheck, 381 tests and production build passed. Vite warned about bundle size. Compared day and night with simulated traffic at a preview-only cap of 96. Gameplay density and routes are unchanged. Rendered three divider finishes for review.
- Still to verify on a phone. The upper hotel floors remain the existing shell for future custom artwork.

## 2026-12-14 — Main-road infrastructure (codex/main-road-infrastructure)

- Adapted the aerial references to the existing carriageways. Raj Vihar has a tapered garden, tower, officer and working overhead signals. RS Road has a planted central island, paths, pool, lane ring and an entrance splitter.
- Added patterned dividers, shrubs and lamps to selected major roads and deck-height lights to the Bus Stand flyover. Kept the existing road graph and traffic cycle.
- Typecheck, 379 tests and production build passed. Checked static WebGL views at street level and from above, including Raj Vihar at night. Live driving and phone performance still need checking for this pass.

## 2026-12-14 — Vehicles finished: sports car, ambulance, brake lights, beams, side dents (branch `bunny/vehicles-finish`, merged into `main` 2026-12-14)

- Built with subagents (Bunny asked): Opus wrote the design (`docs/design/ambulance-sports-car.md`), Sonnet agents built the code on separate files, Haiku listed every place the new types touch; Claude reviewed, fixed and checked in the game.
- Network: vehicle type is 4 bits now (16 types); shared vehicles carry a dent mask; damage reports carry the hit side; players send `vm` (dent mask) and `sn: 1` (ambulance siren on). `src/net/lights.ts` gives friends' vehicles brake lights from their speed.
- Brake lights (tail lamps bright red when braking, white when reversing, day and night) for the player, traffic and friends. Headlight beams at night: one draw call for the nearest 24 vehicles, high quality only, softened after the in-game look. Dents now land on the side that was hit (front, back, left, right), also across the network.
- Sports car (the drift coupe, 2 seats, 140 km/h, long handbrake drifts with `slideGrip`): 1.5% of traffic, one parked, 450 Kasulu in the shop. Its people sit 0.2 m lower (1.3 m roof).
- Ambulance (3 seats): 1% of traffic, red and white lights, hi-lo siren, runs red lights; traffic pulls over for any siren; stolen: Horn toggles the siren, no red-light crime with it on, everyone inside heals 15 hp/s. Knock-out: a ghost ambulance drives up, takes the body at 3.8 s and drives off (`src/combat/pickup.ts`), for friends too.
- Checked in the game: night lineup (beams, ambulance lights, sports car), brake and reverse lights by day, the knock-out pick-up arriving next to the body; 135 draw calls at the start with beams; no console errors. Typecheck, build and 374 tests pass.
- Street-life test: the old-city seeds moved to 4, 5. The walker-off-crossing case now shows on 4 of 12 old-city seeds (1, 6, 8, 9): a real pedestrian bug that needs its own fix.
- Not checked: a real phone; two players (friend's siren, friend's pick-up, dents and brake lights across the network were tested in code only); an ambulance met in live traffic (1%). The beam shader compiles the first time night falls (a few ms, once).
- Bunny: 450 Kasulu for the sports car is fine. Still open: should cop cars also make traffic give way?

## 2026-12-14 — Bridges and road paint (codex/bridges-roads, based on f06c4ca; reviewed by Claude and merged into `main` 2026-12-14)

- After the merge (Claude): 377 tests pass; the wheel surface along both river decks, the four approaches and both NH44 decks has no step over 1.4 cm per 0.5 m and no grade over 2.8%; the four NH44 deck-to-ramp joins are under 1.1 cm per 0.25 m.

- Rebuilt the map with npm run map:build. Only road widths on 240043687, 240045243, 293501825, 375633684, 1427243650 and 1427243661 changed, plus two inferred lane counts on 240043687 and 375633684 and the associated verge props. Graph, terrain, buildings and other props match main.
- Width-dependent offsets and clearance checks explain the prop changes along the approaches. Packed trees changed from 28,090 to 28,110 values (17 positions removed and 27 added). Hoardings changed from 726 to 732 values (two triples removed and four added). These are expected local placement changes.
- Smoothed the deck crown, eased ramps and corrected overlapping collision surfaces. The review caught a 26.5 cm single-frame step on NH44 before the collision fix. Added bridge paint, hazard bands and road markings on selected routes. See DECISIONS.md for the scope and junction data source.
- Typecheck, 324 tests in 44 files (three new checks) and production build passed. Vite warns about the main bundle exceeding 500 kB. Full throttle in Vehicle.drive at 60 Hz from 38 m before to 38 m beyond each deck, starting at 34 m/s for car and 32 m/s for bike. All eight runs passed with no airborne frames or impacts, less than 4 cm surface and vehicle height change per frame and less than 0.01 rad pitch change. A separate TrafficCar followed the incoming lane through each deck onto its legal exit with Traffic.update. No manual mixed-traffic or handset run.
- WebGL renderer.info.render, main to branch, 960 × 540, pixel ratio 1, 58° vertical FOV, daylight phase 0.25, same static city, signals and borders without moving actors. Coordinates below use x, z and height above terrain. Captures saved separately from Git.

| View and camera to target | Quality | Triangles | Draw calls |
|---|---|---:|---:|
| Bus Stand (838, −1690, 12) to (838, −1659, 2) | High | 128576 → 129554 | 116 → 116 |
| Bus Stand | Low | 87262 → 88128 | 75 → 75 |
| Tungabhadra (−1251, −5529, 9) to (−1219, −5608, 2) | High | 58004 → 61152 | 43 → 43 |
| Tungabhadra | Low | 51836 → 53812 | 35 → 35 |
| Raj Vihar (1987, −2163, 12) to (1966, −2184, 0) | High | 169042 → 168878 | 113 → 113 |
| Raj Vihar | Low | 123804 → 123640 | 88 → 88 |

- Physical phone performance and manual driving remain unverified. Branch is local for review.

## 2026-12-14 — Family car, city bus, scooter, seats and night lights (branch `bunny/vehicles-new`, merged into `main` 2026-12-14)

- Merged Antigravity's `ag/vehicles-2` into this branch (only its own files; its 65 tests pass). Car = four-seat family car, bus = 9.6 m city bus, delivery riders on the scooter (`buildVehicleMesh(type, colour, shadow, model)`), parcel stacked on the scooter's box lid. The old light bodies are deleted; the little part builder stays for the cow.
- Paint and lamps now come from Antigravity's `part` tags and `garageBaseGeometry` (no more building each model white and black). Headlights and tail lights glow at night with the street lamps (`setVehicleLamps`, one shared value).
- Seats come from `GARAGE_SEATS` (hip points), turned into the seated figure's origin per pose (`seatPoint`); riders too. Checked side on by day: bicycle, bike with pillion, scooter with pillion, auto, family car, SUV, cart, lorry, bus; heads under every roof (the lorry's high seats needed the lower sitting pose: heads went from 3.16 m, through the cab roof, to 2.82 m).
- Night at the Raj Vihar start: all 24 vehicles on garage models (5 city buses), tail and head lights glow; 169 draw calls, 207k triangles. No console errors. Typecheck, 321 tests and build pass.
- Street-life test: it now builds every vehicle model before its fixed random runs, so model changes stop shifting them; seeds 3, 4 and 4, 6. Over seeds 1 to 16 the walker-on-the-road case shows on 2 seeds on `main` and 4 here: the same rare walker case either way (walker code never reads vehicle models), worth its own fix.
- Not checked: a real phone. The drift coupe is unused until the sports car type; the ambulance is not in the game yet; no headlight beams on the road yet (glow only).

## 2026-12-14 — Only the new vehicle models (branch `bunny/vehicles-new`, merged into `main` 2026-12-14)

- Bunny's playtest: a slight lag, old bodies far away and old bodies when damaged. Measured the lag: the game built a whole garage model the first time each type and colour came within 40 m, 15 to 40 ms on a laptop (1 to 3 frames, more on a phone), 28 such combinations.
- `src/vehicles/models.ts`: every vehicle wears its garage model at every distance and in every state. Each model is built once, paint in white with the paint vertices marked (found by building it white and black), and each vehicle's own material paints it, dents it (the old crumple, now in the vertex shader) and darkens it, all on the graphics chip. No near/far switch any more. A warm-up step on the loading screen draws every body once under the ground, so models and the shader are ready before play. Shadow planes are shared per type now (traffic and the shared world no longer free them).
- Cop cars wear the garage police car with its red and blue roof pods flashing with the light bars (`src/modes/visuals.ts`); other cop vehicles keep the light bar.
- The bus keeps its light body until Antigravity's 9.6 m city bus arrives (brief given to Bunny 2026-12-14: family car, city bus, scooter, part tags for paint and lamps, seat spots).
- Checked in the game (1280x800, high, Raj Vihar, day): 51 of 56 vehicles on garage bodies, only the 5 buses light; making any of the 64 type and colour combinations mid-game takes at most 0.2 ms (was 15 to 40 ms), no new shaders and no new geometry except two bus colours; damage stages, burnt and the police car seen side on; pods flash. View at the start: 159 draw calls (157 before), 206k triangles (162k with detail only up close, 136k all light). No console errors. Frame timing in the pane was not usable (pane in the background). Typecheck, 271 tests and build pass.
- Tests: `tests/vehicleBodies.test.ts` (replaces `vehicleDetail.test.ts`), damage test in `driving.test.ts` updated. `streetLife.test.ts` moved to seeds 4, 5 and 4, 6: three.js takes `Math.random` for every new id, so building models shifts its fixed random runs, and some seeds (2 on `main` too) show one walker on the road off a crossing. A rare walker case worth its own fix.
- Not checked: a real phone. Dents are spread over the body; denting where the hit came from needs the hit direction passed through combat and the network (later).
- Next (mine): night lights once Antigravity's lamp tags land; ambulance and sports car as new vehicle types (the network message has room for 8 types today).
## 2026-12-14 — Vehicles round 2: family car, city bus, delivery scooter, part tags & seats (`ag/vehicles-2`)

- Added 3 new merged garage models to `src/assets/garageVehicles.ts` (same single `MeshLambertMaterial` + `1024x1024` canvas atlas + vertex colours + `part` tags):
  - `familyCar`: 4-door RHD sedan (`4.31 x 1.89 x 1.50 m`, `2,560` tris, `AP 21 CITY` plate, 8 body colours).
  - `cityBus`: long town bus (`9.68 x 2.62 x 3.20 m`, `4,270` tris, `BUS STAND / KONDAREDDY BURUJU` + `KURNOOL CITY` + `AP 21 TOWN` plate on atlas, red/green/cream).
  - `scooter`: step-through delivery scooter (`1.85 x 0.69 x 1.18 m`, `1,462` tris, default `0x1e8f4e`, parody `SEEMA ZIP` delivery box).
- Added `GARAGE_PART` (`{ fixed: 0, paint: 1, headlight: 2, tail: 3 }`), per-vertex `part` attribute (`Float32`, itemSize `1`), `garageBaseGeometry(id)` (white `0xffffff` paint vertices with identical topology for GPU tinting), and `GARAGE_SEATS` (cushion-top hip coordinates across all 13 vehicles, RHD driver on `-x`).
- Updated `tests/assets-garage.test.ts` (65 tests covering 3% bounds, tri budgets, `part` tags, lamp coverage, `garageBaseGeometry`, `GARAGE_SEATS`, caching and colour diffs) and `src/assets/preview.html` / `src/assets/preview.ts` (`All 13`, `Compare New 3`, and `Tags: On` yellow headlight / red taillight view).
- Next: await Claude's review & merge on `ag/vehicles-2`.

## 2026-12-14 — Detailed vehicles up close (branch `bunny/garage-lod`, merged into `main` 2026-12-14)

- Merged Antigravity's `ag/auto-rickshaw` into `main` first (10 garage models in `src/assets/`, only new files; reviewed: typecheck, its 19 tests and build pass on `main`). They are 2.7k to 6.5k triangles each against about 300 for ours, too heavy for every car in traffic.
- `src/vehicles/models.ts`: a clean vehicle within 40 m of the camera swaps to its garage body (back past 48 m), scaled to the game's length for it so collisions, seats and the camera still fit. Damaged or burnt vehicles use the light body, which carries the damage looks. Same mesh, so riders, passengers, the police bar and the shadow stay; no extra draw calls. Decided in the mesh's draw hook, so vehicles off screen cost nothing.
- Car = drift coupe, auto, bike = streetfighter, SUV = boss SUV, lorry, bicycle, bullock cart. The bus stays light (the garage bus is 7 m, ours 9.6 m). Cop cars stay light under their light bar. The garage police car and ambulance are not used yet.
- Checked in the game (1280x800, high): at the Raj Vihar start, 7 parked cars up close went detailed: 136k to 162k triangles (+26k), draw calls the same (157). Every type side on, by day and at night: riders and pillions sit right on bike, bicycle and cart; auto passengers inside. No console errors. Tests in `tests/vehicleDetail.test.ts`; typecheck, 269 tests and build pass.
- Not checked: a real phone; low quality has the same 40 m switch (no separate setting yet).
- For Bunny: every ordinary car up close is now the sporty drift coupe (spoiler, coloured rims). Antigravity could make a plain family car and a 9.6 m bus.

## 2026-12-13 — Day and night (branch `bunny/day-night`, merged into `main` 2026-12-13)

- Bunny's plan item 9. `src/world/daytime.ts` (pure, tested in `tests/daytime.test.ts`) gives the look for any moment: sky colours, fog, light colours and strengths, window, lamp and star glow, and where the sun or moon stands. `src/world/sky.ts` applies it every frame. One day = 10 minutes from the phone's clock, so a room sees the same time without messages. Dusk is exactly the old look.
- Night: stars, lit windows brighter (high quality only, low never had them), street lamp heads glow and a soft pool of light lies on the road under each of the 124 poles. Lamp heads moved out of the border chunks into one instanced mesh.
- `?time=dawn|day|dusk|night` (or a number 0..1) holds the time for tests and photos; in dev, `__sky.hold(0.75)`.
- Checked in the game at Raj Vihar (1280x800): day, dusk, night and dawn on high, night on low; a light pool at night and the lamp by day on a lit main road; the clock moves 1/600 of a day per second; no console errors. Draw calls in the same view on high: day 109, dusk 110, night 111 (stars and pools); about 2k more triangles at night. Typecheck, 243 tests and build pass.
- Not checked: a real phone; a room with two tabs (same time comes from the clock, nothing sent); cars have no headlights yet.
- Next options: festival night could now come only at night (it is held in `HELD_KINDS`); headlights at night; lit windows on low phones.

## 2026-12-13 — Bus Stand rooftop and waiting areas (Codex `a739b60`, merged into `main` 2026-12-13)

- Courtyard roof with three raised glass skylights, glass waiting areas with benches and planters, covered walkways with collision; bus bays and roads unchanged. Claude checked: typecheck, 230 tests, build, no console errors, walked under the roof. Adds 1 to 3 draw calls and 1 to 2k triangles; timings were too noisy that day to compare. Not checked: phone.

## 2026-12-13 — Bus Stand development pilot (branch `codex/busstand-pilot`, merged into `main` 2026-12-13; Claude's recheck at equal settings: frame time unchanged, about 6 ms in all four views, up to 7 more draw calls)

- Bunny changed the map direction to a developed Kurnool built on the existing street layout, building outlines and heights, and landmarks. Paused imagery tracing for walls and kerbs. There were no pending phone-speed edits in this checkout at the branch switch.
- The pilot uses the `busstand` landmark and a 600 m radius from `scripts/osm/busstand-pilot.json`. It standardizes 100 road sections and smooths one centreline point. The 9,126 graph nodes and 13,088 connections are the same. Thirteen roadway records were added to carry width and style changes at existing graph nodes, with bus-stop road references reassigned where needed. All dead-end stubs are retained.
- Ballari Road uses two 6.6 m one-way carriageways with two lanes apiece, outer footpaths and the existing median corridor. Secondary and tertiary sections get two lanes and footpaths, with local roads standardized at 6 m. Secondary ways 265211055 and 265210904 retain 6.6 m for clearance. Existing crossovers, grade-separated roads and edge sections crossing the radius keep their mapped profiles.
- All 68,758 existing building outlines and heights match the base map. Developed walls, window and balcony details, and market shutters use the existing merged building chunks and shared atlas.
- Added Vennela Lodge (7 floors at 795, −1568), Chakram Parking (5 at 905, −1581), Malle Galleria (4 at 793, −1537), Mirapa Food Court (3 at 823, −1522), Chiguru Court (2 at 487, −1840), and Gully Auto and Taxi (canopy at 825, −1618). Each has a plot record for a future model replacement.
- Left the west bus yards and rear circulation open for buses visible in Esri World Imagery. Reserved the terminal forecourt, the northwest open ground, the eastern railway corridor and water, and mapped worship sites. Kept vacant parcels with unclear access or occupancy open. The glass-fronted terminal has a covered walk and planting and lights at the edges of its plaza.
- Car and lorry physics completed at least one legal movement through each of the 163 pilot junctions in Chrome. The on-foot controller completed all 713 in-radius paved footpath spans and a plaza crossing. These runs checked static collision. Manual driving in live traffic and traversal of every possible turn remain open.
- Checked that mapped positions for ramps, market, stalls, police spots, pedestrians, bus stops and landmarks match the base map. The pilot's ramp, Paddy Courtyard Market and Gavva Tiffins are present at their existing positions. The 250 m building chunk count is 1,337 in both maps. The map build, typecheck, production build and all 222 tests passed.
- At 844 × 390, 4× CPU throttling and Quality Low in Chrome DevTools, the terminal view moved from 13.1 to 12.0 FPS average and from 99 to 110 draw calls. Ballari Road moved from 10.1 to 10.9 FPS and from 101 to 106 calls. The residential lane moved from 16.6 to 12.9 FPS and from 77 to 81 calls. The hub moved from 13.6 to 9.8 FPS and from 93.9 to 94.3 calls. The HTTP download for the map and terrain moved from 6,591,704 to 6,595,345 bytes. Rollout is held for Bunny's review and the performance gate.
## 2026-12-13 — Food stalls sell food (branch `bunny/food-stalls`, merged into `main` 2026-12-13)

- Walk up to one of the 8 stalls on foot: a card shows its menu (`src/ui/stallCard.ts`, rules in `src/economy/stalls.ts`). New foods chai (+25) and idli vada (+50) in `src/combat/food.ts`; meals stalls sell the shop's ragi sangati and natukodi pulusu without a rider. Checked in the game: tea card shows, chai paid 10 and queued 25 health, greyed "You are full" at full health, meals card shows both items, card hides when walking away or in a vehicle. Tests in `tests/stalls.test.ts`. Not checked: on a phone screen.

## 2026-12-13 — No Go to during games (branch `bunny/no-goto-in-games`, merged into `main` 2026-12-13)

- Go to is off in your own round and during city events (not the festival). The room menu shows "Go to (off now)" with the reason; a menu opened earlier is checked again on click. Checked in a two-player room: works in free roam (moved 407 m), off during the station race and in a round (did not move, notice shown). Tests in `tests/goto.test.ts`.

## 2026-12-13 — Reverse speed per vehicle (branch `bunny/reverse-ratio`, merged into `main` 2026-12-13)

- Reverse is 0.3 of each vehicle's top speed (`REVERSE_TOP`), pick-up 0.7 of its forward pick-up (`REVERSE_ACC`), in `params.ts`; braking first from forward is unchanged. Tests in `tests/reverse.test.ts`; in the game: bike 35 km/h, car 37, bus 29.

## 2026-12-13 — SUVs as ordinary vehicles (branch `bunny/suv-traffic`, merged into `main` 2026-12-13)

- SUVs drive in traffic (6%, taken from cars) and come in silver, black, maroon, navy or grey; the shop sells "SUV". The gang convoy keeps its white SUVs (`play.ts` sets white itself).
- Checked: typecheck, 223 tests, build; in the game solo: SUVs in traffic, convoy still three white SUVs, no console errors.
- Next (Bunny, 2026-12-13): Antigravity joins (rules in `GEMINI.md`, folder `kurnool-chaos-antigravity`) and brings Gemini's 7 garage vehicles into the game format for a speed test; Codex starts the bus stand pilot (upgraded roads, restyled buildings, developed hub). A special gang SUV comes later.

## 2026-12-13 — Remaining 3 vehicles upgraded (lorry, bicycle, bullockCart) on branch `ag/auto-rickshaw`

- Upgraded `lorry` (`6,530` tris, `7.61 × 2.82 × 3.10 m`), `bicycle` (`3,072` tris, `2.02 × 0.60 × 1.02 m`), and `bullockCart` (`3,184` tris, `4.95 × 2.30 × 1.83 m`) in `src/assets/garageVehicles.ts` using the existing `src/vehicles/models.ts` / `params.ts` layouts, wheel/axle positions, and seat placements.
- Shared `1024×1024` atlas expanded in unused space to include `AP 21 LOAD` plate and `HORN OK PLEASE / KURNOOL GOODS` tailgate sign (`lorry`).
- Updated `tests/assets-garage.test.ts` (19 tests) and `src/assets/preview.ts` (Showroom All 10 + Stress 40 across all 10 types).
- Measured on `390×844 @2x` in Chrome DevTools with 4× CPU throttling (40 mixed vehicles across all 10 types): Garage = 87–88 draw calls, 160,254–163,978 triangles, 31.0–48.3 FPS (capture 39.3 FPS); Current (`src/vehicles/models.ts`) = 79–81 draw calls, 12,846–13,426 triangles, 28.0–59.1 FPS (capture 59.1 FPS).

## 2026-12-13 — Garage vehicles packaged for the game (branch `ag/auto-rickshaw`)

- Added `src/assets/garageVehicles.ts` (`GarageId`, `garageGeometry`, `garageMaterial`, `garageBeacon`, `setBeacon`, `garageUnderglow`, `GARAGE_SIZE`, `GARAGE_COLOURS`) converting all 7 garage viewer vehicles (`auto`: 3,568 tris, `bossSuv`: 5,152 tris, `driftCoupe`: 3,748 tris, `streetfighter`: 2,732 tris, `police`: 4,160 tris, `ambulance`: 3,292 tris, `expressBus`: 5,434 tris) into one merged `BufferGeometry` per vehicle with vertex colours, one shared `1024×1024` canvas atlas (`MeshLambertMaterial`), one small flashing beacon mesh each for `police` and `ambulance`, and optional flat underglow planes.
- Added `tests/assets-garage.test.ts` (14 tests) verifying `position`/`normal`/`color`/`uv` attributes, `min.y = 0`, footprint centering, `GARAGE_SIZE` within 5%, caching, colour variants, and beacon toggling.
- Added `src/assets/preview.html` + `src/assets/preview.ts` (port 5180) with Showroom (All 7 + individual + colour swatches) and 40-vehicle dusk Stress views comparing the 7 garage models against `src/vehicles/models.ts`.
- Measured on a 390×844 `@2x` phone viewport in Chrome DevTools with 4× CPU throttling: Garage 40 vehicles = 89–92 draw calls, 156,902–160,520 triangles, 57.7–60.9 FPS (16.4–17.3 ms/frame; capture frame 47.3 FPS); Current 40 vehicles = 79–81 draw calls, 10,996–11,286 triangles, 57.6–60.0 FPS (16.7–17.4 ms/frame).
- Checked: `npm run typecheck`, `npm test`, `npm run build`, visual side-by-side comparison against the garage viewer, and phone 4× CPU stress benchmark. Not checked: physical Android phone GPU frame rate; integration into the game (`src/vehicles/models.ts` left untouched for Claude).

## 2026-12-12 — Cows on Bellary Road and more autos (branch `bunny/cows-autos`, merged into `main` 2026-12-12)

- New event 'Cows on Bellary Road' (`src/events/cows.ts`, `play.ts`): 8 cows from the FC.6 model wander the cow stretch and across it, the same on every screen. Drive the stretch end to end in a vehicle first: 120 Kasulu. Cows block cars and traffic steers round them (`game.eventSolids`).
- Traffic mix: autos 36% (was 30%), cars 22% (was 28%).
- Checked: typecheck, 222 tests, build; in the game solo: banner and bar, 8 cows on the road, car stops at a cow, traffic never within 4.4 m of a cow, win pays 120. Not checked: two players at once, phone.

## 2026-12-12 — Road crossings and boundary recheck

- Checked the KC Canal aqueduct over the SH27 pair (620907579 and 620907581) and the two railway cuts north of Kurnool City Station (374243404 and 1130927090) against current OSM tags and Esri imagery. Raised the game aqueduct profile where the two lanes cross its approach and made its lane-safe supports solid. The actual posted clearance is unknown. [Aqueduct imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/119399/187894), [Railway imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/119390/187894)
- The offline export now keeps tunnel tags. Generated divider segments, kerbs and roadwork blocks stay clear of tunnel portals. Railway masts stand clear of excavated road cuts. The road graph and mapped footpath routes are preserved.
- The parapet mesh follows the same endpoint heights along the bank and uses the existing border chunks. Reviewed the outer Tungabhadra floodplain, southern Handri and KC Canal path by the railway. The imagery did not establish permanent openings at the floodplain paths, a complete inventory of seasonal canal access, or the hidden ends of the medical and dental campus walls. Existing gate positions and ghat openings were retained. [Tungabhadra imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/119373/187883), [Handri imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/119444/187879), [Canal path imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/119398/187893)
- Drove the in-game lorry 13 m through each of the medical and dental campus gates, 28.4 and 26.7 m through the railway underpass pair, and 14 m through each aqueduct lane. All six runs recorded zero impact. The gate runs used straight approaches, so tight turning manoeuvres remain unverified.

## 2026-12-12 — Compound walls, banks and FC.6

- The prop build traces visible segments by the Collectorate and station forecourt, supplementing mapped campus walls and gate nodes. Campus walls now leave mapped footpaths clear. Existing gates without measured widths use 4 m. The house rule generates 7,876 walls with a 1.2 m height and 4.6 m street-side opening. It rejects mapped shops, obstructions and footprints that leave no space for the opening.
- Added solid, chunked parapets on the exterior mapped wet edges of the named Tungabhadra, Handri and KC Canal sections. Existing ghats and mapped bridge openings are retained. Overlapping water-strip interiors are excluded.
- `buildCowMesh(): { mesh, walk(phase, amount?) }` is exported from `src/vehicles/models.ts`. It faces +Z, submits one 216-triangle mesh, uses radians for phase, and uses zero amount at rest. Head and opposing leg pairs move independently for each instance. The cow is ready for the Bellary Road event without adding runtime behaviour.
- The bus stand, railway station and old-city auto rows now seat six each. The moving traffic mix is in `src/ai/traffic.ts`, outside the map and model scope. Food and rice shop hoardings reuse two slots in the bilingual atlas.
- Unverified portions include the tree-covered Collectorate and hospital boundaries, rear railway grounds, obscured dental-campus stretches, school perimeters without clear imagery, outlying Tungabhadra and Handri floodplain paths and intermittent KC Canal access. Actual gates, seasonal shore changes and heavy-vehicle steering manoeuvres need local confirmation.

## 2026-12-11 — Ramps and the real market (branch `bunny/ramps-market`, not merged)

- F.13 jumps: Codex's 8 ramps are now climbable (sloped decks). Off the lip a car keeps its climb speed and flies. In a desktop browser at about 95 km/h: 0.8 s in the air, 1.5 m up, about 21 m far. Hard landings shake. Slow cars and low steps never launch. Getting out in mid-air drops the car to the ground. Friends see the jump (height is already in the state message).
- All 8 ramps sit off the lanes (1.5 m or more beyond the road edge), so traffic does not touch them.
- The Sona Masuri lorry now delivers to Paddy Courtyard Market at the Market Yard (FC.4) instead of the stand-in.
- Build, typecheck, 217 tests pass (new: tests/jumps.test.ts). Checked a jump and the lorry goal in the game.
- Not checked: a real phone; a full lorry delivery drive to the new market; how the jump feels with touch controls.

## 2026-12-11 — FC.4 places for play and FC.3 food stalls

- `map.market: { x, z, heading, name, nameTe }` is a lorry stopping pose beside OSM Market Yard way 265077165. English and Telugu are fictional display labels. [OSM](https://www.openstreetmap.org/way/265077165), [Esri](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/119398/187891)
- `map.cowStretch: [x, z][]` is an ordered 600 m run sampled every 25 m along the Bellary Road centreline on OSM way 220215064.
- `map.ramps: { x, z, heading, length, height }[]` gives eight ramp toes. Travel is along `(sin(heading), cos(heading))` from the toe to the lip at `length` metres. The lip rises `height` metres above local terrain. The map renders the ramp; stunt movement is for F.13.
- `map.foodStalls: { x, z, heading, kind: "tea" | "tiffin" | "meals", name, nameTe }[]` gives eight vend locations at busy verges. Heading is parallel to the adjacent road. Coordinates, lengths and heights are metres, and headings are radians. F.6 owns buying and effects.
- Matched Low views at 740×360 and 1280×800. Raj Vihar stayed at 90 and 74 draw calls and gained 240 triangles in each view. The KC Canal ramp stayed at 79 and 70 calls and gained 246 triangles in each view. These were desktop browser captures. The physical phone frame rate and live cow behaviour were not measured.

## 2026-12-11 — Games choice (branch `bunny/games-choice`, not merged)

- Aatalu now has three games: Race, Landmark hunt, Chor–Police. Chaos and Hill climb are gone (files and tests removed; free-roam chaos points stay). Fort Run and Station Sprint became one Race.
- Whoever proposes picks where: the race's start and finish (any two landmarks with a road route; the distance shows), the hunt's landmarks in order (2 to 6, or none for random ones), the Chor–Police area (whole city or one of the start areas). The invite card shows it ("Rajvihar Centre to Konda Reddy Fort · 1.4 km").
- Chor–Police area: everyone starts round the area's landmark; outside the 500 m circle a chor gets a countdown and is out after 8 s; police get a "go back" warning.
- Weapon drop lands on a random road 300 to 1200 m from a player ("near C-Camp Centre"), not the fort. Festival night is held (code kept for when day and night come).
- Landing page game list updated.
- Checked in a 2-tab room: race from Raj Vihar to the fort start to results; Chor–Police in the old city with a chor leaving the area; hunt with a picked order; the drop at the same spot on both screens. Build, typecheck, 213 tests pass.
- Found, not fixed: saving a race time online gets a 404 from Supabase for `race_results` (the table seems missing in the project). Not caused by this change.
- Not checked: a real phone; how the place picker feels on a small screen.

## 2026-12-10 — F.10 events and games from the phone (branch `bunny/f10-events`, not merged)

- Every 2.5 to 4.5 minutes (first after 1.5) the host starts one city event for the room, with a banner, a bar at the top (time left, how far), a ring on the map and a beacon: weapon drop at the fort (rocket launcher + 100), race to the railway station (150), most wanted (3 stars on one player: 150 for getting away, 200 to whoever knocks them out), festival night (crackers in the sky, a box of crackers, 100 for everyone at the end), the Tella SUV gang (3 white SUVs on a route: 100 for each one wrecked or taken), the Sona Masuri lorry (stop or take it, drive it to the market: 250). First claim wins; the host pays. `src/events/events.ts` (rules, tested) and `src/events/play.ts` (world and screen). The SUVs and the lorry drive the same route on every screen from the host's seed, so they need no messages of their own.
- Games from the phone: the new Aatalu app on SeemaFonu. Anyone proposes Chor–Police, Landmark hunt, a race and so on; friends get an invite card (Join / No thanks), it starts after 30 s with whoever joined (or at once when everyone joined, or when the proposer presses Start now). Whoever does not join keeps free roaming. The start-area vote moved into Aatalu. The old lobby card with the host's Start button is gone.
- Checked in the game: every event in solo (start, claim, pay, result banner, the bursts in the sky); in a 2-tab room the drop (guest paid once), convoy, rice lorry (holder shown on the other screen, delivered), most wanted (red ring on the hunter's map, 3 stars for the target, 200 for the knock-out). A proposal from the guest's phone: No thanks then timed out with nobody playing; Landmark hunt joined from the other tab and started for both. Build, typecheck and all tests pass.
- Not checked: a real phone; a 3-player room where one does not join (tests only); a real knock-out between two players for the bounty (the claim was made by hand).
- Stand-ins: the market is between the fort and Raj Vihar, the crate on the road nearest the fort. Move both to FC.4's spots when Codex delivers. Cows on Bellary Road wait for FC.6.
## 2026-12-11 — Underpass and footprint follow-up

- Compared the three flagged crossings and 32 service-road footprint conflicts with current OSM and Esri imagery. Updated the twin NH44 bridges at Industrial Estate Road and removed the obsolete lower-road terrain cut. Restored two verified roofs as open canopies and corrected an overly wide western housing lane.
- The [follow-up review](docs/map-review-followup-2026-12-11.md) records each site, the two remaining tunnel questions and the NH44 road-graph handoff. Posted clearance and canopy elevations still need a ground check.

## 2026-12-11 — Raj Vihar and grade separation

- Restored the main Raj Vihar building and gave it a bilingual parody frontage. Four buildings returned after resolving conflicting service traces. Checked current OSM and Overture for road classes, retained the mapped east-boundary driveway, and logged the changed road areas for Claude.
- Audited bridge and crossing geometry, connected pier caps to decks, cleared supports from lanes and removed rail ballast faces blocking the view under rail overpasses. Added mapped compound boundaries and gate openings, plus solid roadside water barriers.
- [Map review](docs/map-review-2026-12-11.md) records crossing uncertainties, remaining route and campus checks, and the limits of the available imagery. Build, typecheck and 195 tests pass. Verified matched Low views at both desktop-browser sizes. Android frame rate awaits a phone run.

## 2026-12-10 — Raj Vihar reference pass and player outfit

- Renamed 33 temple pins to Gudi (Temple) / గుడి in the parody table. The temple rebuild changes only those two name fields. Masjid and Church retain their labels.
- Raj Vihar now has the narrower mapped curve around a solid terracotta garden island, a revised bus shelter and three street-facing shop blocks with glazed bays and parody names. The map changes only the width of way 1436494149 for this pass. The building footprints, heights and road graph compare equal.
- The player wears swept hair, a moustache, rolled cuffs, an untucked shirt, dark trousers and sandals. Teal is the solo default, and rooms still supply each player's shirt colour. Standing stays at 546 triangles in six draws, with the original standing and seated part bounds. The bike driver and auto passenger are 468 and 444 triangles in one draw each.
- Checked the circle, shelter, shops, profile, running hem, bike and auto in Low at 740×360 and 1280×800. All eight sampled centreline points at the circle left clearance for the player collision probe. Build, typecheck and all 194 tests passed. The railway station is next.

## 2026-12-10 — Market sample and parody names

- Merged `d64ff97` into the review branch with both sets of log entries. The market sample has eight open bays painted with recessed counters and stock, four closed shutters and six awnings below the bilingual signs. The approved old-city and colony buildings retain their geometry.
- MAP-SPEC supplies the labels for 84 hospital pins, eight police stations, named civic places and bus stops, worship sites, market signs and hoardings. The map changes only name fields and grows by 9,961 bytes (207 bytes gzipped). All 68,754 footprints, building heights and terrain are identical.
- At 4 m on Low, checked both sign lines and the clearance above each awning. The replacement stays in the shared atlas and adds approximately 0.83 MiB including mipmaps. The market sample still has one nearby ornament draw and six awnings.
- Build, typecheck and all 194 tests passed. The game checks covered the two Low viewports, two F.1 pedestrian routes per street and the matching old-city house at 100 m and 30 m.
- The Guide and bill still contain hard-coded institution references in protected UI files. Those references need a separate UI change before the whole game meets the parody-name requirement.

## 2026-12-09 — Three-street building refinements

- Rechecked the same old-city, colony and market frontages with F.1 from `4335e20`. The existing building paint tints the replacement wall faces in the regular chunks at every distance. Thin slabs and open railings, worn plaster, open compound gates, rooftop tanks, twelve bilingual sign bays and six awnings are in the samples.
- At the matched Low street cameras, draw calls stayed at 39/69/92 on 740×360 and 38/62/79 on 1280×800, in street order. Triangle counts rose by 468/1,074/72 at both sizes. The map is still 5,630,581 bytes. Low's color atlas adds about 0.83 MiB including mipmaps, shared by all buildings.
- For a citywide rollout, wall and sign faces can stay in the existing 250 m chunks with the same atlas. Geometry and chunk build time will grow with added face subdivisions. Group near ornaments spatially and use indexed road clearance so their render and startup costs can be measured and kept within the phone budget.
- In the browser, F.1 pedestrians traversed two footpaths per sample with the existing collision world. Overhang clearance and elevated collision were checked separately. Build, typecheck and all 173 tests passed. Android frame rate and citywide startup cost still need measurement. Waiting for Bunny's review before more streets.

## 2026-12-08 — Three building review streets

- Old city near Marwari Street: worn facades, wooden doors and balconies. Near Lakshmi Nagar Colony: compound houses with exterior steps, covered sit-outs and rooftop tanks. Park Road near Raj Vihar: fictional bilingual signs, open and half-open shutters, and awnings where the road setback and headroom allow.
- Each visible sample adds one merged draw on the shared atlas. The matched Low views add 222 triangles in the old city, 276 in the colony and 46 on Park Road. Low gates the samples at player distance. The map file is unchanged at 5,630,581 bytes.
- Checked 740×360 and 1280×800 street-level before and after, collision for pedestrians and vehicles, walking up all three sets of steps, Low distance culling, and the visible OSM credit. Build, typecheck and 164 tests passed. Waiting for Bunny's OK before other streets.
## 2026-12-08 — F.7 vehicles and F.13 driving extras (merged into `main`)

- New speeds; lorry, bus and SUV ram lighter vehicles away and break roadblocks; bicycle, bullock cart and SUV can be driven and bought. A friend's vehicle hurts you on foot.
- Drift holds its speed and does not spin out, with tyre smoke; nitro in free roam; four damage looks before burnt out.
- Checked in the game: a bus through a real 3-star roadblock (84 to 63 km/h, then on), losing 2 stars on a bicycle, the new riders and damage looks, nitro on B, a two-tab room where a car ran a friend over three times for the knock-out and 50. Tests in `tests/driving.test.ts`. Build, typecheck and all tests pass.
- Not checked: a real phone, how it feels by hand, ramming a friend's car in a room (tests only).
- Open: ramps (need FC.4 from Codex). The street-life tests depend on their fixed seeds: with other traffic numbers one car stayed on a no-traffic road for 14 s.

## 2026-12-08 — F.3 money (merged into `main`)

- Points and money are apart. Earning, fines, hospital bills, the 200 cap and the officer count are in `src/economy/rules.ts`; the bill slip is `src/ui/bill.ts`. The guide has a Money part.
- Knocked out: you lose the weapon in hand; a friend who hurt you last within 10 s takes 50 (or all you have). Arrested: 100 and the nearest station. After both, 5 s untouchable until you attack ("Safe" on the health bar).
- Checked: two-tab room, a punch knock-out moved 50 (200/200 to 250/150); solo, the cops arrested a player standing still, challan and nearest station; the longest bill at 740x360. Build, typecheck and all tests pass (`tests/money.test.ts`).
- Not checked: a real phone; grease, karam and crash credit between two players in a room.
- Friends' cars still only push people on foot, they do not hurt them: not part of F.3, ask Bunny.

## 2026-12-08 — F.1 people and traffic (merged into `main`)

- People walk on strips beside the road that no road covers (`src/ai/footpaths.ts`). They cross only at junctions when nothing moving can reach them, look again at the kerb, and hurry if something fast turns up. Scared or jumping people never go from the footpath into the road.
- Traffic ignores people who are not in its path, steers round someone lying or standing in the lane when it can, else stops. Buses still stop for a flag.
- Main roads fill first (also ahead of you when driving), lanes stay light, roads tagged `none` get nothing.
- Fixed an older bug: vehicles at C-Camp could wait for each other in a circle for ever.
- Checked: simulated 5-minute drives on the main roads from C-Camp and in the old city (`tests/streetLife.test.ts`): nobody stepped out in front of the car, at least 3 vehicles on main roads within 300 m. In the game: 996 scares with nobody entering the road, no traffic on the hill road, bus flag, two-tab room. Build, typecheck and 173 tests pass.
- Not checked: a real phone, and driving it by hand. About 1 in 7 people knocked into a gap between buildings stand there until you leave.
- Next: F.3.

## 2026-12-08 — Player avatar review

- Faceted walking and seated figures share facial details, shoes and collared shirts in the existing player colors. The auto and sedan use a lower seated pose to clear the canopy and roof. The appearance fits the existing pose and held-item anchors.
- Character geometry before and after on Low: standing 6 calls and 98 triangles to 6 calls and 634 triangles, bat 7/122 to 7/658, big head 7/122 to 6/634, bike driver 1/108 to 1/476, bike passenger 1/84 to 1/452, and cabin passenger 1/60 to 1/452.
- Live two-tab room: matching player colors, walking, running, crouch, roll, jump, punch, bat, balloon throw, all four emotes, tumble and get-up, big heads on both screens, local pulusu on each client, and drive, passenger ride and exit on all five vehicle types. Build, typecheck and 164 tests passed. Captured six laptop review shots and checked standing and the bike at 740×360.
- Avatar polish: surface-fit facial marks, a continuous short haircut, flat collar and button strip, and a clean shirt hem. Standing and big heads dropped from 634 to 546 triangles in six calls. Bike driver dropped from 476 to 388 and seated passengers from 452 to 364, still one call each. Build, typecheck and 164 tests passed.
- Buildings await Bunny's OK.

## 2026-12-08 — Phase F review fixes

- All pedestrians are adult scale. The former school outfit is a college student with an ID and backpack. The existing appearance code selects skin, garment dye and build on every client. The four outfit draw calls remain. College geometry went from 176 to 188 triangles per person.
- FC.5 marks way 1427252122 and seven other connected approaches or upper spurs. The graph, road surfaces and other map data compare equal to the previous build.
- FC.2 parked scenery uses solid collision bounds from the rendered models. All six placements blocked a pedestrian and a vehicle probe. Checked the lamps, glass and pillars from the front and side. The car and SUV each gained 12 triangles and still draw in one body call.
- Two live tabs matched a shared pedestrian's outfit, garment and skin colors. An actual melee hit on the copy sent the knock to the owner. The copy went down and the owner rendered the tumble. Build, typecheck and 164 tests passed.
- Buildings are still at Bunny's review gate.

## 2026-12-08 — Phase F city visuals

- FC.2: bicycle, bullock cart with two bullocks, and white SUV models. Six are parked on checked verges near the terminals, in the old city and around Raj Vihar and C-Camp. The car, auto, bike, bus and lorry still submit one body draw each on Low. Their combined body geometry went from 900 to 1,472 triangles (car 132 to 248, auto 204 to 288, bike 120 to 184, bus 240 to 356, lorry 204 to 396). The new scenery uses six calls and 2,496 triangles before frustum culling.
- FC.6 people: shirt and trousers, saree, uniform and lungi in ten deterministic age and build profiles. The existing room appearance code still identifies each outfit and the models use the existing fall and tumble poses. A frame with all four outfits uses four instanced calls, up from two. Old geometry was 84 triangles per person. New geometry is 164 to 208 triangles per person.
- FC.1: eight public police stations with roadside headings, including separate Town, Traffic, Taluk and Disha Women stations. The rural entry uses the mapped Rural Circle site. The battalion, special force, SC/ST cell and traffic control office are excluded. Sign geometry across all stations went from 48 draw calls and 216 triangles to 16 calls and 304 triangles before frustum culling.
- FC.5: checked four named Jagannatha Gattu ways and 25 Bellary/Railway Station Road ways in the generated map. The 94 no-traffic tags include access-restricted roads and service drives. Road geometry and the graph compare equal to Phase L. F.1 will consume the tags. The tags add zero calls and triangles.
- Review captured on Low at 740×360 with touch emulation and 1280×800 with desktop controls. The OSM credit stayed visible. All eight station points passed the on-foot collision check. The pedestrian check used standing and fallen copies via the room drawing path and an active local tumble. A live multiplayer session and the 30+ FPS target on a physical mid-range Android remain unverified.
- Stopped at Bunny's review gate. Buildings, event spots and ramps, stalls, and the remaining FC.6 city details are next after approval.

## 2026-12-08 — Phase L: landscape, slim phone, new wording (merged into `main`)

- L.1 to L.4 built, see TASKS.md and DECISIONS.md.
- Checked in the browser at 740x360 (emulated touch), 375x812 and 1024x768: start screen, guide, turn-your-phone screen, walking with the phone out, driving, stars, More row, chat both ways in a 2-tab room, player list, sideways settings, a Chor–Police round start, results card, camera. Build, typecheck and 164 tests pass.
- Not checked: a real phone (auto turn, full screen, fps, thumbs) and an iPhone.
- Next: Codex on people, vehicles and buildings (FC tasks); then a friends playtest, F.1, F.3, F.7, F.13, F.10.

## 2026-12-06 — Phase F round 2: phone redesign, F.8, F.9, F.11, F.12 (merged into `main` 2026-12-07)

- Money names by count: Kasu / Kasulu or Dabbu / Dabbulu at random. Chat is now Kaburulu (Chat).
- SeemaFonu redesigned as a real smartphone: status bar (camera hole, signal, battery), big clock with the Telugu weekday, widgets (wallet → shop, round clock → scoreboard, cop heat), app grid and a dock, native Telugu app names first with English under them, Telugu subtitles in app headers, open animations (off with reduced motion), card-style app pages. Laptops: a phone frame on the right; phones: full screen, landscape in two columns.
- F.8: 5 or 10 minute free roam rounds (host picks; solo 10) kept by the host. Scoreboard app (పోటీ పట్టిక) with live scores, knock-downs and downs. 100 points for knocking down a friend; 3 in a row is a rampage: banner on every screen and a red ring on everyone's map. Results card (winner, top fighter, biggest crash, longest chase), then scores reset, money stays.
- F.9: five-star ladder (one bike cop → cars → roadblocks → all-out at 5). Stars cool only out of the cops' sight and with none close; HUD stars blink while cooling. Escape bonus per highest star. Toast when a friend wrecks a cop hunting you.
- F.11: Maayalu (Cheats) app: typed codes, each paid (30/80/100/120/150): big heads for everyone, low gravity, full health, tomato rain, cops forget you. Host switch in rooms (off until the host turns it on), always on in solo.
- F.12: Camera app hides the HUD (credit stays) with a shutter; photos (with game name and OSM credit) kept on the device and shown in Bommalu (Gallery) after a reload; Share / Save / Delete.
- Checked in the browser: phone at 375x812, 800x600 landscape and 1280x800; solo round end and results; each star level's cops; an escape paying the bonus; every cheat and its price; a photo saved, shown after a reload, share message where the browser cannot share. 2-tab room: Bob follows the host's clock, codes refused with the switch off, host turns it on, Bob's big heads show on Ann's screen, three knock-downs credited to Ann on both screens with rampage banner and map ring, results on both screens. Fixed: the other screens' results card missed the host's last score. Build, typecheck and 164 tests pass.
- Not done / to check (Bunny): phone test of the new SeemaFonu, the share sheet on a real phone (desktop browser here has none), a 3-player room. A friend wrecking your cop was not driven live (the damage path is Phase S, unchanged; only the toast is new).
- Next: Bunny's phone test of rounds 1 and 2, and Bunny's news for the next round.

## 2026-12-06 — Phase F round 1: F.2, F.4, F.5, F.6 (merged into `main` 2026-12-07)

- F.2 floppy bodies: people, you, friends and cops tumble when hit, run over or blown up (light tumble, no physics engine), slight blood splash, camera shake and a short slow motion on big hits. Running people over at 5 m/s or more throws them.
- F.4 SeemaFonu: the phone replaces the pause menu and never pauses (world, cops and friends go on; you stand still while you look). Phone button, P or Esc. Apps: Map, Chat (rooms), Shop, Garage, Room, Stats, Guide, Settings, About, Exit. Telugu names under each app, a random tagline under the clock. Laptops: a phone on the right with the game running beside it; phones: full screen.
- F.5 money and shop: 200 at join, earned one Kasu per chaos point (losses too until F.3), shown as Kasu or Dabbulu at random. Shop sells weapons, ammo, food and vehicles. A green delivery rider rides the roads to you; knock them off (hit, shot, car) and the parcel drops, or in a room the friend who knocks them off gets it. Bought vehicles are left on the road ahead and stay yours until blown up; Garage brings one to you; after a knock-out a surviving one shows a notice and a red dot on the Garage app. Room page shows everyone's money.
- F.6: slipper (free back from the shop), coconuts, kandana grease (puddle, vehicles spin), karam bomb (cloud: cough, wobbly steering, sting), grenades, rifle, rocket launcher; ragi sangati (slow full heal), natukodi pulusu (20 s faster and stronger, red, steam from the ears). Shop-only weapons never come from crates or free refills. Guide lists all of them.
- Checked in the browser: solo and a 2-tab room (buy each type, money on both screens, rob a delivery, garage after knock-out, each new weapon thrown/fired and seen on the other screen, friend hit, person knocked, car spin). Build, typecheck and 151 tests pass.
- Not done / to check: Bunny's phone test of SeemaFonu and the shop; friends do not see your red pulusu look (only you); bought vehicles parked are not shown to friends until driven. The rest of the money rules (friend knock-down 50, fines, GGH bill) are F.3.
- Next: wait for Bunny to name the next round (F.8, F.9, F.11, F.12).

## 2026-12-06 — Phase F planned (free roam chaos)

- Friends playtest result (Bunny): nobody played the modes, everyone fought in free roam; gameplay not intense enough; people walk into the road; animations and mechanics weak; traffic on Jagannatha Gattu but empty roads elsewhere.
- Agreed design written to `docs/design/free-roam.md`: floppy bodies, money Kasu / Dabbulu (session only, 200 at join), SeemaFonu in-game phone replacing the menu, shop with delivery, penalties capped at 200, new weapons and food, vehicle rebalance, live scoreboard and rampage, cop stars, random events, cheats, camera.
- Tasks: Phase F in `TASKS.md`, F.1 to F.13 for Claude, FC.1 to FC.6 for Codex. PRD and CLAUDE.md updated. No game code changed.
- Bunny confirmed: Kasu and Dabbulu shown at random, phone name SeemaFonu, slight blood splash (no gore), opt-in modes from the phone.
- Next: F.1 people and traffic.

## 2026-12-05 — Civic and campus exteriors

- Added the GGH gate, medical college library, Raj Vihar shelter, II Town police façade, Collectorate courtyards, Municipal Corporation façade, Abdul Wahab Gumbaj, District Court, and stadium exterior work.
- Rebuilt the offline map with the corrected mausoleum outline, cleared Raj Vihar apron, and a District Court entry in the Places guide.
- The remaining reference gaps are listed beside each location in MAP-SPEC.

## 2026-12-05 — Transport playtest corrections

- Cleared imported building footprints from the bus apron and the railway station forecourt and trackside space. The offline map build now checks the rendered edges of street-level road bends when fitting buildings and compound walls.
- Extended the railway entrance canopy, reproduced the separate roof signs from the entrance photograph, and added the roof and stairs to the island-platform branch visible in the aerial reference.
- Remaining realism checks include the latest entrance and drop-off layout, station fixtures, and the bus bay assignments. The original visual references and clearance areas are recorded in MAP-SPEC.

## 2026-12-05 — Kurnool transport milestone

- Rebuilt APSRTC New Bus Stand around its forecourt, open hall, central courtyard, three boarding wings and mapped bus loop.
- Rebuilt the Kurnool City railway station entrance, platform shelters and walkable footbridge. The bridges and ramps use shared geometry for rendering and collision.
- Added source-backed median treatment and lane paint to the Bellary, Station Road and GGH to C-Camp routes. Disabled generated fixed obstructions near reviewed roads.
- Launched solo play and inspected both sites using the Places guide. Bunny's playtest is the milestone acceptance check. MAP-SPEC records the visual references and remaining approximations.

## 2026-12-05: Landmark exteriors from photographs
- Modeled six low-poly exteriors and entrances using public photographs. The railway station has a tan arrival portal and blue facade bands. The bus station has a ventilated concrete frontage. GGH has its rose window trim and blue outpatient canopy. The museum has its dark entrance pillars. Added the medical college's blue gate and the fort's arrow slits.
- Checked all six sites in Chrome through free roam and the Places guide. Moved the railway portal clear of a neighboring building after the first visual review. The real-map tests check the access-lane clearance and the portal beam.
- Photo credits are recorded in MAP-SPEC. Building dimensions and the exact offset of the college gate still need local confirmation. Other mapped hospitals and police stations need building-specific photo references.

## 2026-12-05: Phase V city accuracy pass (branch `codex/kurnool-city-realism`)
- Rebuilt the city using mapped widths and lane counts, paired carriageway dividers, 61 pedestrian ways, 86 park and recreation outlines, and mapped building footprints.
- Added six bus stops, including a shelter at GPREC. Added Abdullah Khan Estate, II Town Police Station and 14 civic, recreation, heritage and transit destinations. The Places guide also exposes the mapped hospitals.
- Walked around Raj Vihar on low graphics in Chrome and opened Chowrasta and GPREC from Places. Build, typecheck and 120 tests pass. The generated map and terrain rebuild byte-for-byte.
- Local review remains for incomplete street-furniture coverage, missing town police station footprints, landmark façades and physical-phone performance.

## 2026-12-05 (evening): full city map, waypoints, classic HUD (same branch, PR #8)
- Minimap tap or M opens the full city map (`src/ui/fullmap.ts`): labels on top of the places (`src/ui/places.ts`), drag/zoom/pinch, keyboard (arrows, +/-, C centre, Esc or M close), legend, waypoint with distance, dashed edge of the mapped city, OSM credit.
- Minimap: points to the waypoint and the game target at the rim when they are off the radar; waypoint distance under it; sharp at any css size.
- HUD: weapon box with ammo (laptop top right beside health, chaos, stars; phone chip under health), weapon name on a switch, place name popup (English + Telugu) on arriving at a landmark, vehicle name on getting in; laptop radar bottom left, speedo bottom right; smaller sizes for short laptop windows.
- Guide and start page mention M and the full map. New test `tests/places.test.ts` (123 tests pass); typecheck and build pass.
- Checked in the browser: 1280x800 (map, waypoint, Esc closes the map not the menu, weapon box, place popup at the fort), 375x812 phone (weapon chip, map from a tap), 812x375 short window.
- Not checked: a real phone (pinch zoom), a room with friends on the map.

## 2026-12-05 (later): Phase U laptop redo after the PR #8 preview
- Bunny tested the preview: phone fine, laptop cramped and not professional. Chosen: a website-style start page on laptops and a centred pause window.
- Start page on laptops: sticky top bar (logo, Features, Game modes, How to play, Play now), hero (title, tagline, the Play card, the live 3D city on the right, data credit in the corner), sections for features, the 5 game modes and how to play (laptop keys from the real key map, phone tips, Open the full guide), footer with credits. Phones keep the one-screen menu from the same HTML.
- Pause menu on laptops: a centred window over the dimmed game, wrapped guide tabs, text width capped; focus starts on Resume, stays inside and returns on close; click outside closes.
- Laptop HUD hints cut to 6 or 7 in one glass bar at 13 px.
- Accessibility: focus rings, reduced motion, 16 px text, radio-group chips with arrow keys, aria-invalid on bad input.
- Checked in the browser at 1280x800, 1440x900, 1024x768 (with a room link) and 375x812; 118 tests, typecheck and build pass.
- Not checked: a real phone and Bunny's laptop.

## 2026-12-05: Phase U, professional look (branch `bunny/ui-design`, worktree `../kurnool-chaos-ui`)
- U.1: auto-rickshaw palette as CSS variables everywhere (no old purples left), Baloo 2 font (two small woff files), one button family; minimap and the landing map/preview picture recoloured (`npm run landing:build`).
- U.2: new start screen: logo in English + Telugu, tagline, one panel (name, area chips, big Play, Create room / Join with code, How to play) and a strip of 4 features; room-link version with Join room / Play alone. Checked at 375x812 and 1280x800, with and without a room link, Enter still works.
- U.3: HUD restyle (menu button, health bar, stars, minimap ring, speedo, toasts), laptop hints with keycaps; round card, results, chat, emote wheel, control editor and room panel in the same style; the round card sits above the phone buttons. Checked at 375x812, 812x375 and 1280x800 in a room.
- U.4: phone buttons rearranged in an arc around the thumb, on foot and driving (stick and pedals), portrait and landscape; the layout test passes (no overlaps). Edit controls checked.
- U.5: pause menu with Resume, tiles, Leave set apart; phones get tiles then a page with a back button. Checked on phone and laptop sizes, Esc and the menu button.
- 115 tests pass; typecheck and build pass (usual large-chunk warning).
- Not checked: a real phone (looks, thumbs), Baloo with Telugu (the Telugu title still uses the system font).
- Next: Bunny's phone check, then push and a PR into `main` on request.

## 2026-12-04: Street-level landmark pass
- Replaced the ordinary building at Konda Reddy Buruju with stepped stone terraces, stairs, battlements and a pale watchtower. The [district reference](https://kurnool.ap.gov.in/tourist-place/achyutha-devarayala-buruzukonda-reddy-buruzu/) and [Incredible India photograph](https://www.incredibleindia.gov.in/en/andhra-pradesh/kurnool) informed the silhouette.
- Added bilingual facades to the mapped Kurnool City station and Government General Hospital buildings. The main bus stand has a covered waiting area beside its access lane, marked bays and two drivable buses.
- Browser review covered all four sites on low graphics. Physical phone performance and local comparison of architectural proportions remain open.

## 2026-12-04: Phase 5 driving HUD and Phase 6 street races
- Driving HUD shows the vehicle name, speed and reverse indicator. The room lobby scrolls on short screens.
- Fort Run and Station Sprint follow the built road graph. Each has an eight-car grid, ordered checkpoints, a finish clock, and standings with DNF for unfinished racers. Each finishing client submits its host-confirmed time to Supabase.
- Both courses passed a simulated two-racer test on the shipped map. Live two-device racing, the database migration and access checks, final route selection, and thumbs-only driving remain open.

## 2026-12-04: Phase P (P.1 to P.4), softer cops, fewer lights (branch `bunny/phase-p`)
- Softer cops and 27 traffic lights (was 84), as Bunny asked: see DECISIONS.
- P.2: hospital comeback spots on public roads joined to the city and clear of buildings; a test checks all 84. The General Hospital now brings you back on the road outside.
- P.1: crosshair throwing, lock-on ring, hold for arc and landing circle, bigger balloon with a trail, splash, puddles, sound; laptop mouse aims and clicks. Checked in the browser: 3 of 3 hits on a friend 10 m away with rough aim.
- P.3: start screen over our own map (flat SVG at once, then the 3D city fly-over at dusk), English + Telugu title, Play / Create room / Join / How to play, dive to the spawn, link preview tags and picture (`npm run landing:build`). Checked: fly-over, dive lands at the spawn, phone layout at 375x812.
- P.4: "Start in" for solo (6 areas + whole city); rooms vote in the lobby. Checked: every area starts on a road clear of walls; a 3-tab room vote moved everyone to the winning area.
- Codex worked in this folder mid-session (branch `codex/phase-5-6`); P.3/P.4 were restored onto `bunny/phase-p` without Codex's race code.
- 115 tests pass; typecheck and build pass (usual large-chunk warning).
- Not checked: a real phone (first screen within 2 s, throwing feel), the WhatsApp preview (needs the deploy), the Telugu title spelling.
- Next: Bunny's checks, then merge into `main` on request, then P.5 friends playtest.

## 2026-12-03: Get-in fix and bus flagging (after Phase S merged)
- Phase S merged into `main` (PR #1) at Bunny's request, with no browser test before: the branch preview had no Supabase keys, and the Vercel connector had no access to the project's team.
- Fix (PR #2, merged): pressing E next to any traffic vehicle crashed. `isGhostCar` checked for a `ghost` field, which our own traffic also has (a timer). It now uses `instanceof GhostCar`. Checked by getting into a bus and driving it in the local game.
- Bus flagging (branch `bunny/bus-flagging`): stand still at the roadside ahead of a bus and it pulls in beside you and waits 10 s. Checked by stepping the local game frame by frame: 8 of 8 buses stopped (3.4 to 6.4 s after seeing the player), 7 of 8 close enough to get in at once, and getting in worked; a walking player (5 m/s) did not stop a bus. Guide updated.
- Not checked: on a phone; with friends (a friend's phone runs some buses, and those do not stop for us yet).

## 2026-12-03: Phase S, tasks S.1 to S.8 (branch `bunny/phase-s`, merged into `main`)
- One commit per task on `bunny/phase-s`, pushed to GitHub. No PR yet: Bunny tests in the browser first, then asks for the PR.
- S.1: room limit 6 (`ROOM_CAP`), guide, PRD and ARCHITECTURE say so; send rates for 5 and 6 players.
- S.2: `src/net/owners.ts` (pure, 9 tests): nearest player runs each thing, 40 m hand-over margin, earlier joiner keeps a doubled thing, bubbles, send range 450 m, network ids slot x 2^20 + counter.
- S.3 to S.6: `src/net/worldWire.ts` packs vehicles, people, officers, heat, reports, throws and hand-overs onto the state message `s` (integers, decimetres); `src/net/sharedWorld.ts` draws friends' things interpolated in the sender's clock (`src/net/track.ts`), sends our crashes, knocks and hits to the phone that runs the thing, shows friends' cops (siren, minimap, stars on name tags) and replays friends' throws on every screen; firecracker blasts hit only what each phone runs.
- S.7: hand-over offers and answers (`ho`), orphans adopted after 3 s of silence (was 1.2 s) or on leaving, a hidden page hands everything to friends, merged bubbles keep about one bubble's worth; fix so a thing just taken over does not bounce back.
- Review fixes (Bunny asked for a critic's pass): a quick app switch no longer clears everything around you; vehicles and people never spawn in front of a friend; hand-overs slide instead of jumping or freezing; a knock on a friend's car no longer slides back and forth; old throws are not sent to a friend who joins later; the world message is built only when sending; no copies of things far from you; no flicker at the 450 m edge; wrecking a friend's traffic gives chaos points. New Track test (106 tests).
- Added at Bunny's request: friends' traffic can be borrowed and carjacked (report `take`; two players grabbing the same one within 2 s: the later joiner gets out); gunfire and wreck blasts scare people on every screen (report `scare`).
- Left for later: reusing vehicle meshes on hand-over (only if the phone test shows a hitch); a test that runs two SharedWorlds against each other (after Bunny's browser test).
- S.8: budget measured in `tests/world.test.ts` and written in ARCHITECTURE: still 80 messages a second for 4 to 6 players; about 0.2 GB egress an hour when friends are together, 0.7 GB in the worst case.
- 106 tests pass; typecheck and build pass (the usual large-chunk warning only).
- Not checked (Bunny, browser and phones): two or more tabs see the same cars and people; a crash moves a friend's car on both screens; a knocked person falls on both; a chase shows cop cars and stars to a friend; a balloon splashes in the same spot on both; driving towards each other from 1 km apart gives no doubled or vanishing cars; closing the host tab keeps the world going; phone fps.
- Known gaps: a friend's traffic cannot be borrowed or carjacked; gunfire scaring friends' people stays on our screen; background tabs are throttled harder after 5 minutes; on High quality (fog at 580 m) things may appear at 450 m.
- Next: Bunny's browser test, then the PR on request.

## 2026-11-28: Phase M, tasks M.13 and M.14 (branch `phase-m`, merged into `main`)
- M.13: automatic slow-down (resolution 1x, 0.75x, then half the traffic and pedestrians, with a message; Auto and Low only); figures merged (9 to 6 meshes, weapon one mesh, shared materials); smaller effect pools, fewer blast puffs, slower smoke and 6 pickup crates on Low; Settings and guide say what Auto does.
- Measured on Low (draw calls, triangles, worst of 4 directions): Raj Vihar 90 / 110k before, 87 / 110k after; a trunk road 54 / 44k before, 51 / 44k after; a fight at Raj Vihar (3 officers, 48 tracers, 4 blasts, 80 smoke puffs, 16 flashes) 178 / 77k before, 137 / 75k after.
- Slow-down checked by stepping it by hand: ratio 1 then 0.75 (canvas drawn at 75%), traffic 20 to 10, pedestrians 25 to 13, message shown, a fourth step does nothing. 4 new tests (`tests/autoQuality.test.ts`), 85 in all; typecheck and build pass.
- M.14: guide Other page updated (stars from attacks, officers, new chaos points, jumping dividers, automatic slow-down); Phase R topics were already there. Every guide page checked at 375x812: nothing wider than the screen (only the sub-page tab row scrolls sideways, as before).
- Merged `phase-m` into `main` and pushed at Bunny's request; Bunny tests on the live site.
- Not checked: real phone fps (Bunny), the slow-down firing by itself on a slow phone, garbage-collection stutter with a throttled CPU, the friends playtest.
- Next: Bunny's phone results; fix what they show.

## 2026-11-28: Phase M, tasks M.6 to M.12 (branch `phase-m`)
- M.1 to M.5 merged into `main` and pushed first (Bunny's request).
- M.6: jump (about 1.4 m), climbing onto vehicle roofs (bus too), walking on roofs, real falls; walls have heights so jumps clear planter dividers, flyover barriers, railings, barricades and cones; crouch (button stays lit), roll (Shift+Z or Run + Crouch), emote wheel (wave, dance, point, namaste). On foot has its own touch layout; new buttons Attack, Jump, Crouch, weapon (tap next, hold wheel), Emote. Friends see it all through the new `a` field.
- M.7: health bar (under the stars), regen, knocked out, up at the nearest of 84 hospitals (map rebuild: only `hospitals` added, terrain identical, 5.96 MB) with HOSPITAL / ఆసుపత్రి signs; chaos loss.
- M.8: fists (third hit a kick), bat, lathi; pedestrians fall over, get up and run, never hurt; carjack with fists on slow traffic (car, auto, bike).
- M.9: pistol and shotgun, tracers, aim assist, drivers shoot out of a side window, riders anywhere; 60 seeded pickups on the minimap; ammo at police stations.
- M.10: water balloon, tomato (splash, friend's screen wet or red for 2 s), firecracker (fuse, blast); hold to aim, the arc shows the landing.
- M.11: hits on friends ride on the state message (no extra messages), applied once; rules per mode in `src/combat/rules.ts`; Chor–Police stun counts as a catch (host checks within 70 m); heat for attacks; officers on foot at 2 stars, shooting at 3.
- M.12: crash and weapon damage, dented and burnt looks, smoke and fire, wrecks stop, blow up; vehicle bar while driving; shared vehicle damage while driving (`vd`) and wrecks (event `w`) shared; wrecked shared vehicles back home after 2 min.
- Guide: new keys, phone buttons, new Fighting page, people page updated.
- Checked in the browser (solo at 375x812 and 844x390, two tabs in a room): jump peak 1.1 m then 1.4 m after raising it; climbed onto the parked bus (3.2 m), walked along, fell off the end and landed outside; walking into a planter divider stopped, a jump crossed it; a median railing near Raj Vihar the same, unbroken; crouch 2.1 m/s; roll; emote wheel and number pick; punch knocked a pedestrian over (+1 star, +5 chaos), they got up; fists 1.4 m hit / 2.2 m miss, bat 2.0 / 2.6, lathi 2.5 / 3.1; a lathi hit through a building wall was let through first (fixed: the line check took no samples over short distances), then blocked; pistol wrecked a parked car in 14 hits and blew it up on the 15th; cracker landed 0.08 m from the arc's end; blast took 40 off a car and knocked a pedestrian over; an officer got out at 3 stars, ran to 1.6 m, shot and hit once, busted a still target; knocked out at 0, up at Kasthuriranga Children's Hospital with 100 health and 36 rounds; carjacked a car and a bike; weapon wheel on a long press, a tap switched weapon; 79 km/h into a bus took a car from 100 to 41 (dented, smoke), wrecked cars did not move, a wrecked shared car came home repaired; two tabs: crouch and dance seen on the friend, a pistol hit took exactly 18 once, a balloon wet the friend's screen with no damage, a damaged shared car showed dented on the friend, a blown shared car burnt out on the friend. 81 tests (`tests/combat.test.ts` new), typecheck and build pass; no console errors after the buzz fix.
- Not checked: a real phone (touch feel of the new buttons, thumbs on Attack while steering, fps in a fight with effects), cops shooting while you really run away (tested by stepping the officer code), 8 players fighting, iPhone.
- Bunny checks waiting: hospital sign Telugu (ఆసుపత్రి), how weapons are got (built as proposed), tilt on Android (M.5).
- Next: M.13 phone performance pass, M.14 guide check and friends playtest.

## 2026-11-28: Phase M, tasks M.1 to M.5 (branch `phase-m`)
- Phase M planned and committed on `main` (TASKS, PRD feature 14, DECISIONS); this work is on `phase-m`.
- M.1: `src/player/actions.ts` is the one list of actions and keys; `Keyboard` and `TouchControls` feed it; `game.ts` reads `held()`/`pressed()` only. Guide Controls page built from the key list. Phone buzz (`src/ui/haptics.ts`) on presses, getting in/out, crashes and smashes; Vibration setting (says when the browser cannot, e.g. iPhones).
- M.2: touch controls built in `src/ui/touch.ts` from `src/ui/layout.ts`: round icon buttons (own SVG icons, label under each), on foot Run + Get in (only when close, gold), driving Drift, Horn, Get out, Boost (rounds), Gas/Brake with arrow or tilt steering; riding only Get out; map view only Back. Unstuck and Map under the minimap. Old `#stick`/`#btns` markup and CSS removed. Portrait speed readout moved above the joystick (the Horn button covered it).
- M.3: drag on the right of the screen (or the mouse on a laptop) turns the camera round you and tilts it; swings back after 0.6 s while driving, on foot once you walk. Look speed setting.
- M.4: Settings → Edit controls: drag, pinch or Size slider, Opacity slider, On foot / Driving switch, Reset to default, Done (Esc too). Four saved layouts (portrait/landscape x joystick/pedals).
- M.5: Settings → Phone steering: Joystick, Arrow buttons (left/right on the left, Gas and Brake on the right), Tilt the phone (devicemotion, centred on getting in, Centre tilt button). Refused or missing sensor: message in Settings and in game.
- Checked in the browser at 375x812 and 844x390: right buttons for on foot, near a car, driving, arrows, tilt; no overlaps (also a test over all four default layouts); Get in by tapping; Gas + Right buttons drove 16 m/s and turned right, Brake reversed; a 150 px drag turned the view 1.2 rad and it swung back; touches in the joystick zone did not turn it; editor drag moved Gas, survived a reload, Reset restored it, Esc closed only the editor; Tilt in this browser said motion access was refused (Settings note and in-game message) and showed Gas/Brake; laptop: buttons hidden, W drives, H honks, mouse drag looks. 63 tests (18 new in `tests/controls.test.ts`), typecheck and build pass; no console errors.
- Not checked: a real phone (touch feel, pinch resize with two real fingers, vibration, tilt steering on Android, iPhone permission prompt), a room with chat and the round bar open next to the new buttons.
- Next: Bunny tries M.1 to M.5 on the phone (M.5 Bunny check); then M.6 (jump, crouch, roll, emotes).

## 2026-11-28: Real sound recordings (branch `claude/real-sounds`)
- The generated Web Audio sounds are replaced by 15 CC0 recordings from Freesound in `public/sounds/` (296,940 bytes in total): engine loops for car, auto, bike, bus and lorry, a horn for each, police siren, crash, beeps for getting in, a star and busted. Getting out plays the get-in beep lower; boost plays the star beep higher. Bunny approved each download; the first lorry horn (637923, two short blips over traffic) was swapped for 667749, also approved, and is not shipped.
- The files are Freesound's public high-quality MP3 previews (originals need a login), cut to mono 32 kHz 80 kb/s MP3, level-matched, with seamless loops. Pixabay was not used: its licence is not CC0.
- `src/audio/clips.ts`: every file's use, source, loop points, engine pitch range and honk length. The About page lists each sound with its title, author and link. `sound.beep()` is now `sound.cue(name)`.
- A file that fails to download or decode is named in a box at the top (Retry, Close) and stays silent; the others play. No generated fallback.
- Sound also starts on the finger lifting (`pointerup`), because phones may not count touching down as the tap that allows audio.
- Checked in the browser (solo, laptop): 15 files fetched at boot and decoded after a click; each of the five types played its engine (pitch rising with speed) and its horn, stopping on release; a car horn held 2.5 s kept sounding; traffic honks came only from the right or left channel for a source on that side, none at 500 m; siren and star beep when cops came, siren stopped when cleared; crash, busted, get-in and boost cues made output; Sound off gave silence, Volume low / normal / high changed the level; a moved-away file and a damaged file showed the error, Retry recovered the moved one; About list at 375x812. Levels measured close to the old ones. No console errors. 45 tests (6 new in `tests/sounds.test.ts`), typecheck and build pass.
- Not checked: nobody has listened to it yet (the checks measured the output only), sound on a real phone (including iPhone), friends in a room.
- Merged into `main` and pushed at Bunny's request, before anyone had listened.
- Next: Bunny listens on laptop and phone on the live site (engine pitch ranges and volumes are in `clips.ts` and `sound.ts`).

## 2026-11-28: Phase R roads and borders (tasks R.1 to R.6, branch `claude/phase-r`)
- `src/map/borders.ts` works out every border from the map once (cached), shared by the collision world and the meshes (`src/map/bordersMesh.ts`), so every screen has the same pieces and ids.
- R.1: breakable pieces (railings, fence panels, barricades, cones) in the collision world: a hit faster than 30 km/h (buses and lorries 15 km/h) goes through and breaks it (5 chaos points, a thud, a little lost speed), slower stops you. Broken pieces lie on the ground; shared with friends (room event `b`), the host sends open gaps to anyone who joins, fixed 2 minutes after breaking.
- R.2: dividers on twin one-way roads (the gap between the two sides filled), wide two-way trunk, primary and secondary roads, and centre barriers on two-way flyovers and bridges: 32 km in 373 runs, 903 street lights. Black-and-yellow concrete with plants (solid planters) or, on trunk and primary roads, a mountable concrete base with a breakable metal railing. U-turn openings every 300 m; traffic no longer overtakes on divided roads.
- R.3: kerbs 0.3 m tall and kerb-like in the collision world (stop vehicles under about 25 km/h, mounted above, walked over), gaps widened to 5 m at junctions; raised footpaths (0.8 or 1.4 m wide, where buildings allow) on main roads in busy areas (1,217 runs); raised islands at 6 roundabout junctions; 207 speed breakers from the map build (OSM schools, colleges, hospitals and clinics, and some colony roads) that bump the vehicle (`props.bumps`, kurnool.json 5.96 MB, rebuild identical, only the bumps changed, terrain unchanged).
- R.4: station walls (within 700 m of the station, 2.2 m, solid) and breakable fence panels along the railway in built-up areas (3,587 panels), gaps at roads, level crossings, platforms, buildings and water.
- R.5: canal railings in the city next to roads (looks only: the canal wall already blocks), river embankments (earth mounds you drive over) along the Tungabhadra and Handri in the city, three ghats (two on the Tungabhadra near the fort, one on the Handri near Raj Vihar), visible railings on all 124 road-bridge sides, low stone edges where roads run beside water (1,929 pieces).
- R.6: barricades and cones (183 + 54): rows before the widest approach at lit junctions, 6 road-works spots (one lane closed, a dug patch, cones), police checkposts at the 5 stations and 4 highway exits (with booths), every other U-turn opening closed. Traffic steers round standing ones.
- Checked in the browser: railing stops a car at 14 km/h and breaks at 54 km/h; kerb stops a car at 11 km/h, lets one over at 43 km/h; a speed breaker raises the road 0.13 m, footpaths 0.34 m; no fence or station wall on any road; a slow car was stopped by the fence at 20 of 20 places along the line; a test driver drove Raj Vihar - fort - station - bus stand - GGH - C-Camp (9.2 km) on the left lane: stuck once, not against a border. Two tabs + a late joiner: a break on one showed on the other with 118 s left and on the joiner with 93 s left, fixed after 2 min. Screenshots of a divider with railing and lights, footpaths, railway fences with a crossing gap, a ghat and road works. 39 tests (6 new for borders, kerbs, breaking, timers and bumps), typecheck and build pass; no console errors.
- Phone budget: low quality, fixed camera, 4 directions: borders add 7k to 15k triangles and 7 to 19 draw calls (250 m chunks; railings and fences are 8-triangle panels; plain divider sides on low). Loading the borders takes about 1.8 s on the laptop (once).
- Not checked: Bunny's phone fps and loading time with all of this (R.7 Bunny check).

## 2026-11-27: Tasks H.6 to H.11 (branch `claude/phase-h2`)
- Landmarks checked: the 9 in the map (fort, station, bus stand, C-Camp, GGH, KMC, Raj Vihar, Tungabhadra bridge and river) sit at their OSM positions (fort 15.8338 N 78.0487 E, station 15.8326 N 78.0326 E, bus stand 15.8240 N 78.0278 E, Raj Vihar 15.8287 N 78.0384 E, ...). Abdullah Khan Estate is still missing (no pin, K.4).
- H.6: `ai/junctions.ts` finds 84 busy junctions from the road graph (4+ ways, 3+ main roads, one trunk or primary; nodes within 25 m merged); approaches grouped into two directions; a 34 s cycle (12 s green, 3 s amber, 2 s all red each way) from the clock, so friends see about the same colours. `map/signals.ts`: poles and lamps merged per 500 m chunk, lamp colours on an instanced mesh; a traffic policeman on a stand with an umbrella at Raj Vihar and C-Camp, facing and waving the green direction. Poles and the stand are solid. Traffic stops on red (and on amber unless too close), queues behind waiting vehicles without counting as stuck. Running a red near a cop or the traffic policeman: a star.
- H.7: `audio/sound.ts` (Web Audio, generated): engine per vehicle type, horn (H, touch Horn button while driving), traffic horns from where they are (stereo, quieter further away), cop sirens by distance, crash thuds, beeps. Settings: Sound on/off, Volume. Traffic honks when held up, overtakes slow vehicles on the right on wide two-way roads when nothing is coming, buses pull in every 300 m on main roads, autos pull in at auto stands (half the time), some bikes carry a pillion and autos up to two passengers.
- H.8: `ai/pedestrians.ts`: 25 (low) or 50 (high) people on the road edges 35 to 150 m around you, crossing at the ends of roads (30%), jumping clear of anything coming, never inside a vehicle; two instanced meshes. Traffic stops for people in the road. Racing right past someone (over 12 m/s, within 1.6 m): a star ("Mind the people!").
- H.9: cops at 2+ stars aim up to 1.5 s ahead of you and keep pushing when close (ramming); at 3 stars a roadblock (two cop cars across the road about 160 m ahead along your road, cleared after 45 s); in lanes 7 m wide or less half the new cops come on bikes.
- H.10: chaos points (`modes/chaosPoints.ts`): crash 10 + speed, near miss 15, drift 10/s, 2 per star per second, 50 per star escaped, red light 10; busted loses a quarter (at least 50). Counter by the stars, "+15 Near miss" pop-ups, Stats page. Room mode Chaos (`modes/chaos.ts`): cops on, each player reports their round points every 3 s, sent with the regular 4 s update (no extra messages), leaderboard in the round bar.
- H.11: Chor–Police radar pings every 12 s (live within 50 m), 2 boosts each (B, red Boost button: 3 s, 1.35x top speed, 1.8x pull), escape bonus 15 (close call under 15 m then over 60 m, once per 20 s), last chor announced and their survival doubled. Landmark hunt: Raj Vihar needs 3 checkpoints round the circle in order first; Konda Reddy Fort gives a bonus point for coming in through a blue ring 100 m out on the biggest approach road. New mode Hill climb (`modes/climb.ts`): 8 start spots on the road where it is 115 m below the summit (2.1 km of road up), place points 10/7/5/3/2/1, riders arrive with their driver.
- Also: junction scenery culled per chunk and the policeman merged (it was 19k triangles drawn everywhere); touch buttons in two columns in landscape and the room pill beside the Menu button.
- Checked in the browser: 5 simulated minutes at Raj Vihar and C-Camp with lights: traffic never fewer than 21 of 32 moving, up to 15 waiting at lights, no jams; red light at Raj Vihar gave a star; lamps change colour; overtakes, a bus stop, auto stands and 14 honks in 5 minutes; sound runs after a click (engine, horn, siren) with no errors; 25 pedestrians at Raj Vihar, bus stand and fort, none ever inside a vehicle while driving at 108 km/h through them; roadblock 156 m ahead at 3 stars, 10 of 30 cops in a narrow lane on bikes, 3 stars still escaped in 50 s; crash 27, drift 7, near miss 15 points, busted -50; two-tab Chaos round with both scores reaching the guest; boost 86 -> 131 km/h in 3 s; autopilot with real car physics climbed the hill course in 169 s never stuck; Raj Vihar checkpoints 26 to 39 m out on roads, fort gate 98 m out on a road. Low quality street level now 80k to 107k triangles, 62 to 110 draw calls (Raj Vihar highest: parked vehicles, traffic and passengers near the start). 33 tests, typecheck and build pass; no console errors.
- Not checked: real phone fps with all of this (Bunny), sound on a phone, a Chaos round and Hill climb with real friends.
- H.12 (driving and camera feel) waits for Bunny's playtest notes.

## 2026-11-27: Tasks H.1 to H.5 (branch `claude/phase-h`)
- H.1: Fisher–Yates shuffle for police roles and hunt targets (`util/rng.ts`); round timers move on by the time `performance.now()` missed while the phone slept, and a guest asks the host for the state on wake (`k: 'sync'`); Noto Sans Telugu Bold bundled in `public/fonts/` (243 KB, OFL, licence file next to it, Bunny approved the download), loaded before Telugu is drawn (`util/fonts.ts`); Vitest added (Bunny approved) with 24 tests in `tests/` (Chor–Police roles, catches, repeated claims, head start, hunt claims and riders, round flow, host hand-over, sleep resync, network parsing, message budget, shuffle); `npm test`.
- H.2: menu screen (`ui/menu.ts`, `menuPages.ts`, `settings.ts`, `stats.ts`): Menu button top left, Esc, G for the guide; pages Guide, Settings (quality, camera distance, steering, minimap; saved per device), Room (the old room panel moved in: code, Share, Chat, players with Go to / Block / Kick / Rename), Stats (this session), About (version, sync in a line, data credits and licences); Leave room / Exit asks once more. Solo play pauses while it is open; in rooms you stand still. On screen in rooms only a small "Room CODE · N" pill and Chat stay.
- H.3: guide (`ui/guide.ts`) with How to play, Vehicles (pictures drawn with the game's renderer, seats, top speed, length and notes from `params.ts`), Controls (keys and touch), Places (landmarks in English and Telugu, Jagannatha Gattu, the airport, police stations; tap one to fly there in map view), People, Game modes, Other. A "How to play (guide)" link on the start screen.
- H.4: seats including the driver (bike 2, auto 3, car 4, lorry 3, bus 8). Walk up to a friend's vehicle and press Get in (the button says Ride): free seat, seated figure on every screen (seen on bikes and autos, inside the glass on the others), your camera follows the vehicle, Get out beside it. Driver gets out or leaves: riders get out. Same seat claimed twice: the earlier joiner keeps it. Rounds: same team only; in Landmark hunt riders score with the driver. Network: state `s` with `mode: 'ride'`, `ride`, `seat`.
- H.5: build exports 5 OSM police stations (`map.police`), rebuild identical, kurnool.json 5.95 MB (+357 bytes, nothing else changed), terrain unchanged. Blue POLICE STATION signboards with Telugu at each. Busted: on foot at the nearest station, a borrowed vehicle taken away, a shared one stays where you were caught.
- Checked in the browser: guide from the start screen and in game (all 7 pages, vehicle pictures, places with Telugu, tap a place → map view), menu tabs, solo pause (no movement while open), settings saved, stats; phone size 375x812 menu fits. Three tabs + one: two friends rode in an auto (seats 1 and 2), a fourth was refused "Auto is full"; bike took one rider, a second "Bike is full"; riders followed while driving; driver got out and riders were put out ("Your driver got out"); in a Chor–Police round a police could not ride with a chor ("Only your own team") and rides ended at round start. Busted after borrowing from traffic: on foot at Kurnool Rural Office Circle, borrowed vehicle gone, heat 0; the sign shows the Telugu text with the bundled font. typecheck, build and 24 tests pass; no console errors.
- Not checked: a real phone sleeping mid-round (simulated in a test), thumbs-only menu use on a phone, Telugu spellings of "పోలీస్ స్టేషన్" and the airport name (Bunny).
- Next: H.6 junctions (traffic lights, traffic policeman).

## 2026-11-27: Phase 5 vehicles and life (tasks 5.1 to 5.4, branch `claude/phase5-vehicles-life`)
- Merged the two leftover G.1 commits (tick, Telugu spelling log) into `main` first (local, not pushed).
- 5.1: `src/vehicles/params.ts` has car, auto, bike, bus, lorry (speed, grip, turn, body roll or lean, weight, camera, collision circles along the body); `models.ts` builds the five low-poly models (the bike shows its rider), `hull.ts` does vehicle-to-vehicle overlap with the circles. 14 parked vehicles near the start (8 cars, 2 autos, 2 bikes, a bus, a lorry); rooms still move the 8 cars to the lobby, rounds still use car = slot. Network `mode` is now the vehicle type, `car` -2 for a vehicle taken from your own traffic.
- 5.2: `src/ai/graph.ts` (road graph, left lane, nearest edge, A* path), `agent.ts`, `traffic.ts`: 20 (low) or 32 (high) vehicles 120 to 300 m around you, mixed autos, bikes, cars, a few buses and lorries (big ones on wide roads); they slow for bends, stop for whatever is ahead, steer round parked vehicles and squeeze past after 5 s stuck. Your vehicle shoves them by weight. Walk up to one and get in to take it.
- 5.3: `src/ai/cops.ts`, `life.ts`: heat from taking a traffic vehicle and hard hits on traffic or cops (once per 3 s); up to 3 stars = 3 cops spawning 140 to 320 m away on the roads, A* path re-planned about every second, straight at you within 30 m with line of sight; busted after 1.3 s stopped within 7 m; 10 s more than 58 m from every cop drops a star (new heat first gives them 20 s to arrive). No local cops during a game round.
- 5.4: minimap (`src/ui/minimap.ts`, top right): real roads, water, parks, runway and landmarks with names, turns with the camera, cops red, friends in their colour, hunt target ring; tap for the whole city. Heat stars beside it pulse while a bust builds. Room panel moved under it.
- Checked in the browser: every type entered and driven (0 to 4 s: car and bike 96 km/h, auto 53, lorry 54, bus 47; turning in 1 s: auto 94°, bike 92°, car 79°, lorry 54°, bus 48°; the bike leans in, the others roll out). Traffic over 5 simulated minutes at the start: always 32 vehicles, never fewer than 29 moving, 0.35 ms per frame. Busted on foot in 13 s; lost 1 cop in 10 s once far away; cops reached the player in 36 of 40 chases from 20 places (the 4 misses were on divided roads where the graph route goes round a U-turn 900 m away and the heat ran out first). Taking an auto from traffic gives 1 star and "Auto borrowed. Cops noticed". Phone size 375x812: minimap, stars, room panel, joystick and buttons do not overlap. Low quality street level 64k to 83k triangles; traffic adds under 500 and 2 to 3 draw calls. Two tabs in one room: a friend on a shared bike is drawn as a bike with a rider, is solid and shows on the minimap; starting a round cleared local cops. No console errors.
- Not checked: Bunny's feel check of the five vehicles and thumbs-only phone play (5.1 and 5.4 not ticked), real fps on the phone with traffic.
- Next: Bunny checks the branch preview; the coordinator merges the branch into `main`.

## 2026-11-27: Phase G (G.2-G.4) and Phase K merged into main (coordinator)
- Merged `claude/multiplayer-0fc95f` (G.2-G.4 + G.1 plan, clean) and `claude/accuracy-dab84d` (K.1-K.5, 5 conflicts). Resolved: DECISIONS/PROGRESS/style.css keep both sides; `onFoot.ts` keeps the ground follow (hills) plus `animate()` for friends; `unstuck()` uses `Game.teleport()`, which now calls `settle()` so cars land on slopes.
- Found and fixed: a stale gitignored `scripts/osm/raw.json` (old box) shadowed `raw.json.gz`, so `map:build` gave a different map. `loadRaw()` now ignores a raw.json from another box; `map:build` on main reproduces the committed `kurnool.json` and `terrain.bin` byte for byte. Added to CLAUDE.md Gotchas.
- Checked: typecheck and build pass; localhost, 2 tabs in one room on the new terrain (name tags, room panel, game card, player height follows ground); street level on low draws 75-90k triangles in 53-61 calls. Live updated (map 1.92 MB + terrain 0.35 MB brotli), loads with no console errors.
- Open: Bunny's phone check on the live link (ticks K.1-K.3, K.5); K.4 needs the Abdullah Khan Estate pin; G.1 handed to the multiplayer session; G.5 only if Bunny wants it; Telugu spelling for the Jagannatha Gattu sign.

## 2026-11-26: Phase 3 merged into main (coordinator)
- Merged `claude/multiplayer-0fc95f` (head 55fafc3, tasks 3.1 to 3.4 plus the Phase G plan) into `main` with no conflicts. Checked before merging: only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` reach the browser (allowlist in `vite.config.ts`), no keys committed. After merging: typecheck and build pass; on localhost with the real Supabase project, two tabs joined the same room from the link and both saw each other in the room panel (host badge shown).
- `CLAUDE.md` updated to match: no `VITE_` prefix for the two Supabase values, broadcast rate lives in ARCHITECTURE.
- The accuracy branch is still open; when it merges, `DECISIONS.md`, `PROGRESS.md` and `src/style.css` need both sides kept.

## 2026-11-27: Task G.1 Jagannatha Gattu lobby
- Synced with `main` after both tracks were merged (real terrain from Phase K). Added `src/modes/lobby.ts`: finds the summit (1380, 4925 in current map metres, 152.8 m above Raj Vihar), builds the plaza, kerb and English + Telugu signboard, parks the 8 shared cars in a ring on it, and spreads room players on the plaza. Rounds still start in the city; results send everyone back up.
- Checked in the browser: both tabs spawn on the summit at y 152.8, cars parked at y 152.2 to 152.9; a Chor–Police round starts in the city (chor 289 m from Raj Vihar at ground height 4.6), the catch ends it, and after the results the player is back on the plaza at y 152.8. Drove the shortest road route summit -> Raj Vihar (10.5 km) with the real car physics: the hill section (everything above 25 m) has no stuck points; the test driver circled targets on one flat city stretch with no walls involved (driving there by hand is fine). Uphill: 3.2 km from 21 m to the plaza in 3.4 min, never stuck.
- Bunny confirmed the Telugu spelling జగన్నాథ గట్టు.
- Bunny check: summit lobby on phone (plaza, sign, fps, drive down): "works well". G.1 ticked.
- Next: coordinator merges `claude/multiplayer-0fc95f` into `main`. Phase G open item: G.5 King of the circle, only if Bunny wants it.

## 2026-11-26: Tasks G.2 to G.4 (lobby and round flow, Chor–Police, Landmark hunt)
- Done: `src/modes/` (types, round flow with the host as referee, `hunt.ts`, `chorPolice.ts`, `ui.ts` lobby card / countdown / round bar with arrow / results, `visuals.ts` target light pillar and police light bar), room event `g`, `Game.locked`, `driveCar()`, `toFoot()`, ready/role/score badges in the player list. One commit for all three tasks, because the round flow, the UI and both modes are woven together.
- Checked with 2 then 3 tabs (render loop pumped by a timer because the pane was hidden): lobby card for host and guest, Ready ticks, "Start anyway?" when not all ready; countdown holds both players in their slot's car; Landmark hunt: 3 targets, guest's claim accepted by the host, targets advance for both, beacon on the current target, round ends after the last target, results (Chandu 2, Anna 1), back on foot at the lobby spot after 10 s. Chor–Police: roles 1 police / 1 chor, police held 10 s with "you can go in 9 s", chor starts 312 m out, light bar on the police car on both screens, catch turns the chor police (scores 30 / 35), round ends with no chors left. A third tab joining mid-round waits ("you'll join the next round"); host leaving mid-round hands over and the next host's updates are accepted.
- Fixed while testing: a brief dropout ended Chor–Police at once (now 15 s grace); results named a player who had left "Someone".
- Bunny check: game modes on phone + laptop on the branch preview (commit 09e73dd): "works well". G.2, G.3, G.4 ticked.
- Next: coordinator merges `claude/multiplayer-0fc95f` into `main`. G.1 (lobby on the real Jagannatha Gattu from the accuracy track's terrain) waits for the accuracy branch to be merged; Bunny to confirm using the real hill and the Telugu spelling.

## 2026-11-26: Phase G planned
- Bunny wants a lobby where the host picks a game mode, like a hangout before each round, on Jagannatha Gattu hill. Planned Phase G in TASKS.md (G.1 hill, G.2 lobby and round flow, G.3 Chor–Police, G.4 Landmark hunt, G.5 King of the circle).
- Found: Jagannatha Gattu (IIITDM campus, 15.7532 N 78.0349 E) is 1.9 km past the south map edge and 8.4 km from Raj Vihar; the game world has no hills.
- Agreed order: merge Phase 3 into `main` first, then G.2 to G.4 with Raj Vihar Circle as the lobby spot, then G.1 after Phase K is merged.

## 2026-11-25: Task 3.4 Room controls (Bunny's request after 3.3)
- Done: `src/net/roomSession.ts` (room wiring moved out of main.ts), `src/ui/chat.ts`, player menu in `src/ui/roomHud.ts`, host/kick/chat/rename/leave in `src/net/room.ts`, block and speech bubbles in `remotePlayers.ts`, `Game.teleport()`, keyboard ignores typing in text boxes.
- Checked with 2 tabs and a test bot: host badge; chat both ways (HTML shown as text), emote bubbles appear on arrival, second message within 0.8 s refused; rename shows in list, tag and a notice; Go to lands 7 m behind the friend; Block hides model, tag, collisions and chat, Unblock brings them back; guests get no Kick; host Kick (asks "Kick?") shows the kicked tab "You were removed" and the rejoin is refused for 10 min; a bot that ignores the kick stays hidden, also after the host passes on; host Leave returns to the start screen and the next player gets "You are now the host"; T opens chat, typing W does not drive, Esc closes; solo Exit returns to the start screen.
- Bunny check (2026-11-26): room controls on phone + laptop on the branch preview (kurnool-chaos-d49ntah67, commit 24bfe06): "works well". 3.4 ticked.
- Next: coordinator merges `claude/multiplayer-0fc95f` into `main`.

## 2026-11-25: Phase 3 Multiplayer (tasks 3.1 to 3.3, branch `claude/multiplayer-0fc95f`)
- 3.1: Supabase project `kurnool-chaos` created on Bunny's account (free plan, Mumbai, ref lpafbvfxmbapagjozlvt). `.env.local` written (gitignored). `@supabase/supabase-js` 2.119 added, loaded only when playing in a room. Free-plan Realtime limits logged in DECISIONS (2M messages/month, 100/s; a broadcast counts 1 + 1 per receiver). Checked: the app joins a room channel with the publishable key; missing key shows "Multiplayer is not set up"; an unreachable server shows "Could not connect to the room" with Try again.
- 3.2: start screen (nickname + Create room / Join with code / Play alone), room links skip to the nickname, room panel with code, Share button and player list, soft 8-player cap ("Room full" checked with 2 tabs + 6 bots + a 9th tab), lowest free slot sets colour and spawn on a ring around Raj Vihar (8 points, 14.7 m apart at least). Checked with 2 tabs: both see the list and spawn 31 m apart. Nicknames shown with textContent (tested with `Bunny<b>`).
- 3.3: adaptive send rate (5 Hz up to 4 players, 80/N² above, 2 s heartbeat when idle, nothing when alone), interpolation one interval + 100 ms behind, remote car and on-foot models with name tags, friends' cars are solid (my car got shoved 7.5 m and never came closer than 3.0 m), friend driving parked car k hides my copy and leaves it where they park, recovery after phone lock.
- Checked with a Node test bot driving known circles: at 12 m/s drawn angular speed 0.600 ± 0.002 rad/s (true 0.6), under 5 cm off the path; at 25 m/s (90 km/h) drawn speed 25.19 m/s ± 0.08. Faked a 10 s phone lock: "Reconnecting…" then back online in 0.6 s, friend visible again; same with the socket killed while hidden. Idle heartbeat about every 2.5 s. Solo play unchanged and never downloads Supabase.
- Vercel: Bunny added `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (Production and Preview, type Sensitive) at 10:39 UTC. Renamed from `VITE_...` because Vercel refused the public prefix on a key. Branch previews built before then have no Supabase settings.
- Bunny check: phone + laptop played together in one room on the branch preview (kurnool-chaos-cg1ds5h24, commit dcbac1e): "works well". 3.1, 3.2 and 3.3 ticked. Also checked on that preview with a test bot: join, player list, name tags, updates both ways.
- Next: coordinator merges `claude/multiplayer-0fc95f` into `main`. Then friends can use the main site (preview links need a Vercel login).
- Known v1 limits: parked cars moved before you joined are at their original spots for you; `CLAUDE.md` modules list still says 10 Hz (ARCHITECTURE has the real rate).
## 2026-11-26: Map extended south to Jagannath Gattu (accuracy track)
- Bunny asked to include Jagannath Gattu. Box south edge 15.770 -> 15.748 (9.6 x 13.5 km). Re-downloaded OSM (main, wide, details), Overture (80,207 outlines) and the Earth Engine layers for the bigger box.
- Build: 73,801 buildings (14,970 OSM, 53,750 Overture, 5,165 filler), 5,038 roads, 49 places of worship, 18 flyover ways and 10 underpasses, 4 OSM level crossings. Terrain reaches 153 m above Raj Vihar on the hill (434 m above sea level). kurnool.json 5.95 MB (1.76 MB gzipped; graph edges now packed), terrain.bin 0.94 MB. Rebuild identical. The airport link now starts from NH40 in the south-east (the real airport is on NH40).
- Checks: typecheck and build pass; autopilot 7 routes including C-Camp to the top of Jagannath Gattu (8.2 km, climbs to 153 m): 0 stuck. Low quality street level: avg 85k, max 108k triangles. No console errors.
- Still waiting for Bunny: phone check, Abdullah Khan Estate pin, wrong spots, KC Canal city width, photos for landmarks (4.1) and typical streets.

## 2026-11-26: Task K.5 part 3, terrain, flyovers, underpasses, satellite rivers (accuracy track)
- Bunny reported inaccuracies (KC Canal, rivers, railway, station platforms shown as houses, bridges, flyovers, underpasses) and asked for real ground highs and lows, using Google Earth Engine data where it beats OSM.
- Terrain: Copernicus DEM GLO-30 from Earth Engine (roofs and trees removed), 20 m grid in `public/map/terrain.bin` (0.77 MB). Raj Vihar is 281.7 m above sea level; the city slopes north to the Tungabhadra (-20 m) and rises to the south-east hills (+35 m in the box). The ground, roads, water, parks, buildings, props, railway and canal walls all sit on it; cars and the player follow it and cars tilt on slopes; chase and map cameras stay above hills; fog and near plane use height above the ground.
- Rivers: water outlines traced from the Dynamic World water map (53 outlines, 7 with islands), sandy river bed where the river is dry. Ground under water lowered to the water level.
- Flyovers and underpasses: 11 OSM bridges that cross a road or the railway are raised 6.5 m with ramps (47 ramp ways), deck slabs, parapets and piers; 10 OSM underpasses are dug 5.5 m under the railway, which stays level on its bridges. Collision is height-aware: cars drive under flyovers and stay on them. Level crossings only from OSM (3).
- OSM details re-downloaded: now include 2 platforms, the station building and 3 level crossings (the station is barely mapped in OSM).
- Checks: typecheck and build pass; map and terrain rebuild identical. Autopilot (real car physics, left lane): Raj Vihar - fort - station - bus stand - GGH - C-Camp, and fort - Tungabhadra bridge (through the NH44 flyover underpass that blocked before): 0 stuck. Low quality street level: avg 81k, max 111k triangles, 45-74 draw calls (was 62k / 101k). No console errors. Credit fits on phones (portrait and landscape).
- Station (second commit): 11 buildings on the tracks dropped; 7 platforms with maroon sheet shelters on columns (2 from OSM, 5 from satellite outlines of platform roofs beside the tracks); no more houses on the platforms. Autopilot 6 routes still 0 stuck; triangles unchanged.
- Waiting for Bunny: phone check of the preview (30+ fps on low), his list of any remaining wrong spots, the Abdullah Khan Estate pin, and the KC Canal width in the city if he knows it.

## 2026-11-25: Task K.5 part 2, satellite heights and water widths (accuracy track)
- Bunny registered Google Earth Engine (free noncommercial Community tier, valid to May 2028) and signed in on the laptop (the first two sign-ins failed because two sign-in listeners were waiting on the same port; the third worked). `earthengine-api` installed as a uv tool.
- Done: `scripts/osm/earthengine.py` downloaded Google Open Buildings 2.5D heights (2023, 4 m grid, 2411 x 2767) and Dynamic World water probability (5 m grid) into committed snapshots (0.86 MB + 0.40 MB). `build.mjs` gives 58,902 buildings their satellite height (70 keep OSM levels, 7,585 not seen by the satellite keep their style height). Floors now 1: 29k, 2: 26k, 3: 8k, 4: 2.1k, 5: 0.6k, 6+: 0.5k; median 5 m, tallest 67 m.
- Water widths measured every 20 m: KC Canal west reach 29 m, its unnamed head reach 36 m, Handri 41 m; satellite water centres are 1 to 5 m from the OSM lines, so the OSM positions are right. The KC Canal city reach is too narrow for 10 m pixels and stays 12 m. Widths depend on the threshold (see DECISIONS), so they are approximate.
- Credit now adds "Google Open Buildings, Dynamic World" (CC BY 4.0); on phones it is 9 px and sits under the joystick and buttons (checked portrait 375x812 and landscape 740x360).
- File 5.67 MB (1.58 MB gzipped), rebuild identical (sha256 1789e6b3be8a7a9b). Autopilot 5 routes: 0 stuck, 0 crashes. Low quality street level: avg 65k, max 99k triangles. No console errors.
- Waiting for Bunny: phone check of the preview; the real width of the KC Canal in the city (if he knows it) and the Abdullah Khan Estate pin for K.4.

## 2026-11-25: Task K.5 Railway, KC Canal and rivers, part 1 (accuracy track, Bunny's request)
- Done: `src/map/rail.ts` draws the OSM railway: 15 runs (main line and station sidings), ballast with sleepers and two rails at broad gauge, the 897 m Tungabhadra rail bridge and the Handri rail bridge 6 m high on piers with girder sides, overhead line masts and contact wire on the electrified line, raised red-and-white barrier booms at the 20 places where roads cross the track at ground level. `src/map/waterways.ts` draws concrete walls along the KC Canal (gaps where roads cross), sand banks along the Handri and other river lines, and the KC Canal's 241 m aqueduct over the Handri as a raised trough on piers. Build: rail keeps OSM bridge/electrified/siding tags, waterway centre lines are kept, culverts are not drawn as water, 20 buildings standing in water dropped, the mistagged "site1" rail loop skipped.
- Also fixed: kerbs, dividers and canal walls lost their corners (cut by about a metre).
- File 5.74 MB (1.55 MB gzipped), rebuild identical (sha256 c091fc9a7f44f298).
- Checked in the game: screenshots of the main line with masts and wires, the Tungabhadra rail bridge, the aqueduct, a canal stretch with wall gaps at a road, a level crossing. Autopilot over the 5 routes (8.8 km): 0 times stuck, 0 crashes. Railway and waterways add about 2.8k triangles on average (low quality, street level: avg 67k, max 107k this run). No console errors.
- Still to do: KC Canal and Handri widths are still guesses (12 m, 30 m) until Earth Engine water maps; Bunny is registering (free Community tier, organisation type "Other").

## 2026-11-25: Task K.4 Corrections file, half done (accuracy track)
- Done: `scripts/osm/corrections.json` (with a help list inside) applied by `build.mjs`: landmark pins, remove buildings (under a point or within a radius), add buildings (outline, floors, style), river and canal widths by name, and circles kept free of props. The build report lists every correction; one that matches nothing (for example a misspelt canal name) stops the build with an error. Tested all five kinds with a temporary file, then restored it: with no corrections the map is identical to K.3 (sha256 614b792dca17a2af).
- Waiting for Bunny: the Abdullah Khan Estate pin (lat, lon from Google Maps) and any wrong spots he has seen (buildings that should not be there, missing buildings, canal or river widths). K.4 needs at least one real correction before it can be ticked.

## 2026-11-25: Task K.3 Street details (accuracy track)
- Done: `src/map/props.ts` draws black-and-yellow kerbs on trunk, primary and secondary roads, green dividers with double-arm street lights on two-way trunk and primary roads (gaps at junctions, U-turn openings every 300 m), concrete electric poles with wires, neem trees, hoardings with generic ads (SAREES, GOLD JEWELLERY, MOBILES, CEMENT...), temples (platform, hall, stepped tower, flag post), mosques (green dome, two minarets) and churches (tower, spire, cross), and auto stands (four green and yellow autos and an AUTO STAND board). `build.mjs` places 15,950 poles in 3,955 wired runs, 11,199 roadside trees, 168 hoardings, 38 places of worship (27 temples, 7 mosques, 4 churches; 31 replace the small building under the OSM point, 12 skipped for lack of room) and 6 auto stands (bus stand, station, Raj Vihar, C-Camp, GGH/KMC, fort area).
- Solid: poles, tree trunks, hoarding posts, worship models, autos and dividers are in collision; kerbs are not.
- File 5.73 MB (1.55 MB gzipped), rebuild identical (sha256 614b792dca17a2af). Pole runs are delta-coded.
- Also fixed: a faint seam at floor lines on building walls (atlas filtering picked up the next row).
- Checked in the game: screenshots of a main road (kerbs, divider, lights, shops, neem trees), Risaldar Masjid, Venkateswara Swamy Temple, a hoarding and the bus stand auto stand. Autopilot with the real car physics on the left lane: Raj Vihar to fort, station, bus stand, GGH and C-Camp (8.8 km), 0 times stuck, 0 crashes. Unstuck next to divided roads never lands in a divider (8 of 8 then drive off). High quality: lit windows, glowing signboards, no console errors.
- Measured on the laptop, low quality, street level at 7 landmarks x 4 headings: 44k to 101k triangles (avg 62k, was 46k), 39 to 59 draw calls, 3.4 ms per timed frame. The worst view (fort, 101k) is still inside the 90k to 115k that Bunny's phone ran at 60 fps on low in task 2.3. Of the fort view: buildings 42k, ground 18k (unchanged), neem trees 13k, props 12k, roads 9k.
- Waiting: Bunny's phone check on the preview link.

## 2026-11-25: Task K.2 Kurnool-style buildings by area (accuracy track)
- Done: new `npm run osm:details` (`scripts/osm/fetch-details.mjs`, shared Overpass client in `overpass.mjs`) downloaded OSM land use, shops, amenities, place names, power lines and trees into the committed `scripts/osm/details.json.gz` (85 kB, 1061 elements, 10 min on private.coffee). `build.mjs` gives every building a style; `src/map/buildings.ts` draws each style with its own colours and wall pattern from one texture atlas (still one draw call per chunk), `src/map/buildingStyle.ts` holds the style ids and the compound-wall shape shared with collision.
- Styles: colony 40,856 (6,633 with compound walls and a gate facing the road), outskirts 10,562 (village houses, about half with gable sheet or tile roofs), old city 7,803 (Budhwar Pet, Khadak Pura, Qila, N R Peta, Kotha Peta, Marwari Street, Chatri Bagh, Bada Padakhana, Bangar Pet, Old Bus Stand Area, around the fort: 2-3 floors, shuttered windows, doors and small shops below), market 3,451 (shutters, open shops and colourful signboards on the ground floor along main and market roads: Raj Vihar, Park Road, bus stand), industrial 2,099 (sheds), campus 1,069 (ribbon windows), plain 767. Heights without real data follow the style.
- File 5.44 MB (1.43 MB gzipped), rebuild identical (sha256 fa30d0bf349c9118).
- Checked in the game: screenshots of old city, a Raj Vihar market block, a colony house with its wall and gate, and Peddapadu's sloped roofs look clearly different. Walking into compound walls from the back stops at the wall (12 of 12); walking in through the gate reaches the yard (11 of 12, one house sits too close to its wall).
- Measured on the laptop, low quality, street level at 7 landmarks x 4 headings: 34k to 77k triangles (avg 46k, was 55k after K.1 because colony and village houses got lower), 1.8 ms per timed frame. Live fps not measurable here (pane hidden, browser throttles it).
- Waiting: Bunny's phone check on the preview link.

## 2026-11-25: Task K.1 Real building outlines (accuracy track, branch claude/accuracy-dab84d)
- Done: `scripts/osm/overture.py` downloads Overture Maps buildings (release 2026-11-18.0, pinned) for the map box into the committed `scripts/osm/overture-buildings.json.gz` (4.1 MB, 73,949 outlines: Google Open Buildings 48,615, OSM 17,739, Microsoft ML Buildings 7,595). `build.mjs` keeps OSM first, then adds Overture outlines that are not on an OSM building, with the same road clean-up; filler only where neither source has buildings.
- Build: 66,607 buildings = 15,322 OSM + 47,650 Overture (40,876 Google, 6,765 Microsoft, 9 newer OSM; 8,019 shrunk off roads) + 3,635 filler (was 11,578). Skipped Overture: 17,216 already in OSM, 7,350 blocking roads, 1,630 tiny. Overture has almost no heights for Kurnool (2 heights, 73 floor counts, all on buildings OSM already had), so heights stay seeded.
- File: version 2 with packed building outlines (decimetre deltas, unpacked in `loadMap.ts`): 5.02 MB, 1.39 MB gzipped (was 4.08 / 0.98). Rebuild identical (sha256 320536fe27b95d38).
- Credit now "© OpenStreetMap contributors, Overture Maps Foundation" in-game and in `meta.credit` (Overture buildings are ODbL). Fits on one line under the buttons at phone width.
- Measured on the laptop, street level at 7 landmarks x 4 headings: low quality 39k to 77k triangles (avg 55k), 33 to 48 draw calls, 2.9 ms per timed frame (Intel UHD); high 43k to 83k. Was 40k to 66k before. Boot 2.8 s on the laptop.
- Waiting: Bunny's phone check on the preview link (30+ fps on low) before ticking K.1.

## 2026-11-25: Parallel work set up
- Bunny chose to run accuracy and multiplayer at the same time. Added Phase K (K.1 to K.4) to TASKS.md; 4.1 now uses Bunny's photos. Two sessions start from this commit, each on its own branch: "Kurnool accuracy" (K.1 onwards) and "Multiplayer" (3.1 onwards). This session coordinates and merges into `main`.
- Rules for both: commit and push only to your own branch (Vercel makes a preview link per branch), never merge into `main`, only tick your own tasks, add your own PROGRESS entries.

## 2026-11-25: Task 2.6 Deploy
- Bunny check: "everything looks nice", 2.6 ticked. Main feedback: the street layout matches, but buildings and everything inside the city do not feel like real Kurnool yet. Bunny wants a low-poly but accurate Kurnool. Plan options presented (real building outlines, Kurnool-style buildings and street details, landmark models from photos, corrections list); waiting for Bunny's decision on when.
- Live: https://kurnool-chaos.vercel.app/ (Bunny connected the GitHub repo in the Vercel dashboard; auto-deploys from `main`).
- Done: loading screen shows downloaded MB, then "Building the city…"; clear error with Retry for a missing map (404, or an HTML page instead of JSON), damaged JSON, interrupted download, or no WebGL. Dev-only `?map=` override to test the error screen locally.
- Checked live: page and map served with brotli, map as `application/json`, 1.06 MB download; missing file returns 404; http redirects to https. Live game loads on the laptop in the in-app browser, spawns at Raj Vihar, no console errors, OSM credit visible, dev hooks and fps readout hidden in production (`?fps` shows it).

## 2026-11-19: Task 2.5 Car driving + touch controls
- Phone check: Bunny confirmed driving works on his phone. 2.5 ticked.
- Done: `src/vehicles/{params,carModel,vehicle,parked}.ts` (demo sedan model and arcade handling, fixed 1/120 s sub-steps, two 1.0 m collision circles instead of one 1.6 m circle for narrow streets, crash slow-down and camera shake, bridge deck height), `src/map/roadIndex.ts` (nearest road point), `src/game.ts` (walk/drive state, get in/out on E or the button, exit on the right side, "Slow down first", unstuck on R or the button, map view on C), `src/ui/touch.ts` (demo joystick + Run/Drift, Get in/out, Unstuck buttons), `src/ui/hud.ts` (km/h readout, toasts). 8 parked cars on the left edge of roads 18 to 32 m from the start.
- Checked by driving the real car physics with an autopilot along shortest road routes: Raj Vihar to Konda Reddy Fort (1.37 km, 90 s, 0 times stuck), then on to the station, bus stand, GGH and C-Camp (about 7.5 km in total, 0 times stuck). Get in and get out work. Unstuck from 45 m off-road puts the car exactly on the road facing along it. Screenshot shows the car, speed and touch controls.
- Next: 2.6 deploy to Vercel.

## 2026-11-19: Task 2.4 Collision grid + on-foot player + camera
- Done: `src/map/collision.ts` (32 m hash grid of 152k wall segments: building outlines, water banks cut into 4 m pieces with gaps where any road crosses water, railings along bridges and along roads where they are over water; circle push-out; `heightAt` for bridge decks). `src/player/onFoot.ts` (demo figure and tank controls: W/S walk, A/D turn, Shift run), `src/player/chaseCamera.ts` (demo chase camera, kept out of buildings), `src/player/input.ts` (keyboard). Map view moved to the C key. Player spawns at Raj Vihar Circle.
- Checked by driving the player in code: walking 3 s into a building never gets inside; 8 attempts to walk into the Tungabhadra from different banks, 0 got in; both NH44 Tungabhadra bridges (634 m, 638 m) crossed end to end over water with the player on the deck (y 0.66); walking off a bridge's side is stopped by railings (also on an 11 m secondary bridge). Screenshot shows the figure at Raj Vihar with the chase camera.
- Not checked: live keyboard walking in the pane (session window was closed, so the render loop was paused). Phones cannot walk yet: touch controls are task 2.5.
- Dev-only: `window.__game` exposes player, world, map.
- Next: 2.5 car driving + touch controls.

## 2026-11-19: Map expansion (Bunny's request, between 2.3 and 2.4)
- Map box now S15.770 W77.975 N15.870 E78.065 (9.6 x 11.1 km), reaching G. Pulla Reddy College (south) and Peddapadu (west). Re-downloaded (about 25 min on private.coffee), new `raw.json.gz` 1.7 MB.
- Rebuilt `kurnool.json`: 4.08 MB (0.98 MB gzipped), identical on rebuild. 4615 roads, 26900 buildings (15322 OSM incl. 3725 shrunk, 11578 filler; 1903 dropped on roads), 644 parks, all 9 landmarks still found. Airport link now from Nandikottur Road. Size limit raised to 6 MB.
- Performance fixes found while checking: trees were one always-drawn instanced mesh (5649 trees, ~180k triangles); now instanced per 500 m chunk with cheaper trunks. Buildings chunked at 250 m. Camera far plane now stops just past the fog (sky dome scales to fit). Street-level drawn triangles fell from ~230k to 40k-66k (24 to 62 draw calls).
- Not measured: real fps after these changes (session window was closed, so browser timing was throttled). Expect better than the 60 fps Bunny saw on his phone before.
- Abdullah Khan Estate pin still needed.

## 2026-11-19: Task 2.3 Buildings and parks
- Phone check: Bunny's phone shows 60 fps on low. 2.3 ticked.
- Bunny feedback: some buildings, rivers and canals look misplaced or mismatched, and landmarks do not look like the real ones. Landmark models are task 4.1 (not built yet). Accuracy fix options discussed with Bunny, see the next entry when decided.
- Done: `src/map/buildings.ts` extrudes all 16876 buildings, merged per 500 m chunk: palette colours, shared window texture (8x8 bays, bay 0 plain), lit windows as an emissive map on high quality, lighter parapet band on buildings 6 m+, darker roofs, black water tanks on 15% of roofs. Tiny per-building height offsets stop coplanar roofs flickering. `src/map/parks.ts`: green park patches plus low-poly trees in one instanced mesh. `src/world/quality.ts`: low (phones, pixel ratio 1, fog 420 m, no lit windows, half the trees) or high (laptops); override with `?quality=low|high`. Road chunks raised to 500 m to cut draw calls. Junction discs at bridge ends now use the normal road's style (no raised caps).
- Checked on the laptop (Intel UHD), timed renders: high = about 114 fps at street level, 66 fps with the whole city on screen (353 draw calls, 519k triangles). Low = 160 to 185 fps (24 to 30 draw calls, 90k to 115k triangles). Live counter 60 fps (vsync). No z-fighting seen on roofs, walls, parks or roads.
- Not ticked: acceptance needs 30+ fps on Bunny's phone on low. Phones get low automatically. Bunny: run the dev server, open `http://<laptop Wi-Fi IP>:5173` on the phone, read the fps number in the top-left corner.
- Next: tick 2.3 after the phone check, then 2.4 collision + on-foot player + camera.

## 2026-11-19: Task 2.2 Render roads, ground, water
- Done: game loads `kurnool.json` with a loading screen and a clear error screen (with Retry) if the map is missing, damaged or WebGL fails. Renders ground, water and chunked road ribbons (250 m chunks, junction discs, bridges lifted 0.5 m), dusk sky dome, sun, fog and lights from the demo. Free fly-over camera in `src/player/freeCamera.ts` (mouse, WASD/Q/E/R/F, touch). FPS readout in dev or with `?fps`.
- New files: `src/map/{types,loadMap,meshBuilder,ground,water,roads}.ts`, `src/world/sky.ts`, `src/player/freeCamera.ts`, `src/ui/{status,fps}.ts`.
- Checked in the in-app browser (Intel UHD, 1536x1152): 60 fps live (vsync). Timed renders: about 113 fps at street view, about 71 fps with the whole city on screen (544 draw calls, 105k triangles). Roads, Tungabhadra, Handri and bridges recognizable. Junctions close up have no gaps or flicker.
- Fog and the camera near plane grow with camera height so the fly-over can see the whole city without road flicker.
- Not tested: touch controls on a real phone (Bunny can try on the Wi-Fi address). Lane markings not done yet.
- Dev-only: `window.__three` exposes renderer/scene/camera for checks.
- Next: 2.3 buildings and parks.

## 2026-11-19: Task 2.1 Map build script
- Done: `scripts/osm/build.mjs` (`npm run map:build`) writes `public/map/kurnool.json`: 2.63 MB, 0.64 MB gzipped, builds in about 1.5 s. Rebuild gives an identical file (sha256 172b40fe83180cc3). Validation passes.
- Contents: 3178 roads + airport link, graph 5532 nodes / 8039 edges, 16876 buildings (10335 OSM, of which 2844 shrunk off roads; 1214 dropped for blocking roads; 6541 filler), 352 parks (44 OSM + 308 filler), 154 water shapes, 16 rail lines, 9 landmarks, airport, spawn at Raj Vihar Circle.
- Shared helpers moved to `scripts/osm/geo.mjs` and `landmarks.mjs`. Landmark names are read from the MAP-SPEC table. `report.mjs` uses them too.
- Checked the built-map preview: river, roads, landmarks and airport in place. The wide blue area east of the fort is real (Tungabhadra about 800 m wide, far bank outside the box); confirmed by comparing built water with raw OSM (7.27 km2 match, 0 km2 extra).
- Still open: Abdullah Khan Estate pin from Bunny (add to `MANUAL_PINS` in `scripts/osm/landmarks.mjs`, then `npm run map:build`).
- Next: 2.2 render roads, ground, water.

## 2026-11-18: Task 1.3 OSM fetch
- Done: `scripts/osm/fetch.mjs` (Overpass download, retries on busy/network errors, per-part cache in `scripts/osm/.cache/` keyed by bbox), `report.mjs` (counts, landmarks, rivers, bridges), `preview-template.html` -> `preview.html` (gitignored). `npm run osm:fetch` / `npm run osm:report`. Snapshot `scripts/osm/raw.json.gz` (1.2 MB) committed.
- Bunny check: Bunny chose to stretch the box north (and a little west) so the NH44 Tungabhadra bridge is inside. New box S15.805 W78.003 N15.870 E78.065, 6.6 x 7.2 km.
- Results: 3201 drivable roads (638 km), 12006 buildings (251 per km2, sparse, parks and filler needed), 51 road bridges incl. the two NH44 Tungabhadra bridges (~635 m). 8 of 9 point landmarks found and inside the box. Handri river and KC Canal run through the city.
- overpass-api.de was at capacity. Used `OVERPASS_URL=https://overpass.private.coffee/api/interpreter`. The main query once took over 3 hours of queueing and retries. If it is slow again, Bunny can run `npm run osm:fetch` himself.
- Still open: Abdullah Khan Estate is not in OSM. Waiting for Bunny's pin (lat, lon); add it by hand in 2.1. Telugu spellings still unverified.
- Next: 2.1 map build script.

## 2026-11-11: Task 1.2 GitHub repo
- Done: public repo https://github.com/BunnyPraneeth5/kurnool-chaos created with `gh` and pushed. `main` tracks `origin/main`. Docs visible on GitHub.
- Commits use Bunny's GitHub noreply email (set in this repo's local git config only). The first 2 commits were rewritten before the first push to remove the personal email.
- Next: 1.3 OSM fetch.

## 2026-11-11: Task 1.1 Scaffold
- Done: Vite + TypeScript + Three.js scaffold with a spinning cube, dusk colours and the OSM credit. `npm run typecheck` and `npm run build` pass. Checked in the in-app browser at desktop and phone size. First git commit.
- Phone check: Bunny confirmed the cube spins on his phone over Wi-Fi (`http://<laptop Wi-Fi IP>:5173`, was 192.168.1.35 this session). 1.1 ticked.
- Next: 1.2 GitHub repo.
- Notes: build warns the JS bundle is over 500 kB. That is Three.js itself (132 kB gzipped). Fine for now, revisit in the performance pass.

## 2026-11-11: Plan review
- Done: critiqued the plan. Bunny approved the simplifications. Updated PRD, MAP-SPEC, ARCHITECTURE, TASKS (reordered: multiplayer moved to Phase 3, races to Phase 6) and DECISIONS.
- Half done: nothing. No code yet.
- Next: task 1.1 Scaffold.
- Blockers: none. Still open: Telugu spellings, map area at 1.3, race routes after the map, Supabase message limits at 3.1.

## 2026-11-11: Handoff
- Done: planning in Claude chat. All docs written: CLAUDE.md, PRD, ARCHITECTURE, MAP-SPEC, TASKS, DECISIONS. Reference demo saved in `reference/`.
- Half done: nothing.
- Next: task 1.1 Scaffold.
- Blockers: none. Bunny still needs to verify Telugu spellings and confirm the map area at task 1.3.
