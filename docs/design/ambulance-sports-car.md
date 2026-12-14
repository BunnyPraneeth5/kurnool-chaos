# Ambulance and sports car: design (two new vehicle types)

Asked by Bunny, 2026-12-14: (1) the ambulance is in the game: it drives in traffic, picks up downed players and can be stolen; (2) the drift coupe becomes its own 2-seat sports car (the ordinary `car` is the 4-seat family car). The 3D models are ready (`src/assets/garageVehicles.ts`: `driftCoupe` 4.59 m, `ambulance` 5.15 m). Every number below is a starting value with a range: tune after a playtest and update this file. One session of work, no new systems beyond what is listed.

## Types and the network (read first)

- New `VehicleType`s `'sports'` and `'ambulance'`, appended to `VEHICLE_TYPES` (indices 8 and 9). Never reorder.
- `worldWire.ts` now packs the type in 4 bits (16 types at most; done on this branch: type | ci << 4 | cop 128 | block 256). Fix the comment in `params.ts` ("4 bits, 16 at most") and the `VEHICLE_TYPES.length <= 8` guard in `tests/driving.test.ts` (now 16). Everyone runs the same Vercel build, so no version check.
- What players drive is sent as the `mode` string, and parked vehicles by list index: both already carry new types.

## 1. Sports car

| | car (today) | **sports** | ambulance (2) | suv (today) |
|---|---|---|---|---|
| name | Car | **Sports car** | Ambulance | SUV |
| seats | 4 | **2** | 3 | 4 |
| top m/s (km/h) | 34 (122) | **39 (140)**, range 36-42 | 28 (101) | 31 (112) |
| acc | 15 | **17**, 15-19 | 12 | 14 |
| grip | 7 | **5.2**, 4.5-6 | 6 | 6.5 |
| slideGrip (new, see below) | 1.9 | **1.4**, 1.1-1.7 | 1.9 | 1.9 |
| turn | 2.3 | **2.45** | 1.9 | 2.1 |
| radius / circles | 1.0 / ±1.2 | **1.0 / ±1.3** | 1.1 / ±1.5 | 1.0 / ±1.2 |
| len / w | 4.3 / 1.9 | **4.59 / 2.0** | 5.15 / 2.1 | 4.4 / 1.95 |
| roll / rollRate | -0.07 / 8 | **-0.04 / 10** | -0.12 / 4 | -0.09 / 6 |
| mass | 1 | **0.9**, 0.8-1 | 2.2, 1.8-2.6 | 2 |
| camDist / camHeight | 9.5 / 4.4 | **9 / 3.8** | 12 / 5.6 | 10 / 4.7 |
| roof | 1.68 | **1.30** | 2.53 | 1.95 |

`len` equals the model length, so `bodyScale` is 1 and the garage seat spots fit as they are.

**How it drifts compared with the car.** Two knobs, nothing else:
- `grip` 5.2 instead of 7: the travel direction follows the nose more slowly, so every fast corner slides a little (the car feels planted, the sports car feels loose; the auto at 3.8 stays the sloppiest).
- New optional param `slideGrip` (grip while the handbrake is held, `vehicle.ts` line `Math.min(t.grip, 1.9)` becomes `Math.min(t.grip, t.slideGrip ?? 1.9)`). At 1.4 the handbrake drift swings wider and, with the lower grip, the tail comes back later: longer, showier drifts. The existing "no spinning out" clamp stays.
- Phone: same buttons as every car (stick, gas, brake, Hand). Laptop: same keys. No new control.

**Downsides that keep other vehicles useful:** 2 seats (no squad car), 2.0 m wide (scrapes old-city lanes; the auto wins there), light (mass 0.9: SUVs, lorries and ramming cops shove it, and `crashDamage` already hurts lighter vehicles more), slides in corners, rare. The bike still has the quickest pick-up (21) and slips through traffic; the car stays the common, grippy 4-seater.

