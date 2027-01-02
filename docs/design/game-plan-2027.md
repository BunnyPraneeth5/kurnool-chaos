# Kurnool Chaos: what we are deciding (January 2027)

Written down one by one while Bunny and Claude talk, so nothing gets lost. **Discussion only: nothing here is built until Bunny says so.**

- **Decided** = Bunny said so. **Suggested** = Claude's idea, waiting for Bunny's yes. **Open** = a question.
- Older plan for areas, bosses and missions: `areas-and-missions.md`. This file wins where the two differ.

## Start here (for a new session)

This file is the hand-over. It was written on 2 January 2027 from a long talk with Bunny. Read `CLAUDE.md` and the top of `PROGRESS.md` too.

**Who does what** (Bunny, 2 January 2027)

| Session | Numbers | Keeps to |
|---|---|---|
| **Cloud: gameplay** | 10 police vehicle, 11 and 12 aiming, 13 game modes | `src/combat/`, `src/ai/`, `src/modes/`, and what they need in `src/game.ts` and `src/ui/` |
| **Laptop: designs** | 1 to 8 buildings and areas, 14 colours, 15 landing page | `src/civic/`, `src/map/`, `src/world/`, `src/ui/landing.ts`, `index.html` |
| **Cloudflare** | rooms | `src/net/`, `src/main.ts`, `package.json`, `vite.config.ts` |

Number 9, suggested: the laptop makes how each territory looks, the cloud makes how its gang and boss play, one area at a time after the looks are agreed.

If you are the cloud session: work only on 10 to 13. Start with aiming (suggested). Your own branch: `bunny/gameplay`, made from this one. Commit and push to it often, never to `main` (it goes live by itself) unless Bunny says so. Change nothing in `src/net/`; anything that needs a new room message waits until the Cloudflare branch is joined. Write decisions only under 10 to 13 here, so the two copies of this file join easily.

**First step:** do not build yet. Ask Bunny which of your numbers to settle, talk it through, write the answer here, then go to the next. Use they/them for Bunny, and short, simple words.

