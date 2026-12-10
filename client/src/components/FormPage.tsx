import Link from 'next/link';
import type { ReactNode } from 'react';
import { CheckCircle2, Route } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { Main } from './ui/Landmarks';

export function FormPage({
  title,
  headline,
  points,
  children,
}: {
  title: string;
  headline: ReactNode;
  points: string[];
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden overflow-hidden bg-ink px-12 py-10 text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 top-1/3 size-80 rounded-full bg-brand/35 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 -left-16 size-72 rounded-full bg-saffron/25 blur-3xl" aria-hidden />
        <Link href="/" className="relative flex w-fit items-center gap-2 rounded-xl">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-white">
            <Route className="size-5" aria-hidden />
          </span>
          <span className="text-lg font-extrabold tracking-tight">TripSplit</span>
        </Link>
        <div className="relative">
          <h2 className="text-[40px] font-extrabold leading-[1.08] tracking-tight">{headline}</h2>
          <ul className="mt-8 grid gap-4">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-[15px] leading-relaxed text-white/75">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-saffron-bright" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-[13px] text-white/60">Free for every group. One account keeps all your trips together.</p>
      </aside>
      <Main className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-16 sm:max-w-xl lg:px-10 lg:pt-8">
        <PageHeader title={title} />
        {children}
      </Main>
    </div>
  );
}
