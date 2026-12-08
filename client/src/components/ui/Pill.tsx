import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type PillTone = 'neutral' | 'gets' | 'owes' | 'brand' | 'warn';

const PILL_TONES: Record<PillTone, string> = {
  neutral: 'bg-ink/5 text-ink-soft',
  gets: 'bg-gets-soft text-gets',
  owes: 'bg-owes-soft text-owes',
  brand: 'bg-brand-soft text-brand',
  warn: 'bg-saffron-soft text-saffron',
};

interface PillProps {
  children: ReactNode;
  tone?: PillTone;
}

export function Pill({ children, tone = 'neutral' }: PillProps) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold', PILL_TONES[tone])}>
      {children}
    </span>
  );
}
