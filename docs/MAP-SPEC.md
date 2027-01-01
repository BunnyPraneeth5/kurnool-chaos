# Map spec: Kurnool

## Area
- Centre around the old city, between the Tungabhadra on the north and the railway station on the south.
- Bounding box: south 15.748, west 77.975, north 15.870, east 78.065. About 9.6 x 13.5 km. Extended south on 2026-11-26 (Bunny) to include Jagannath Gattu hill and IIITDM Kurnool (summit about 15.764, 78.033, 434 m above sea level, 153 m above Raj Vihar). Stretched north at task 1.3 so the NH44 Tungabhadra bridge is inside, then (Bunny, after task 2.3) south to include G. Pulla Reddy College (15.775, 78.057) and west to include Peddapadu village (15.807, 77.981).
- Play area is bigger than the first 4 x 4 km target, to fit the river bridge. Chunk culling and the quality setting have to keep phones at 30+ fps.
- Real scale, 1 unit = 1 metre. Do not shrink the city itself.
- The map ends where the city data ends (Bunny, 2026-12-28): `bounds` and `playArea` are the same box.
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
| ggh | Kurnool Government Hospital | కర్నూలు ప్రభుత్వ ఆసుపత్రి | Large white hospital blocks |
| kmc | Kurnool Medical College | కర్నూలు వైద్య కళాశాల | Campus blocks next to GGH, entrance arch |
| rajvihar | Rajvihar Centre | రాజ్ విహార్ సెంటర్ | Busy junction, signboard, default spawn point |
| akestate | Abdullah Khan Estate | అబ్దుల్లా ఖాన్ ఎస్టేట్ | Keep the real narrow streets, dense low buildings, entrance sign |


## Parody names

Edit the English and Telugu columns here, then run `npm run map:build`. The first column identifies the source label or the sign slot. Real place names in this column are for editing and reference.

Government and official places (government hospitals and health centres, police stations, offices, courts, museums, public parks, the medical college) are called "Kurnool" plus what they are, so some rows have the same name in both columns (Bunny, 2026-12-31). Private shops, hospitals, colleges and other businesses get invented names, never the real one.

Roads, areas, rivers and public geographic landmarks keep their names. The bus stand keeps its place name without the operator. Places of worship use generic labels. OSM features used only for geometry or building styles do not export business names.

