import { Route } from 'lucide-react';

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-white shadow-[var(--shadow-float)]">
        <Route className="size-5" aria-hidden />
      </span>
      <span className="text-lg font-extrabold tracking-tight max-[359px]:sr-only">TripSplit</span>
    </span>
  );
}
