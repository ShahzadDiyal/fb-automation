"use client";

import { useState } from "react";
import { Spinner, api, btnGhost, inputCls, waitMinVisible } from "@/components/ui";

export interface PlacePick {
  id: string;
  name: string;
}

interface PlaceResult extends PlacePick {
  location: string | null;
  category: string | null;
  source?: "saved" | "directory" | "facebook" | "map";
  tagReady?: boolean;
}

/**
 * "Search Place ID" helper: type any worldwide location name (e.g.
 * Camden Town, Dubai, Karachi). Suggestions come from saved locations,
 * the built-in directory (tag-ready = verified Place ID) and the map
 * (OpenStreetMap, name only). Facebook place search is unsupported now
 * (subcode 2069030). Manual Place ID input stays as-is.
 */
export default function PlaceSearch({
  initialQuery = "",
  onPick,
}: {
  initialQuery?: string;
  onPick: (place: PlacePick) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<PlaceResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);

  async function search() {
    const q = query.trim();
    if (!q) {
      setError("Location ka naam likhein");
      return;
    }
    setSearching(true);
    const startedAt = Date.now();
    setError(null);
    setResults(null);
    try {
      const data = await api<{ places: PlaceResult[]; note?: string }>(
        `/api/places?q=${encodeURIComponent(q)}`
      );
      setResults(data.places);
      if (!data.places.length)
        setError(data.note ?? "Location nahi mili. Place ID haath se likh dein.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Place search fail ho gaya");
    } finally {
      await waitMinVisible(startedAt);
      setSearching(false);
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3">
      <div className="flex flex-wrap gap-2">
        <input
          className={`${inputCls} min-w-44 flex-1`}
          value={query}
          placeholder="Location name, e.g. Camden Town"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void search();
            }
          }}
        />
        <button type="button" className={btnGhost} disabled={searching} onClick={() => void search()}>
          {searching && <Spinner className="h-3.5 w-3.5" />}
          {searching ? "Searching…" : "Search Place ID"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {results && results.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {results.map((place, i) => (
            <li key={`${place.source ?? "x"}-${place.id}-${place.name}-${i}`}>
              <button
                type="button"
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-left text-sm hover:bg-brand-soft/60"
                onClick={() => {
                  onPick({ id: place.id, name: place.name });
                  setPickedId(place.id || null);
                  setError(
                    place.id
                      ? null
                      : place.source === "map"
                        ? "Tag ke liye Place ID chahiye."
                        : "Tag ke liye Place ID chahiye."
                  );
                }}
              >
                <span className="font-medium text-slate-800">{place.name}</span>
                {place.location && <span className="text-slate-500">{place.location}</span>}
                {place.tagReady || place.id ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                    Tag ready ✓
                  </span>
                ) : place.source === "map" ? (
                  <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">
                    Map
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    Place ID chahiye
                  </span>
                )}
                {place.id && (
                  <span className="ml-auto text-xs text-slate-400">ID {place.id}</span>
                )}
                {place.id && pickedId === place.id && (
                  <span className="text-xs font-medium text-emerald-700">Selected ✓</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
