'use client';

import { useId } from 'react';
import { Lock, Sparkles } from 'lucide-react';
import { Sheet } from '@/components/ui/Sheet';
import { PendingInvitations } from './invite/PendingInvitations';
import { PeopleSearch } from './invite/PeopleSearch';
import { ShareInvite } from './invite/ShareInvite';
import { useEmailInvites, type EmailInvites } from './invite/useEmailInvites';
import { useTripInvitations } from './invite/useTripInvitations';
import { useTripView } from './TripContext';

interface InviteSheetProps {
  open: boolean;
  onClose: () => void;
  code: string;
  tripName: string;
}

interface AddPeopleProps {
  invites: EmailInvites;
}

function AddPeople({ invites }: AddPeopleProps) {
  const { snapshot, isClosed } = useTripView();
  const controls = useTripInvitations();
  const headingId = useId();
  const blocked = isClosed
    ? { icon: Lock, text: 'This trip is closed, so nobody new can join. An admin can reopen it from the report.' }
    : snapshot.trip.isDemo
      ? { icon: Sparkles, text: 'Inviting people by username or email works on your own trips. Start one to invite your friends.' }
      : null;

  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="mb-3 text-[15px] font-bold">
        Invite people
      </h3>
      {blocked ? (
        <p className="flex items-start gap-2 rounded-[22px] bg-white p-4 text-[13px] text-muted shadow-[var(--shadow-card)]">
          <blocked.icon className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          {blocked.text}
        </p>
      ) : (
        <PeopleSearch invites={invites} controls={controls} />
      )}
      <PendingInvitations invitations={snapshot.invitations} controls={controls} />
    </section>
  );
}

export function InviteSheet({ open, onClose, code, tripName }: InviteSheetProps) {
  const { tripId } = useTripView();
  const invites = useEmailInvites(tripId);
  const shareHeadingId = useId();

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Invite your group"
      description="Invite friends by username or email. They join once they accept. Or share the link so anyone can join and pick the day they arrive."
    >
      <AddPeople invites={invites} />
      <section aria-labelledby={shareHeadingId} className="mt-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="h-px flex-1 bg-line" aria-hidden />
          <h3 id={shareHeadingId} className="text-[12px] font-bold uppercase tracking-[0.12em] text-muted">
            Or share the invite link
          </h3>
          <span className="h-px flex-1 bg-line" aria-hidden />
        </div>
        <ShareInvite code={code} tripName={tripName} />
      </section>
    </Sheet>
  );
}
