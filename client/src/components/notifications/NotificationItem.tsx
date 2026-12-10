'use client';

import {
  HandCoins,
  Lock,
  LockOpen,
  LogOut,
  MailPlus,
  Receipt,
  Send,
  Trash2,
  UserRoundCheck,
  UserRoundPlus,
  UserRoundX,
  type LucideIcon,
} from 'lucide-react';
import { describeNotification, isActionableInvite, notificationHref, type NotificationDto, type NotificationType } from '@tripsplit/shared';
import { cn } from '@/lib/cn';
import { inviteNote, notificationAge } from '@/lib/notifications';
import { InvitationActions } from './InvitationActions';

type IconTone = 'brand' | 'gets' | 'owes' | 'warn' | 'neutral';

const TONES: Record<IconTone, string> = {
  brand: 'bg-brand-soft text-brand',
  gets: 'bg-gets-soft text-gets',
  owes: 'bg-owes-soft text-owes',
  warn: 'bg-saffron-soft text-saffron',
  neutral: 'bg-ink/5 text-ink-soft',
};

const LOOKS: Record<NotificationType, { icon: LucideIcon; tone: IconTone }> = {
  TRIP_INVITE: { icon: MailPlus, tone: 'brand' },
  INVITE_ACCEPTED: { icon: UserRoundCheck, tone: 'gets' },
  INVITE_DECLINED: { icon: UserRoundX, tone: 'neutral' },
  MEMBER_JOINED: { icon: UserRoundPlus, tone: 'brand' },
  MEMBER_EXITED: { icon: LogOut, tone: 'neutral' },
  EXPENSE_ADDED: { icon: Receipt, tone: 'warn' },
  PAYMENT_RECEIVED: { icon: HandCoins, tone: 'gets' },
  PAYMENT_SENT: { icon: Send, tone: 'brand' },
  TRIP_CLOSED: { icon: Lock, tone: 'neutral' },
  TRIP_REOPENED: { icon: LockOpen, tone: 'brand' },
  TRIP_DELETED: { icon: Trash2, tone: 'owes' },
};

interface NotificationItemProps {
  notification: NotificationDto;
  now: number;
  onOpen: (notification: NotificationDto, href: string | null) => void;
}

export function NotificationItem({ notification, now, onOpen }: NotificationItemProps) {
  const look = LOOKS[notification.type];
  const unread = notification.readAt === null;
  const href = notificationHref(notification);
  const interactive = unread || href !== null;
  const text = describeNotification(notification);
  const note = inviteNote(notification);
  const body = (
    <>
      <span className="sr-only">{unread ? 'Unread. ' : ''}</span>
      <span className={cn('block text-[14px] leading-snug', unread ? 'font-semibold text-ink' : 'text-ink-soft')}>{text}</span>
      <span className="mt-0.5 block text-[12px] text-faint">
        <time dateTime={notification.createdAt}>{notificationAge(notification.createdAt, now)}</time>
      </span>
    </>
  );

  return (
    <li className={cn('flex items-start gap-3 px-4 py-3.5 transition', unread && 'bg-brand-soft/40')}>
      <span className={cn('mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl', TONES[look.tone])} aria-hidden>
        <look.icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        {interactive ? (
          <button
            type="button"
            onClick={() => onOpen(notification, href)}
            className="-m-1 block w-[calc(100%+0.5rem)] rounded-xl p-1 text-left transition hover:bg-ink/5"
          >
            {body}
          </button>
        ) : (
          <div>{body}</div>
        )}
        {isActionableInvite(notification) && notification.invitation ? (
          <div className="mt-2.5">
            <InvitationActions invitationId={notification.invitation.id} tripName={notification.tripName} />
          </div>
        ) : note ? (
          <p className="mt-1.5 text-[12px] font-semibold text-muted">{note}</p>
        ) : null}
      </div>
      {unread ? <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" aria-hidden /> : null}
    </li>
  );
}
