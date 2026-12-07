import { countPairwiseDebts, computeLedger, type LedgerInput } from './ledger';
import { dateOfDay, dayNumberOf, tripDayCount, tripWindow } from './time';
import { CATEGORIES, type Category, type ExpenseCore, type MemberLedger, type PlannedTransfer } from './types';

export interface ReportExpense extends ExpenseCore {
  category: Category;
}

export interface ReportInput extends LedgerInput {
  expenses: ReportExpense[];
  startDate: string;
  endDate: string;
  timezone: string;
}

export interface DayBucket {
  key: string;
  label: string;
  date: string | null;
  totalMinor: number;
  byCategory: Record<Category, number>;
}

export interface TripReport {
  totalMinor: number;
  expenseCount: number;
  dayCount: number;
  avgPerDayMinor: number;
  members: Record<string, MemberLedger>;
  byCategory: Array<{ category: Category; totalMinor: number }>;
  byDay: DayBucket[];
  plan: PlannedTransfer[];
  pairwiseDebts: number;
  biggestCategory: Category | null;
  exact: boolean;
}

function emptyCategories(): Record<Category, number> {
  return { STAY: 0, FOOD: 0, TRANSPORT: 0, ACTIVITIES: 0, SHOPPING: 0, OTHER: 0 };
}

export function buildReport(input: ReportInput): TripReport {
  const ledger = computeLedger({ ...input, window: input.window ?? tripWindow(input.startDate, input.endDate, input.timezone) });
  const dayCount = Math.max(1, tripDayCount(input.startDate, input.endDate));
  const categoryTotals = emptyCategories();
  const days: DayBucket[] = Array.from({ length: dayCount }, (_, i) => ({
    key: `day-${i + 1}`,
    label: `Day ${i + 1}`,
    date: dateOfDay(input.startDate, i + 1),
    totalMinor: 0,
    byCategory: emptyCategories(),
  }));
  const before: DayBucket = { key: 'before', label: 'Before', date: null, totalMinor: 0, byCategory: emptyCategories() };
  const after: DayBucket = { key: 'after', label: 'After', date: null, totalMinor: 0, byCategory: emptyCategories() };
  let expenseCount = 0;

  for (const expense of input.expenses) {
    const resolved = ledger.resolved.get(expense.id);
    if (!resolved || !resolved.valid) continue;
    expenseCount += 1;
    categoryTotals[expense.category] += expense.amountMinor;
    const day = dayNumberOf(expense.occurredAt, input.startDate, input.timezone);
    const bucket = day < 1 ? before : day > dayCount ? after : days[day - 1];
    bucket.totalMinor += expense.amountMinor;
    bucket.byCategory[expense.category] += expense.amountMinor;
  }

  const byCategory = CATEGORIES.map((category) => ({ category, totalMinor: categoryTotals[category] }))
    .filter((entry) => entry.totalMinor > 0)
    .sort((a, b) => b.totalMinor - a.totalMinor);

  const byDay = [...(before.totalMinor > 0 ? [before] : []), ...days, ...(after.totalMinor > 0 ? [after] : [])];

  return {
    totalMinor: ledger.totalMinor,
    expenseCount,
    dayCount,
    avgPerDayMinor: Math.round(ledger.totalMinor / dayCount),
    members: ledger.members,
    byCategory,
    byDay,
    plan: ledger.plan,
    pairwiseDebts: countPairwiseDebts(input.expenses, ledger.resolved),
    biggestCategory: byCategory[0]?.category ?? null,
    exact: ledger.exact,
  };
}
