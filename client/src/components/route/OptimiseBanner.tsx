'use client';

import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/bits';
import { formatKm } from './format';
import type { OrderSuggestion } from './plan';

interface OptimiseBannerProps {
  suggestion: OrderSuggestion;
  pending: boolean;
  onApply: () => void;
}

export function OptimiseBanner({ suggestion, pending, onApply }: OptimiseBannerProps) {
  return (
    <Card className="mt-3 bg-brand-soft shadow-none">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-ink">A shorter order saves about {formatKm(suggestion.currentKm - suggestion.km)}</p>
          <p className="mt-0.5 text-[13px] text-ink-soft">{suggestion.names.join(' → ')}</p>
          <p className="mt-0.5 text-[12px] text-muted">
            {suggestion.method === 'exact' ? 'Checked every possible order' : 'Best order found quickly'}, keeping the start and end fixed.
          </p>
        </div>
      </div>
      <Button size="sm" className="mt-3" block onClick={onApply} loading={pending}>
        Use this order
      </Button>
    </Card>
  );
}
