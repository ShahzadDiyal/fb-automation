/**
 * Built-in worldwide location directory.
 *
 * Why this exists: Facebook's Graph /search?type=place endpoint now
 * returns "(#200) Permissions error (subcode 2069030)" — it is no longer
 * supported, and Reconnecting an ID does not fix it. So location
 * suggestions come from this directory first (instant, no token needed),
 * then the user's saved locations, then OpenStreetMap map results.
 *
 * Place IDs below are ONLY ones actually found in a source. The
 * worldwide city IDs are mostly Wikidata property P1997 ("Facebook
 * Places ID"), checked 2026-12-06; London's ID is from
 * facebook.com/pages/London-United-Kingdom/106078429431815. The UK
 * city/London-area IDs added 2026-12-07 came from public web search
 * results exposing Facebook place records ("<place> has a place_id
 * of ..."), accepted only when the record name, category (City /
 * Neighborhood, or the Canary Wharf district record) and coordinates
 * matched the area itself — station, venue, park and business records
 * with the same name were rejected. NEVER invent/guess an ID here: a
 * wrong ID tags the wrong place. Entries with placeId "" are
 * name-only (no verified ID found yet); autocomplete still shows
 * them, selecting one fills the name and the UI notes that a Place
 * ID is still needed for the tag.
 *
 * Counts (2026-12-07 UK completion round): 326 entries, 293 tag-ready,
 * 33 name-only. UK: 240 entries, 232 tag-ready, 8 name-only (City of
 * London, Brixton, Elephant and Castle, Battersea, Shoreditch, Kilburn,
 * Finsbury Park, Leeds — no verified City/Neighborhood record found;
 * only station/park/venue records exist in public search). UK main
 * cities + London/Manchester/Birmingham/Liverpool/Glasgow/Edinburgh/
 * Bristol/Cardiff/Newcastle neighbor areas added 2026-12-07 from public
 * Meta place records (name + City/Neighborhood category + coordinates
 * matched; a few borough records are Subcity/Borough/Locality category).
 * USA: 23 entries, 22 tag-ready. Canada: 16 entries, 9 tag-ready.
 * Australia: 13 entries, 6 tag-ready. USA/Canada/Australia IDs are
 * Wikidata P1997 values seen in public search/entity data 2026-12-07.
 * Any worldwide location the user saves in Settings (name + Place ID)
 * also appears in suggestions, so this list never blocks him.
 */

export interface DirectoryLocation {
  name: string;
  /** Verified Facebook Place ID, or "" when name-only (see header). */
  placeId: string;
  /** Area / country label shown next to the name. */
  city: string;
}

const UK = "United Kingdom";
const LONDON = "London, United Kingdom";

