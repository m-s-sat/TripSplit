import {
  currencyDecimals,
  localDateOf,
  localTimeOf,
  minorToInput,
  zonedTimeToIso,
  type Category,
  type ExpenseDto,
  type SplitType,
} from '@tripsplit/shared';
import { uuid } from '@/lib/id';
import { tripDays } from '@/lib/trip';
import type { TripView } from '../TripContext';

export type SplitMode = 'ALL' | 'CUSTOM';

export const DEFAULT_TIME = '12:00';
export const DEFAULT_CATEGORY: Category = 'FOOD';
export const DEFAULT_SHARES = 1;
export const MIN_SHARES = 1;
export const MAX_SHARES = 20;

const NON_AMOUNT_CHARS = /[^\d.,]/g;

export interface ExpenseDraft {
  clientId: string;
  amount: string;
  title: string;
  category: Category;
  paidBy: string;
  date: string;
  time: string;
  stopId: string;
  notes: string;
  mode: SplitMode;
  splitType: SplitType;
  excluded: string[];
  forced: string[];
  selected: string[];
  weights: Record<string, number>;
  exacts: Record<string, string>;
  isFixed: boolean;
}

export type DraftSetter = <K extends keyof ExpenseDraft>(key: K, value: ExpenseDraft[K]) => void;

type DraftSource = Pick<TripView, 'snapshot' | 'me'>;

export function cleanAmountInput(value: string): string {
  return value.replace(NON_AMOUNT_CHARS, '');
}

export function toggleId(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

function draftFromExpense(expense: ExpenseDto, { snapshot }: DraftSource): ExpenseDraft {
  const { trip } = snapshot;
  const decimals = currencyDecimals(trip.currency);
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
    weights: Object.fromEntries(rows.map((p) => [p.memberId, p.weight ?? DEFAULT_SHARES])),
    exacts: Object.fromEntries(rows.map((p) => [p.memberId, p.exactMinor ? minorToInput(p.exactMinor, decimals) : ''])),
    isFixed: expense.isFixed,
  };
}

function blankDraft({ snapshot, me }: DraftSource): ExpenseDraft {
  const { trip } = snapshot;
  const days = tripDays(trip);
  const today = localDateOf(Date.now(), trip.timezone);
  const first = days[0]?.date ?? today;
  const last = days[days.length - 1]?.date ?? today;
  const date = today < first ? first : today > last ? last : today;
  return {
    clientId: uuid(),
    amount: '',
    title: '',
    category: DEFAULT_CATEGORY,
    paidBy: me.id,
    date,
    time: date === today ? localTimeOf(new Date().toISOString(), trip.timezone) : DEFAULT_TIME,
    stopId: '',
    notes: '',
    mode: 'ALL',
    splitType: 'EQUAL',
    excluded: [],
    forced: [],
    selected: snapshot.members.filter((m) => m.exitedAt === null).map((m) => m.id),
    weights: {},
    exacts: {},
    isFixed: false,
  };
}

export function initialDraft(source: DraftSource, expense?: ExpenseDto): ExpenseDraft {
  return expense ? draftFromExpense(expense, source) : blankDraft(source);
}

export function occurredAtOf(draft: ExpenseDraft, timeZone: string): string {
  try {
    return zonedTimeToIso(draft.date, draft.time || DEFAULT_TIME, timeZone);
  } catch {
    return new Date().toISOString();
  }
}
