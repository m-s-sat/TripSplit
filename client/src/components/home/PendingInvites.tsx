'use client';

import { ArrowRight, MailPlus } from 'lucide-react';
import type { InvitationDto } from '@tripsplit/shared';
import { InvitationActions } from '@/components/notifications/InvitationActions';
import { formatDateRange } from '@/components/profile/history';
import { SectionTitle } from '@/components/ui/bits';
import { invitedBy } from '@/lib/notifications';
import { useMyInvitations } from '@/lib/queries';
import { peopleCount } from '@/lib/search';

function InviteCard({ invitation }: { invitation: InvitationDto }) {
  const { trip } = invitation;
  return (
    <article className="flex h-full flex-col rounded-[22px] bg-card p-4 shadow-[var(--shadow-card)] ring-1 ring-brand/15">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand" aria-hidden>
          <MailPlus className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[16px] font-bold leading-snug">{trip.name}</h3>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[13px] text-muted">
            <span className="truncate">{trip.originLabel}</span>
            <ArrowRight className="size-3 shrink-0" aria-hidden />
            <span className="truncate">{trip.destinationLabel}</span>
          </p>
          <p className="text-[13px] text-muted">
            {formatDateRange(trip.startDate, trip.endDate)} · {peopleCount(trip.memberCount)}
          </p>
        </div>
      </div>
      <p className="mt-3 text-[13px] text-ink-soft">{invitedBy(invitation)}</p>
      <div className="mt-auto pt-3">
        <InvitationActions invitationId={invitation.id} tripName={trip.name} block />
      </div>
    </article>
  );
}

export function PendingInvites() {
  const invitations = useMyInvitations();
  const list = invitations.data ?? [];
  if (list.length === 0) return null;

  return (
    <section aria-label="Trip invites" className="lg:[&>*:first-child]:mt-0">
      <SectionTitle>{list.length === 1 ? 'You are invited' : `You are invited to ${list.length} trips`}</SectionTitle>
      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map((invitation) => (
          <li key={invitation.id}>
            <InviteCard invitation={invitation} />
          </li>
        ))}
      </ul>
    </section>
  );
}