**State**
- Live on `main` (https://kurnool-chaos.vercel.app/): six villas, 10 hospitals, 8 government buildings, 9 government schools and colleges, the phone shop, Brawl and Team Deathmatch.
- Another session moves the rooms to Cloudflare on the branch `bunny/cloudflare-rooms`. It changes `src/net/`, `src/main.ts`, `src/style.css`, `package.json` and `vite.config.ts`. Keep away from `src/net/`, and expect both branches to be joined later.

**Where things are in the code**

| Topic | Files |
|---|---|
| Public buildings (1 to 5) | `src/civic/` (plots in `sites.ts`, one builder for each building), drawn with the kit in `src/police/kit.ts`; test `tests/civic.test.ts`; look at one alone with `docs/design/places/?id=court&view=front` |
| Areas, ground, colours (8, 9, 14) | `src/world/areas.ts` (start places only), `src/world/surfaces.ts`, `src/world/grade.ts`, `src/world/daytime.ts` |
| Hospital list (7) | `HOSPITALS_KEPT` in `scripts/osm/build.mjs`, `src/ui/places.ts` |
| Police (10) | `src/ai/cops.ts` (`hold` stops the vehicle), `src/combat/officers.ts`, `src/police/look.ts` |
| Aiming (11, 12) | `src/combat/combat.ts` (`assist`, `aimFrom`, `shoot`), `src/combat/aim.ts` and `src/ui/crosshair.ts` (thrown things only) |
| Modes (13) | `src/modes/`, `src/combat/bots.ts` |
| Landing page (15) | `index.html`, `src/ui/landing.ts`, `src/style.css` |

## How we work

**Decided by Bunny**
- Talk one topic at a time. Each decision goes into this file. Nothing is built without a clear yes.
- Pictures first for anything that changes the look.
- Build on a new branch from `main`. Merge and push to `main` (it goes live) only when Bunny says so.
- No extra agents unless Bunny asks; they use up the limit. Automatic checks only, no long play-testing; say plainly what is finished and what is not. Bunny tests on the phone.
- No Claude or co-author lines in commits.
- Words in the game: English letters only, everyday spoken Telugu and proper English.
- Names: government places are "Kurnool" plus what they are. Private shops, hospitals and colleges get made-up names, no real brands. Nothing religious in the gang story.
- No Google Maps or Street View pictures for building the game. Photos from the web are only to look at, never textures.
- Must stay smooth on a mid-range Android phone. New messages on screen stay small, low and off the road.
- When something is redesigned, keep its crazy bits: slightly futuristic, funny lines.

## The list

| No. | Topic | State |
|---|---|---|
| 1 | Bigger government buildings with parking | Wish clear, sizes open |
| 2 | Collectorate: keep it, add real vehicles | Layout and front agreed, building order written |
| 3 | Government Hospital: huge compound | Layout and front agreed, building order written |
| 4 | Government Medical College, beside the hospital | Layout and front agreed, building order written |
| 5 | Less polished, raw and real | Amount agreed for the hospital, the rest open |
| 6 | Normal houses and other buildings | To discuss |
| 7 | Old hospital names on the map | Cause not found |
| 8 | City redesign, one area at a time, ground first | First area open |
| 9 | Territories | Bosses open |
| 10 | Police vehicle that just stands there | Suggestion waits for yes |
| 11 | Aiming on foot | Cause found, suggestion waits for yes |
| 12 | Aiming from vehicles | Built, not live |
| 13 | Polished game modes | What confused people is open |
| 14 | Colours of the whole game | Suggestion waits for yes |
| 15 | Landing page and entering the game | Suggestion waits for yes |

# Buildings

## 1. Bigger government buildings

**Bunny said:** the designs are really nice, but they are really small. Real ones are big, with a big area and a parking lot.

**Suggested**
- Bigger compounds with parking for the Municipal office, the Court and the Zilla Parishad. The Post Office can stay small, as most are in real life.
- Measure the free land around each one first.

**Open:** which ones must be big? May normal houses around them be removed to make room?

## 2. Collectorate

**Bunny said:** really good, but it can have real vehicles.

**Suggested:** a parking lot with vehicles you can take: official white cars, jeeps, bikes, autos at the gate.

**Layout agreed** (Bunny, 2 January 2027): see number 3. Same building on about twice the land, two car parks, a meeting hall and a record office.

**Front agreed** (Bunny, 2 January 2027: "Good", keep it as drawn; pictures only): `collectorate-*.jpg` in `places/hospital-side/pictures/`. Today's building with the hospital's wear. Suggested in them: a new round white officer's car (the Collector's has a flag and a blue lamp), SUVs with "On Govt Duty", a police jeep, office bikes, a petition queue, and a petition writer with a typewriter at the gate.

**Built** (2 January 2027), live: `src/civic/collectorate.ts`, pictures `game-collectorate-*.jpg`. Waits for Bunny's phone test.

**Open:** does taking an official vehicle bring the police? Built for now: an officer's car if someone sees it, the Collector's always.

## 3. Government Hospital

**Bunny said:** not up to the mark. The real one is very big, with a compound. Not congested, not one single structure; several structures in it.

**Suggested**
- Separate buildings: outpatients, emergency, wards, mother and child, and a mortuary at the back.
- Long compound wall, several gates, inner roads, old trees, parking, ambulances, tea stall, medical shop.
- Each building loads on its own, so the campus can be big without being heavy for phones.

**Layout agreed** (Bunny, 2 January 2027: "looks really good"). Pictures only, nothing built.
- Pictures: `pictures/hospital-side-draft.png` and `pictures/hospital-side-closeup-draft.png`. Exact places and sizes: `places/hospital-side/plan.cjs` (run `base.cjs`, then `draw.cjs`, with a work folder as the first argument and the project folder as the second).
- Hospital in the south, college in the north, one shared road between them, no wall between, one wall round everything.
- **Bunny's change:** the main block is turned 90 degrees, slightly tilted with the road. Its front looks at the main road, and a front road runs before it from gate B to gate C.
- About 295 plain boxes on this land go, about 40 designed buildings come, in parts.

