'use client';

import { useRouter } from 'next/navigation';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/api';
import { useAcceptInvitation, useDeclineInvitation } from '@/lib/queries';

interface InvitationActionsProps {
  invitationId: string;
  tripName: string;
  block?: boolean;
}

export function InvitationActions({ invitationId, tripName, block = false }: InvitationActionsProps) {
  const router = useRouter();
  const toast = useToast();
  const accept = useAcceptInvitation();
  const decline = useDeclineInvitation();
  const busy = accept.isPending || decline.isPending;

  const onAccept = () =>
    accept.mutate(invitationId, {
      onSuccess: (result) => {
        toast.show(`You joined ${tripName}`);
        router.push(`/t/${result.tripId}`);
      },
      onError: (error) => toast.error(errorMessage(error)),
    });

  const onDecline = () =>
    decline.mutate(invitationId, {
      onSuccess: () => toast.info(`You declined the invite to ${tripName}`),
      onError: (error) => toast.error(errorMessage(error)),
    });

  return (
    <div className={block ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap gap-2'}>
      <Button
        size="sm"
        block={block}
        loading={accept.isPending}
        disabled={busy}
        onClick={onAccept}
        aria-label={`Accept the invite to ${tripName}`}
      >
        {accept.isPending ? null : <Check className="size-4" aria-hidden />}
        Accept
      </Button>
      <Button
        size="sm"
        variant="secondary"
        block={block}
        loading={decline.isPending}
        disabled={busy}
        onClick={onDecline}
        aria-label={`Decline the invite to ${tripName}`}
      >
        {decline.isPending ? null : <X className="size-4" aria-hidden />}
        Decline
      </Button>
    </div>
  );
}
