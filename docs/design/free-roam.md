# Free roam chaos: design (Phase F)

Agreed with Bunny in chat, 2026-12-06, after the first friends playtest. This is the source of truth for Phase F. Numbers here are starting values: tune them after playtests and update this file.

## Why

- In the playtest nobody played the modes properly. Everyone stayed in free roam, fought each other and made chaos. **Free roam is the game.**
- The gameplay was not intense enough, people walked into the road and blocked driving, and animations and mechanics felt weak.
- Reference for the mood only: the mobile game *Dude Theft Wars* (silly sandbox, floppy bodies, lots of weapons, a phone with a shop and cheats). We copy nothing from it: no name, characters, art, items, layout or look. Everything is our own and Kurnool-themed.

## Pillars

1. **Funny physical chaos.** Floppy bodies, big hits, silly weapons.
2. **Friends against friends, and friends against cops.** Fight each other any time; team up when the cops come.
3. **Always something happening.** Events, a live scoreboard, rampages.
4. **Feels like Kurnool / Rayalaseema.** Autos, bullock carts, karam, ragi sangati, natukodi pulusu, kandana, Sona Masuri, English with Telugu touches.
5. **Phone first.** Every feature works with thumbs on a mid-range Android phone at 30+ fps.

## 1. Floppy bodies (ragdoll)

- People and players fly, tumble and roll when hit, run over or blown up, instead of tipping over.
- Big hits: camera shake and a short slow motion (only for the player who did it or got hit).
- Knocked down (not dead): back up in a few seconds. Dead: respawn (see 4).
- The floppy body is drawn locally on each screen from the hit (direction, force); only the hit and the result are sent over the network, not the body parts.

## 2. Money: Kasu / Dabbulu

- The currency is called **Kasu** and **Dabbu** (plural **Kasulu**, **Dabbulu**; Bunny, 2026-12-06), used interchangeably (Bunny: "use the two names randomly"). The HUD, toasts, the phone and the bills switch between "Kasu" and "Dabbulu" at random (confirmed).
- Today's chaos points become this money.
- **In a room: per session only, never saved.** Playing alone, your home keeps it on that phone (A.7b, 2026-12-31). Everyone starts with **200** when they join a room, or on a new phone. Joining late also gives 200.
- **Money and score are separate.** Score is for the round results and resets each round; money carries on through the session. Spending never lowers the score.
- Money never goes below 0.

### Earning

| Action | Money |
|---|---|
| Knock over a person | 5 |
| Smash a car | 10 |
| Stunt or near miss | 5 to 20 |
| Each minute survived with stars | 20 |
| Win an event | 100+ |
| Knock down a friend | +50 (taken from the friend) |
| Rampage streak (3 knock-downs in a row) | bonus, value set in playtests |

### Losing

| What happened | Loss | Respawn at |
|---|---|---|
| Knocked down by a friend | 50, which goes to that friend | nearest hospital (if dead) |
| Arrested by police | 100 fine | nearest police station to where you were caught |
| Killed by police | 100 + 10 per officer hurt + 25 per officer killed, at most 150 | nearest hospital |
| Any loss | never more than **200**, never below 0 | |

- After an arrest or death, show a small **bill**: arrest = a police station *challan*, death = a *GGH bill*, with the count of officers hurt and killed and the sum.
- **Credit:** whoever hurt the victim last within 10 s gets the knock-down (cars, firecrackers, grease spin-outs count).
- **Death:** you lose the weapon in your hand, keep the rest.
- **Spawn protection:** 5 s untouchable after a respawn, ends early if you attack.

## 3. SeemaFonu, the in-game smartphone

- Name **SeemaFonu** (Bunny, confirmed). Our own design in the auto-rickshaw palette, a boot screen with a short tagline about the kandana (cart grease) story.
- It **replaces the pause menu**. It does **not** pause the game: opening it in a fight leaves you open.
- A slim phone on the right of the screen, the same on mobiles (held sideways) and laptops; opens with one tap, or P on laptops. You can walk and drive with it out, not fight (2026-12-08).
- Language: English letters only, everyday spoken Telugu plus proper English (2026-12-08). No Telugu script in the UI.

