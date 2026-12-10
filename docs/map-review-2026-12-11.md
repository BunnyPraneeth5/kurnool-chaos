# Kurnool map review, 11 December 2026

## Raj Vihar and building footprints

The main hotel returns on OSM footprint 616321776. Photos show a ground floor, two upper window rows and red canopy trim. The game uses the bilingual fictional sign Malle Chavadi Hotel / మల్లె చావడి హోటల్. The curved junction, existing shop rows and shelter were checked from the street in Low. The mapped outline was retained. The real shelter's dimensions, lane markings, exact hotel driveway and storefront count still need a current street-level reference. [OSM hotel footprint](https://www.openstreetmap.org/way/616321776), [OSM junction](https://www.openstreetmap.org/way/1436494149), [hotel photos](https://www.makemytrip.com/hotels/photos-of-hotel_raj_vihar-details-kurnool.html), [Esri aerial imagery](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/18/119396/187897)

The map rebuild recovers four buildings, from 68,754 to 68,758. The new service-way rule uses actual intersections with OSM building outlines. It trims the blocked portion, leaving the approaches on their existing nodes. Footways and tracks already stay outside the drivable road graph. Tagged tunnels, covered service ways and courtyard passages need their own checks. Existing height data and district floor defaults stay in use. The old-city fallback is two to three floors. Existing road clearance still applies to unresolved overlaps with public roads and Overture-only outlines.

Run `npm run map:build -- --audit` to reproduce the review queue in `scripts/osm/.cache/building-road-conflicts.json`. It records each dropped footprint source ID, latitude and longitude, and the conflicting way IDs and classes, including width and bend clearance conflicts. The build reports 1,900 OSM and 7,592 Overture candidates still excluded by road clearance. These need independent review to distinguish misplaced footprints, rooftop cover, correct roads and stale data.

## Road areas for Claude

| Area | Way IDs | Change |
|---|---|---|
| Raj Vihar Centre | 616321777 | Removed the parking-aisle trace through the restored hotel. The solo spawn attaches to the surviving junction, roughly 7 m from the old point. |
| Southeast dental college and hospital campus | 613344245, 613344250, 613344272 | Shortened or split drives against building outlines 613344187 and 613344291. |
| Jagannatha Gattu eastern foothill | 991390884 | Split the driveway at building outlines 619408487 and 918774864. Check whether 619408487, tagged layer 1, covers a real driveway beneath it. |
| East boundary near the dental campus | 742777834 | Retained the OSM approach to the edge of the map. The previous last in-bounds vertex ended the road early. |
| Southeast NH150C approach | 1417461897, 1417461906 | Changed trunk links to tertiary roads. Kept the 6.6 m surface width. Current OSM and Overture agree on the class. |

