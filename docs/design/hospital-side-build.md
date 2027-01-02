# Hospital Side: the order for building it

Written 2 January 2027, after Bunny agreed the layout and the three fronts. **All eight steps are built and live (2 January 2027).** The numbers in brackets are the ones on the drawing: `pictures/hospital-side-draft.png`.

## The idea

- Eight steps. Each one is finished, checked and good to look at alone, so it can go live alone and we can stop after any of them.
- The plain boxes on the land go only in the step that puts something better there. No big empty ground in between.
- New looks are shown as pictures first. Three are agreed: hospital front, Collectorate, Medical College.

## The steps

| Step | What you get | Pictures first? |
|---|---|---|
| 1 | **Collectorate** (27, 28, 29, gate F), and the groundwork that every later step uses | Agreed |
| 2 | **Hospital front** (1, 2), gates A, B, C, front road, gardens, visitors' parking | Front agreed; theatres (2) needed |
| 3 | **Emergency side** (3, 4, 5), ambulance parking | Needed |
| 4 | **Medical College front** (14, 15, 16), gate D | Agreed |
| 5 | **College behind it** (17, 18, 19, 20, 21, 22), sports ground, college parking | Needed |
| 6 | **Rest of the hospital** (6 to 11, 13), gate E, staff parking | Needed |
| 7 | **Homes and trees** (12, 23, 24, 25, 26), the old neem and banyan trees | One sheet for all homes |
| 8 | **Fun**: the skeleton, food at the stalls, drivers who react, the area name | Talk first |

Vehicles to take, stalls and autos come with their own gate or car park, not at the end.

### Step 1. Collectorate and the groundwork

Why first: it stands alone across the road, only 6 plain boxes are in the way, and the building is already in the game. If something is too heavy for phones we learn it here, before 40 more buildings.

- The yard grows to about twice the land: two car parks, meeting hall, record office, tea stall, petition writer.
- The building moves about 7 m back from where the pictures show it, to the agreed place.
- Groundwork:
  - The wear (stains, cracks, brick) moves from the sample page into the game, one shared picture for all buildings, drawn only when you are near.
  - Every building gets a light far shape. The full one shows only when you are near.
  - A lighter white officer's car (about 4,400 triangles now), and a way for all phones to see it as the same car.
- Done when: you can drive in at gate F, take an official car, a friend sees the same car, and it is smooth on Bunny's phone.

**Built, live.** Not checked yet: a real phone, and two real players looking at the same car. The Collectorate is allowed 20,000 triangles near (the plan said 16,000): it is three buildings and two car parks. On low graphics it adds about 10 draw calls and 15,000 to 33,000 triangles to the view.

**Stop here for Bunny's phone test.** The result decides how much detail steps 2 to 8 may have.

### Step 2. Hospital front

- Roads first, in one map rebuild for the whole campus: 4 old pieces out, the drawn new pieces in (front road B to C, the links, the new road at the back). The map tool can remove roads today but cannot add them, so it needs a small addition.
- The main block turns 90 degrees and moves to its new place; the old one goes in the same step.
- The place where you get up after losing all health moves to the new front, with an auto or a bike waiting.
- The wall along the main road, with gates A, B and C. Stalls and autos at A and B; C stays clear.

**Built on 2 January 2027, live.** The turned main block, the operation theatres, the wall with gates A, B and C, the front road, two gardens, visitors' parking, two stalls, and eight vehicles to take (an ambulance, two autos, two bikes, three cars). Pictures: `pictures/game-hospital-*.jpg`. What differs from the drawing or was my own choice:

- The look of the operation theatres (two floors, a taller middle, a round helicopter place on the roof) was never drawn up close. Easy to change.
- You get up by the main road near gate B, not at the building, so the ride is on a real road.
- The auto stand of the hospital stood in the mouth of gate B: it moved to between gates A and B. The old arch at the road went, gate B has its own.
- The front road is one way, in at B and out at C. A car and a bus drive it in a test.
- The campus roads are in the map tool now (`addRoads` in `scripts/osm/corrections.json`); 12 plain boxes went for them.

### Step 3. Emergency side

- Emergency with its red roof, mother and child, three old wards with a covered way, ambulances in a row.

**Built on 2 January 2027, live.** Bunny agreed to build it without pictures first, so the looks are my choice and easy to change. Pictures: `pictures/game-emergency.jpg`, `game-mother-child.jpg`, `game-wards.jpg`.

- Emergency: red frame and cross, a red roof wide enough for two ambulances, six ambulances in a row. Two of the six can be taken, the others are scenery.
- Mother and child: a rose tower with a big mother and child, a slide and two swings.
- Wards 1 to 3: old, one corridor per floor, a tin-roofed way between them.

### Step 4. Medical College front

