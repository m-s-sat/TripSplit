'use client';

import { useMemo, useState } from 'react';
import { ReceiptText, Search } from 'lucide-react';
import { CATEGORIES, CATEGORY_INFO, formatMoney, type Category } from '@tripsplit/shared';
import { CATEGORY_ICONS } from '@/components/trip/categories';
import { ExpenseRow } from '@/components/trip/ExpenseRow';
import { useTripView } from '@/components/trip/TripContext';
import { Card, Chip, EmptyState, TwoColumn } from '@/components/ui/bits';
import { dayLabelOf } from '@/lib/trip';

export default function ExpensesPage() {
  const { snapshot, me } = useTripView();
  const { trip } = snapshot;
  const [category, setCategory] = useState<Category | null>(null);
  const [mineOnly, setMineOnly] = useState(false);
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = snapshot.expenses.filter(
      (e) =>
        (!category || e.category === category) &&
        (!mineOnly || e.paidByMemberId === me.id || (e.shares[me.id] ?? 0) > 0) &&
        (q.length === 0 || e.title.toLowerCase().includes(q) || e.notes.toLowerCase().includes(q)),
    );
    const map = new Map<string, typeof filtered>();
    for (const expense of filtered) {
      const label = dayLabelOf(expense.occurredAt, trip);
      map.set(label, [...(map.get(label) ?? []), expense]);
    }
    return [...map.entries()];
  }, [snapshot.expenses, category, mineOnly, query, me.id, trip]);

  const filtering = category !== null || mineOnly || query.trim().length > 0;
  const shownCount = groups.reduce((sum, [, items]) => sum + items.length, 0);
  const shownTotal = groups.reduce((sum, [, items]) => sum + items.reduce((s, e) => s + e.amountMinor, 0), 0);

  return (
    <TwoColumn
      sideFirst
      sticky
      side={
        <>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search expenses"
              aria-label="Search expenses"
              className="h-11 w-full rounded-2xl border border-line bg-white pl-10 pr-4 text-[15px] placeholder:text-faint focus:border-brand focus:outline-none"
            />
          </div>
          <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1 xl:mx-0 xl:flex-wrap xl:overflow-visible xl:px-0">
            <Chip selected={mineOnly} onClick={() => setMineOnly((v) => !v)} color="var(--color-brand)">
              Involving me
            </Chip>
            {CATEGORIES.map((c) => {
              const Icon = CATEGORY_ICONS[c];
              return (
                <Chip
                  key={c}
                  selected={category === c}
                  color={CATEGORY_INFO[c].color}
                  onClick={() => setCategory(category === c ? null : c)}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {CATEGORY_INFO[c].label}
                </Chip>
              );
            })}
          </div>
          <Card className="mt-3 hidden xl:block">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              {filtering ? 'Matching expenses' : 'All expenses'}
            </p>
            <p className="mt-0.5 text-[24px] font-extrabold tabular-nums">{formatMoney(shownTotal, trip.currency)}</p>
            <p className="text-[12px] text-muted">
              {shownCount} of {snapshot.expenses.length} expenses
            </p>
          </Card>
        </>
      }
      main={
        <>
          {groups.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<ReceiptText className="size-5" aria-hidden />}
                title={snapshot.expenses.length === 0 ? 'No expenses yet' : 'Nothing matches'}
                body={snapshot.expenses.length === 0 ? 'Tap the orange button to add the first one.' : 'Try a different filter or search.'}
              />
            </div>
          ) : (
            groups.map(([label, items]) => (
              <section key={label} className="mt-5">
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-muted">{label}</h2>
                  <span className="text-[13px] font-semibold text-muted">
                    {formatMoney(
                      items.reduce((s, e) => s + e.amountMinor, 0),
                      trip.currency,
                    )}
                  </span>
                </div>
                <Card className="divide-y divide-line overflow-hidden p-0">
                  {items.map((e) => (
                    <ExpenseRow key={e.id} expense={e} />
                  ))}
                </Card>
              </section>
            ))
          )}
        </>
      }
    />
  );
}