**Where it appears**
- Traffic share 1.5% (about one spawn in 65; with 32 vehicles around you, one is nearby roughly a third of the time). `SPEED_FACTOR` 1.1, `PULL` 10.
- Parked: one, appended to the end of `LIST` in `parked.ts` (near the start, same spot on every screen).
- Shop (SeemaFonu): **450** Kasulu, the dearest vehicle (car 200, SUV 300, lorry 350, bus 400). Range 400-600.

**Colours:** the model palette `GARAGE_COLOURS.driftCoupe` (8 colours, same order as `CAR_COLOURS`, fits the 3-bit colour index) as `LIVERY.sports`.

**Sound:** engine `engine-car` at idle 1.2, top 2.8 (revs higher than the car's 1 / 2.3). Horn `horn-car`, honk 0.3 s (a short chirp).

**Guide** `about`: "Fastest on the road, only two seats. Light and wide: slides in corners, drifts long with the handbrake and gets knocked about."
First time you get in, toast: "Sports car! Hand button tho drift cheyyi".

## 2. Ambulance

Params: see the table above. Fixed livery `LIVERY.ambulance = [0xf5f7fa]` (the model ignores paint). Seats 3 (driver, front, back: the model's three seat spots). The side says only AMBULANCE and the plate AP 21 MEDS: no real service name or number, no real hospital.

**Sound:** engine `engine-car` at idle 0.8, top 1.8 (a heavy van). Horn `horn-bus`, honk 0.5 s (only traffic honks use it; the player's Horn button is the siren, below).

**Siren and lights.** Reuse the cop pieces, recognisably not police:
- Lights: the model's own roof pods (`garageBeacon('ambulance')`), but flashing **red and white** (police are red and blue) at 300 ms (police 220 ms, so they never flash in step). Define two red/white 2x1 textures plus an "off" texture in `visuals.ts` (like `beaconTex` for the police car), one shared material each; `flashLightBars` swaps the "on" material's map. No change to `garageVehicles.ts`.
- Sound: the same `siren` clip, its own voice, playback rate switching 1.25 / 1.5 every 0.5 s: a hi-lo "nee-naa" instead of the police wail. Loudness from the nearest sirened ambulance, heard to `AMBU_SIREN_M` 120 m (80-150), gain 0.14; your own at 0.6 of that so it does not drown the game. Rename the clip's `use` to "Police and ambulance sirens" (About page).

**In traffic**
- Share 1% (about one spawn in 100; near you about a fifth of the time). `SPEED_FACTOR` 1.2, `PULL` 7. Always "on a call": lights and siren on until wrecked. Each phone derives this from the type: nothing extra is sent.
- It ignores red lights (skips the junction-light stop in `Traffic.drive`).
- **Traffic gives way** to any sirened vehicle (traffic ambulances, yours with the siren on, a friend's with `sn`): a traffic vehicle with the sirened one behind it (0 to `YIELD_BEHIND_M` 35 m back, range 20-50; within 3.5 m sideways; heading within 45 degrees; siren vehicle above 3 m/s) pulls to the kerb (the same side offset as `pulledIn`, `-road.width * 0.18`) and slows to `YIELD_SPEED` 3 m/s (0-5), held `YIELD_HOLD_S` 1.5 s after the condition ends. A traffic ambulance ignores yielding vehicles in its look-ahead and sits `road.width * 0.12` right of its lane while passing them (traffic does not collide with traffic, so this is enough).
- `Traffic.sirens: {x, z, a, speed}[]` is set each frame (like `others`) from your own ambulance and friends' ones with `sn`.

**Stealing and driving one**
- Taken like any traffic vehicle: `takeOver` already raises 1 star ("Cops noticed"). No extra heat. Toast once per session: "Ambulance! Horn button: siren on / off".
- Siren starts **on** (it was on a call). Phone: tap Horn to toggle. Laptop: H toggles. In an ambulance the Horn button never honks. Toast "Siren on" / "Siren off".
- Perks: with the siren on, traffic gives way (above), and running a red light is **not** a crime (skip `crime` in the red-light check). Whoever sits inside (driver or rider) heals at `AMBU_HEAL_PER_S` 15 hp/s (8-25) with no 8 s wait: friends jump in the back to patch up mid-fight.
- Downsides: slow to turn, tall and wobbly (roll -0.12), 101 km/h top. The siren does nothing to cops: with stars, they chase as normal, and a siren is easy to hear.
- Wrecked or blown up (any ambulance, ours or traffic): lights go off, siren stops, normal wreck rules (a traffic one counts as a hit-and-run as today). Toast to whoever wrecked it: "Ambulance ki ambulance kavali ra!"
- Not sold in the shop: you have to find and steal one.

## 3. The pick-up moment (knock-out)

Choice: a **cutscene-free visual ambulance** drives up the road, takes the body and drives off, inside the existing 5 s. It changes no rules: the body is already untouchable while down (`Health.damage`), the comeback, bill and 5 s safe time stay as they are. It runs on every phone from the knock-out it already knows (your own `Health.down`, or a friend's `down` bit in `a`), so **nothing new is sent**.

Visual ambulance: a mesh only (from a pool of `PICKUP_POOL` 2 built at load), lights on, hi-lo siren from its spot. Not solid, not stealable, not hittable; traffic and people ignore it. Placed on the lane nearest the body (`graph.nearest(x, z, 15)`; the arc on that edge whose lane passes the body's side), ground height like traffic.

Timeline, t = seconds since the knock-out (a friend's: since we first saw their `down` bit):

| t | What the downed player and nearby friends see |
|---|---|
| 0 | Body thrown and lands (today's knock-out, toast "Poyav ra! ...", bill). |
| 1.0 | Siren fades in; the ambulance appears 40 m back along the lane (`PICKUP_FROM_M`, 30-60), moving. |
| 1.0-3.2 | It drives along the lane, easing out (`s = D * (1 - (1 - u)^2)`, `u = (t - 1) / 2.2`), and stops with its rear doors beside the body. |
| 3.2-3.8 | The body slides to the rear bumper and lifts 0.6 m, then is hidden (yours: the player figure; a friend's: their remote figure). |
| 3.8-8.0 | It drives on, gaining 6 m/s², then the mesh returns to the pool (or earlier, once 80 m from your camera). |
| 5.0 | The downed player gets up at the nearest comeback spot (today's `getUp`; the figure is shown again). Friends see them appear there as now. |

Edge cases:
- No lane within 15 m (a park, the hill top, a roof): no drive; siren fades in 1.0-3.0, body hidden at 3.8.
- Down farther than 150 m from your camera, or the pool is busy (a third knock-out at once): siren only, no ambulance.
- A friend's `down` clears before 3.8 (late message, they already got up): the ambulance drives off at once; their figure is never hidden.
- The camera keeps looking at the spot where the body was; nothing moves the camera.

## 4. Multiplayer: what each phone sees

| Thing | How it gets there | New data |
|---|---|---|
| Traffic sports cars and ambulances | `wc` rows, type index 8 or 9 | none (the type is 4 bits now) |
| Traffic ambulance lights, siren, giving way | derived from the type on each phone | none |
| A friend driving either | `mode: 'sports' / 'ambulance'` | none |
| A friend's ambulance siren | new state key `sn: 1` while it is on (missing = off); `parseState` accepts only the number 1 | 1 tiny key |
| Pick-up ambulance | each phone from the existing `down` bit | none |
| Parked sports car | parked list index, same on every screen | none |

## 5. Fun and fairness checks

- **Pick-up gets in the way of fights?** No: it is a ghost visual during a window where nobody can be hit anyway, and it is gone (or driving off) by the time the player is back. It adds a funny beat for the winner ("look, the ambulance came for him") without giving the loser anything to exploit.
- **Stolen ambulance too strong?** Its edge only works without stars (red lights free) or in traffic jams; cops ignore it, it is slow and rare. Healing is the team perk; if it turns a fight into "hide in the ambulance", drop `AMBU_HEAL_PER_S` to 8 or heal riders only.
- **Sports car makes other cars pointless?** It wins races and straight escapes, loses lanes (auto), crowds of friends (car, bus), shoving (SUV, lorry) and the first 50 m (bike). It is rare in the street and the dearest in the shop.
- **2 versus 6 players:** nothing depends on player count; with 6, the pick-up pool of 2 per phone covers a double knock-out, the rest hear the siren.

## 6. Playtest: how we know it works

- Friends say "ambulance vachindi" or laugh the first time; nobody asks what happened to the body.
- Someone steals an ambulance and drives friends around with the siren on within a session.
- Sports car: people pick it for races and drifts, but in free roam the car, auto and bike are still driven (check `stats.distance` per type after the session).
- Phone fps unchanged with a pick-up on screen (at most 2 extra meshes).

## Build list

1. `src/vehicles/params.ts`: add `'sports'`, `'ambulance'` to `VehicleType` and to the end of `VEHICLE_TYPES`; the two `VEHICLES` entries (table above); optional `slideGrip` in `VehicleParams`; `LIVERY.sports` and `LIVERY.ambulance`; fix the 3-bit comment.
2. `src/vehicles/vehicle.ts`: use `t.slideGrip ?? 1.9` in the drift grip line.
3. `src/vehicles/models.ts`: `BODY.sports = 'driftCoupe'`, `BODY.ambulance = 'ambulance'`; in `buildVehicleMesh`, an ambulance gets `garageBeacon('ambulance')` as a child named `ambubar`, lights off.
4. `src/modes/visuals.ts`: red/white beacon textures, shared on/off materials, `setAmbulanceLights(mesh, on)`, the 300 ms flash in `flashLightBars`.
5. `src/audio/clips.ts`: `ENGINES` and `HORNS` entries, siren `use` text. `src/audio/sound.ts`: `ambulance(nearestM, own)` voice with the hi-lo rate.
6. (Done: the wire type field is 4 bits.) `tests/`: round trip of types 8 and 9 next to the existing worldWire tests in `tests/world.test.ts`.
7. `src/ai/traffic.ts`: `MIX` (auto 0.36, bike 0.30, car 0.155, suv 0.06, bus 0.05, lorry 0.05, sports 0.015, ambulance 0.01), `SPEED_FACTOR`, `PULL`, ambulance ignores red lights, `sirens` list and the give-way rule, ambulance passing yielders. Lights on for traffic ambulances at spawn and `adopt`, off when wrecked.
8. `src/game.ts` (and `src/ai/life.ts` if the siren list is fed there): siren toggle on Horn for ambulances, `sirens` each frame, red-light crime skipped with the siren on, healing inside, wreck toast, first-time toasts, siren sound each frame; `sn` in the state at line ~1062. `src/net/sync.ts` sends `sn`; `src/net/interp.ts` parses it; `src/net/remotePlayers.ts` lights a friend's ambulance from `sn`.
9. New `src/combat/pickup.ts`: the pool, the timeline as a pure function of t (tested in `tests/`), start/stop by key (`'me'` or a friend id), hide/show the body. Hooks: `combat.ts` `knockedOut` and `getUp`; `remotePlayers.ts` when a friend's `down` bit turns on or off.
10. `src/vehicles/parked.ts`: append `'sports'` to `LIST`.
11. `src/economy/shop.ts`: Sports car, 450, `about` "Fastest car. Two seats, drifts long."
12. `src/ui/stats.ts`: distance entries for the two types (typecheck lists every other `Record<VehicleType, ...>` that needs one).
13. Docs: vehicle and shop tables in `docs/design/free-roam.md`, a task in `TASKS.md`, the choices in `DECISIONS.md`.

Bunny confirmed the 450 Kasulu shop price (2026-12-14). Open question for Bunny: Should cop cars also make traffic give way (one line once the rule exists; off for now)?