- The new college with its square, the office, the library (today's, stays), gate D, the garden with the stone doctor, Doctor Chai.
- Today's college stays where it is and becomes the exam hall (new name board).
- The "Medical College" place on the map and the way to it must lead to gate D. Today's gate stands about 135 m north of it, where a road goes in; it stays as a small side gate without the big name.

**Built on 2 January 2027, live.** As in the agreed pictures, with the square behind closed by two more wings and a hall. Pictures: `pictures/game-college-*.jpg`. Four vehicles to take: an auto and a bike beside gate D, the college bus and a car inside. What was my own choice:

- The college office stands with its narrow end to the road, as the land is wider that way.
- Between gate D and the library the land is open ground for now; the sports ground and the rest come in step 5.
- Steps 2 to 4 together, on low graphics at eight places on the campus: at most 50 more draw calls and 72,000 more triangles than before them (limit: 60 and 120,000).

### Steps 5 to 7. The rest

- Mostly the same few parts in new mixes (rows of classrooms, wards, homes), so they go faster than the fronts.
- Step 7 uses one home design in several sizes and colours. Good enough from the road, and light.

**Built and live on 2 January 2027.** Bunny asked for the three steps in one go, so without pictures first: every look here is my choice and easy to change. Pictures: `pictures/game-college-*.jpg`, `game-childrens-block.jpg`, `game-kitchen.jpg`, `game-gate-e.jpg`, `game-medicine-shops.jpg`, `game-girls-hostels.jpg`, `game-doctors-houses.jpg`, `game-old-grove.jpg`, `game-campus-above.jpg`.

- Step 5: lecture halls, anatomy, labs, student centre with canteen, reading room, sports centre, cricket ground with a pavilion, college parking.
- Step 6: children's block (rainbow, giraffe, letter blocks), mind care, isolation, mortuary, kitchen with laundry, oxygen tanks and staff parking, family rest house with a canteen, a row of eight shops with made-up names, gate E with South Gate Chai.
- Step 7: four staff blocks, two girls' hostels, four boys' hostels, six doctors' houses, the old grove in the middle (simple trees, as in the rest of the city, not real neem and banyan shapes), more trees over the campus. All plain boxes inside the campus edge are gone.
- Two more vehicles to take: a bike in the college parking and an auto at gate E. That makes 24 in all, as planned.
- The ground between the buildings is still bare earth in many places.
- Steps 2 to 7 together, on low graphics at eight places on the campus: at most 60 more draw calls (at gate B, exactly the limit) and 73,000 more triangles than before them (limit: 60 and 120,000). Anything more near gate B has to be paid for with something else.

### Step 8. Fun

**Built and live on 2 January 2027**, on Bunny's word to start step 8. The details are my choice:

- **Food:** eleven stalls and counters where you can eat (`src/civic/campusFood.ts`): tea, tiffin, meals at Amma Bhojanam, and fruit and juice (15, gives 35 health).
- **The skeleton** (`src/civic/skeleton.ts`): take him at Doctor Chai, outside gate D. On foot he is on your back, on a bike or in an auto he sits behind you, on other vehicles he sits on the roof. He talks, and complains when you hit something. Give him back at the anatomy block for 100. Five minutes later the students have him on the bench again. If you are knocked out he goes back to the bench.
- **Auto drivers shout** when you take an auto from its place near them. Words only, no police.
- **The name "Hospital Side"** shows when you come in. Territories are not in the game yet: when they come (plan 9), this area gets no gang.
- Each phone has its own skeleton: friends do not see yours.

## What I found in the game

- **Plain boxes:** 289 on the campus land (139 in the north, 150 in the south) and 6 on the Collectorate's.
- **Parked vehicles:** the note about "at most 63" is out of date. The numbers go up to 256 and 58 are used. But each one costs the phone something, and a room sends at most 24 moved ones. Suggested: about 24 new ones in all (Collectorate 8, hospital 8, college 4, gates 4). The other parked ones are scenery.
- **Weight today (triangles):** hospital 29,166, Collectorate 14,915, college 13,546, library 7,274, nursing college 8,738. The test allows 36,000 for the hospital and 16,000 for the others.
- **Drawing cost:** one building takes up to 4 draw calls. The campus is about 1 km long and a phone sees 420 m on low and 580 m on high, so never all of it, but still many at once. That is why the far shapes come first.
- **Slopes:** the land is not flat. Under most buildings it drops less than 1.5 m. More under: college office 3.2 m, sports centre 2.9, Collectorate 2.7, kitchen 2.6, mind care 2.5, meeting hall 2.0. These need a raised base with steps, or a small move.

## Limits I suggest (checked by a test in each step)

- One building: at most 16,000 triangles near, the main block 36,000. Far shape: at most 300.
- Standing at the worst place on the campus, compared with today at the same place: at most 60 more draw calls and 120,000 more triangles. If step 1 is slow on the phone, these go down.
- A car can drive in at every gate except C, which is the way out. No building on a road, no tree on a building.

## For every step

1. Pictures, if the table says so, and Bunny's yes.
2. Build, then `npm run build`, `npm run typecheck`, `npm test`, and one daylight picture from the game.
3. Say what is finished and what is not. Bunny tests on the phone.
4. Live only when Bunny says so.

**Branch:** a new one, `bunny/hospital-side`. The Cloudflare rooms work should be joined into `main` first, because these design files are on its branch now.

## Small questions, with what I do if nobody answers

| Question | I would do |
|---|---|
| Does taking an official car bring the police? | Yes, if someone sees you. The Collector's car always |
| Front road one way? | Traffic drives in at B and out at C; players can do what they like |
| Gate A at the circle? | Yes, as drawn |
| Keep the drying clothes at the hospital? | Yes |
| Main block one floor taller? | No, as in the pictures |
| Is anything famous missing? | Build as drawn; it can be added later |

## After step 8: real campus

**Built on 2 January 2027, live.** The wall round everything (missed in steps 2 to 8), 63 more real vehicles, people who work instead of standing still, a cricket game on the sports ground. Pictures: `pictures/game-campus-wall.jpg`, `game-people-chai.jpg`, `game-people-cricket.jpg`.