| Real place or sign slot | Parody English | Parody Telugu |
|---|---|---|
| Government General Hospital | Kurnool Government Hospital | కర్నూలు ప్రభుత్వ ఆసుపత్రి |
| Kurnool Medical College | Kurnool Medical College | కర్నూలు వైద్య కళాశాల |
| ABC Hospital | Chiguru Veedhi Hospital | చిగురు వీధి ఆసుపత్రి |
| Aayushman The Family Hospital | Malle Veedhi Hospital | మల్లె వీధి ఆసుపత్రి |
| Adithya Test Tube Baby Centre | Merupu Veedhi Maternity and Fertility Centre | మెరుపు వీధి ప్రసూతి మరియు సంతాన కేంద్రం |
| Agraseni Hospital | Mungili Veedhi Hospital | ముంగిలి వీధి ఆసుపత్రి |
| Ameelios hospital | Chukkala Veedhi Hospital | చుక్కల వీధి ఆసుపత్రి |
| Amma Hospital - Kurnool | Tolakari Veedhi Hospital | తొలకరి వీధి ఆసుపత్రి |
| Anil ENT Hospital | Harivillu Veedhi ENT Hospital | హరివిల్లు వీధి చెవి ముక్కు గొంతు ఆసుపత్రి |
| Apple Orthopaedic Hospital | Vennela Veedhi Orthopaedic Hospital | వెన్నెల వీధి ఎముకల ఆసుపత్రి |
| Ashwini Hospital | Poddu Veedhi Hospital | పొద్దు వీధి ఆసుపత్రి |
| Bhageerathi Maternity Hospital | Velugu Veedhi Maternity and Fertility Centre | వెలుగు వీధి ప్రసూతి మరియు సంతాన కేంద్రం |
| C N Hospitals | Chaitra Veedhi Hospital | చైత్ర వీధి ఆసుపత్రి |
| D.T.R Hospital | Koyila Veedhi Hospital | కోయిల వీధి ఆసుపత్రి |
| Deepak Tej Hospital | Chiguru Vanam Hospital | చిగురు వనం ఆసుపత్రి |
| Dhanwantari Ayurveda Nilayam | Malle Vanam Ayurveda Hospital | మల్లె వనం ఆయుర్వేద ఆసుపత్రి |
| Dr. Brahma Reddy Hospital | Merupu Vanam Hospital | మెరుపు వనం ఆసుపత్రి |
| Ghadiyaram Hospital | Mungili Vanam Hospital | ముంగిలి వనం ఆసుపత్రి |
| Gorbi Hospital | Chukkala Vanam Hospital | చుక్కల వనం ఆసుపత్రి |
| Goribee Ayurvedic Hospital | Tolakari Vanam Ayurveda Hospital | తొలకరి వనం ఆయుర్వేద ఆసుపత్రి |
| Gosha Hospital | Harivillu Vanam Hospital | హరివిల్లు వనం ఆసుపత్రి |
| Gowri Gopal Hospital Pvt Ltd | Vennela Vanam Hospital | వెన్నెల వనం ఆసుపత్రి |
| Gvr Hospitals | Poddu Vanam Hospital | పొద్దు వనం ఆసుపత్రి |
| Health Care Noble Multi-Speciality Hospital | Velugu Vanam Multispecialty Hospital | వెలుగు వనం బహుళ ప్రత్యేకతల ఆసుపత్రి |
| Hima Bindu Hospital | Chaitra Vanam Hospital | చైత్ర వనం ఆసుపత్రి |
| K M Hospital | Koyila Vanam Hospital | కోయిల వనం ఆసుపత్రి |
| KIMS Hospital | Chiguru Chavadi Hospital | చిగురు చావడి ఆసుపత్రి |
| KM Hospitals | Malle Chavadi Hospital | మల్లె చావడి ఆసుపత్రి |
| Karthik Hospital | Merupu Chavadi Hospital | మెరుపు చావడి ఆసుపత్రి |
| Karthik Hospital (OSM node 7813312627) | Tolakari Cheruvu Hospital | తొలకరి చెరువు ఆసుపత్రి |
| Kasthuriranga Children's Hospital | Mungili Chavadi Children's Hospital | ముంగిలి చావడి పిల్లల ఆసుపత్రి |
| Kiran Maternity, Infertility & Orthopaedic Hospital | Chukkala Chavadi Maternity and Fertility Centre | చుక్కల చావడి ప్రసూతి మరియు సంతాన కేంద్రం |
| Kurnool Heart And Multi Speciality Hospital | Tolakari Chavadi Heart Hospital | తొలకరి చావడి గుండె వైద్యశాల |
| Lakshmi Srinivasa Hospital | Harivillu Chavadi Hospital | హరివిల్లు చావడి ఆసుపత్రి |
| M.H Hospital | Vennela Chavadi Hospital | వెన్నెల చావడి ఆసుపత్రి |
| MSR Multispeciality Hospital | Poddu Chavadi Multispecialty Hospital | పొద్దు చావడి బహుళ ప్రత్యేకతల ఆసుపత్రి |
| Manasa Eye Hospital | Velugu Chavadi Eye Hospital | వెలుగు చావడి నేత్ర ఆసుపత్రి |
| Maya's Maternity & Infertility Centre | Chaitra Chavadi Maternity and Fertility Centre | చైత్ర చావడి ప్రసూతి మరియు సంతాన కేంద్రం |
| Modern Eye Hospital And Research Centre | Koyila Chavadi Eye Hospital | కోయిల చావడి నేత్ర ఆసుపత్రి |
| Mukhyamantri Aarogya Kendram | Kurnool Urban Health Centre 1 | కర్నూలు పట్టణ ఆరోగ్య కేంద్రం 1 |
| Mukyamanthri Aarogya Kendram | Kurnool Urban Health Centre 2 | కర్నూలు పట్టణ ఆరోగ్య కేంద్రం 2 |
| My Cure | Merupu Medha Hospital | మెరుపు మేధ ఆసుపత్రి |
| Namratha Hospital | Mungili Medha Hospital | ముంగిలి మేధ ఆసుపత్రి |
| OMNI Hospitals | Chukkala Medha Hospital | చుక్కల మేధ ఆసుపత్రి |
| Omega Cancer Hospital | Tolakari Medha Cancer Hospital | తొలకరి మేధ క్యాన్సర్ ఆసుపత్రి |
| Padma Chandra Super Speciality Hospital | Harivillu Medha Multispecialty Hospital | హరివిల్లు మేధ బహుళ ప్రత్యేకతల ఆసుపత్రి |
| Police Welfare Hospital | Kurnool Police Hospital | కర్నూలు పోలీస్ ఆసుపత్రి |
| Prabha Neuro Super Speciality Centre | Poddu Medha Neuro Hospital | పొద్దు మేధ నరాల వైద్యశాల |
| Primary Health Centre,Kallur Mandal | Kurnool Kallur Health Centre | కర్నూలు కల్లూరు ఆరోగ్య కేంద్రం |
| Rajeswari Hospital | Chaitra Medha Hospital | చైత్ర మేధ ఆసుపత్రి |
| Ramurthy Hospital | Koyila Medha Hospital | కోయిల మేధ ఆసుపత్రి |
| Rithika Hospital | Chiguru Thodu Hospital | చిగురు తోడు ఆసుపత్రి |
| SGR Hospitals | Malle Thodu Hospital | మల్లె తోడు ఆసుపత్రి |
| Sai Megha Hospital | Merupu Thodu Hospital | మెరుపు తోడు ఆసుపత్రి |
| Sai Srinivasa Hospital | Mungili Thodu Hospital | ముంగిలి తోడు ఆసుపత్రి |
| Sanjeevani Institute of Medical Sciences | Chukkala Thodu Multispecialty Hospital | చుక్కల తోడు బహుళ ప్రత్యేకతల ఆసుపత్రి |
| Sayed Qurashi Multispeciality Hospital | Tolakari Thodu Multispecialty Hospital | తొలకరి తోడు బహుళ ప్రత్యేకతల ఆసుపత్రి |
| Seetharama Ayurvedic Hospital | Harivillu Thodu Ayurveda Hospital | హరివిల్లు తోడు ఆయుర్వేద ఆసుపత్రి |
| Shantiniketan Hospital | Vennela Thodu Hospital | వెన్నెల తోడు ఆసుపత్రి |
| Siri Noble Hospital | Poddu Thodu Hospital | పొద్దు తోడు ఆసుపత్రి |
| Sree Aswini Hospital | Velugu Thodu Hospital | వెలుగు తోడు ఆసుపత్రి |
| Sree Sai Netralaya | Chaitra Thodu Eye Hospital | చైత్ర తోడు నేత్ర ఆసుపత్రి |
| Sri Chakra Hospital | Koyila Thodu Hospital | కోయిల తోడు ఆసుపత్రి |
| Sri Chakra Hospital (OSM node 7813312572) | Chukkala Cheruvu Hospital | చుక్కల చెరువు ఆసుపత్రి |
| Sri New Balaji Super Speciality Hospital | Chiguru Needu Multispecialty Hospital | చిగురు నీడు బహుళ ప్రత్యేకతల ఆసుపత్రి |
| Sri Sai Satya Hospital | Malle Needu Hospital | మల్లె నీడు ఆసుపత్రి |
| Sri Vamsi Krishna Hospital | Merupu Needu Hospital | మెరుపు నీడు ఆసుపత్రి |
| Sri Venkateswara Super Speciality Hospital | Mungili Needu Multispecialty Hospital | ముంగిలి నీడు బహుళ ప్రత్యేకతల ఆసుపత్రి |
| Sri Vijaya Heart & Multi Speciality Centre | Chukkala Needu Heart Hospital | చుక్కల నీడు గుండె వైద్యశాల |
| Star Hospital | Tolakari Needu Hospital | తొలకరి నీడు ఆసుపత్రి |
| Sukheebhava Hospital | Harivillu Needu Hospital | హరివిల్లు నీడు ఆసుపత్రి |
| Sunrise Ortho and Multi Speciality Hospitals | Vennela Needu Orthopaedic Hospital | వెన్నెల నీడు ఎముకల ఆసుపత్రి |
| Suraksitha Hospital | Poddu Needu Hospital | పొద్దు నీడు ఆసుపత్రి |
| Surya Hospital - Kurnool | Velugu Needu Hospital | వెలుగు నీడు ఆసుపత్రి |
| Suseela Netralaya and Maternity Hospital | Chaitra Needu Eye Hospital | చైత్ర నీడు నేత్ర ఆసుపత్రి |
| Sushrutha Ayurvedic Hospital | Koyila Needu Ayurveda Hospital | కోయిల నీడు ఆయుర్వేద ఆసుపత్రి |
| Umadevi Hospital | Chiguru Dari Hospital | చిగురు దారి ఆసుపత్రి |
| V.R Multi Speciality Hospital | Malle Dari Multispecialty Hospital | మల్లె దారి బహుళ ప్రత్యేకతల ఆసుపత్రి |
| Vara Prasad Hospital | Merupu Dari Hospital | మెరుపు దారి ఆసుపత్రి |
| Vardhan Ayurveda Hospital | Mungili Dari Ayurveda Hospital | ముంగిలి దారి ఆయుర్వేద ఆసుపత్రి |
| Vasavi Apex Hospital | Chukkala Dari Hospital | చుక్కల దారి ఆసుపత్రి |
| Vijay Care Hospital | Tolakari Dari Hospital | తొలకరి దారి ఆసుపత్రి |
| Vijaya Hospital | Harivillu Dari Hospital | హరివిల్లు దారి ఆసుపత్రి |
| Viswa Bharathi Super Speciality Hospital | Vennela Dari Multispecialty Hospital | వెన్నెల దారి బహుళ ప్రత్యేకతల ఆసుపత్రి |
| hospital | Poddu Dari Hospital | పొద్దు దారి ఆసుపత్రి |
| I Town Police Station | Kurnool One Town Police Station | కర్నూలు వన్ టౌన్ పోలీస్ స్టేషన్ |
| II Town Police Station | Kurnool Two Town Police Station | కర్నూలు టూ టౌన్ పోలీస్ స్టేషన్ |
| III Town Police Station | Kurnool Three Town Police Station | కర్నూలు త్రీ టౌన్ పోలీస్ స్టేషన్ |
| IV Town Police Station | Kurnool Four Town Police Station | కర్నూలు ఫోర్ టౌన్ పోలీస్ స్టేషన్ |
| Kurnool Taluk Police Station | Kurnool Taluk Police Station | కర్నూలు తాలూకా పోలీస్ స్టేషన్ |
| Kurnool Rural Police Station | Kurnool Rural Police Station | కర్నూలు రూరల్ పోలీస్ స్టేషన్ |
| Kurnool Traffic Police Station | Kurnool Traffic Police Station | కర్నూలు ట్రాఫిక్ పోలీస్ స్టేషన్ |
| Disha Women Police Station | Kurnool Women Police Station | కర్నూలు మహిళా పోలీస్ స్టేషన్ |
| Anand Theatre | Velugu Thera Cinema | వెలుగు తెర సినిమా |
| Miper | Merupu Pharmacy College | మెరుపు ఫార్మసీ కళాశాల |
| Birla Gate | Raathi Gate | రాతి గేటు |
| GPREC | Chiguru Vanam Engineering College | చిగురు వనం ఇంజినీరింగ్ కళాశాల |
| District Collectorate Office | Kurnool District Collectorate | కర్నూలు జిల్లా కలెక్టరేట్ |
| CSI Compound's Children's Park | Chukkala Children’s Park | చుక్కల పిల్లల పార్కు |
| Indian Post Office | Kurnool Post Office | కర్నూలు తపాలా కార్యాలయం |
| TGV Park | Tolakari Park | తొలకరి పార్కు |
| Sardar Vallabhbhai Patel Indoor Stadium | Kurnool Indoor Stadium | కర్నూలు ఇండోర్ స్టేడియం |
| Archaeological Museum Kurnool | Kurnool Archaeological Museum | కర్నూలు పురావస్తు మ్యూజియం |
| Medical College Central Library | Kurnool Medical College Library | కర్నూలు వైద్య కళాశాల గ్రంథాలయం |
| District Science Museum | Kurnool Science Museum | కర్నూలు సైన్స్ మ్యూజియం |
| Kurnool Municipal Corporation | Kurnool Municipal Corporation | కర్నూలు నగరపాలక సంస్థ |
| KMC Park | Kurnool Municipal Park | కర్నూలు మున్సిపల్ పార్కు |
| Rajiv Gandhi Park | Kurnool City Park | కర్నూలు సిటీ పార్కు |
| APSRTC Raj Vihar Bus Station | Kurnool Raj Vihar Bus Station | కర్నూలు రాజ్ విహార్ బస్ స్టేషన్ |
| Kurnool District Court | Kurnool District Court | కర్నూలు జిల్లా న్యాయస్థానం |
| A.P.S.R.T.C. BUS STATION, KURNOOL | Kurnool Bus Stand | కర్నూలు బస్ స్టాండ్ |
| Raj Vihar – GGH – C-Camp | Raj Vihar – Hospital – C-Camp | రాజ్ విహార్ – ఆసుపత్రి – సి క్యాంప్ |
| Market Shop 01 | Mungili Malle Kirana | ముంగిలి మల్లె కిరాణా |
| Market Shop 02 | Tolakari Cloth Stores | తొలకరి వస్త్ర దుకాణం |
| Market Shop 03 | Chiguru Ruchi Tiffins | చిగురు రుచి టిఫిన్లు |
| Market Shop 04 | Chukkala Veedhi Bangles | చుక్కల వీధి గాజులు |
| Market Shop 05 | Malle Deepam Electricals | మల్లె దీపం ఎలక్ట్రికల్స్ |
| Market Shop 06 | Koyila Peta Sweets | కోయిల పేట స్వీట్లు |
| Market Shop 07 | Merupu Chettu Stationery | మెరుపు చెట్టు స్టేషనరీ |
| Market Shop 08 | Tolakari Steps Footwear | తొలకరి అడుగులు పాదరక్షలు |
| Market Shop 09 | Vennela Veedhi Grains | వెన్నెల వీధి ధాన్యాలు |
| Market Shop 10 | Poddu Vanam Silks | పొద్దు వనం పట్టు వస్త్రాలు |
| Market Shop 11 | Chiguru Chettu Pickles | చిగురు చెట్టు పచ్చళ్లు |
| Market Shop 12 | Merupu Mungili Vessels | మెరుపు ముంగిలి పాత్రలు |
| Raj Vihar Shop 1 | Chukkala Veedhi Electronics | చుక్కల వీధి ఎలక్ట్రానిక్స్ |
| Raj Vihar Shop 2 | Rayala Arcade | రాయల ఆర్కేడ్ |
| Raj Vihar Shop 3 | Malle Peta Bakery | మల్లె పేట బేకరీ |
| Raj Vihar Shop 4 | Tolakari Mobile House | తొలకరి మొబైల్ దుకాణం |
| Hotel Rajavihar | Malle Chavadi Hotel | మల్లె చావడి హోటల్ |
| Hoarding SILKS & SAREES | Malle Mungili Sarees | మల్లె ముంగిలి చీరలు |
| Hoarding GOLD JEWELLERY | Velugu Vennela Gold | వెలుగు వెన్నెల బంగారం |
| Hoarding MOBILES | Chukkala Thodu Mobiles | చుక్కల తోడు మొబైల్స్ |
| Hoarding CEMENT | Raathi Vanam Cement | రాతి వనం సిమెంట్ |
| Hoarding ADMISSIONS OPEN | Merupu Vanam School | మెరుపు వనం పాఠశాల |
| Hoarding BIRYANI HOUSE | Jonna Mungili Meals | జొన్న ముంగిలి భోజనం |
| Hoarding TILES & GRANITE | Mungili Cheruvu Tiles | ముంగిలి చెరువు టైల్స్ |
| Hoarding MOTORS | Naalugu Daarulu Motors | నాలుగు దారులు మోటార్స్ |
| Hoarding HOSPITAL 24x7 | Kurnool Government Hospital | కర్నూలు ప్రభుత్వ ఆసుపత్రి |
| Hoarding FURNITURE | Chiguru Mungili Furniture | చిగురు ముంగిలి ఫర్నిచర్ |
| Hoarding TEXTILES | Koyila Veedhi Textiles | కోయిల వీధి వస్త్రాలు |
| Hoarding SWEETS | Tolakari Peta Sweets | తొలకరి పేట స్వీట్లు |
| Hoarding COACHING CENTRE | Merupu Dari Coaching | మెరుపు దారి శిక్షణ కేంద్రం |
| Hoarding PAINTS | Varikoka Rice Shop | వరికోక బియ్యం దుకాణం |
| masid | Masjid | మసీదు |
| SUNKULAMMA DEVALAYAM | Gudi (Temple) | గుడి |
| Hanuman Temple | Gudi (Temple) | గుడి |
| Sri lakshmi narashimha swami temple | Gudi (Temple) | గుడి |
| Venkateswara Swamy Temple | Gudi (Temple) | గుడి |
| Sri Anjaneeya Swami Temple | Gudi (Temple) | గుడి |
| Shivalayam & Saibaba Alayam | Gudi (Temple) | గుడి |
| Durvesh Khadri Masjid | Masjid | మసీదు |
| anjaneya swami temple | Gudi (Temple) | గుడి |
| Sri Kanyaka Parameshwari Temple | Gudi (Temple) | గుడి |
| Sri Rama Temple | Gudi (Temple) | గుడి |
| Ashvardha Sai Mandiram | Gudi (Temple) | గుడి |
| Cowdemeshwari Matha Temple | Gudi (Temple) | గుడి |
| HANUMAN TEMPLE | Gudi (Temple) | గుడి |
| Unnamed mosque | Masjid | మసీదు |
| TEMPLE | Gudi (Temple) | గుడి |
| Roopala Sangameswara Swamy Temple | Gudi (Temple) | గుడి |
| Darga | Masjid | మసీదు |
| Sri Vigneshwara Devalayam | Gudi (Temple) | గుడి |
| Unnamed church | Church | చర్చి |
| Sri Satya Narayana Swamy Devasthanam | Gudi (Temple) | గుడి |
| Birla Mandir | Gudi (Temple) | గుడి |
| Sri Abhaya Rama Swamy Temple | Gudi (Temple) | గుడి |
| Unnamed temple | Gudi (Temple) | గుడి |
| Sri Sri Sri Varasiddhi Vinayaka Swamy Temple | Gudi (Temple) | గుడి |
| Masjeed E Khaleel-Hussain | Masjid | మసీదు |
| Sri Sri Varasidhi Vinayaka Temple | Gudi (Temple) | గుడి |
| Our Lady Of Lourdes's Cathedral Church | Church | చర్చి |
| Syed Shah Kareemullah Shah Qadri Dargah | Masjid | మసీదు |
| Faith Home Church | Church | చర్చి |
| Sai Baba Temple | Gudi (Temple) | గుడి |
| Risaldar Masjid | Masjid | మసీదు |
| Venkateshwra Temple | Gudi (Temple) | గుడి |
| Shaneshwara Temple | Gudi (Temple) | గుడి |
| Venkateswara Swami Temple | Gudi (Temple) | గుడి |
| Masjid-E-Mamoor | Masjid | మసీదు |
| krishna temple | Gudi (Temple) | గుడి |
| Sri Raghvendra swamy Temple | Gudi (Temple) | గుడి |
| church | Church | చర్చి |
| యేసు క్రీస్తు ప్రత్యక్షత మందిరం (YESU KRISTU PRATYAKSHATHA MANDIRAM) | Church | చర్చి |
| Sri Sri Sri Shiva Kesava Swami Temple శ్రీ శ్రీ శ్రీ శివ కేశవ స్వామి ఆలయం | Gudi (Temple) | గుడి |
| MASJID-E-MUSHTARI మస్జిద్-E-ముష్తరి SAHEBA | Masjid | మసీదు |
| Lord Krishna Temple. లోర్డ్ క్రిష్ణ Temple. | Gudi (Temple) | గుడి |
| Sri Hanuman Devalayam 🚩 హనుమాన్ Temple. | Gudi (Temple) | గుడి |
| Sunkulamma Temple సుంకులమ్మ ఆలయం | Gudi (Temple) | గుడి |
| Sri Varasiddhi Vinayaka Swamy Devalayam | Gudi (Temple) | గుడి |
| Adoration Chapel | Church | చర్చి |

