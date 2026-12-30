# Areas, missions and the real city: plan

Agreed with Bunny in chat, 2026-12-29 and 30. Pictures: `pictures/areas-our-style-draft.png` (liked), `pictures/flexi-idea-draft.png` (idea liked, but on the billboards we already have), `pictures/race-routes-draft.png` (agreed, built). Inspired by open-city games, never their look: no glowing red borders, no phone booths.

Names, areas and numbers here are starting values. Nothing marked "Proposed" is decided.

## Areas (solo story)
- The painted map: each area its own colour and flag, open land has no gang. 7 areas plus Seema Villas (home, safe). Bunny corrects names and borders.
- You can go anywhere from the start. In a gang's area its members attack you, **your friends and your followers**. Proposed: they shout a warning first.
- **The boss has a house** in the area. You win the area by going there and beating the boss. This is its own thing, not the end of a list of missions.
- **Missions are separate quests, always optional, in any order**: race, delivery, chase a thief, save an auto driver from the gang. They never lock or change the boss house (Bunny, 2026-12-30: "Let them roam"). How each one starts is under Old City below.
- After you win, the boss name on the billboards becomes the player's name. Saved on that phone.
- Build one area fully (Old City), Bunny plays it, then the rest.

## Area fight (rooms)
- Everyone starts in a random area; most areas in 10 minutes wins; fresh every time. The solo story is never touched. Free roam stays the main room game.

