'use client';

import { MailCheck, MailPlus, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { emailInviteNote, secondsUntil } from '@/lib/search';
import { useNow } from './timing';
import type { SentInvite } from './useEmailInvites';

interface EmailInviteCardProps {
  email: string;
  invite: SentInvite | undefined;
  sending: boolean;
  onSend: (email: string) => void;
}

interface InviteTitleProps {
  email: string;
  invite: SentInvite | undefined;
}

function InviteTitle({ email, invite }: InviteTitleProps) {
  const address = <span className="break-all">{email}</span>;
  if (!invite) return <>No TripSplit account uses {address}</>;
  return <>Invite sent to {address}</>;
}

export function EmailInviteCard({ email, invite, sending, onSend }: EmailInviteCardProps) {
  const now = useNow(invite !== undefined);
  const wait = invite ? secondsUntil(invite.resendAt, Math.max(now, invite.sentAt)) : 0;
  const Icon = invite ? MailCheck : MailPlus;

  return (
    <div className="rounded-[22px] bg-white p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold">
            <InviteTitle email={email} invite={invite} />
          </p>
          <p className="mt-0.5 text-[13px] text-muted">{emailInviteNote(invite !== undefined, wait)}</p>
        </div>
      </div>
      <Button
        block
        className="mt-4"
        variant={invite ? 'secondary' : 'primary'}
        loading={sending}
        disabled={wait > 0}
        onClick={() => onSend(email)}
      >
        <Send className="size-4" aria-hidden />
        {invite ? 'Send again' : 'Send invite'}
      </Button>
    </div>
  );
}
