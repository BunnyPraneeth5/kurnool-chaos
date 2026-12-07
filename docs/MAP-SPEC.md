# Map spec: Kurnool

## Area
- Centre around the old city, between the Tungabhadra on the north and the railway station on the south.
- Bounding box: south 15.748, west 77.975, north 15.870, east 78.065. About 9.6 x 13.5 km. Extended south on 2026-11-26 (Bunny) to include Jagannath Gattu hill and IIITDM Kurnool (summit about 15.764, 78.033, 434 m above sea level, 153 m above Raj Vihar). Stretched north at task 1.3 so the NH44 Tungabhadra bridge is inside, then (Bunny, after task 2.3) south to include G. Pulla Reddy College (15.775, 78.057) and west to include Peddapadu village (15.807, 77.981).
- Play area is bigger than the first 4 x 4 km target, to fit the river bridge. Chunk culling and the quality setting have to keep phones at 30+ fps.
- Real scale, 1 unit = 1 metre. Do not shrink the city itself, only the airport distance.
- Real ground heights (Copernicus DEM): the city slopes down north to the Tungabhadra (about 20 m below Raj Vihar) and rises to rocky hills in the south-east (about 35 m above inside the box, 100 m+ east of it).
- At task 1.3, also check whether the Handri river and the KC Canal fall inside the area. Water blocks driving everywhere except on bridges.

## Landmarks
Find each one in the OSM data (by name tag) or with Nominatim. If not found, ask Bunny for a pin location. Telugu names below are drafts, Bunny verifies spelling.

| id | English | Telugu (verify) | Treatment |
|---|---|---|---|
| fort | Konda Reddy Fort | కొండారెడ్డి బురుజు | Custom model: stone tower with battlements on a mound, small plaza around it |
| river | Tungabhadra River | తుంగభద్ర నది | Water along the north edge, river banks, blocks driving |
| bridge | Tungabhadra Bridge | తుంగభద్ర వంతెన | Custom bridge model with railings and lamp posts. Other OSM bridges (`bridge=yes`) stay drivable as plain road over water |
| station | Kurnool Railway Station | కర్నూలు రైల్వే స్టేషన్ | Station building, platform shed, rail lines with a parked train |
| busstand | Kurnool Bus Stand | కర్నూలు బస్ స్టాండ్ | Big covered bays, parked buses you can drive |
| ccamp | C-Camp Centre | సి క్యాంప్ సెంటర్ | Junction sign, roundabout or wide junction |
| ggh | Govt. General Hospital | ప్రభుత్వ సర్వజన ఆసుపత్రి | Large white hospital blocks |
| kmc | Kurnool Medical College | కర్నూలు వైద్య కళాశాల | Campus blocks next to GGH, entrance arch |
| rajvihar | Rajvihar Centre | రాజ్ విహార్ సెంటర్ | Busy junction, signboard, default spawn point |
| akestate | Abdullah Khan Estate | అబ్దుల్లా ఖాన్ ఎస్టేట్ | Keep the real narrow streets, dense low buildings, entrance sign |

## Airport
- The real Kurnool Airport is at Orvakal, about 20 km east of the city along the Nandyal road. In the game it is pulled in.
- Place it about 1.5 km east of the play area's east edge, on flat open ground.
- Highway link: extend the main eastbound road (the Nandyal road direction) out of the city to the airport. 4 lanes, divider, street lights.
- Contents: one runway (about 1.2 km x 30 m, roughly east-west), a terminal building with a "Kurnool Airport / కర్నూలు విమానాశ్రయం" sign, 2 or 3 parked planes (static low-poly), and a big sign: "Planes coming soon". No taxiway, apron or hangars in v1. No flying.
- Everything at the airport is drivable. Racing down the runway should feel good.

## Roads
| OSM highway | Width (m) | Notes |
|---|---|---|
| trunk, primary | 14 | Measured width or mapped lane count takes priority |
| secondary | 11 | Lane markings |
| tertiary | 9 | Centre line |
| residential, unclassified | 7 | No markings |
| service, living_street | 5 | Narrow, old-city feel |
| track | skip | |
| path, footway, steps | from tags or 1.5 | Pedestrian surface outside the traffic graph |