**Building order:** `hospital-side-build.md`, eight steps, for numbers 2, 3 and 4. Steps 1 to 4 are live (2 January 2027); the rest waits for Bunny's yes.

**Agreed** (Bunny, 2 January 2027): tea stalls and waiting autos beside the gates, never in the way in. Gate C stays clear, it is the way out.

**Suggested:** front road one way, in at B and out at C (built like this, live since 2 January). The rest of the campus (build steps 5 to 7) is built on `bunny/hospital-side-rest` and waits for Bunny's word. A new area "Hospital Side" without a gang.

**Open:** gate A really at the circle? Is anything famous missing? Yes to the two suggestions?

## 4. Government Medical College

**Bunny said:** same as the hospital. Both are in the same locality; adjust them properly.

**Suggested**
- One shared campus with the hospital. The map data has about 44 hectares there; only about 1.2 are used now.
- College side: main college, library, lecture hall, hostels.
- Draw the campus from above first, build after Bunny's yes.

**Front agreed** (Bunny, 2 January 2027: keep it; pictures only): `college-*.jpg` in `places/hospital-side/pictures/`, made by `college.ts` next to that folder. Today's college front (porch, cross, heartbeat, stone doctor) with three more wings round a square, and the hospital's wear.
- Different from the layout: the front looks at the main road, like the hospital, so the building is 48 m wide and 56 m deep. The layout and its two pictures are corrected.
- Suggested in them: Doctor Chai tea stall, a skeleton that the students took out for tea, a freshers' banner, an exam results board, a college bus.

**Layout agreed** (Bunny, 2 January 2027): one open campus on all of the land, see number 3. The main college moves to the main road; today's college building becomes the exam hall.

## 5. Less polished, raw and real

**Bunny said:** the designs are good but too polished. Real ones may have cracks and other things.

**Suggested**
- Cracks, rain stains, faded paint, patched plaster, rusty gates, loose wires, dusty yards.
- By age: old government buildings most, new private hospitals only dusty.
- Show one building with three amounts of wear first. Pictures made (2027-01-02): `docs/design/pictures/hospital-front-wear-draft.jpg`, the big ones in `docs/design/places/hospital-side/pictures/`. Bunny chose (below). All the marks on a building are one see-through layer: one extra thing to draw.

**Decided** (Bunny, 2 January 2027): between 2 and 3 for the Government Hospital. Level 2 all over (rain stains, faded paint, patches, small cracks, rust, posters), with a few brick patches, boards for missing glass and loose wires from level 3. Pictures: `chosen-*.jpg` in `docs/design/places/hospital-side/pictures/`; how it is made: `front.ts` and `wear.ts` next to them (`?wear=mix`).

**Open:** the same wear on other public buildings? The rest of the city, police stations and villas too?

## 6. Normal houses and other buildings

**Bunny said:** these get redesigned anyway; discuss after the rest.

**Suggested:** do them area by area, together with number 8, so each area has its own house types.

**Open:** which house types?

# City and areas

## 7. Old hospital names

**Bunny said:** names of the removed hospitals are still on the map. Remove all of them.

**Checked:** the live map data has only the 10 hospitals, and the other names were not found in the game. The phone may have had the old version open.

**Open:** close the game fully and open it again. If the names are still there, a screenshot.

## 8. City redesign, one area at a time

**Bunny said:** think about the ground and the areas first. One area must not feel like another. Redesign them one by one.

**Suggested looks** (areas from the painted map `pictures/areas-our-style-draft.png`, which Bunny liked)