export const LOCATION_DIRECTORY: DirectoryLocation[] = [
  // ---- London + his micro-areas ----
  { name: "London", placeId: "106078429431815", city: UK },
  { name: "City of London", placeId: "", city: LONDON },
  { name: "Camden Town", placeId: "534207345518395", city: LONDON },
  { name: "Angel Islington", placeId: "1666993824065645", city: LONDON },
  { name: "Hackney Central", placeId: "1206650950068669", city: LONDON },
  { name: "Brixton", placeId: "", city: LONDON },
  { name: "Peckham", placeId: "8726785604062306", city: LONDON },
  { name: "Stratford", placeId: "1704375539937942", city: LONDON },
  { name: "Canary Wharf", placeId: "1549522325616157", city: LONDON },
  { name: "Elephant and Castle", placeId: "", city: LONDON },
  { name: "Shepherd's Bush", placeId: "745907563645441", city: LONDON },
  { name: "Clapham", placeId: "777432077014791", city: LONDON },
  { name: "Battersea", placeId: "", city: LONDON },
  { name: "Tottenham", placeId: "592686372479930", city: LONDON },
  { name: "Wembley", placeId: "611726633853572", city: LONDON },
  { name: "Ilford", placeId: "2617640348373511", city: LONDON },
  { name: "East Ham", placeId: "480625587236861", city: LONDON },
  { name: "Barking", placeId: "567533765103555", city: LONDON },
  { name: "Romford", placeId: "427608795987886", city: LONDON },
  { name: "Greenwich", placeId: "397499179148896", city: LONDON },
  { name: "Lewisham", placeId: "477515780408233", city: LONDON },
  { name: "Shoreditch", placeId: "", city: LONDON },
  { name: "Whitechapel", placeId: "809658453741720", city: LONDON },
  { name: "Tooting", placeId: "1238797273386167", city: LONDON },
  { name: "Acton", placeId: "456803696309372", city: LONDON },
  { name: "Kilburn", placeId: "", city: LONDON },
  { name: "Finsbury Park", placeId: "", city: LONDON },
  { name: "Dalston", placeId: "778569700228427", city: LONDON },
  { name: "Walthamstow", placeId: "591725505839997", city: LONDON },
  // ---- Other UK cities ----
  { name: "Bradford", placeId: "1243379403180829", city: UK },
  { name: "Birmingham", placeId: "114469421897671", city: UK },
  { name: "Manchester", placeId: "114629675219759", city: UK },
  { name: "Leeds", placeId: "", city: UK },
  { name: "Leicester", placeId: "944452356730747", city: UK },
  { name: "Sheffield", placeId: "1666400623794565", city: UK },
  { name: "Liverpool", placeId: "105653082800923", city: UK },
  { name: "Glasgow", placeId: "106233566079281", city: UK },
  { name: "Edinburgh", placeId: "115753025103602", city: UK },
  { name: "Cardiff", placeId: "1056920384940044", city: UK },
  { name: "Bristol", placeId: "1913658622333396", city: UK },
  { name: "Nottingham", placeId: "6195744760491897", city: UK },
  { name: "Coventry", placeId: "1192010738197770", city: UK },
  { name: "Newcastle", placeId: "740898897443792", city: UK },
  { name: "Belfast", placeId: "106268676078955", city: UK },
  { name: "Oxford", placeId: "108023362564746", city: UK },
  { name: "Cambridge", placeId: "107847249250173", city: UK },
  { name: "Aberdeen", placeId: "109478605737093", city: UK },
  // ---- London neighbor areas / boroughs (verified 2026-12-07) ----
  { name: "Westminster", placeId: "2053609338180259", city: LONDON },
  { name: "Kensington", placeId: "446076157439884", city: LONDON },
  { name: "Chelsea", placeId: "1376822343081504", city: LONDON },
  { name: "Hammersmith", placeId: "1149150515636004", city: LONDON },
  { name: "Ealing", placeId: "857918698929163", city: LONDON },
  { name: "Hounslow", placeId: "1119878701937858", city: LONDON },
  { name: "Croydon", placeId: "1129050204458881", city: LONDON },
  { name: "Bromley", placeId: "525606536008316", city: LONDON },
  { name: "Wandsworth", placeId: "590011059428706", city: LONDON },
  { name: "Enfield Town", placeId: "572813758219897", city: LONDON },
  { name: "Barnet", placeId: "1396815197797735", city: LONDON },
  { name: "Harrow", placeId: "401359068766171", city: LONDON },
  { name: "Richmond upon Thames", placeId: "771661850630159", city: LONDON },
  { name: "Kingston upon Thames", placeId: "3291815931107379", city: LONDON },
  { name: "Sutton", placeId: "559505202502350", city: LONDON },
  { name: "Bexley", placeId: "3202010876794179", city: LONDON },
  { name: "Havering", placeId: "698685632007389", city: LONDON },
  { name: "Islington", placeId: "809143960244536", city: LONDON },
  { name: "Hackney", placeId: "763187681552908", city: LONDON },
  { name: "Waltham Forest", placeId: "229667843371956", city: LONDON },
  { name: "Southall", placeId: "7700581976630220", city: LONDON },
  { name: "Wood Green", placeId: "567646021965988", city: LONDON },
  { name: "Finchley", placeId: "1399200900491791", city: LONDON },
  { name: "Hendon", placeId: "376351327911204", city: LONDON },
  { name: "Edgware", placeId: "3467740380168786", city: LONDON },
  { name: "Catford", placeId: "452223056758252", city: LONDON },
  { name: "Streatham", placeId: "1384911712017866", city: LONDON },
  { name: "Wimbledon", placeId: "760132698588323", city: LONDON },
  { name: "Chiswick", placeId: "764739944771521", city: LONDON },
  { name: "Twickenham", placeId: "589561802789132", city: LONDON },
  { name: "Uxbridge", placeId: "770254194294562", city: LONDON },
  { name: "Hayes", placeId: "1467010657073688", city: LONDON },
  { name: "Harlesden", placeId: "728290204901233", city: LONDON },
  { name: "Willesden", placeId: "450407040274764", city: LONDON },
  { name: "Holloway", placeId: "1250908255676930", city: LONDON },
  { name: "Bethnal Green", placeId: "597620455078036", city: LONDON },
  { name: "Bow", placeId: "569544811517760", city: LONDON },
  { name: "Poplar", placeId: "637193597833913", city: LONDON },
  { name: "Deptford", placeId: "1221074268627489", city: LONDON },
  { name: "Camberwell", placeId: "786519865854686", city: LONDON },
  { name: "Sydenham", placeId: "820793662249642", city: LONDON },
  { name: "West Norwood", placeId: "596728075382900", city: LONDON },
  { name: "Mitcham", placeId: "590710149438976", city: LONDON },
  { name: "Thornton Heath", placeId: "1315230989051981", city: LONDON },
  { name: "Seven Sisters", placeId: "794789215209177", city: LONDON },
  { name: "Woodford", placeId: "2833869270241490", city: LONDON },
  { name: "Chingford", placeId: "1231360934137421", city: LONDON },
  { name: "Leyton", placeId: "728493831990058", city: LONDON },
  { name: "Leytonstone", placeId: "736297748053622", city: LONDON },
  { name: "Manor Park", placeId: "921231489295784", city: LONDON },
  { name: "Dagenham", placeId: "1162862007725218", city: LONDON },
  { name: "Hornchurch", placeId: "5257460647641438", city: LONDON },
  { name: "Upminster", placeId: "402295685220829", city: LONDON },
  { name: "Erith", placeId: "814683412887359", city: LONDON },
  { name: "Sidcup", placeId: "5099430520165526", city: LONDON },
  { name: "Orpington", placeId: "426838572819885", city: LONDON },
  { name: "Crystal Palace", placeId: "423275189828561", city: LONDON },
  { name: "Eltham", placeId: "1222337048620034", city: LONDON },
  { name: "Plumstead", placeId: "745196933377257", city: LONDON },
  // Abbey Wood ka purana ID tagging par invalid tha (#100 valid place
  // tag ID, 2026-12-10 live fail) — name-only rakha hai, guess nahi kiya.
  { name: "Abbey Wood", placeId: "", city: LONDON },
  { name: "Plaistow North", placeId: "1182782532577441", city: LONDON },
  { name: "Thamesmead East", placeId: "377812891164097", city: LONDON },
  // ---- More UK main cities (verified 2026-12-07) ----
  { name: "York", placeId: "2801027453363362", city: UK },
  { name: "Hull", placeId: "3597171567273395", city: UK },
  { name: "Stoke-on-Trent", placeId: "520984306813270", city: UK },
  { name: "Wolverhampton", placeId: "3446938172220837", city: UK },
  { name: "Plymouth", placeId: "121700357342479", city: UK },
  { name: "Southampton", placeId: "3293849747516596", city: UK },
  { name: "Portsmouth", placeId: "1228721924717179", city: UK },
  { name: "Reading", placeId: "890736875581055", city: UK },
  { name: "Derby", placeId: "1631416790643908", city: UK },
  { name: "Swansea", placeId: "589204002606191", city: UK },
  { name: "Dundee", placeId: "767066801651720", city: UK },
  { name: "Brighton", placeId: "576865007697819", city: UK },
  { name: "Milton Keynes", placeId: "779756193623149", city: UK },
  { name: "Northampton", placeId: "753888479275552", city: UK },
  { name: "Luton", placeId: "1830065030692580", city: UK },
  { name: "Peterborough", placeId: "973666583615048", city: UK },
  { name: "Norwich", placeId: "734139338275426", city: UK },
  { name: "Exeter", placeId: "926940558487143", city: UK },
  { name: "Bournemouth", placeId: "852111249217251", city: UK },
  { name: "Swindon", placeId: "946198656751803", city: UK },
  { name: "Sunderland", placeId: "1365404023867780", city: UK },
  { name: "Middlesbrough", placeId: "1043045889684601", city: UK },
  { name: "Huddersfield", placeId: "886891798938323", city: UK },
  { name: "Blackburn", placeId: "1399003487568183", city: UK },
  { name: "Bolton", placeId: "583722650312605", city: UK },
  { name: "Stockport", placeId: "511369587744109", city: UK },
  { name: "Southend", placeId: "854587578942139", city: UK },
  { name: "Warrington", placeId: "1225050584915697", city: UK },
  { name: "Lincoln", placeId: "1274527526435131", city: UK },
  { name: "Gloucester", placeId: "466696731966467", city: UK },
  { name: "Worcester", placeId: "746984053264902", city: UK },
  { name: "Inverness", placeId: "1033345240677683", city: UK },
  { name: "Perth Scotland", placeId: "1412523906161695", city: UK },
  { name: "Stirling", placeId: "332948932290664", city: UK },
  { name: "Derry", placeId: "436240751888493", city: UK },
  { name: "Lisburn", placeId: "1097952954472309", city: UK },
  // ---- Manchester neighbor areas (verified 2026-12-07) ----
  { name: "Salford", placeId: "719226449143932", city: "Manchester, United Kingdom" },
  { name: "Oldham", placeId: "385215460416832", city: "Manchester, United Kingdom" },
  { name: "Rochdale", placeId: "358881076433558", city: "Manchester, United Kingdom" },
  { name: "Bury", placeId: "761964705042487", city: "Manchester, United Kingdom" },
  { name: "Wigan", placeId: "6212686475454203", city: "Manchester, United Kingdom" },
  { name: "Altrincham", placeId: "1267168837343075", city: "Manchester, United Kingdom" },
  { name: "Chorlton", placeId: "743805763382538", city: "Manchester, United Kingdom" },
  { name: "Sale", placeId: "3321402488114728", city: "Manchester, United Kingdom" },
  { name: "Stretford", placeId: "923690979024390", city: "Manchester, United Kingdom" },
  { name: "Eccles", placeId: "448891360493333", city: "Manchester, United Kingdom" },
  { name: "Ashton-under-Lyne", placeId: "899042514759741", city: "Manchester, United Kingdom" },
  // ---- Birmingham neighbor areas (verified 2026-12-07) ----
  { name: "Solihull", placeId: "1686046841798111", city: "Birmingham, United Kingdom" },
  { name: "Sutton Coldfield", placeId: "600840748294445", city: "Birmingham, United Kingdom" },
  { name: "Dudley", placeId: "604532587965284", city: "Birmingham, United Kingdom" },
  { name: "Walsall", placeId: "581977993569915", city: "Birmingham, United Kingdom" },
  { name: "West Bromwich", placeId: "3533502946883742", city: "Birmingham, United Kingdom" },
  { name: "Smethwick", placeId: "748195403104172", city: "Birmingham, United Kingdom" },
  { name: "Erdington", placeId: "1216261175581797", city: "Birmingham, United Kingdom" },
  { name: "Moseley", placeId: "737713980862886", city: "Birmingham, United Kingdom" },
  { name: "Edgbaston", placeId: "468579161407972", city: "Birmingham, United Kingdom" },
  { name: "Harborne", placeId: "722745462149953", city: "Birmingham, United Kingdom" },
  { name: "Selly Oak", placeId: "7810617975680206", city: "Birmingham, United Kingdom" },
  { name: "Acocks Green", placeId: "789905565352508", city: "Birmingham, United Kingdom" },
  { name: "Yardley", placeId: "729724711651522", city: "Birmingham, United Kingdom" },
  { name: "Perry Barr", placeId: "799369537730022", city: "Birmingham, United Kingdom" },
  { name: "Aston", placeId: "602817931456200", city: "Birmingham, United Kingdom" },
  // ---- Liverpool neighbor areas (verified 2026-12-07) ----
  { name: "Birkenhead", placeId: "756273529104509", city: "Liverpool, United Kingdom" },
  { name: "Wallasey", placeId: "518788206683392", city: "Liverpool, United Kingdom" },
  { name: "Bootle", placeId: "1234017280703403", city: "Liverpool, United Kingdom" },
  { name: "Crosby", placeId: "1237431760349517", city: "Liverpool, United Kingdom" },
  { name: "Huyton", placeId: "1371527156671998", city: "Liverpool, United Kingdom" },
  { name: "St Helens", placeId: "567637954865935", city: "Liverpool, United Kingdom" },
  { name: "Widnes", placeId: "619127236317733", city: "Liverpool, United Kingdom" },
  { name: "Runcorn", placeId: "472059197697184", city: "Liverpool, United Kingdom" },
  { name: "Southport", placeId: "946213146368882", city: "Liverpool, United Kingdom" },
  { name: "Formby", placeId: "427761216041400", city: "Liverpool, United Kingdom" },
  { name: "Kirkby", placeId: "729237014849925", city: "Liverpool, United Kingdom" },
  { name: "Prescot", placeId: "710626343329158", city: "Liverpool, United Kingdom" },
  { name: "Bebington", placeId: "1413079729454433", city: "Liverpool, United Kingdom" },
  { name: "Heswall", placeId: "821702748795811", city: "Liverpool, United Kingdom" },
  // ---- Glasgow neighbor areas (verified 2026-12-07) ----
  { name: "Paisley", placeId: "402050152018152", city: "Glasgow, United Kingdom" },
  { name: "East Kilbride", placeId: "1489750924794579", city: "Glasgow, United Kingdom" },
  { name: "Hamilton Scotland", placeId: "651526986731932", city: "Glasgow, United Kingdom" },
  { name: "Motherwell", placeId: "581824256933092", city: "Glasgow, United Kingdom" },
  { name: "Clydebank", placeId: "4701069383328836", city: "Glasgow, United Kingdom" },
  { name: "Bearsden", placeId: "5377192045679337", city: "Glasgow, United Kingdom" },
  { name: "Bishopbriggs", placeId: "738151433935245", city: "Glasgow, United Kingdom" },
  { name: "Rutherglen", placeId: "5633004190063803", city: "Glasgow, United Kingdom" },
  { name: "Cambuslang", placeId: "485518626742308", city: "Glasgow, United Kingdom" },
  { name: "Coatbridge", placeId: "1196886624281945", city: "Glasgow, United Kingdom" },
  { name: "Airdrie", placeId: "1119797278609739", city: "Glasgow, United Kingdom" },
  // ---- Edinburgh neighbor areas (verified 2026-12-07) ----
  { name: "Leith", placeId: "1112332189321047", city: "Edinburgh, United Kingdom" },
  { name: "Portobello", placeId: "780193596405513", city: "Edinburgh, United Kingdom" },
  { name: "Corstorphine", placeId: "5218422414951432", city: "Edinburgh, United Kingdom" },
  { name: "Morningside", placeId: "5864296950354983", city: "Edinburgh, United Kingdom" },
  { name: "Gorgie", placeId: "3288657868121092", city: "Edinburgh, United Kingdom" },
  { name: "Musselburgh", placeId: "616529593419885", city: "Edinburgh, United Kingdom" },
  { name: "Dalkeith", placeId: "569749261604767", city: "Edinburgh, United Kingdom" },
  { name: "Livingston", placeId: "550173297096036", city: "Edinburgh, United Kingdom" },
  { name: "Dunfermline", placeId: "1190642201822489", city: "Edinburgh, United Kingdom" },
  { name: "Kirkcaldy", placeId: "567632078723065", city: "Edinburgh, United Kingdom" },
  // ---- Bristol neighbor areas (verified 2026-12-07) ----
  { name: "Bath", placeId: "1341589386632708", city: "Bristol, United Kingdom" },
  { name: "Weston-super-Mare", placeId: "2409931779175951", city: "Bristol, United Kingdom" },
  { name: "Filton", placeId: "581510127019293", city: "Bristol, United Kingdom" },
  { name: "Kingswood", placeId: "626563165316655", city: "Bristol, United Kingdom" },
  { name: "Bedminster", placeId: "459178179142743", city: "Bristol, United Kingdom" },
  { name: "Clifton", placeId: "1445663139213477", city: "Bristol, United Kingdom" },
  { name: "Fishponds", placeId: "626099758735286", city: "Bristol, United Kingdom" },
  { name: "Yate", placeId: "1105652583383916", city: "Bristol, United Kingdom" },
  { name: "Clevedon", placeId: "960624094930033", city: "Bristol, United Kingdom" },
  { name: "Portishead", placeId: "1196421531236555", city: "Bristol, United Kingdom" },
  // ---- Cardiff neighbor areas (verified 2026-12-07) ----
  { name: "Newport", placeId: "626275935382013", city: "Cardiff, United Kingdom" },
  { name: "Barry", placeId: "1517925358629806", city: "Cardiff, United Kingdom" },
  { name: "Penarth", placeId: "1058760121694128", city: "Cardiff, United Kingdom" },
  { name: "Caerphilly", placeId: "573679764407831", city: "Cardiff, United Kingdom" },
  { name: "Pontypridd", placeId: "773158683922451", city: "Cardiff, United Kingdom" },
  { name: "Bridgend", placeId: "387924316732970", city: "Cardiff, United Kingdom" },
  { name: "Cwmbran", placeId: "1145554066164064", city: "Cardiff, United Kingdom" },
  { name: "Llanelli", placeId: "445610844142128", city: "Cardiff, United Kingdom" },
  // ---- Newcastle neighbor areas (verified 2026-12-07) ----
  { name: "Gateshead", placeId: "809430870216157", city: "Newcastle, United Kingdom" },
  { name: "North Shields", placeId: "908988760449096", city: "Newcastle, United Kingdom" },
  { name: "South Shields", placeId: "3409398129342520", city: "Newcastle, United Kingdom" },
  { name: "Whitley Bay", placeId: "5960025190699944", city: "Newcastle, United Kingdom" },
  { name: "Tynemouth", placeId: "5288219147913707", city: "Newcastle, United Kingdom" },
  { name: "Wallsend", placeId: "1282742672455158", city: "Newcastle, United Kingdom" },
  { name: "Jarrow", placeId: "589952183183495", city: "Newcastle, United Kingdom" },
  { name: "Hebburn", placeId: "641680333613437", city: "Newcastle, United Kingdom" },
  { name: "Washington", placeId: "454643619868909", city: "Newcastle, United Kingdom" },
  { name: "Durham", placeId: "994293287932994", city: "Newcastle, United Kingdom" },
  { name: "Chester-le-Street", placeId: "719960056254935", city: "Newcastle, United Kingdom" },
  { name: "Cramlington", placeId: "779829386775680", city: "Newcastle, United Kingdom" },
  { name: "Blyth", placeId: "1276085039966659", city: "Newcastle, United Kingdom" },
  { name: "Ashington", placeId: "425196369396807", city: "Newcastle, United Kingdom" },
  { name: "Morpeth", placeId: "494340776025222", city: "Newcastle, United Kingdom" },
  { name: "Hexham", placeId: "569551444663526", city: "Newcastle, United Kingdom" },
  // ---- Worldwide major cities ----
  { name: "New York", placeId: "108424279189115", city: "United States" },
  { name: "Los Angeles", placeId: "110970792260960", city: "United States" },
  { name: "Chicago", placeId: "108659242498155", city: "United States" },
  { name: "Houston", placeId: "115963528414384", city: "United States" },
  { name: "Phoenix", placeId: "105540216147364", city: "United States" },
  { name: "Philadelphia", placeId: "101881036520836", city: "United States" },
  { name: "San Antonio", placeId: "110297742331680", city: "United States" },
  { name: "San Diego", placeId: "110714572282163", city: "United States" },
  { name: "Dallas", placeId: "111762725508574", city: "United States" },
  { name: "Austin", placeId: "106224666074625", city: "United States" },
  { name: "San Francisco", placeId: "114952118516947", city: "United States" },
  { name: "Seattle", placeId: "110843418940484", city: "United States" },
  { name: "Denver", placeId: "", city: "United States" },
  { name: "Boston", placeId: "106003956105810", city: "United States" },
  { name: "Las Vegas", placeId: "108081209214649", city: "United States" },
  { name: "Miami", placeId: "110148382341970", city: "United States" },
  { name: "Atlanta", placeId: "107991659233606", city: "United States" },
  { name: "Washington DC", placeId: "110184922344060", city: "United States" },
  { name: "Portland", placeId: "112548152092705", city: "United States" },
  { name: "Nashville", placeId: "106220079409935", city: "United States" },
  { name: "Charlotte", placeId: "105715936129053", city: "United States" },
  { name: "Detroit", placeId: "114586701886732", city: "United States" },
  { name: "Minneapolis", placeId: "106300959405546", city: "United States" },
  // ---- Canada main cities ----
  { name: "Toronto", placeId: "110941395597405", city: "Canada" },
  { name: "Vancouver", placeId: "108565719168398", city: "Canada" },
  { name: "Montreal", placeId: "102184499823699", city: "Canada" },
  { name: "Calgary", placeId: "111983945494775", city: "Canada" },
  { name: "Ottawa", placeId: "109870912368806", city: "Canada" },
  { name: "Edmonton", placeId: "115976748413086", city: "Canada" },
  { name: "Winnipeg", placeId: "112276732125400", city: "Canada" },
  { name: "Quebec City", placeId: "", city: "Canada" },
  { name: "Hamilton", placeId: "", city: "Canada" },
  { name: "Halifax", placeId: "", city: "Canada" },
  { name: "Victoria", placeId: "103135879727382", city: "Canada" },
  { name: "Regina", placeId: "", city: "Canada" },
  { name: "Saskatoon", placeId: "", city: "Canada" },
  { name: "London Ontario", placeId: "", city: "Canada" },
  { name: "Kitchener", placeId: "", city: "Canada" },
  { name: "Windsor", placeId: "108634965827573", city: "Canada" },
  { name: "Dubai", placeId: "111070818917271", city: "United Arab Emirates" },
  { name: "Abu Dhabi", placeId: "", city: "United Arab Emirates" },
  { name: "Riyadh", placeId: "", city: "Saudi Arabia" },
  { name: "Jeddah", placeId: "", city: "Saudi Arabia" },
  { name: "Doha", placeId: "111612325521963", city: "Qatar" },
  { name: "Karachi", placeId: "110713778953693", city: "Pakistan" },
  { name: "Lahore", placeId: "108104849224069", city: "Pakistan" },
  { name: "Islamabad", placeId: "111501225536407", city: "Pakistan" },
  { name: "Delhi", placeId: "106517799384578", city: "India" },
  { name: "Mumbai", placeId: "114759761873412", city: "India" },
  { name: "Dhaka", placeId: "101889586519301", city: "Bangladesh" },
  { name: "Istanbul", placeId: "106012156106461", city: "Turkey" },
  { name: "Paris", placeId: "110774245616525", city: "France" },
  { name: "Berlin", placeId: "111175118906315", city: "Germany" },
  { name: "Madrid", placeId: "106504859386230", city: "Spain" },
  { name: "Rome", placeId: "115353315143936", city: "Italy" },
  { name: "Amsterdam", placeId: "111777152182368", city: "Netherlands" },
  // ---- Australia main cities ----
  { name: "Sydney", placeId: "110884905606108", city: "Australia" },
  { name: "Melbourne", placeId: "116190411724975", city: "Australia" },
  { name: "Brisbane", placeId: "", city: "Australia" },
  { name: "Perth", placeId: "", city: "Australia" },
  { name: "Adelaide", placeId: "115970731750761", city: "Australia" },
  { name: "Canberra", placeId: "106270089409734", city: "Australia" },
  { name: "Gold Coast", placeId: "102795059756958", city: "Australia" },
  { name: "Newcastle Australia", placeId: "", city: "Australia" },
  { name: "Hobart", placeId: "", city: "Australia" },
  { name: "Darwin", placeId: "", city: "Australia" },
  { name: "Wollongong", placeId: "112423948770568", city: "Australia" },
  { name: "Geelong", placeId: "", city: "Australia" },
  { name: "Cairns", placeId: "", city: "Australia" },
  { name: "Auckland", placeId: "", city: "New Zealand" },
  { name: "Singapore", placeId: "", city: "Singapore" },
  { name: "Kuala Lumpur", placeId: "106031246101831", city: "Malaysia" },
  { name: "Bangkok", placeId: "110585945628334", city: "Thailand" },
  { name: "Tokyo", placeId: "", city: "Japan" },
  { name: "Seoul", placeId: "108259475871818", city: "South Korea" },
  { name: "Beijing", placeId: "", city: "China" },
  { name: "Shanghai", placeId: "", city: "China" },
  { name: "Hong Kong", placeId: "113317605345751", city: "Hong Kong" },
  { name: "Cairo", placeId: "115351105145884", city: "Egypt" },
  { name: "Lagos", placeId: "106265246077413", city: "Nigeria" },
  { name: "Johannesburg", placeId: "108151539218136", city: "South Africa" },
  { name: "Nairobi", placeId: "114751268540391", city: "Kenya" },
  { name: "Sao Paulo", placeId: "112047398814697", city: "Brazil" },
  { name: "Mexico City", placeId: "114897945188014", city: "Mexico" },
  { name: "Buenos Aires", placeId: "", city: "Argentina" },
  { name: "Moscow", placeId: "", city: "Russia" },
];