- Keep left. Traffic AI uses the left lane.
- Junctions: fill with a simple polygon so ribbons don't show gaps.
- Tagged sidewalks are placed on the stated side of the way. Separately mapped paths follow their own geometry. Zebra markings require a mapped marked crossing.
- Raised dividers follow explicit divider tags or opposite one-way carriageways tagged with the same road name or reference. Roundabout islands require a mapped roundabout.
- Bus stop pins follow OSM nodes and bus platforms. A shelter appears where OSM records one and there is space for its model. Traffic buses can pull in at stops along their mapped road.

## Buildings
- Use OSM footprints first, then Overture Maps footprints (Google Open Buildings, Microsoft ML Buildings) where OSM has none (task K.1). Remove or shrink any that overlap a drivable road (half road width + 1 m), so narrow lanes stay drivable.
- Keep unmapped lots open. Park and playing-field outlines come from OSM. Playing fields remain clear of generated park trees.
- Seed estimated heights and colours by OSM id or position so every build gives the same city.
- Heights: 1 to 4 floors at 3.2 m per floor. Commercial areas around Rajvihar, Park Road and the bus stand get 3 to 6 floors.
- Colours: warm Indian city palette. Cream, pale yellow, light blue, pink, mint, white, some unpainted grey. Flat roofs with a parapet edge, water tanks on some roofs.

## Additional places