| Area | Ground | What you see |
|---|---|---|
| Old City | Old stone slabs, patched lanes, red dust | Fort stone, narrow lanes, hanging wires, cloth shades |
| Raj Vihar | Dark clean asphalt, tiled footpaths | Bright shop boards, screens, crowds, heavy traffic |
| Station Side | Gravel, oil stains, concrete | Goods sheds, brick walls, tracks, coolies |
| Bus Stand | Worn asphalt, tyre marks, mud edges | Buses, autos, hotels, tea stalls |
| C-Camp | Swept red soil, grass, tree shade | Government campuses, old trees, long walls |
| Kallur | Grey dust, broken road edges | Workshops, sheds, chimneys, scrap yards |
| Nandyal Road | Dry yellow land, highway shoulder | Lorry parks, dhabas, rice mills, open fields |
| Seema Villas | Green lawns, clean paving | Villas, lamps, river view |

**Suggested first:** Old City, because its boss, gang and missions already work.

**Open:** which area first? Are the areas and their borders right? What must each one have?

## 9. Territories

**Bunny said:** areas are territories; one is Sultan Bhai's, another is someone else's.

**From before:** free roam, nothing locked, missions optional. Each boss has a house; beat him and the area is yours.

**Suggested gangs:** Raj Vihar money and shops; Station Side stolen goods; Bus Stand buses and autos; C-Camp quiet, more police; Kallur workshops and stolen vehicles; Nandyal Road lorries; Seema Villas always safe.

**Open:** bosses and names (made up, no real people or surnames, nothing religious). Does every area get a boss? Solo only, or rooms too?

# Gameplay

## 10. Police vehicle

**Bunny said:** the vehicle stops, the police come at you, but the vehicle still sits there. That makes no sense.

**Checked:** true. It stands still while officers are out, and in a jeep or car the driver stays inside doing nothing.

**Suggested:** the driver keeps following by road and cuts you off while the officers run. Far away, they get back in. A police bike has one rider, so it stays parked and can be stolen.

**Open:** Bunny's yes. Should the driver ever leave too, so that a jeep can be stolen?

## 11. Aiming on foot

**Bunny said:** completely bad. You aim somewhere and shoot random people.

**Checked in the code**
- Guns show no crosshair. Only thrown things have one.
- The game picks a target by itself, up to about 20 degrees to each side on a laptop and 30 on a phone, and turns the shot there. Nothing shows who was picked.
- With no target picked, shots fly level. You cannot aim up or down yourself.

**Also found:** the view turned by itself with every shot; on a phone the right thumb could not turn and shoot together; no stepping sideways; the camera could not look up.

**Bunny said (1 January 2027):** throwing is just as bad, aiming and timing. Copy how games like PUBG aim, as far as we can. Yes to the plan below.

**Decided and built** (branch `bunny/gameplay`, not live)
- Camera over the shoulder with a gun or something to throw in hand. It stays where you put it and looks up and down.
- The body faces the crosshair; the stick steps forwards, backwards and sideways.
- The shot goes to the crosshair. Phones: hold Shoot and slide the same thumb. Laptops: click once, then the mouse aims, left click shoots.
- Separate Aim button (phone), right mouse button or V (laptop): closer camera, slower walk, calmer view.
- Small help only close to the crosshair, enemies before street people. Gold crosshair and ring: this one gets hit. Red crosshair: a wall is in the way of the gun.
- Throwing: hold for arc and ring, slide to aim, let go to throw, slide to Cancel (laptop: right click) to stop. Faster flight, aims ahead of running people, and balloons, tomatoes, slippers and coconuts hit whoever is in the way. The marked target stays marked while you hold.
- Grenade goes off 1 second after landing (it was 2).
- Every hit: mark, sound, small number. People in the street have no health, so no number.
- Left out: recoil patterns, bullet drop, scopes. Shortening a grenade's timer by holding it needs a new room message, so it waits for the Cloudflare branch.

**Open:** Bunny's phone test. How strong the help is (medium now: `HELP` in `src/combat/combat.ts`) and how fast the view turns. Fists, bat and lathi still walk and turn the old way.

## 12. Aiming from vehicles

**Bunny said:** not very good either.

**Checked in the code:** without a picked target, shots go straight out of the side window, not where you look.

