import { CATEGORIES, CATEGORY_INFO, formatMoney, type Category, type DayBucket } from '@tripsplit/shared';

const FULL_TURN_DEG = 360;

export function Donut({
  data,
  currency,
  total,
}: {
  data: Array<{ category: Category; totalMinor: number }>;
  currency: string;
  total: number;
}) {
  const { stops } = data.reduce<{ end: number; stops: string[] }>(
    (acc, entry) => {
      const end = acc.end + (total > 0 ? (entry.totalMinor / total) * FULL_TURN_DEG : 0);
      return { end, stops: [...acc.stops, `${CATEGORY_INFO[entry.category].color} ${acc.end}deg ${end}deg`] };
    },
    { end: 0, stops: [] },
  );
  const gradient = stops.length > 0 ? `conic-gradient(${stops.join(', ')})` : 'conic-gradient(#e7e5df 0deg 360deg)';
  const label = data
    .map((d) => `${CATEGORY_INFO[d.category].label} ${Math.round((d.totalMinor / Math.max(1, total)) * 100)} percent`)
    .join(', ');

  return (
    <div className="flex items-center gap-5">
      <div
        className="relative size-36 shrink-0 rounded-full"
        style={{ background: gradient }}
        role="img"
        aria-label={`Spending by category: ${label}`}
      >
        <div className="absolute inset-[18px] flex flex-col items-center justify-center rounded-full bg-white">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Total</span>
          <span className="text-[15px] font-extrabold tabular-nums">{formatMoney(total, currency, { compact: true })}</span>
        </div>
      </div>
      <ul className="grid flex-1 gap-1.5">
        {data.map((entry) => (
          <li key={entry.category} className="flex items-center gap-2 text-[13px]">
            <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: CATEGORY_INFO[entry.category].color }} aria-hidden />
            <span className="flex-1 truncate text-ink-soft">{CATEGORY_INFO[entry.category].label}</span>
            <span className="font-semibold tabular-nums">{Math.round((entry.totalMinor / Math.max(1, total)) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DayBars({ days, currency }: { days: DayBucket[]; currency: string }) {
  const max = Math.max(1, ...days.map((d) => d.totalMinor));
  const summary = days.map((day) => `${day.label} ${formatMoney(day.totalMinor, currency)}`).join(', ');
  return (
    <div>
      <div className="flex h-40 items-end gap-1.5" role="img" aria-label={`Spending per day: ${summary}`}>
        {days.map((day) => (
          <div key={day.key} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] font-semibold text-faint opacity-0 transition group-hover:opacity-100">
              {formatMoney(day.totalMinor, currency, { compact: true })}
            </span>
            <div
              className="flex w-full max-w-9 flex-col-reverse overflow-hidden rounded-lg bg-ink/5"
              style={{ height: `${Math.max(3, (day.totalMinor / max) * 100)}%` }}
            >
              {CATEGORIES.filter((c) => day.byCategory[c] > 0).map((c) => (
                <span
                  key={c}
                  style={{ height: `${(day.byCategory[c] / Math.max(1, day.totalMinor)) * 100}%`, backgroundColor: CATEGORY_INFO[c].color }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5" aria-hidden>
        {days.map((day) => (
          <span key={day.key} className="flex-1 truncate text-center text-[10px] font-semibold text-muted">
            {day.label.replace('Day ', 'D')}
          </span>
        ))}
      </div>
    </div>
  );
}