## Airport (parked)
Parked by Bunny on 2026-12-28 and taken out of the map, with the empty strip east of the city it stood in. The real one is at Orvakal, about 20 km out. If it comes back, the checked spot is the empty south-west: a clear, nearly flat 1000 x 360 m plot around x -1800, z 3849.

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
- Raised dividers stand between opposite one-way highways, main roads and connecting roads, in the middle of two-way main roads 12 m and wider, and for 24 m on two-way connecting roads where they meet a bigger road (Bunny, 2026-12-29). Roundabout islands require a mapped roundabout.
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

## Seema Villas (invented, N.2, N.3)
- Six villas in a walled garden on the empty point where the Handri meets the Tungabhadra, just outside the old city. Gate at x 4146, z -1385, off the existing road; 194 m deep to the river railing, 172 m wide.
- Houses 1 to 6: Raja Bhavanam (palace), Addala Meda (glass), Penkutillu (tiled mansion), Kota Illu (fort), Gaganam (round), Thota Meda (garden terraces). North end: badminton court, club, play area. South end: lotus pond, water tower, power yard.
- Outsides only. Solo players start here; in a room the area can be voted for, one door per player.

## Real places round the fort (A.7e)
- Positions follow OpenStreetMap areas; names are "Kurnool" plus what the place is; gates and contents are invented: Police Grounds, Police Quarters, Kids World (Kurnool Children’s Park), Exhibition Grounds, Coles College (Kurnool Degree College), Government Jr. College (Kurnool Junior College), Municipal High School (Kurnool High School).
- Police training centre: gate at x 2937, z -3099, west and south of the District Court. The border is a guess from the satellite picture.
- Parking lots: Exhibition Grounds (x 2596, z -2451) and x 2802, z -3314, both confirmed by Bunny on 2026-12-31.