The graph goes from 9,115 to 9,122 nodes and from 13,083 to 13,084 edges. Recheck start points, checkpoints and events in these areas. K.4 stores the reviewed individual changes. [Current OSM classes](https://api.openstreetmap.org/api/0.6/ways.json?ways=1417461897,1417461906), [Overture November 2026 release](https://docs.overturemaps.org/blog/2026/11/18/release-notes/)

The Overture transportation extract has 14,489 segments in the game box and shares 5,132 source road ways with the bundled OSM snapshot. A full latest OSM extract was unavailable from the public Overpass endpoints used for the check. Current OSM API records were checked directly for the junction, the changed classes, the candidate highway revisions and mapped wall gates. The NH44 approaches north of the river (1545391727–1545391734) and the Bengaluru–Hyderabad Highway segments west of the city centre (1545391723–1545391726) need an alignment review before adding or replacing road ways. The southeast NH150C candidate ways also need a source check for which carriageways are open. Appearance in the Overture release alone does not establish a new drivable road.

## Bridges, underpasses and water

The audit covers the 62 tagged road bridge runs, six rail bridge runs and ten tagged road underpasses in the built map. Bridge approaches blend the previous half-metre deck offset into the adjoining road. Corrected road and rail pier caps meet their deck slab, footprints respect the transport lanes, and rails follow bridge edges and raised approaches. Suspended ballast now leaves the road opening visible at rail cuts. The pier test checks lane intrusion using the generated profiles.

| Underpass way | Audit result |
|---|---|
| 374243404, 1130927090 | Paired roads north of Kurnool City station. Approximate rail-deck clearance is around 4 m. Confirm the posted limit. |
| 620907579, 620907581 | Paired canal approaches. The rail profile gives unusually large clearances in the model. Confirm actual road and deck heights. |
| 744432651 | South crossing. The model gives roughly 3.2 m below the rail deck. Confirm the posted limit. |
| 749180395 | Model shows about 4.2 m below the rail deck. Confirm the posted limit. |
| 1284936068 | Model shows about 3.5 m below the rail deck. Confirm the posted limit. |
| 742969443, 1073480603, 1076248207 | The centreline test found no overhead rail centreline crossing. Confirm the structure, entrances and clearance in person. |

The figures above come from the game terrain and deck model. Short spans may sit on abutments, and piers are omitted where they would enter a live lane. Actual support counts, portal clearances, footbridge details and any closures still need local confirmation. The road bridge inventory and the numerical site checks can be reproduced with `npm test -- tests/grade-review.test.ts --reporter=verbose`.

Roadside river parapets now have collision. Canal railings are solid until broken. Both reuse the existing border geometry near roadside stretches of the Tungabhadra, Handri and KC Canal. The current water outlines and road approaches determine the gaps. Confirm any missing roadside stretches, ghats with access gates and local widths before extending the barriers.

## Compound boundaries

The map includes 11 OSM walls and fences and 13 gate nodes from current OSM records. Wall and fence panels reuse the border chunks and existing collision. Mapped gate openings stay open, with unmapped widths estimated at 4 m. Geometry is kept out of mapped lanes. Confirm the untagged campus perimeters and their gates before adding new wall geometry, especially at the hospital, college, government offices, schools, railway grounds and large residences. Exact placement and orientation of the remaining large buildings need frontage photographs or survey points.

## Verification

Low captures use matching street cameras at 740×360 and 1280×800 on desktop Chrome. Measured render calls and submitted triangles are for those static review frames. The moving-player Android frame rate, complete vertical-clearance survey, and full current road and campus inventory remain open.


### Low render counts

Each cell shows draw calls / triangles, before → after.

| View | 740×360 | 1280×800 |
|---|---:|---:|
| Raj Vihar | 100 / 123,504 → 90 / 111,006 | 72 / 100,769 → 74 / 92,471 |
| Raj Vihar shelter | 79 / 106,065 → 75 / 98,421 | 72 / 99,325 → 72 / 93,235 |
| Raj Vihar shops | 86 / 109,346 → 74 / 99,412 | 69 / 97,792 → 69 / 91,910 |
| Tungabhadra bridge | 34 / 51,469 → 37 / 52,719 | 28 / 43,475 → 31 / 44,753 |
| Southern flyover | 79 / 130,508 → 82 / 135,286 | 71 / 118,043 → 72 / 120,847 |
| Handri bridge | 71 / 111,795 → 73 / 106,237 | 63 / 99,835 → 65 / 94,079 |
| North station underpass | 77 / 128,183 → 76 / 118,465 | 67 / 117,861 → 66 / 108,663 |
| Canal approach underpass | 82 / 96,107 → 82 / 89,567 | 77 / 90,596 → 76 / 83,356 |
| South underpass | 72 / 132,844 → 71 / 126,240 | 58 / 112,923 → 56 / 105,857 |
| Canal compound | 88 / 114,093 → 88 / 108,013 | 78 / 96,985 → 78 / 91,217 |
| City compound | 85 / 127,271 → 83 / 121,485 | 68 / 107,495 → 67 / 101,497 |
| Bus depot wall | 67 / 109,194 → 72 / 111,040 | 62 / 101,524 → 65 / 103,234 |

The map JSON grew from 5,639,718 to 5,644,793 bytes. Terrain is byte-identical.

### Structure and conflict inventory

The road bridge approach and edge rules cover OSM ways 131337058, 220215071, 220215073, 239851253, 239851255, 240045205, 240045208, 240045211, 240045214, 240045221, 240045223, 240045227, 240045231, 240045243, 240048039, 255354332, 293501825, 377804619, 566028955, 566028958, 566028965, 566028974, 616321813, 619203160, 677239241, 677239243, 677239245, 743349770, 743542936, 743542937, 743542940, 776134995, 1065864953, 1065916852, 1065916860, 1073480609, 1073480611, 1076248205, 1265032780, 1284322625, 1284921698, 1284921700, 1284921702, 1284921704, 1284936055, 1284936057, 1284936071, 1285519552, 1285521232, 1285522090, 1350409373, 1352527609, 1420698365, 1423244853, 1423244859, 1427243623, 1427243625, 1427243626, 1427243652, 1427243653, 1427243656, 1427243657. The generated map has 292 road piers and 34 rail piers, with no lane intrusions in the audit. Rail bridge run indices are 2, 4, 5, 6, 8, 10.

The 32 service-only conflicts include two OSM structures explicitly tagged as raised roofs (616323627 and 619408489) and 30 Overture outlines. The roofs need clearance and support checks before they can come back as canopy geometry. The remaining 30 need source confirmation before a road or building is changed.

| Source footprint | Latitude, longitude | Service way |
|---|---|---|
| OSM w616323627 | 15.803275, 78.046742 | 616323628 |
| OSM w619408489 | 15.762016, 78.036681 | 991390884 |
| Overture 0644e488-23cf-4204-b52c-7d2b2ef3ab8c | 15.819991, 78.039458 | 618736904 |
| Overture 1199407b-ae17-48ce-957f-73102846ce31 | 15.823799, 78.027371 | 481804273 |
| Overture 1e7c921c-165d-4c8c-a5b1-26c95df61bef | 15.824669, 78.025692 | 1469430855 |
| Overture 2d07b63e-fa09-47bd-88a8-7aa9819def9f | 15.829130, 78.033124 | 743542934 |
| Overture 39666a3a-721d-485e-ab53-bf5d07abe7a2 | 15.821849, 78.037994 | 1122567413, 1122567414 |
| Overture 42354274-3a0e-4023-946e-d4a1d7573369 | 15.827419, 78.032605 | 743542935 |
| Overture 42f81bcd-7a1f-4bfa-97e6-d49fcfbe5f32 | 15.821127, 78.039728 | 742969426 |
| Overture 4d05437d-e7ff-42b9-920d-91c690678a92 | 15.768146, 78.060190 | 1065889206 |
| Overture 66986341-f767-48db-b894-5b4b07c23b73 | 15.799864, 78.049556 | 742847274 |
| Overture 66a1c99b-36be-4bc6-b25f-5bdd43e98d3f | 15.827064, 78.011327 | 991868228 |
| Overture 6d105094-cf00-42fb-9df5-78bb265309ab | 15.826924, 78.011331 | 991868228 |
| Overture 72246a75-0291-4877-8832-2a1e4cbf5569 | 15.808431, 78.039652 | 749180376 |
| Overture 7d20c54b-cf71-4665-9914-a4b9dc53d12c | 15.790192, 78.028449 | 749399064 |
| Overture 89b5b664-aa79-491b-84d3-6677b1db8461 | 15.817782, 78.023961 | 1427243630 |
| Overture 8cb02fbe-aa94-47e1-9b5f-139481a959aa | 15.821475, 78.038784 | 279946915 |
| Overture 90396887-1f40-43f6-a40f-f2c476a2a18e | 15.829112, 78.033933 | 743542935 |
| Overture 93d4cd91-0b33-4000-8452-215c2803725e | 15.825150, 78.028501 | 481804273 |
| Overture b7046e56-8431-4afb-adb4-54aec2529eb5 | 15.815403, 78.039402 | 618736896 |
| Overture bf2bb219-73c1-45cf-b095-23cf9aae2c47 | 15.817044, 78.038352 | 279947185 |
| Overture c20d91f7-9e36-4a5b-88bd-7b3c96e3be5d | 15.817861, 78.037779 | 620927534 |
| Overture c6e2f24e-eed4-4312-965c-d426c30c1779 | 15.815421, 78.039354 | 618736896 |
| Overture c93f9648-a62b-452f-a2bd-f9ea5fe0232e | 15.817083, 78.039258 | 279947185 |
| Overture d324d1ef-a2db-425e-a6b1-55977054d79b | 15.831492, 78.032373 | 1065916832 |
| Overture d8bc30a0-778c-4c21-980b-94af18eb086a | 15.774087, 78.056080 | 613344275 |
| Overture e06b90dc-2da1-4077-831b-915c6bda7995 | 15.830260, 78.035122 | 743542935 |
| Overture eef11af4-3f03-473f-a273-6b9ca59c8e82 | 15.768148, 78.060270 | 1065889206 |
| Overture f5c82db2-f049-4100-b916-52a766b0bfae | 15.823031, 78.021686 | 623382596 |
| Overture f6659f99-6710-455d-a77d-65f6026eeec4 | 15.823176, 78.021554 | 623382596 |
| Overture f9375a5b-7e67-4047-8380-eba1607e8a48 | 15.834233, 78.046844 | 743818693 |
| Overture fb470cbd-2acb-4968-a31b-1796573aa6af | 15.820190, 78.036385 | 742777788 |