## Billboards (201 stand in the city already, 4 within 700 m of the fort)
- Use the ones that exist; add more where they look good; more than one style (big flexi on two posts, tall tower board, wall painting, shop-top board).
- In a gang area: the boss, then the player who beat them.
- During a race: the race's live places along the route.
- Free roam: the top players list.
- Each area gets its own boss name, made up (not a real person, not a community's surname). Old City: open, see below.

## Old City (step 4), talked through with Bunny on 2026-12-30
Free roam comes first: nothing is locked, there is no first mission, and you can drive straight to the boss and kill him.

**Agreed**
- Boss house: an **old palace** (stone arches, carved pillars, big wooden gate, courtyard, boss balcony) on open riverside land at x 3655, z -2994, about 640 m from the fort. About 60 x 70 m is free there.
- Ending: you beat him inside, he runs in his SUV, you stop him on the road. Built and live since 2026-12-30.
- Billboards: the boss at first, the player's name after the win.
- Your villa opens as **home and garage**: bed, weapon cupboard, garage, money saved. No parties yet.
- Catch the thief starts with a **phone call from the SP** on SeemaFonu.
- The leafy compound north of the Police Grounds (about x 2950, z -3010) is the **police training centre**.
- Some open spots become parking lots, not all of them. Check a spot against the real place first: no building in our map does not mean the land is empty.

**Proposed**
- Working names: Sultan Bhai (boss; Bunny wants a Muslim name, first idea Rahman Malik), SP Raghava. Good people in the Old City have local names too; nothing religious in the gang story.
- Gang area 700 m round the fort, without the police land and Seema Villas. 12 guards, at most 6 fighting at once and 2 beside the boss (built). Front gate loud, back gate quiet. 1,000 Kasulu for the first win, 200 after that.
- Live since 2026-12-31: the gang in the streets, and three missions with working names Speed Seenu (racer), Muvva Meals (stall) and Auto Ramana (auto driver). The thief is built and waits for the call.
- The SP call: Answer or Cut, no penalty, never in a fight, race or police chase, at least 10 minutes apart. The auto driver waves, the stall owner asks, the racer honks beside you.
- Villa: Raja Bhavanam first, up to 3 vehicles, saved in solo only and on that phone. The bed fills health and picks morning or night.
- 14 boards (Bunny, 2026-12-31): 4 old billboards and 10 new; 12 with the boss, 2 score boards. Live since 2026-12-31. Thrown things stain the posters: later.
- Real places, built 2026-12-31 as what they are, with made-up names: Police Grounds, Police Quarters, Kids World (x 2524, z -2188), Exhibition Grounds, Coles College, Government Jr. College, Municipal High School.
- Parking (Bunny, 2026-12-31): Exhibition Grounds by the main road and x 2805 z -3320. Not x 3437 z -3188.
- Order: boss's palace first, then the villa, missions, billboards, real places, new building designs (not discussed yet).

### The SP's phone call: proposed lines (2026-12-31, Bunny decides and records)

1. When you answer: "Hello! SP Raghava matladutunna. Fort daggara oka donga bag kottesi bike meeda parigettadu. Pattukuntava?"
2. You say yes: "Good! Map lo choopistunna. Vadini vadalaku."
3. You caught him: "Shabash! Bag dorikindi. Reward pampistunna."
4. He got away: "Parledu. Malli dorukutadu."

## After the boss's palace (Bunny, 2026-12-30, ideas from HYD Overdrive, another city's racing game)
1. **Route line on the map:** tap a place and the way shows on both maps, with arrows on the road ahead. The race already draws such a line. Built 2026-12-30, without the Go button since 2026-12-31 (A.12).
2. **Vehicle radio:** one station, Kaburulu FM (working name), with short news instead of songs. The news follows the events running and what the player did; jokes fill the quiet times. It talks on in police chases, races and games in a room (Bunny, 2026-12-30); silent only in the boss fight and when you are knocked out. Words on screen in English letters, voice from recorded clips. Lines: `docs/design/radio-lines.html`.
3. ~~Race ghosts~~: scrapped by Bunny, 2026-12-31.

## The real city (after Bunny's marks)
- Bunny marks real highways, main, connecting, colony and service roads, lanes, widths and dividers on `/mark.html`, and pins places where buildings are missing. Bunny's word beats OpenStreetMap. The file goes into `scripts/osm/corrections.json`.
- Then: road and divider widths by type, lamps, dustbins and benches by road type (solid), and the 134 crowded 100 m blocks that have almost no building.
- Buildings: better models by neighbourhood, one area first. Bunny only points at places, not single buildings.
- Measured 2026-12-29: 6.6 km of dividers, 0.5 to 12.6 m wide (they fill the gap between two halves); 204 divider lamps; 840 of 4,261 street blocks with no building, some of it real open land.

## Looks and feel (agreed list from 2026-12-28)
Must stay smooth on phones, low-poly stays.
1. Better colours and light; soft shade under objects; stronger lamp and sign glow at night.
2. Skid marks, dust, water spray; wider view at speed (instead of motion blur); stronger crashes.
3. Shiny vehicle paint: try it. Water reflections, bloom and real shadows: High only.
4. Vehicle sounds: a different engine for each kind, gears, tyres, horns.
5. A playable start: walk, drive, fight, use the phone, in a few minutes.

## God mode (Bunny's points 14 and 15)
- Only Bunny: a secret code plus a Supabase table naming the account that may use it. Powers proposed: no damage, fly, any vehicle or weapon, stop the police, set the time.
- Everything runs in the players' browsers, so a hidden code alone can be found by someone who looks. A sign-in checked by Supabase keeps the switch to Bunny; it cannot stop a determined cheater from changing their own game.
- Proposed: works in solo and in rooms Bunny hosts, with a small "god mode" sign for friends. Open: Bunny's yes, and which email signs in (typed by Bunny in Supabase, never in the code).

## Order
1. Race, upright phone, marking page (branch `bunny/race-phone-marker`).
2. While Bunny marks: looks and feel 1 and 2, then sounds.
3. Real roads, dividers, roadside from the marks.
4. Old City area, the boss's palace first. Then the route line and radio (all live since 2026-12-30), and the rest of the Old City.
5. The other areas, the room fight, the playable start, buildings area by area. God mode fits in anywhere, it stands alone.
