# Areas, missions and the real city: plan

Agreed with Bunny in chat, 2026-12-29 and 30. Pictures: `pictures/areas-our-style-draft.png` (liked), `pictures/flexi-idea-draft.png` (idea liked, but on the billboards we already have), `pictures/race-routes-draft.png` (agreed, built). Inspired by open-city games, never their look: no glowing red borders, no phone booths.

Names, areas and numbers here are starting values. Nothing marked "Proposed" is decided.

## Areas (solo story)
- The painted map: each area its own colour and flag, open land has no gang. 7 areas plus Seema Villas (home, safe). Bunny corrects names and borders.
- You can go anywhere from the start. In a gang's area its members attack you, **your friends and your followers**. Proposed: they shout a warning first.
- **The boss has a house** in the area. You win the area by going there and beating the boss. This is its own thing, not the end of a list of missions.
- **Missions are separate quests**: race, delivery, chase a thief, save an auto driver from the gang. Proposed link: each one done in an area takes some guards away from the boss house.
- They find you: a **missed call** on SeemaFonu, or someone **waving at a chai stall or auto stand** with a problem or a challenge.
- After you win, the boss name on the billboards becomes the player's name. Saved on that phone.
- Build one area fully (Old City), Bunny plays it, then the rest.

## Area fight (rooms)
- Everyone starts in a random area; most areas in 10 minutes wins; fresh every time. The solo story is never touched. Free roam stays the main room game.

## Billboards (732 stand in the city already)
- Use the ones that exist; add more where they look good; more than one style (big flexi on two posts, tall tower board, wall painting, shop-top board).
- In a gang area: the boss, then the player who beat them.
- During a race: the race's live places along the route.
- Free roam: the top players list.
- Boss name: Bunny suggested "Reddy Anna". Open: it is a real community's surname and also the name used by a betting site, and our rule is made-up names only. Each area gets its own boss name.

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
4. Old City area in full, with the billboards.
5. The other areas, the room fight, the playable start, buildings area by area. God mode fits in anywhere, it stands alone.
