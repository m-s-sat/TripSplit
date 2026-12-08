'use client';

import type { ExpenseDto } from '@tripsplit/shared';
import { Sheet } from '@/components/ui/Sheet';
import { AmountCard } from './expense/AmountCard';
import { ExpenseFooter } from './expense/ExpenseFooter';
import { ExtraDetails } from './expense/ExtraDetails';
import { PaidByPicker } from './expense/PaidByPicker';
import { SplitSection } from './expense/SplitSection';
import { useExpenseActions } from './expense/useExpenseActions';
import { useExpenseDraft } from './expense/useExpenseDraft';
import { WhenPicker } from './expense/WhenPicker';
import { useTripView } from './TripContext';

interface ExpenseSheetProps {
  open: boolean;
  onClose: () => void;
  expense?: ExpenseDto;
}

interface ExpenseFormProps {
  onClose: () => void;
  expense?: ExpenseDto;
}

export function ExpenseSheet({ open, onClose, expense }: ExpenseSheetProps) {
  return open ? <ExpenseForm key={expense?.id ?? 'new'} onClose={onClose} expense={expense} /> : null;
}

function ExpenseForm({ onClose, expense }: ExpenseFormProps) {
  const { snapshot, me, isClosed, isAdmin } = useTripView();
  const { trip } = snapshot;
  const form = useExpenseDraft(expense);
  const { draft, set, amountMinor, problems } = form;
  const actions = useExpenseActions({ expense, clientId: draft.clientId, body: form.body, canSave: problems.length === 0, onClose });

  return (
    <Sheet
      open
      onClose={onClose}
      size="lg"
      title={expense ? 'Edit expense' : 'Add expense'}
      footer={
        <ExpenseFooter
          editing={expense !== undefined}
          closed={isClosed}
          amountMinor={amountMinor}
          currency={trip.currency}
          problems={problems}
          saving={actions.saving}
          deleting={actions.deleting}
          onSubmit={actions.submit}
          onDelete={actions.destroy}
        />
      }
    >
      <div className="grid min-w-0 grid-cols-1 gap-5">
        <AmountCard draft={draft} set={set} currency={trip.currency} />
        <PaidByPicker value={draft.paidBy} members={snapshot.members} meId={me.id} onChange={(memberId) => set('paidBy', memberId)} />
        <WhenPicker
          trip={trip}
          date={draft.date}
          time={draft.time}
          onDateChange={(date) => set('date', date)}
          onTimeChange={(time) => set('time', time)}
        />
        <SplitSection form={form} members={snapshot.members} meId={me.id} isAdmin={isAdmin} currency={trip.currency} />
        <ExtraDetails
          initiallyOpen={Boolean(expense?.notes || expense?.stopId)}
          stops={snapshot.stops}
          stopId={draft.stopId}
          notes={draft.notes}
          onStopChange={(stopId) => set('stopId', stopId)}
          onNotesChange={(notes) => set('notes', notes)}
        />
      </div>
    </Sheet>
  );
}
