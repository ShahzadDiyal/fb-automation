import { NextRequest, NextResponse } from "next/server";
import { decrypt } from "@/lib/crypto";
import { searchPlaces } from "@/lib/graph";
import {
  normalizeLocationName,
  searchLocationDirectory,
} from "@/lib/locations";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * GET /api/places?q=london
 *
 * Worldwide location suggestions, merged in this order:
 *  1. The user's own saved locations (Settings) — any place he added once
 *     with its Place ID is reusable everywhere.
 *  2. The built-in directory (lib/locations.ts): UK areas + major
 *     worldwide cities. Entries with a verified Facebook Place ID are
 *     "tag-ready"; name-only entries fill the name only.
 *  3. Facebook Graph place search, only if it works. It currently fails
 *     with "(#200) Permissions error (subcode 2069030)" because Facebook
 *     no longer supports /search?type=place — that failure is swallowed
 *     silently (Reconnect does NOT fix it, so we never suggest it).
 *  4. OpenStreetMap Nominatim map search (free, no API key): any place
 *     in the world by name + country, but no Facebook Place ID, so a map
 *     pick fills the name only.
 *
 * Works with no Facebook ID connected. Manual Place ID entry stays
 * available in the UI as the always-works fallback.
 */

interface PlaceSuggestion {
  /** Facebook Place ID, or "" when this suggestion is name-only. */
  id: string;
  name: string;
  location: string | null;
  category: string | null;
  source: "saved" | "directory" | "facebook" | "map";
  /** True when selecting this suggestion can tag the post. */
  tagReady: boolean;
}

/* ---------------- OpenStreetMap Nominatim (map suggestions) ---------------- */

// Nominatim usage policy: max 1 request/second, identify the app, cache.
const NOMINATIM_CACHE_MS = 10 * 60 * 1000;
const nominatimCache = new Map<
  string,
  { at: number; results: PlaceSuggestion[] }
>();
let nominatimChain: Promise<unknown> = Promise.resolve();
let nominatimLastCallAt = 0;

async function fetchNominatim(q: string): Promise<PlaceSuggestion[]> {
  const url =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&addressdetails=1&accept-language=en&q=" +
    encodeURIComponent(q);
  const res = await fetch(url, {
    headers: {
      "User-Agent": "FBPagePoster/1.0 (local desktop posting software)",
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as Array<Record<string, unknown>>;
  if (!Array.isArray(data)) return [];
  const results: PlaceSuggestion[] = [];
  for (const item of data) {
    const display =
      typeof item.display_name === "string" ? item.display_name : "";
    if (!display) continue;
    const address = (item.address ?? {}) as Record<string, unknown>;
    const country = typeof address.country === "string" ? address.country : "";
    const name =
      (typeof item.name === "string" && item.name) ||
      display.split(",")[0].trim();
    const tail = display
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean)
      .slice(1);
    const location = country
      ? tail.length > 1
        ? `${tail[tail.length - 2]}, ${country}`
        : country
      : tail.join(", ") || null;
    results.push({
      id: "",
      name,
      location,
      category: "Map",
      source: "map",
      tagReady: false,
    });
  }
  return results;
}

/** Cached + throttled (max 1 req/sec) Nominatim search. Never throws. */
function searchMap(q: string): Promise<PlaceSuggestion[]> {
  const key = q.toLowerCase();
  const cached = nominatimCache.get(key);
  if (cached && Date.now() - cached.at < NOMINATIM_CACHE_MS) {
    return Promise.resolve(cached.results);
  }
  const run = nominatimChain.then(async () => {
    const wait = nominatimLastCallAt + 1000 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    nominatimLastCallAt = Date.now();
    try {
      const results = await fetchNominatim(q);
      nominatimCache.set(key, { at: Date.now(), results });
      return results;
    } catch {
      return [] as PlaceSuggestion[]; // map is a bonus; never break search
    }
  });
  nominatimChain = run.catch(() => undefined);
  return run;
}

/* ---------------- Route ---------------- */

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json(
      { error: "Location ka naam likhein, maslan ?q=London ya ?q=Dubai" },
      { status: 400 }
    );
  }
  const store = readStore();
  const normalizedQ = normalizeLocationName(q);
  const places: PlaceSuggestion[] = [];
  const seen = new Set<string>();
  const add = (s: PlaceSuggestion) => {
    // Map duplicates (same place, several postcodes) add only noise, and
    // a map hit for a place already listed tag-ready is redundant.
    if (
      s.source === "map" &&
      places.some(
        (p) => normalizeLocationName(p.name) === normalizeLocationName(s.name)
      )
    ) {
      return;
    }
    const key = s.id
      ? `id:${s.id}`
      : `name:${normalizeLocationName(s.name)}|${normalizeLocationName(s.location ?? "")}`;
    if (seen.has(key)) return;
    seen.add(key);
    places.push(s);
  };

  // 1) User-saved locations first: his own worldwide places, reusable.
  for (const loc of store.settings.locations) {
    if (!loc.name.trim()) continue;
    if (!normalizeLocationName(loc.name).includes(normalizedQ)) continue;
    add({
      id: loc.placeId.trim(),
      name: loc.name.trim(),
      location: "Saved location",
      category: null,
      source: "saved",
      tagReady: Boolean(loc.placeId.trim()),
    });
  }

  // 2) Built-in directory (UK + worldwide), tag-ready entries first.
  for (const entry of searchLocationDirectory(q)) {
    add({
      id: entry.placeId,
      name: entry.name,
      location: entry.city,
      category: null,
      source: "directory",
      tagReady: Boolean(entry.placeId),
    });
  }

  // 3) Facebook Graph search only if it works; 2069030 etc. stay silent.
  const account =
    store.accounts.find((a) => a.status === "connected" && a.userTokenEnc) ??
    store.accounts.find((a) => a.userTokenEnc);
  if (account) {
    try {
      const userToken = decrypt(account.userTokenEnc);
      const fbPlaces = await searchPlaces(userToken, q);
      for (const p of fbPlaces) {
        add({ ...p, source: "facebook", tagReady: Boolean(p.id) });
      }
    } catch {
      /* Graph place search is unsupported now (subcode 2069030);
         directory + saved + map results still answer. */
    }
  }

  // 4) Map suggestions for anywhere in the world (name only, no FB ID).
  for (const m of await searchMap(q)) add(m);

  return NextResponse.json({
    places: places.slice(0, 15),
    ...(places.length
      ? {}
      : {
          note: "Is naam ki location list mein nahi mili, Place ID haath se likh dein ya doosra naam try karein",
        }),
  });
}
