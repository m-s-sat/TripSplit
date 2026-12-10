'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BellOff, CheckCheck, Sparkles } from 'lucide-react';
import type { NotificationDto } from '@tripsplit/shared';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card, EmptyState, Skeleton } from '@/components/ui/bits';
import { Main } from '@/components/ui/Landmarks';
import { errorMessage } from '@/lib/api';
import { authHref } from '@/lib/nextPath';
import { flattenPages, unreadIds } from '@/lib/notifications';
import { useMarkAllNotificationsRead, useMarkNotificationsRead, useNotifications, useUnreadCount } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { NOTIFICATIONS_PATH } from './NotificationBell';
import { NotificationItem } from './NotificationItem';

const SKELETON_ROWS = 4;
const CLOCK_TICK_MS = 60_000;

function ListSkeleton() {
  return (
    <Card className="p-0">
      <p role="status" className="sr-only">
        Loading your notifications
      </p>
      <div className="divide-y divide-line" aria-hidden>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className="flex items-start gap-3 px-4 py-3.5">
            <Skeleton className="size-9 rounded-xl" />
            <div className="grid flex-1 gap-1.5">
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function DemoNote({ tripId }: { tripId: string }) {
  return (
    <EmptyState
      titleAs="h2"
      icon={<Sparkles className="size-5" aria-hidden />}
      title="Notifications are for real accounts"
      body="Sign up to get invites from friends and updates when someone adds an expense that includes you."
      action={
        <Link
          href={`/t/${tripId}`}
          className="inline-flex h-10 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink transition hover:border-ink/20"
        >
          Back to the demo
        </Link>
      }
    />
  );
}

function NotificationList() {
  const router = useRouter();
  const query = useNotifications();
  const markRead = useMarkNotificationsRead();
  const [now, setNow] = useState(() => Date.now());
  const items = flattenPages(query.data);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const open = (notification: NotificationDto, href: string | null) => {
    if (notification.readAt === null) markRead.mutate([notification.id]);
    if (href) router.push(href);
  };

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) {
    return (
      <div className="flex items-center gap-3 rounded-[22px] bg-owes-soft p-4">
        <p className="min-w-0 flex-1 text-[13px] font-medium text-owes">{errorMessage(query.error)}</p>
        <Button size="sm" variant="secondary" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState
        titleAs="h2"
        icon={<BellOff className="size-5" aria-hidden />}
        title="You are all caught up"
        body="Trip invites, expenses that include you and payments to you show up here."
      />
    );
  }

  return (
    <>
      <Card className="overflow-hidden p-0">
        <ul aria-label="Notifications" className="divide-y divide-line">
          {items.map((item) => (
            <NotificationItem key={item.id} notification={item} now={now} onOpen={open} />
          ))}
        </ul>
      </Card>
      {query.hasNextPage ? (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            Load more
          </Button>
        </div>
      ) : null}
      <p className="mt-4 px-1 text-center text-[12px] text-faint">
        {unreadIds(items).length === 0 ? 'Everything here is read.' : 'Open a notification to mark it as read.'}
      </p>
    </>
  );
}

function MarkAllRead() {
  const unread = useUnreadCount().data?.unread ?? 0;
  const markAll = useMarkAllNotificationsRead();
  if (unread === 0) return null;
  return (
    <Button size="sm" variant="ghost" loading={markAll.isPending} onClick={() => markAll.mutate()}>
      {markAll.isPending ? null : <CheckCheck className="size-4" aria-hidden />}
      <span className="hidden sm:inline">Mark all as read</span>
      <span className="sm:hidden">Read all</span>
    </Button>
  );
}

export function NotificationsView() {
  const { ready, status, account, demo } = useSession();
  const router = useRouter();
  const mustSignIn = ready && account === null && demo === null && status === 'anonymous';

  useEffect(() => {
    if (mustSignIn) router.replace(authHref('/login', NOTIFICATIONS_PATH));
  }, [mustSignIn, router]);

  const content = account ? <NotificationList /> : ready && demo ? <DemoNote tripId={demo.tripId} /> : <ListSkeleton />;

  return (
    <Main className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-16 sm:max-w-2xl lg:max-w-3xl lg:px-8">
      <PageHeader title="Notifications" action={account ? <MarkAllRead /> : null} />
      <div className="mt-2 lg:mt-6">{content}</div>
    </Main>
  );
}
