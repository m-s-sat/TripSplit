import Link from 'next/link';
import { Compass } from 'lucide-react';
import { Main } from '@/components/ui/Landmarks';

export default function NotFound() {
  return (
    <Main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <Compass className="size-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight">This page took a wrong turn</h1>
      <p className="mt-2 text-sm text-muted">The link may be old or mistyped. Head back and pick up where you left off.</p>
      <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-2xl bg-brand px-5 text-[15px] font-semibold text-white">
        Back to TripSplit
      </Link>
    </Main>
  );
}
