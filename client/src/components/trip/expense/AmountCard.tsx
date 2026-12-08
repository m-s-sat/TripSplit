'use client';

import { ChoiceChips } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { cleanAmountInput, type DraftSetter, type ExpenseDraft } from './draft';
import { CATEGORY_OPTIONS, CHIP_ROW } from './options';

const TITLE_MAX_LENGTH = 80;

interface AmountCardProps {
  draft: ExpenseDraft;
  set: DraftSetter;
  currency: string;
}

export function AmountCard({ draft, set, currency }: AmountCardProps) {
  return (
    <div className="min-w-0 rounded-[22px] bg-white px-4 pb-4 pt-3 shadow-[var(--shadow-card)]">
      <label htmlFor="amount" className="text-[12px] font-bold uppercase tracking-[0.1em] text-muted">
        Amount
      </label>
      <div className="mt-1 flex min-w-0 items-baseline gap-2">
        <span className="text-2xl font-bold text-faint">{currency}</span>
        <input
          id="amount"
          data-autofocus
          inputMode="decimal"
          value={draft.amount}
          onChange={(e) => set('amount', cleanAmountInput(e.target.value))}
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
        maxLength={TITLE_MAX_LENGTH}
        className="mt-2 h-11 w-full rounded-xl bg-paper px-3 text-[15px] font-medium placeholder:text-faint focus:outline-none focus:ring-4 focus:ring-brand/10"
      />
      <ChoiceChips
        label="Category"
        value={draft.category}
        options={CATEGORY_OPTIONS}
        onChange={(category) => set('category', category)}
        className={cn(CHIP_ROW, 'mt-3')}
      />
      <p id="amount-hint" className="sr-only">
        Amount in {currency}
      </p>
    </div>
  );
}