**Decided and built** (2 January 2027, branch `bunny/vehicle-aim`, not live)
- Driver: shots always go straight ahead of the vehicle, whatever the camera looks at. Never out of the side window, never turned to a target. They follow the road's slope and never hit our own vehicle.
- The first thing straight ahead is hit. Bodies count 0.5 m wider on each side; only the height moves by itself. Walls stop the shot. Numbers: `DRIVER_SHOT` in `src/combat/aim.ts`.
- A small crosshair sits where the shot will land, gold when it will hit. It only shows. The camera is as it was.
- Pedal buttons: Gas held up to 0.3 s before Shoot keeps the gas on while Shoot is held. Brake always wins.
- All guns work. Rockets fly straight ahead, no homing.
- Passenger: aims all round with the crosshair in the middle, up and down too, same small help as on foot. The view stays while Shoot is held.
- Phones: the weapon button shows for driver and passenger. Laptops: F shoots.
- Not part of this: throwing from vehicles.

**Open:** Bunny's phone test.

## 13. Polished game modes

**Bunny said:** wants polished game modes. Earlier: Brawl and Team Deathmatch are nice but a little confusing.

**Suggested:** fix aiming first, since both depend on it. Then one clear start: what to do, who is the enemy, time and score.

**Open:** what exactly was confusing? Which mode first?

# Look and start

## 14. Colours of the whole game

**Bunny asked** for suggestions.

**Suggested**
- Replace the one flat brown ground with soil, dust, dry grass and green, different in each area.
- Houses mostly cream, white and faded; few strong colours, so landmarks stand out.
- Each time of day its own look: soft gold morning, strong white afternoon, orange evening, blue night with yellow shop lights.
- Bright yellow only for the game itself: buttons, routes, pickups.
- Show one street in three colour looks first.

**Open:** natural and dusty, or strong and colourful?

## 15. Landing page and entering the game

**Bunny asked** for suggestions.

**Suggested: start screen**
- Camera at street level: your character by an auto at Konda Reddy Fort, traffic, a police jeep rushing by.
- Play is the main thing. It remembers your name and last place.
- Places as small pictures instead of text buttons.
- A room link opens a short screen: "Join your friend's room", your name, one button.

**Suggested: entering**
- Loading: a picture of the place and a tip or funny line.
- Arrival: keep the camera dive, then show the area name for a moment.
- First time only: three steps, walk, take a vehicle, open the phone.

**Suggested: one style everywhere:** same yellow, font and button shapes on start screen, map, phone and results. Hand-painted Kurnool style for shop boards, autos and walls.

**Open:** Bunny's yes or changes to each part.

# Suggested building order

1. Aiming (11, 12) and the police vehicle (10)
2. First area: ground and colours (8, 9, 14)
3. Hospital and college campus, then the other compounds (1 to 5)
4. Game modes (13) and start screen (15)
5. The other areas with their houses (6, 8, 9), one by one

Bunny decides the real order.

## Found in the older notes, still not done

**Agreed or wished for before**
- The other six areas, and the area fight in rooms (random area each, most areas in 10 minutes wins).
- A playable start (tutorial).
- Full day of 15 minutes (the game has 10). Festival only at night, about 30 seconds.
- Bunny marks real highways, colony roads and dividers on `/mark.html`. Then widths, lamps, dustbins and benches follow.
- Crowded street blocks that have almost no buildings.
- Riverside parks in a few spots.
- SP's phone call for the thief mission: needs voice audio.
- Followers who fight beside you; thrown things staining the boss posters.
- The friend's models: temples, mosques, churches, statues.

**Waiting for Bunny's answer**
- Should the special cheat keep working when the host turned cheats off?
- The school kid: never hurt, or left out?

**Needs Bunny's check on a phone**
- New police and vehicles, weapons, villas in a room, speed near the Government Hospital.

**Parked or dropped, do not bring back:** bank heist, King of the circle, airport, race ghosts.

Launch, domain and server ideas are handled in the Cloudflare session, not here.
