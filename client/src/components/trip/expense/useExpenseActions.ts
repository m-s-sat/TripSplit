'use client';

import type { ExpenseDto } from '@tripsplit/shared';
import { useToast } from '@/components/ui/Toast';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { useTripView } from '../TripContext';
import type { ExpenseBody } from './payload';

interface ExpenseActionsInput {
  expense?: ExpenseDto;
  clientId: string;
  body: ExpenseBody;
  canSave: boolean;
  onClose: () => void;
}

export interface ExpenseActions {
  submit: () => void;
  destroy: () => void;
  saving: boolean;
  deleting: boolean;
}

export function useExpenseActions({ expense, clientId, body, canSave, onClose }: ExpenseActionsInput): ExpenseActions {
  const { tripId } = useTripView();
  const toast = useToast();

  const save = useTripMutation(
    tripId,
    () =>
      expense
        ? api.updateExpense(tripId, expense.id, { ...body, version: expense.version })
        : api.createExpense(tripId, { ...body, id: clientId }),
    { success: expense ? 'Expense updated' : 'Expense added' },
  );
  const restore = useTripMutation(tripId, (expenseId: string) => api.restoreExpense(tripId, expenseId), { success: 'Expense restored' });
  const remove = useTripMutation(tripId, (expenseId: string) => api.deleteExpense(tripId, expenseId));

  const submit = () => {
    if (!canSave) return;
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

  return { submit, destroy, saving: save.isPending, deleting: remove.isPending };
}
