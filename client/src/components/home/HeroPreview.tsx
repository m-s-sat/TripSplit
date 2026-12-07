import { ArrowRight, Bus, Car, TrainFront, type LucideIcon } from 'lucide-react';
import { DEMO_LEGS, DEMO_MEMBERS, DEMO_STOPS, MEMBER_COLORS, MODE_INFO, formatMoney, type TravelMode } from '@tripsplit/shared';
import { Avatar } from '@/components/ui/bits';

const LEG_ICONS: Partial<Record<TravelMode, LucideIcon>> = { TRAIN: TrainFront, CAR: Car, BUS: Bus };

const PEOPLE = DEMO_MEMBERS.map((m, i) => ({ name: m.name, color: MEMBER_COLORS[i % MEMBER_COLORS.length] }));

const SAMPLE_PLAN = [
  { from: 2, to: 0, amount: 327667 },
  { from: 1, to: 0, amount: 257666 },
  { from: 3, to: 0, amount: 32000 },
];

export function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden>
      <div className="absolute -right-6 -top-6 size-40 rounded-full bg-brand/40 blur-3xl" />
      <div className="absolute -bottom-8 -left-6 size-40 rounded-full bg-saffron/30 blur-3xl" />

      <div className="relative rounded-[26px] bg-white p-4 text-ink shadow-[0_30px_60px_rgb(0_0_0/0.35)]">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-muted">Route</p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gets-soft px-2 py-0.5 text-[11px] font-semibold text-gets">
            <span className="size-1.5 animate-pulse rounded-full bg-gets" /> 4 editing live
          </span>
        </div>
        <ol className="mt-3 flex flex-wrap items-center gap-y-2">
          {DEMO_STOPS.map((stop, i) => {
            const leg = DEMO_LEGS[i];
            const Icon = leg ? LEG_ICONS[leg.mode] : undefined;
            return (
              <li key={stop.key} className="flex items-center">
                <span
                  className={
                    stop.pinned
                      ? 'rounded-full bg-ink px-2.5 py-1 text-[12px] font-semibold text-white'
                      : 'rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-semibold text-brand'
                  }
                >
                  {stop.name}
                </span>
                {leg && Icon ? (
                  <span
                    className="mx-1 flex size-5 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: MODE_INFO[leg.mode].color }}
                  >
                    <Icon className="size-3" />
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="relative mt-4 ml-8 rounded-[26px] bg-white p-4 text-ink shadow-[0_30px_60px_rgb(0_0_0/0.35)]">
        <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-muted">Settle up in 3 payments</p>
        <ul className="mt-3 grid gap-2.5">
          {SAMPLE_PLAN.map((t) => {
            const from = PEOPLE[t.from];
            const to = PEOPLE[t.to];
            return (
              <li key={`${t.from}-${t.to}`} className="flex items-center gap-2.5">
                <Avatar name={from.name} color={from.color} size={30} />
                <ArrowRight className="size-3.5 text-faint" />
                <Avatar name={to.name} color={to.color} size={30} />
                <span className="flex-1 text-[13px] text-muted">
                  <span className="font-semibold text-ink">{from.name}</span> pays <span className="font-semibold text-ink">{to.name}</span>
                </span>
                <span className="text-[14px] font-extrabold tabular-nums">{formatMoney(t.amount, 'INR', { compact: true })}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="relative -mt-3 mr-10 flex items-center gap-2.5 rounded-2xl bg-saffron px-3.5 py-2.5 text-white shadow-[0_20px_40px_rgb(234_88_12/0.35)]">
        <Avatar name={PEOPLE[3].name} color={PEOPLE[3].color} size={28} />
        <p className="text-[13px] font-semibold leading-snug">Neha joined on Day 4, so she only shares costs from Day 4</p>
      </div>
    </div>
  );
}