/** Lowercase, strip accents/punctuation so "São Paulo" matches "sao paulo". */
export function normalizeLocationName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Directory matches for a typed query. Tag-ready entries (verified Place
 * ID) rank before name-only ones; exact/prefix name matches rank first.
 */
export function searchLocationDirectory(
  query: string,
  limit = 10
): DirectoryLocation[] {
  const q = normalizeLocationName(query);
  if (!q) return [];
  const scored: { entry: DirectoryLocation; score: number }[] = [];
  for (const entry of LOCATION_DIRECTORY) {
    const name = normalizeLocationName(entry.name);
    const city = normalizeLocationName(entry.city);
    let score = -1;
    if (name === q) score = 100;
    else if (name.startsWith(q)) score = 80;
    else if (name.includes(q)) score = 60;
    else if (q.split(" ").every((w) => name.includes(w))) score = 40;
    else if (city.includes(q)) score = 20;
    if (score < 0) continue;
    if (entry.placeId) score += 5; // tag-ready first within same match level
    scored.push({ entry, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name))
    .slice(0, limit)
    .map((s) => s.entry);
}

/**
 * Exact directory lookup by name for publish-time auto-resolve.
 * Returns the entry only when it carries a verified Place ID.
 */
export function findDirectoryPlace(
  locationName: string
): DirectoryLocation | null {
  const wanted = normalizeLocationName(locationName);
  if (!wanted) return null;
  const entry = LOCATION_DIRECTORY.find(
    (e) => normalizeLocationName(e.name) === wanted
  );
  return entry && entry.placeId ? entry : null;
}
