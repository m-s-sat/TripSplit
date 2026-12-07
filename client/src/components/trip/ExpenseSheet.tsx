'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import {
  ActivityIndex,
  CATEGORIES,
  CATEGORY_INFO,
  clampToWindow,
  currencyDecimals,
  formatMoney,
  localDateOf,
  localTimeOf,
  minorToInput,
  parseAmountToMinor,
  resolveExpense,
  tripWindow,
  zonedTimeToIso,
  type Category,
  type ExpenseCore,
  type ExpenseDto,
  type ParticipantInput,
  type SplitType,
} from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { SelectField, TextAreaField } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { Avatar, Chip } from '@/components/ui/bits';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { uuid } from '@/lib/id';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { isActiveAt, periodLabel, tripDays } from '@/lib/trip';
import { CATEGORY_ICONS } from './categories';
import { useTripView } from './TripContext';

type Mode = 'ALL' | 'CUSTOM';

interface Draft {
  clientId: string;
  amount: string;
  title: string;
  category: Category;
  paidBy: string;
  date: string;
  time: string;
  stopId: string;
  notes: string;
  mode: Mode;
  splitType: SplitType;
  excluded: string[];
  forced: string[];
  selected: string[];
  weights: Record<string, number>;
  exacts: Record<string, string>;
  isFixed: boolean;
}

function initialDraft(view: ReturnType<typeof useTripView>, expense?: ExpenseDto): Draft {
  const { snapshot, me } = view;
  const { trip } = snapshot;
  const decimals = currencyDecimals(trip.currency);
  if (expense) {
    const rows = expense.participants;
    return {
      clientId: expense.id,
      amount: minorToInput(expense.amountMinor, decimals),
      title: expense.title,
      category: expense.category,
      paidBy: expense.paidByMemberId,
      date: localDateOf(expense.occurredAt, trip.timezone),
      time: localTimeOf(expense.occurredAt, trip.timezone),
      stopId: expense.stopId ?? '',
      notes: expense.notes,
      mode: expense.scope,
      splitType: expense.splitType,
      excluded: rows.filter((p) => p.kind === 'EXCLUDED').map((p) => p.memberId),
      forced: rows.filter((p) => p.kind === 'FORCED_IN').map((p) => p.memberId),
      selected: rows.filter((p) => p.kind !== 'EXCLUDED').map((p) => p.memberId),
      weights: Object.fromEntries(rows.map((p) => [p.memberId, p.weight ?? 1])),
      exacts: Object.fromEntries(rows.map((p) => [p.memberId, p.exactMinor ? minorToInput(p.exactMinor, decimals) : ''])),
      isFixed: expense.isFixed,
    };
  }
  const days = tripDays(trip);
  const today = localDateOf(Date.now(), trip.timezone);
  const first = days[0]?.date ?? today;
  const last = days[days.length - 1]?.date ?? today;
  const date = today < first ? first : today > last ? last : today;
  return {
    clientId: uuid(),
    amount: '',
    title: '',
    category: 'FOOD',
    paidBy: me.id,
    date,
    time: date === today ? localTimeOf(new Date().toISOString(), trip.timezone) : '12:00',
    stopId: '',
    notes: '',
    mode: 'ALL',
    splitType: 'EQUAL',
    excluded: [],
    forced: [],
    selected: snapshot.members.map((m) => m.id),
    weights: {},
    exacts: {},
    isFixed: false,
  };
}

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export function ExpenseSheet({ open, onClose, expense }: { open: boolean; onClose: () => void; expense?: ExpenseDto }) {
  return open ? <ExpenseForm key={expense?.id ?? 'new'} onClose={onClose} expense={expense} /> : null;
}

