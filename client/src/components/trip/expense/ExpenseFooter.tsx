'use client';

import { Trash2 } from 'lucide-react';
import { formatMoney } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';

interface ExpenseFooterProps {
  editing: boolean;
  closed: boolean;
  amountMinor: number;
  currency: string;
  problems: string[];
  saving: boolean;
  deleting: boolean;
  onSubmit: () => void;
  onDelete: () => void;
}

function submitLabel(editing: boolean, amountMinor: number, currency: string): string {
  if (editing) return 'Save changes';
  return amountMinor > 0 ? `Add ${formatMoney(amountMinor, currency)}` : 'Add expense';
}

export function ExpenseFooter({
  editing,
  closed,
  amountMinor,
  currency,
  problems,
  saving,
  deleting,
  onSubmit,
  onDelete,
}: ExpenseFooterProps) {
  return (
    <div className="flex items-center gap-2">
      {editing ? (
        <Button variant="danger" onClick={onDelete} loading={deleting} disabled={closed} aria-label="Delete expense">
          <Trash2 className="size-4" aria-hidden />
        </Button>
      ) : null}
      <div className="min-w-0 flex-1">
        {problems.length > 0 && amountMinor > 0 ? <p className="mb-1 truncate text-[12px] font-medium text-owes">{problems[0]}</p> : null}
        <Button block size="lg" onClick={onSubmit} loading={saving} disabled={problems.length > 0 || closed}>
          {submitLabel(editing, amountMinor, currency)}
        </Button>
      </div>
    </div>
  );
}