- The Places guide links to named parks, hospitals, civic buildings, sports grounds, Abdul Wahab Gumbaj and APSRTC Raj Vihar Bus Station. Locations use the committed OSM snapshots. Abdullah Khan Estate is located by the mapped estate lane near Park Road. [Andhra Pradesh ward gazette](https://egazette.servantsofknowledge.in/details/in.gazette.andhra_weekly.2026-09-14.537/)
- II Town Police Station uses the existing footprint at the public map pin within Police Quarters. FC.1 adds public roadside signs for I Town, III Town, IV Town, Taluk, Rural, Traffic and Disha Women. Roadside positions are derived from public location pins, with the mapped Rural Circle site used for Rural. The pins are approximate. [I Town](https://datagemba.com/p/v/in/police/kurnool/NDI3NjI4) · [III Town](https://in.atozbrowse.com/listingspage.php?data=21748) · [IV Town](https://datagemba.com/p/v/in/police/kurnool/NDI3NjMx) · [Taluk](https://in.atozbrowse.com/listingspage.php?data=21870) · [Rural Circle](https://www.openstreetmap.org/way/618736886) · [Traffic](https://datagemba.com/p/v/in/police/kurnool/NDI3NjMw) · [Disha Women](https://datagemba.com/p/v/in/police/kurnool/NDI3NjA3) [District police directory](https://kurnool.ap.gov.in/public-utility-category/police-stations/) · [II Town coordinate reference](https://datagemba.com/p/v/in/police/kurnool/NDI3NjI3)
- The map snapshots have incomplete sidewalk, divider and bus-stop coverage. A local survey can fill these gaps. Building façades and verge furniture use low-poly approximations.

## Look
- Dusk lighting, fog and sky from the reference demo.
- On-screen credit: "© OpenStreetMap contributors, Overture Maps Foundation, Google Open Buildings, Dynamic World, Copernicus DEM" (bottom corner, always visible).

## Exterior photo references

The photographs guided the shape and colours of original low-poly geometry. The game uses the map's footprints and access roads for placement. Dimensions and facade details are visual estimates.

- **Konda Reddy Fort.** Sandstone terraces, arrow slits and the pale watchtower. [Incredible India](https://www.incredibleindia.gov.in/en/andhra-pradesh/kurnool)
- **Kurnool City Railway Station.** Long cream frontage with dark blue window bands and light pillars. R Dhanu photographed the station. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Railway_station_in_kurnool_city.jpg)
- **APSRTC Kurnool Bus Station.** Two-level concrete frontage, dark vent grilles, vertical fins and red signage. Dheeraj Budigi photographed the terminal. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:APSRTC_Bus_stop_Kurnool.jpg)
- **Government General Hospital.** Pale outpatient block, terracotta-framed windows and navy entrance canopy. [Deccan Chronicle exterior photo](https://www.deccanchronicle.com/southern-states/andhra-pradesh/kurnool-ggh-installs-new-power-switch-to-end-30-year-electrical-issues-1817927)
- **Kurnool Medical College.** Blue entrance portal and pale green flanking walls. The model uses the mapped service approach near the geotag and leaves the drive open. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Kurnool_Medical_College.jpg)
- **District Archaeological Museum.** Pale yellow portico, two dark stone pillars and blue lettering. [Museum of India exterior photo](https://shop.museumsofindia.org/node/744)

## Transport milestone

- **APSRTC New Bus Stand.** The overhead view puts the main passenger hall north of the central courtyard, with boarding wings inside the mapped bus loop. Dheeraj Budigi's frontage photo guided the concrete fins, ventilation grilles and red sign. The APSRTC photo guided the open waiting hall and benches. The 2026 walkthrough shows numbered bays and the boarding apron. Bay numbering and spacing in the game are approximate. [Overhead view](https://www.google.com/maps/@15.82464,78.0278,19z/data=!3m1!1e3) · [Frontage photo](https://commons.wikimedia.org/wiki/File:APSRTC_Bus_stop_Kurnool.jpg) · [APSRTC infrastructure](https://www.apsrtc.ap.gov.in/infrastructure.php) · [Terminal walkthrough](https://www.youtube.com/watch?v=RRpnG9bPb0U) · [OSM access loop](https://www.openstreetmap.org/way/481804273)
- **Kurnool City Railway Station.** The long glass canopy and separate roof signs follow the October 2025 entrance photograph. The forecourt, Platform 1, island Platforms 2/3 and blue shelter sections follow the mapped and photographed layout. A 2026 aerial photograph guided the covered footbridge approaches and the stair from the crossing to Platforms 2/3. Stair lengths and heights are gameplay estimates. The railways also reports work on the main entry, booking office and parking. [Entrance photo](https://indiarailinfo.com/search/rdm-ramagundam-to-krnt-kurnool-city/26/0/841) · [2026 aerial photograph](https://x.com/SVishnuReddy/status/2017586476972970163) · [Overhead view](https://www.google.com/maps/@15.83258,78.03236,19z/data=!3m1!1e3) · [Railway works update](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2289009&lang=2&reg=48) · [OSM footbridge](https://www.openstreetmap.org/way/97689841)
- **Bellary Chowrasta to the New Bus Stand, Railway Station Road to Raj Vihar, and Raj Vihar through GGH to C-Camp.** Dividers follow paired one-way OSM geometry where the carriageways leave room for a median. Openings follow junction and crossing geometry. Lane markings are stylized from mapped lane counts where available. The mapped sidewalks and crossings remain in use. The reviewed ways use these features in place of randomly placed work zones and fixed roadblocks. Street-level dimensions, fixtures and temporary barriers still need local confirmation. [Bellary approach](https://www.google.com/maps/@15.82493,78.0259,18z/data=!3m1!1e3) · [Station Road and Raj Vihar](https://www.google.com/maps/@15.83053,78.0355,17z/data=!3m1!1e3) · [GGH approach](https://www.google.com/maps/@15.81855,78.04062,17z/data=!3m1!1e3)

Photos, video and overhead imagery are visual references. The game renders original low-poly geometry and keeps its map-data credits visible.

The map build reserves the bus apron and the station forecourt and trackside space for transport use. The clearance polygons follow the reviewed site layouts and keep nearby street blocks outside those areas. The road audit checks imported footprints and compound walls against the rendered bends as well as the mapped widths.

## Civic and campus landmarks

- **Government General Hospital.** The blue bilingual gate spans the mapped hospital approach. The outpatient building retains its earlier photo-based façade. The emergency entrance and individual ward façades still need a closer reference match. [2025 gate photo](https://www.deccanchronicle.com/southern-states/andhra-pradesh/painless-labour-clinic-inaugurated-at-ggh-1907448) · [OSM approach](https://www.openstreetmap.org/way/620925958)
- **Kurnool Medical College.** The library and auditorium uses its mapped outline and the photographed cream façade and patterned ventilation panels. The administrative block has a usable façade photograph and still needs a confirmed footprint match. [Library footprint](https://www.openstreetmap.org/way/620925939) · [Library exterior](https://career.webindia123.com/career/institutes/details_colleges_Institutes.asp?inst_no=2377) · [Administrative-block photo by Veera.sj](https://commons.wikimedia.org/wiki/File:33_-_Administrative_Block_of_Kurnool_Medical_College.JPG)
- **APSRTC Raj Vihar Bus Station.** The overhead view shows a narrow roadside shelter and a large open apron. The build removes imported footprints from that apron. The canopy height, seating and sign are visual estimates. [Overhead view](https://www.google.com/maps/@15.8282624,78.0388957,20z/data=!3m1!1e3) · [OSM station](https://www.openstreetmap.org/node/10840265044)
- **II Town Police Station.** The pink-cream exterior, flat ledges and blue board follow the Police Quarters street photograph. The other Town stations need location and exterior matches. [Street photograph](https://www.justdial.com/Kurnool/Two-Town-Police-Station-Control-Room/9999P8518-8518-180206043530-M5D6_BZDET/photos) · [District directory](https://kurnool.ap.gov.in/public-utility-category/police-stations/)
- **District Collectorate.** The low wings and both roof openings follow the mapped courtyard plan and overhead view. The exterior trim and entrance placement are approximate. [Official building page](https://kurnool.ap.gov.in/collectorate/) · [Overhead view](https://www.google.com/maps/@15.81777,78.042113,19z/data=!3m1!1e3) · [OSM building relation](https://www.openstreetmap.org/relation/10269519)
- **Municipal Corporation.** Blue-gray cladding, pale horizontal trim and a flat projecting awning follow the N.R. Peta office photo. [Exterior photo](https://www.justdial.com/photos/kurnool-municipal-corporation-kurnool-20fkzirvbw-pc-154262787-sco-99asxsqd) · [Mapped outline](https://www.openstreetmap.org/way/659498636)
- **Abdul Wahab Gumbaj.** The mapped monument outline replaces a shifted imported shell. The domes, parapet and arches use simplified geometry based on the photographed tomb. [Exterior photos](https://www.tripadvisor.co.uk/Attraction_Review-g1155904-d26860886-Reviews-Tomb_of_Abdul_Wahab-Kurnool_Kurnool_District_Andhra_Pradesh.html) · [District heritage listing](https://kurnool.ap.gov.in/places-of-interest/) · [Mapped outline](https://www.openstreetmap.org/way/742784121)
- **Kurnool District Court.** Three lower arches and the upper balustrade follow the photographed courthouse at Kothapeta. The court is available in the Places guide. [Court photographs](https://kurnool.dcourts.gov.in/) · [Photographed map location](https://www.mappls.com/cb84sc)
- **Outdoor and indoor stadiums.** The city stadium has the curved northern seating seen overhead. Its entrance still needs a street-level match. The Sardar Vallabhbhai Patel Indoor Stadium on the IIITDM campus uses the blue fascia and gold lettering from the institute's exterior photo. [City stadium overhead view](https://www.google.com/maps/@15.83675,78.04072,19z/data=!3m1!1e3) · [IIITDM exterior photo](https://iiitk.ac.in/images/pages/1718685679.pdf#page=11)
- **District Science Museum.** The dedicated mapped footprint is present. A street-level image that matches this building is still needed. [OSM building](https://www.openstreetmap.org/way/627425796)