function ExpenseForm({ onClose, expense }: { onClose: () => void; expense?: ExpenseDto }) {
  const view = useTripView();
  const { snapshot, tripId, members, me, isClosed } = view;
  const { trip } = snapshot;
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(view, expense));
  const [showMore, setShowMore] = useState(Boolean(expense?.notes || expense?.stopId));
  const decimals = currencyDecimals(trip.currency);
  const days = useMemo(() => tripDays(trip), [trip]);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const amountMinor = parseAmountToMinor(draft.amount, decimals) ?? 0;
  const occurredAt = useMemo(() => {
    try {
      return zonedTimeToIso(draft.date, draft.time || '12:00', trip.timezone);
    } catch {
      return new Date().toISOString();
    }
  }, [draft.date, draft.time, trip.timezone]);
  const span = useMemo(() => tripWindow(trip.startDate, trip.endDate, trip.timezone), [trip]);
  const instant = clampToWindow(Date.parse(occurredAt), span);

  const participants = useMemo<ParticipantInput[]>(() => {
    if (draft.mode === 'ALL') {
      return [
        ...draft.excluded.map((memberId) => ({ memberId, kind: 'EXCLUDED' as const })),
        ...draft.forced.filter((id) => !draft.excluded.includes(id)).map((memberId) => ({ memberId, kind: 'FORCED_IN' as const })),
      ];
    }
    return draft.selected.map((memberId) => ({
      memberId,
      kind: draft.forced.includes(memberId) ? ('FORCED_IN' as const) : ('SELECTED' as const),
      weight: draft.splitType === 'SHARES' ? (draft.weights[memberId] ?? 1) : null,
      exactMinor: draft.splitType === 'EXACT' ? (parseAmountToMinor(draft.exacts[memberId] ?? '', decimals) ?? 0) : null,
    }));
  }, [draft, decimals]);

  const core: ExpenseCore = {
    id: draft.clientId,
    amountMinor,
    occurredAt,
    paidByMemberId: draft.paidBy,
    splitType: draft.mode === 'ALL' ? 'EQUAL' : draft.splitType,
    scope: draft.mode,
    isFixed: draft.mode === 'CUSTOM' && draft.isFixed,
    participants,
  };

  const activity = useMemo(
    () =>
      new ActivityIndex(
        snapshot.members.flatMap((m) => m.periods.map((p) => ({ memberId: m.id, activeFrom: p.activeFrom, activeUntil: p.activeUntil }))),
      ),
    [snapshot.members],
  );
  const resolved =
    amountMinor > 0
      ? resolveExpense(
          core,
          snapshot.members.map((m) => m.id),
          activity,
          span,
        )
      : null;
  const exactSum = draft.splitType === 'EXACT' && draft.mode === 'CUSTOM' ? participants.reduce((s, p) => s + (p.exactMinor ?? 0), 0) : 0;

  const problems: string[] = [];
  if (amountMinor <= 0) problems.push('Enter an amount');
  if (draft.title.trim().length === 0) problems.push('Add what it was for');
  if (draft.mode === 'CUSTOM' && draft.selected.length === 0) problems.push('Pick at least one person');
  if (draft.mode === 'CUSTOM' && draft.splitType === 'EXACT' && exactSum !== amountMinor) {
    problems.push(`Amounts add up to ${formatMoney(exactSum, trip.currency)}, not ${formatMoney(amountMinor, trip.currency)}`);
  }
  if (resolved && !resolved.valid && problems.length === 0) problems.push(resolved.reviewReason ?? 'Nobody is included in this split');

  const save = useTripMutation(
    tripId,
    () => {
      const body = {
        title: draft.title.trim(),
        amountMinor,
        category: draft.category,
        occurredAt,
        paidByMemberId: draft.paidBy,
        splitType: core.splitType,
        scope: core.scope,
        isFixed: core.isFixed,
        stopId: draft.stopId || null,
        notes: draft.notes.trim(),
        participants,
      };
      return expense
        ? api.updateExpense(tripId, expense.id, { ...body, version: expense.version })
        : api.createExpense(tripId, { ...body, id: draft.clientId });
    },
    { success: expense ? 'Expense updated' : 'Expense added' },
  );

  const restore = useTripMutation(tripId, (expenseId: string) => api.restoreExpense(tripId, expenseId), { success: 'Expense restored' });
  const remove = useTripMutation(tripId, (expenseId: string) => api.deleteExpense(tripId, expenseId));

  const submit = () => {
    if (problems.length > 0) return;
    save.mutate(undefined, { onSuccess: onClose });
  };

  const destroy = () => {
    if (!expense) return;
    remove.mutate(expense.id, {
      onSuccess: () => {
        onClose();
        toast.show(`Deleted ${expense.title}`, { label: 'Undo', run: () => restore.mutate(expense.id) });
      },
    });
  };

  const reasonFor = (memberId: string): string => {
    const member = members.get(memberId);
    if (!member) return '';
    if (draft.mode === 'ALL' && draft.excluded.includes(memberId)) return 'Left out of this one';
    if (draft.mode === 'CUSTOM' && !draft.selected.includes(memberId)) return 'Not in this split';
    if (!isActiveAt(member, instant)) return `Not on the trip then (${periodLabel(member, trip)})`;
    return 'Not included';
  };

  return (
    <Sheet
      open
      onClose={onClose}
      size="lg"
      title={expense ? 'Edit expense' : 'Add expense'}
      footer={
        <div className="flex items-center gap-2">
          {expense ? (
            <Button variant="danger" onClick={destroy} loading={remove.isPending} disabled={isClosed} aria-label="Delete expense">
              <Trash2 className="size-4" aria-hidden />
            </Button>
          ) : null}
          <div className="min-w-0 flex-1">
            {problems.length > 0 && amountMinor > 0 ? (
              <p className="mb-1 truncate text-[12px] font-medium text-owes">{problems[0]}</p>
            ) : null}
            <Button block size="lg" onClick={submit} loading={save.isPending} disabled={problems.length > 0 || isClosed}>
              {expense ? 'Save changes' : amountMinor > 0 ? `Add ${formatMoney(amountMinor, trip.currency)}` : 'Add expense'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid min-w-0 grid-cols-1 gap-5">
        <div className="min-w-0 rounded-[22px] bg-white px-4 pb-4 pt-3 shadow-[var(--shadow-card)]">
          <label htmlFor="amount" className="text-[12px] font-bold uppercase tracking-[0.1em] text-muted">
            Amount
          </label>
          <div className="mt-1 flex min-w-0 items-baseline gap-2">
            <span className="text-2xl font-bold text-faint">{trip.currency}</span>
            <input
              id="amount"
              data-autofocus
              inputMode="decimal"
              value={draft.amount}
              onChange={(e) => set('amount', e.target.value.replace(/[^\d.,]/g, ''))}
              placeholder="0"
              className="w-full min-w-0 bg-transparent text-[40px] font-extrabold tracking-tight placeholder:text-line focus:outline-none"
              aria-describedby="amount-hint"
            />
          </div>
          <input
            aria-label="What was it for"
            value={draft.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="What was it for?"
            maxLength={80}
            className="mt-2 h-11 w-full rounded-xl bg-paper px-3 text-[15px] font-medium placeholder:text-faint focus:outline-none focus:ring-4 focus:ring-brand/10"
          />
          <div
            className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
            role="group"
            aria-label="Category"
          >
            {CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category];
              return (
                <Chip
                  key={category}
                  selected={draft.category === category}
                  color={CATEGORY_INFO[category].color}
                  onClick={() => set('category', category)}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {CATEGORY_INFO[category].label}
                </Chip>
              );
            })}
          </div>
          <p id="amount-hint" className="sr-only">
            Amount in {trip.currency}
          </p>
        </div>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-[13px] font-semibold text-ink-soft">Paid by</legend>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {snapshot.members.map((m) => (
              <Chip key={m.id} selected={draft.paidBy === m.id} color={m.color} onClick={() => set('paidBy', m.id)}>
                <Avatar name={m.displayName} color={m.color} size={20} />
                {m.id === me.id ? 'You' : m.displayName}
              </Chip>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-[13px] font-semibold text-ink-soft">When</legend>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 sm:mx-0 sm:max-h-[124px] sm:flex-wrap sm:overflow-x-hidden sm:overflow-y-auto sm:px-0">
            {days.map((d) => (
              <Chip key={d.date} selected={draft.date === d.date} onClick={() => set('date', d.date)} color="var(--color-brand)">
                {d.label}
                <span className="font-medium opacity-70">{d.isToday ? 'Today' : d.short}</span>
              </Chip>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input
              type="date"
              aria-label="Date"
              value={draft.date}
              onChange={(e) => e.target.value && set('date', e.target.value)}
              className="h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm focus:border-brand focus:outline-none"
            />
            <input
              type="time"
              aria-label="Time"
              value={draft.time}
              onChange={(e) => set('time', e.target.value)}
              className="h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm focus:border-brand focus:outline-none"
            />
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-[13px] font-semibold text-ink-soft">Split between</legend>
          <div className="grid grid-cols-2 rounded-2xl bg-ink/5 p-1" role="radiogroup" aria-label="Who shares this">
            {(['ALL', 'CUSTOM'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={draft.mode === mode}
                onClick={() => set('mode', mode)}
                className={cn(
                  'h-10 rounded-xl text-sm font-semibold transition',
                  draft.mode === mode ? 'bg-white text-ink shadow-sm' : 'text-muted',
                )}
              >
                {mode === 'ALL' ? 'Everyone there' : 'Choose people'}
              </button>
            ))}
          </div>
          {draft.mode === 'CUSTOM' ? (
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="How to split">
              {(['EQUAL', 'SHARES', 'EXACT'] as const).map((type) => (
                <Chip key={type} selected={draft.splitType === type} onClick={() => set('splitType', type)} color="var(--color-brand)">
                  {type === 'EQUAL' ? 'Equally' : type === 'SHARES' ? 'By shares' : 'Exact amounts'}
                </Chip>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[13px] text-muted">
              Shared by whoever was on the trip at that time. Late joiners and people who left are not charged.
            </p>
          )}

          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[20px] bg-white shadow-[var(--shadow-card)]">
            {snapshot.members.map((m) => {
              const share = resolved?.shares[m.id];
              const activeThen = isActiveAt(m, instant);
              const inCustom = draft.selected.includes(m.id);
              const forced = draft.forced.includes(m.id);
              const eligible =
                draft.mode === 'ALL'
                  ? !draft.excluded.includes(m.id) && (activeThen || forced)
                  : inCustom && (activeThen || forced || draft.isFixed);
              const included = resolved ? share !== undefined : eligible;
              return (
                <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
                  {draft.mode === 'CUSTOM' ? (
                    <input
                      type="checkbox"
                      aria-label={`Include ${m.displayName}`}
                      checked={inCustom}
                      onChange={() => set('selected', toggle(draft.selected, m.id))}
                      className="size-5 accent-[var(--color-brand)]"
                    />
                  ) : (
                    <input
                      type="checkbox"
                      aria-label={`Include ${m.displayName}`}
                      checked={!draft.excluded.includes(m.id) && (activeThen || forced)}
                      onChange={() => {
                        if (!activeThen && !draft.excluded.includes(m.id)) set('forced', toggle(draft.forced, m.id));
                        else set('excluded', toggle(draft.excluded, m.id));
                      }}
                      className="size-5 accent-[var(--color-brand)]"
                    />
                  )}
                  <Avatar name={m.displayName} color={m.color} size={30} dimmed={!included} />
                  <div className="min-w-0 flex-1">
                    <p className={cn('truncate text-[14px] font-semibold', !included && 'text-muted')}>
                      {m.id === me.id ? 'You' : m.displayName}
                    </p>
                    {!included ? (
                      <p className="truncate text-[12px] text-faint">{reasonFor(m.id)}</p>
                    ) : !activeThen ? (
                      <p className="flex items-center gap-1 text-[12px] text-saffron">
                        <AlertTriangle className="size-3" aria-hidden /> Included though not there yet
                      </p>
                    ) : null}
                    {draft.mode === 'CUSTOM' && inCustom && !activeThen && !draft.isFixed ? (
                      <button
                        type="button"
                        onClick={() => set('forced', toggle(draft.forced, m.id))}
                        className="mt-0.5 text-[12px] font-semibold text-brand"
                      >
                        {forced ? 'Only if they were there' : 'Include anyway'}
                      </button>
                    ) : null}
                  </div>
                  {draft.mode === 'CUSTOM' && inCustom && draft.splitType === 'SHARES' ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Fewer shares for ${m.displayName}`}
                        onClick={() => set('weights', { ...draft.weights, [m.id]: Math.max(1, (draft.weights[m.id] ?? 1) - 1) })}
                        className="size-7 rounded-lg bg-paper font-bold"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{draft.weights[m.id] ?? 1}</span>
                      <button
                        type="button"
                        aria-label={`More shares for ${m.displayName}`}
                        onClick={() => set('weights', { ...draft.weights, [m.id]: Math.min(20, (draft.weights[m.id] ?? 1) + 1) })}
                        className="size-7 rounded-lg bg-paper font-bold"
                      >
                        +
                      </button>
                    </div>
                  ) : null}
                  {draft.mode === 'CUSTOM' && inCustom && draft.splitType === 'EXACT' ? (
                    <input
                      inputMode="decimal"
                      aria-label={`Amount for ${m.displayName}`}
                      value={draft.exacts[m.id] ?? ''}
                      onChange={(e) => set('exacts', { ...draft.exacts, [m.id]: e.target.value.replace(/[^\d.,]/g, '') })}
                      placeholder="0"
                      className="h-9 w-24 rounded-lg border border-line px-2 text-right text-sm font-semibold focus:border-brand focus:outline-none"
                    />
                  ) : (
                    <span className={cn('text-sm font-bold tabular-nums', !included && 'text-faint')}>
                      {resolved ? formatMoney(included ? (share ?? 0) : 0, trip.currency) : null}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {draft.mode === 'CUSTOM' ? (
            <label className="mt-3 flex items-start gap-2.5 text-[13px] text-muted">
              <input
                type="checkbox"
                checked={draft.isFixed}
                onChange={(e) => set('isFixed', e.target.checked)}
                className="mt-0.5 size-4 accent-[var(--color-brand)]"
              />
              <span>
                <span className="font-semibold text-ink">Booked for exactly these people.</span> Ignore join and leave dates, for things
                like a hotel booked in advance.
              </span>
            </label>
          ) : null}
        </fieldset>

        <div>
          <button
            type="button"
            className="text-[13px] font-semibold text-brand"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
          >
            {showMore ? 'Hide extra details' : 'Add stop or note'}
          </button>
          {showMore ? (
            <div className="mt-3 grid gap-3">
              <SelectField label="Stop on the route" value={draft.stopId} onChange={(e) => set('stopId', e.target.value)}>
                <option value="">Not linked to a stop</option>
                {snapshot.stops.map((stop) => (
                  <option key={stop.id} value={stop.id}>
                    {stop.name}
                  </option>
                ))}
              </SelectField>
              <TextAreaField
                label="Note"
                value={draft.notes}
                onChange={(e) => set('notes', e.target.value)}
                maxLength={500}
                placeholder="Bill number, who booked it, anything useful"
              />
            </div>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}
