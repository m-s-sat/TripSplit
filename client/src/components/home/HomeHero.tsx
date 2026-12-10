'use client';

import Link from 'next/link';
import { ArrowRight, Plus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Pill } from '@/components/ui/bits';
import { HeroPreview } from './HeroPreview';
import { useStartDemo } from './useStartDemo';

export function HomeHero() {
  const demo = useStartDemo();
  return (
    <section className="relative mt-4 overflow-hidden rounded-[28px] bg-ink px-6 pb-6 pt-7 text-white shadow-[var(--shadow-card)] lg:mt-2 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:gap-12 lg:rounded-[36px] lg:px-14 lg:py-16">
      <div
        className="pointer-events-none absolute -left-24 -top-24 hidden size-72 rounded-full bg-brand/30 blur-3xl lg:block"
        aria-hidden
      />
      <div className="relative">
        <Pill tone="warn">
          <Sparkles className="size-3.5" aria-hidden /> Group trips, sorted
        </Pill>
        <h1 className="mt-4 text-[30px] font-extrabold leading-[1.1] tracking-tight sm:text-[40px] lg:text-[54px] lg:leading-[1.04]">
          Plan the route.
          <br />
          Split the bill.
          <br />
          <span className="text-saffron-bright">Settle in one tap.</span>
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-white/70 lg:mt-5 lg:max-w-xl lg:text-[17px]">
          A shared trip planner where everyone edits live, every expense is split fairly by who was actually there, and the trip settles in
          the fewest payments.
        </p>
        <div className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:mt-8 lg:flex lg:flex-wrap lg:gap-3">
          <Button variant="accent" size="lg" block className="lg:w-auto lg:px-7" onClick={demo.start} loading={demo.starting}>
            Try the live demo
            <ArrowRight className="size-4" aria-hidden />
          </Button>
          <Link
            href="/new"
            className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-white/10 text-base font-semibold text-white transition hover:bg-white/15 lg:px-7"
          >
            <Plus className="size-4" aria-hidden />
            Start a new trip
          </Link>
        </div>
        <p className="mt-3 text-center text-[12px] text-white/50 sm:text-left lg:mt-4">
          The demo is a private copy of a finished Rajasthan trip with 4 friends. No account needed.
        </p>
      </div>
      <div className="relative hidden lg:block">
        <HeroPreview />
      </div>
    </section>
  );
}
