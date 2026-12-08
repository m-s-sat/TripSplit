'use client';

import { AlertTriangle } from 'lucide-react';
import { formatMoney, type ExpenseDto } from '@tripsplit/shared';
import { cn } from '@/lib/cn';
import { dayLabelOf, nameOf } from '@/lib/trip';
import { CategoryBadge } from './categories';
import { useTripView } from './TripContext';

export function ExpenseRow({ expense }: { expense: ExpenseDto }) {
  const { snapshot, members, me, openExpense } = useTripView();
  const { trip } = snapshot;
  const myShare = expense.shares[me.id] ?? 0;
  const paidByMe = expense.paidByMemberId === me.id;
  const people = Object.keys(expense.shares).length;
  let note: { text: string; tone: string };
  if (paidByMe && expense.amountMinor - myShare > 0)
    note = { text: `you lent ${formatMoney(expense.amountMinor - myShare, trip.currency)}`, tone: 'text-gets' };
  else if (paidByMe) note = { text: 'only you', tone: 'text-muted' };
  else if (myShare > 0) note = { text: `your share ${formatMoney(myShare, trip.currency)}`, tone: 'text-owes' };
  else note = { text: 'not included', tone: 'text-faint' };

  return (
    <button
      type="button"
      onClick={() => openExpense(expense)}
      className="flex w-full items-center gap-3 px-3 py-3 text-left transition hover:bg-paper/60"
    >
      <CategoryBadge category={expense.category} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[15px] font-semibold">{expense.title}</span>
          {expense.needsReview ? (
            <AlertTriangle className="size-3.5 shrink-0 text-saffron" role="img" aria-label={expense.reviewReason ?? 'Needs a look'} />
          ) : null}
        </span>
        <span className="block truncate text-[12px] text-muted">
          {nameOf(members, expense.paidByMemberId, me.id)} paid · {dayLabelOf(expense.occurredAt, trip)} · {people}{' '}
          {people === 1 ? 'person' : 'people'}
        </span>
      </span>
      <span className="text-right">
        <span className="block text-[15px] font-bold tabular-nums">{formatMoney(expense.amountMinor, trip.currency)}</span>
        <span className={cn('block text-[12px] font-medium', note.tone)}>{note.text}</span>
      </span>
    </button>
  );
}

export function timeAgo(iso: string): string {
  const seconds = Math.round((Date.parse(iso) - Date.now()) / 1000);
  const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const abs = Math.abs(seconds);
  if (abs < 60) return 'just now';
  if (abs < 3600) return format.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return format.format(Math.round(seconds / 3600), 'hour');
  return format.format(Math.round(seconds / 86400), 'day');
}