Apps:
- **Shop**: weapons, food, vehicles (prices below). Weapons and food are brought by a delivery rider on a scooter who rides through traffic to you (can be chased and robbed by others). Vehicles are delivered or spawned near you on a road.
- **Garage**: a bought vehicle that survived your death shows as a notification: "You still have your car, spawn it here".
- **Cheats**: typed codes. Only when the host turns cheats on (solo: always allowed), and each cheat still costs money.
- **Modes and events**: start the existing modes (Chor–Police, Landmark hunt, races) and see the next event. Any player can propose a mode; others accept on their own phone. Modes never interrupt free roam for players who do not join. *(Confirmed.)*
- **Map** (today's full city map), **Chat**, **Camera and Gallery** (photos saved on the device, share button), **Settings**, **Guide**, **Scoreboard**, **Exit**.

## 4. Shop prices

**Weapons**

| Item | Price | Note |
|---|---|---|
| Fists | free | always |
| Slipper (throw) | 10 | get it back from the shop for free if lost |
| Tomatoes, 1 kg | 15 | gives a random 5 to 10 tomatoes ("a kilo is never exact") |
| Water balloons x5 | 20 | |
| Cricket bat | 30 | |
| Coconuts x5 | 30 | heavy throw, knocks people down |
| Lathi | 40 | |
| Kandana grease x3 | 50 | puddle, vehicles spin out |
| Firecrackers x5 | 60 | |
| Karam (chilli) bomb x3 | 70 | cloud: coughing, bad steering |
| Pistol + 24 | 120 | |
| Grenades x3 | 150 | |
| Shotgun + 12 | 220 | |
| Rifle + 60 | 350 | |
| Rocket launcher + 3 | 600 | |

Ammo refills cost about a third of the weapon.

**Food**

| Item | Price | Effect |
|---|---|---|
| Ragi sangati | 25 | heals fully, slowly |
| Natukodi pulusu | 60 | short spicy boost: faster, stronger punches, steam from the ears, the player turns red |

**Vehicles**

| Vehicle | Price | Exists today? |
|---|---|---|
| Bicycle | 20 | new |
| Bullock cart | 50 | new |
| Scooter / bike | 80 | yes |
| Auto-rickshaw | 120 | yes |
| Car | 200 | yes |
| SUV | 300 | new |
| Lorry | 350 | yes |
| Bus | 400 | yes |
| Sports car | 450 | new (2026-12-14, 2 seats, drifts long; see `ambulance-sports-car.md`) |

The ambulance is not sold: you find one in traffic and borrow it.

**Cheats** (host turns on; still paid)

| Cheat | Price |
|---|---|
| Big heads for everyone | 30 |
| Low gravity (you only) | 80 |
| Full health | 100 |
| Tomato rain on everyone nearby | 120 |
| Cops forget you (stars to 0) | 150 |

## 5. Vehicles: every one best at something

Today (`src/vehicles/params.ts`): car 122 km/h, bike 108, lorry 79, bus 72, auto 65; bus and lorry speed up very slowly. New targets:

| Vehicle | Top speed | Pick-up | Best at |
|---|---|---|---|
| Bike | 115 km/h | fastest | slipping through traffic |
| Car | 122 km/h | quick | all-rounder |
| SUV | 112 km/h | quick | tough, pushes cars aside |
| Auto | 88 km/h | quick | tight lanes, tiny turns, funny rolls |
| Lorry | 100 km/h | medium | battering ram, breaks roadblocks |
| Bus | 95 km/h | medium | carries friends, near unstoppable once moving |
| Bicycle | 35 km/h | slow | silent, cops ignore you |
| Bullock cart | 20 km/h | very slow | cannot be pushed, things bounce off it |
| Sports car | 140 km/h | quickest of the cars | fastest on the road; 2 seats, light, slides in corners, drifts long (grip 5.2, handbrake grip 1.4) |
| Ambulance | 101 km/h | medium | siren: traffic gives way, red lights are free, everyone inside heals 15 hp/s; slow to turn, tall and wobbly |

Lorry and bus: much quicker pick-up, a bit better turning, barely slowed by hitting cars (cars, autos and cop cars get knocked away), smash police roadblocks, hard for cops to stop.

Driving extras: handbrake drift, nitro, a few ramps and jumps, visible car damage before a blast.

## 6. Live scoreboard, rampages, results

- Always on in free roam: points for knocking down friends, big crashes, stunts, surviving chases.
- **Rampage**: 3 knock-downs in a row shows a short banner and marks that player on everyone's map so the others gang up.
- Round length 5 or 10 minutes (host picks; solo default 10). At the end: a short results card (top fighter, biggest crash, longest chase), then free roam continues at once. Score resets, money does not.

## 7. Cops

- Since 2026-12-31 a star needs a witness and a 10-second call (Bunny; rules in ARCHITECTURE and DECISIONS).
- Stars by chaos: 1 star one bike cop, then cars, 3 stars roadblocks, 5 stars an all-out chase.
- Losing cops is a skill: break line of sight, then hide; a bonus for escaping.
- Friends can help a wanted friend: ram cop cars, knock out officers.

## 8. Events (every few minutes, for everyone near)

- Weapon drop (e.g. on the fort): race for it.
- Festival night: firecrackers everywhere.
- Cows on Bellary Road.
- Most Wanted: one player becomes the target.
- Sona Masuri lorry: stop it and drive it to the market for big money.
- Faction convoy: a made-up rival gang in white SUVs drives through; cartoonish, no real names, families or parties. Ordinary SUVs are never white; the gang gets its own SUV design later.
- Race to the railway station.

Events replace forced modes; the old modes stay available from SeemaFonu.

## 9. People and traffic

- People stay on the pavement and cross only at junctions, and only when no fast vehicle is near. Scared people dive away from the road, never into it. Traffic does not stop dead for someone at the road edge.
- Traffic is moderate everywhere: busier on main roads (Bellary Road, Station Road), light on lanes, **none on the Jagannatha Gattu hill road**, fewer empty roads.

## 10. Rayalaseema touches

- Kandana grease trap, karam bomb, ragi sangati and natukodi pulusu, bullock carts in the old city, Sona Masuri lorry event, faction convoy event.
- Kurnool from *Kandanavolu*, "place of grease": cart wheels were greased here (local story; use it for flavour text, not as a claim of fact).
- Voice lines in Telugu: later, recorded by Bunny and friends.

## Confirmed with Bunny (2026-12-06)

1. Kasu and Dabbulu: the two names are shown at random (section 2).
2. Phone name: **SeemaFonu**.
3. Real weapons with floppy bodies and a **slight blood splash** on hits (small, short-lived splats); no gore, no body parts.
4. Any player can propose a mode from the phone and others opt in.
