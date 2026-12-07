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
 * Counts (2026-12-07 round 2): 133 entries, 93 tag-ready, 40 name-only.
 * UK: 47 entries, 32 tag-ready, 15 name-only (Leeds still unverified).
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
  { name: "Ilford", placeId: "", city: LONDON },
  { name: "East Ham", placeId: "480625587236861", city: LONDON },
  { name: "Barking", placeId: "567533765103555", city: LONDON },
  { name: "Romford", placeId: "427608795987886", city: LONDON },
  { name: "Greenwich", placeId: "397499179148896", city: LONDON },
  { name: "Lewisham", placeId: "477515780408233", city: LONDON },
  { name: "Shoreditch", placeId: "", city: LONDON },
  { name: "Whitechapel", placeId: "809658453741720", city: LONDON },
  { name: "Tooting", placeId: "", city: LONDON },
  { name: "Acton", placeId: "", city: LONDON },
  { name: "Kilburn", placeId: "", city: LONDON },
  { name: "Finsbury Park", placeId: "", city: LONDON },
  { name: "Dalston", placeId: "778569700228427", city: LONDON },
  { name: "Walthamstow", placeId: "591725505839997", city: LONDON },
  // ---- Other UK cities ----
  { name: "Bradford", placeId: "1243379403180829", city: UK },
  { name: "Birmingham", placeId: "114469421897671", city: UK },
  { name: "Manchester", placeId: "114629675219759", city: UK },
  { name: "Leeds", placeId: "", city: UK },
  { name: "Leicester", placeId: "", city: UK },
  { name: "Sheffield", placeId: "", city: UK },
  { name: "Liverpool", placeId: "105653082800923", city: UK },
  { name: "Glasgow", placeId: "106233566079281", city: UK },
  { name: "Edinburgh", placeId: "115753025103602", city: UK },
  { name: "Cardiff", placeId: "1056920384940044", city: UK },
  { name: "Bristol", placeId: "1913658622333396", city: UK },
  { name: "Nottingham", placeId: "", city: UK },
  { name: "Coventry", placeId: "", city: UK },
  { name: "Newcastle", placeId: "740898897443792", city: UK },
  { name: "Belfast", placeId: "106268676078955", city: UK },
  { name: "Oxford", placeId: "108023362564746", city: UK },
  { name: "Cambridge", placeId: "107847249250173", city: UK },
  { name: "Aberdeen", placeId: "109478605737093", city: UK },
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
