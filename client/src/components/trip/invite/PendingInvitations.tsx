'use client';

import { useId, useState } from 'react';
import type { PendingInvitationDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/bits';
import { notificationAge } from '@/lib/notifications';
import { avatarColor } from '@/lib/search';
import type { TripInvitations } from './useTripInvitations';

const AVATAR_SIZE = 32;

interface PendingInvitationsProps {
  invitations: PendingInvitationDto[];
  controls: TripInvitations;
}

export function PendingInvitations({ invitations, controls }: PendingInvitationsProps) {
  const headingId = useId();
  const [now] = useState(() => Date.now());
  if (invitations.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className="mt-4">
      <h4 id={headingId} className="mb-2 px-1 text-[12px] font-bold uppercase tracking-[0.12em] text-muted">
        Waiting for a reply
      </h4>
      <ul className="divide-y divide-line rounded-[22px] bg-white px-4 shadow-[var(--shadow-card)]">
        {invitations.map((invitation) => {
          const { invitee } = invitation;
          const cancelling = controls.cancellingId === invitation.id;
          return (
            <li key={invitation.id} className="flex items-center gap-3 py-2.5">
              <Avatar name={invitee.name} color={avatarColor(invitee.id)} size={AVATAR_SIZE} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold">
                  {invitee.name} <span className="font-normal text-muted">@{invitee.username}</span>
                </p>
                <p className="truncate text-[12px] text-muted">
                  Invited by {invitation.invitedBy} · {notificationAge(invitation.createdAt, now)}
                </p>
              </div>
              {invitation.canCancel ? (
                <Button
                  size="sm"
                  variant="ghost"
                  loading={cancelling}
                  disabled={controls.cancellingId !== null}
                  onClick={() => controls.cancel({ invitationId: invitation.id, username: invitee.username })}
                  aria-label={`Cancel the invite to ${invitee.name}, @${invitee.username}`}
                >
                  {cancelling ? null : 'Cancel'}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