## Look
- Dusk lighting, fog and sky from the reference demo.
- On-screen credit: "© OpenStreetMap contributors, Overture Maps Foundation, Google Open Buildings, Dynamic World, Copernicus DEM" on the start screen; also on the full map, in About and on saved photos. Not while playing (Bunny, 2027-01-02).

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

Since 2027-01-01 the Government Hospital, the medical college library, the Collectorate, the Municipal Corporation, the District Court and the museums have their own designed buildings on their own plots (`src/civic/`). The notes below on their old facades are kept for the references only. The hospital gate, the medical college gate and the other landmarks are still drawn as described.

- **Government General Hospital.** The blue bilingual gate spans the mapped hospital approach. The outpatient building retains its earlier photo-based façade. The emergency entrance and individual ward façades still need a closer reference match. [2025 gate photo](https://www.deccanchronicle.com/southern-states/andhra-pradesh/painless-labour-clinic-inaugurated-at-ggh-1907448) · [OSM approach](https://www.openstreetmap.org/way/620925958)
- **Kurnool Medical College.** The library and auditorium uses its mapped outline and the photographed cream façade and patterned ventilation panels. The administrative block has a usable façade photograph and still needs a confirmed footprint match. [Library footprint](https://www.openstreetmap.org/way/620925939) · [Library exterior](https://career.webindia123.com/career/institutes/details_colleges_Institutes.asp?inst_no=2377) · [Administrative-block photo by Veera.sj](https://commons.wikimedia.org/wiki/File:33_-_Administrative_Block_of_Kurnool_Medical_College.JPG)
- **APSRTC Raj Vihar Bus Station.** The overhead view shows a narrow roadside shelter and a large open apron. The build removes imported footprints from that apron. The canopy height, seating and sign are visual estimates. [Overhead view](https://www.google.com/maps/@15.8282624,78.0388957,20z/data=!3m1!1e3) · [OSM station](https://www.openstreetmap.org/node/10840265044)
- **Raj Vihar hotel model handoff, 15 December 2026.** Use the shell beginning at (1966.9, -2201.9), height 9.6 m, with the shopfront along edge 1 from (1970.5, -2192.9) to (1918.6, -2172.2). The in-game names and 11 shop bays are illustrative. Keep the pavement clear. If a replacement model includes the shop row, remove the matching face in buildingSamples and the hotel detailing in landmarkModels, and suppress the original shell mesh while preserving its collision footprint. The kerbs, planting, signal locations and road paint are separate map features.
- **Raj Vihar Centre, reviewed December 2026.** The curved link from OSM way 1436494149 is 6.6 m wide in the game. The tapered garden and tower follow the aerial references, with a diamond-patterned kerb and rail drawn from the street panorama. The island is scaled to leave the mapped lanes open. Two blocks facing the circle use glazed shop bays, pale ribbon windows and green-glass vertical bays on their existing shells. The electronics frontage follows the photographed Raj Talkies Road store. The shelter retains its mapped apron and uses the pale fascia and dark roof visible from the approach. Lane width and canopy dimensions are estimates. [Circle panorama](https://www.google.com/maps/@15.8283963,78.0383358,3a,90y,0h,90t/data=!3m6!1e1!3m4!1sn0LfArL9NMPDiBDq4sW_Bg!2e0!7i16384!8i8192) · [Street-facing store photograph](https://store.croma.com/croma-kurnool-electronics-retail-and-repair-shop-river-view-colony-kurnool-263567/Home) · [Mapped curve](https://www.openstreetmap.org/way/1436494149)
- **II Town Police Station.** The pink-cream exterior, flat ledges and blue board follow the Police Quarters street photograph. The other Town stations need location and exterior matches. [Street photograph](https://www.justdial.com/Kurnool/Two-Town-Police-Station-Control-Room/9999P8518-8518-180206043530-M5D6_BZDET/photos) · [District directory](https://kurnool.ap.gov.in/public-utility-category/police-stations/)
- **District Collectorate.** The low wings and both roof openings follow the mapped courtyard plan and overhead view. The exterior trim and entrance placement are approximate. [Official building page](https://kurnool.ap.gov.in/collectorate/) · [Overhead view](https://www.google.com/maps/@15.81777,78.042113,19z/data=!3m1!1e3) · [OSM building relation](https://www.openstreetmap.org/relation/10269519)
- **Municipal Corporation.** Blue-gray cladding, pale horizontal trim and a flat projecting awning follow the N.R. Peta office photo. [Exterior photo](https://www.justdial.com/photos/kurnool-municipal-corporation-kurnool-20fkzirvbw-pc-154262787-sco-99asxsqd) · [Mapped outline](https://www.openstreetmap.org/way/659498636)
- **Abdul Wahab Gumbaj.** The mapped monument outline replaces a shifted imported shell. The domes, parapet and arches use simplified geometry based on the photographed tomb. [Exterior photos](https://www.tripadvisor.co.uk/Attraction_Review-g1155904-d26860886-Reviews-Tomb_of_Abdul_Wahab-Kurnool_Kurnool_District_Andhra_Pradesh.html) · [District heritage listing](https://kurnool.ap.gov.in/places-of-interest/) · [Mapped outline](https://www.openstreetmap.org/way/742784121)
- **Kurnool District Court.** Three lower arches and the upper balustrade follow the photographed courthouse at Kothapeta. The court is available in the Places guide. [Court photographs](https://kurnool.dcourts.gov.in/) · [Photographed map location](https://www.mappls.com/cb84sc)
- **Outdoor and indoor stadiums.** The city stadium has the curved northern seating seen overhead. Its entrance still needs a street-level match. The Sardar Vallabhbhai Patel Indoor Stadium on the IIITDM campus uses the blue fascia and gold lettering from the institute's exterior photo. [City stadium overhead view](https://www.google.com/maps/@15.83675,78.04072,19z/data=!3m1!1e3) · [IIITDM exterior photo](https://iiitk.ac.in/images/pages/1718685679.pdf#page=11)
- **District Science Museum.** The dedicated mapped footprint is present. A street-level image that matches this building is still needed. [OSM building](https://www.openstreetmap.org/way/627425796)
