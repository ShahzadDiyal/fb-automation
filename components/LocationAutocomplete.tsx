"use client";

import { useEffect, useRef, useState } from "react";
import { api, inputCls } from "@/components/ui";

export interface LocationValue {
  name: string;
  placeId: string;
}

interface PlaceResult {
  id: string;
  name: string;
  location: string | null;
  category: string | null;
}

/**
 * Location input with live auto-suggestions from actual Facebook Places
 * (GET /api/places?q=). Type a name, suggestions appear after a short
 * pause; clicking one fills the name AND the numeric Place ID the
 * location tag needs. Typing a name without selecting is fine too: the
 * placeId stays empty and the publish-time auto-resolve by name applies.
 */
export default function LocationAutocomplete({
  value,
  onChange,
  placeholder = "Location likhein, maslan Bradford ya Camden Town",
  disabled = false,
}: {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const seqRef = useRef(0);
  // Name last filled by picking a suggestion: don't re-search for it.
  const pickedNameRef = useRef<string | null>(null);

  const query = value.name.trim();

  useEffect(() => {
    if (disabled || query.length < 2 || pickedNameRef.current === value.name) {
      setResults([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    const seq = ++seqRef.current;
    setLoading(true);
    const timer = setTimeout(() => {
      api<{ places: PlaceResult[] }>(`/api/places?q=${encodeURIComponent(query)}`)
        .then((data) => {
          if (seqRef.current !== seq) return;
          setResults(data.places);
          setOpen(true);
          setNote(
            data.places.length
              ? null
              : "Is naam se koi Facebook location nahi mili. Naam waisa hi rehne dein, post ke waqt software khud dhoondh lega."
          );
        })
        .catch((e) => {
          if (seqRef.current !== seq) return;
          setResults([]);
          setOpen(false);
          setNote(
            e instanceof Error
              ? e.message
              : "Location suggestions nahi aa sakin. Naam waisa hi rehne dein, post ke waqt software khud dhoondh lega."
          );
        })
        .finally(() => {
          if (seqRef.current === seq) setLoading(false);
        });
    }, 400);
    return () => clearTimeout(timer);
  }, [query, value.name, disabled]);

  function pick(place: PlaceResult) {
    pickedNameRef.current = place.name;
    setOpen(false);
    setResults([]);
    setNote(null);
    onChange({ name: place.name, placeId: place.id });
  }

  return (
    <div className="relative">
      <input
        className={inputCls}
        value={value.name}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        onChange={(e) => {
          pickedNameRef.current = null;
          setNote(null);
          // Name changed by hand: old Place ID no longer matches, clear it
          // so publish-time auto-resolve by name can do its job.
          onChange({ name: e.target.value, placeId: "" });
        }}
        onFocus={() => {
          if (results.length) setOpen(true);
        }}
        onBlur={() => {
          // Small delay so a suggestion click registers before closing.
          setTimeout(() => setOpen(false), 150);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      />
      {loading && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
          Locations dhoondh raha hai…
        </span>
      )}
      {open && results.length > 0 && (
        <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          {results.map((place) => (
            <li key={place.id}>
              <button
                type="button"
                className="flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-left text-sm hover:bg-brand-soft/60"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(place)}
              >
                <span className="font-medium text-slate-800">{place.name}</span>
                {place.location && <span className="text-slate-500">{place.location}</span>}
                {place.category && (
                  <span className="text-xs text-slate-400">{place.category}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {value.placeId && !disabled && (
        <p className="mt-1 text-xs text-emerald-700">
          Location select ho gayi ✓ (Place ID {value.placeId})
        </p>
      )}
      {note && !disabled && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </div>
  );
}
