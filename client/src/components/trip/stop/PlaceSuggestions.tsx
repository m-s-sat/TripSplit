'use client';

import { MapPin } from 'lucide-react';
import type { Place } from '@/lib/places';

interface PlaceSuggestionsProps {
  places: Place[];
  onPick: (place: Place) => void;
}

export function PlaceSuggestions({ places, onPick }: PlaceSuggestionsProps) {
  return (
    <ul
      className="absolute inset-x-0 top-[78px] z-10 overflow-hidden rounded-2xl border border-line bg-white shadow-lg"
      role="listbox"
      aria-label="Place suggestions"
    >
      {places.map((place) => (
        <li key={place.name} role="none">
          <button
            type="button"
            role="option"
            aria-selected={false}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(place)}
            className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-paper"
          >
            <MapPin className="size-4 text-brand" aria-hidden />
            <span className="flex-1 text-[14px] font-semibold">{place.name}</span>
            <span className="text-[12px] text-faint">{place.region}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
