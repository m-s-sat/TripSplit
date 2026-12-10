'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { normaliseEmail } from '@tripsplit/shared';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/api';
import { api } from '@/lib/session';

const MS_PER_SECOND = 1000;

export interface SentInvite {
  sentAt: number;
  resendAt: number;
}

export interface EmailInvites {
  sent: ReadonlyMap<string, SentInvite>;
  sending: string | null;
  send: (email: string) => void;
}

export function useEmailInvites(tripId: string): EmailInvites {
  const toast = useToast();
  const [sent, setSent] = useState<ReadonlyMap<string, SentInvite>>(() => new Map());

  const mutation = useMutation({
    mutationFn: (email: string) => api.inviteByEmail(tripId, email),
    onSuccess: (result, email) => {
      const sentAt = Date.now();
      const invite: SentInvite = { sentAt, resendAt: sentAt + result.resendInSeconds * MS_PER_SECOND };
      setSent((current) => new Map(current).set(normaliseEmail(email), invite));
      toast.show(`Invite sent to ${result.email}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return {
    sent,
    sending: mutation.isPending ? (mutation.variables ?? null) : null,
    send: (email) => mutation.mutate(email),
  };
}
