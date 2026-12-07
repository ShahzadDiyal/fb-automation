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
 * Counts (2026-12-07): 89 entries, 62 tag-ready, 27 name-only.
 * UK: 47 entries, 32 tag-ready, 15 name-only.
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
  { name: "Houston", placeId: "", city: "United States" },
  { name: "Toronto", placeId: "110941395597405", city: "Canada" },
  { name: "Vancouver", placeId: "108565719168398", city: "Canada" },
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
  { name: "Sydney", placeId: "110884905606108", city: "Australia" },
  { name: "Melbourne", placeId: "", city: "Australia" },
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
