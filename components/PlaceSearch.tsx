"use client";

import { useState } from "react";
import { api, btnGhost, inputCls } from "@/components/ui";

export interface PlacePick {
  id: string;
  name: string;
}

interface PlaceResult extends PlacePick {
  location: string | null;
  category: string | null;
}

/**
 * "Search Place ID" helper: type a location name (e.g. Camden Town),
 * search Facebook Places near London, click a result to fill the numeric
 * Place ID a location tag needs. Manual Place ID input stays as-is.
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
      setError("Pehle location ka naam likhein, maslan Camden Town");
      return;
    }
    setSearching(true);
    setError(null);
    setResults(null);
    try {
      const data = await api<{ places: PlaceResult[] }>(
        `/api/places?q=${encodeURIComponent(q)}`
      );
      setResults(data.places);
      if (!data.places.length)
        setError("Is naam se koi Facebook Place nahi mila. Naam thoda badal kar try karein.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Place search fail ho gaya");
    } finally {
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
          {searching ? "Searching…" : "Search Place ID"}
        </button>
      </div>
      <p className="mt-1.5 text-xs text-slate-500">
        Location tag ke liye numeric Place ID chahiye hota hai. Naam search karke result par click
        karein, ID khud bhar jayegi.
      </p>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      {results && results.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {results.map((place) => (
            <li key={place.id}>
              <button
                type="button"
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-left text-sm hover:bg-brand-soft/60"
                onClick={() => {
                  onPick({ id: place.id, name: place.name });
                  setPickedId(place.id);
                }}
              >
                <span className="font-medium text-slate-800">{place.name}</span>
                {place.location && <span className="text-slate-500">{place.location}</span>}
                {place.category && <span className="text-xs text-slate-400">{place.category}</span>}
                <span className="ml-auto text-xs text-slate-400">ID {place.id}</span>
                {pickedId === place.id && (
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
