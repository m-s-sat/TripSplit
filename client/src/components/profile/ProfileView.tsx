'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LogOut, Sparkles } from 'lucide-react';
import type { AccountDto } from '@tripsplit/shared';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/bits';
import { Main } from '@/components/ui/Landmarks';
import { authStore } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { AccountCard } from './AccountCard';
import { ProfileForm } from './ProfileForm';
import { TripHistory } from './TripHistory';

export const PROFILE_LOGIN_URL = '/login?next=/profile';
export const SIGNUP_URL = '/signup';

interface SignedInProps {
  account: AccountDto;
  signingOut: boolean;
  onSignOut: () => void;
}

function SignedIn({ account, signingOut, onSignOut }: SignedInProps) {
  return (
    <div className="mt-2 flex flex-col gap-8 lg:mt-6 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-10">
      <div className="grid gap-4 lg:sticky lg:top-20">
        <AccountCard account={account} />
        <ProfileForm key={account.id} account={account} />
        <Button variant="secondary" block loading={signingOut} onClick={onSignOut}>
          {signingOut ? null : <LogOut className="size-4" aria-hidden />}
          Sign out
        </Button>
      </div>
      <TripHistory />
    </div>
  );
}

function DemoNote({ tripId }: { tripId: string }) {
  return (
    <div className="mx-auto mt-6 max-w-md">
      <EmptyState
        titleAs="h2"
        icon={<Sparkles className="size-5" aria-hidden />}
        title="Profiles are for real accounts"
        body="You are exploring the demo trip. Sign up to keep your own trips, invite friends by username and see your trip history here."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link
              href={SIGNUP_URL}
              className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-dark"
            >
              Sign up free
            </Link>
            <Link
              href={`/t/${tripId}`}
              className="inline-flex h-10 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink transition hover:border-ink/20"
            >
              Back to the demo
            </Link>
          </div>
        }
      />
    </div>
  );
}

function ProfileSkeleton({ label }: { label: string }) {
  return (
    <div className="mt-2 lg:mt-6">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-10" aria-hidden>
        <div className="grid gap-4">
          <Skeleton className="h-36" />
          <Skeleton className="h-72" />
        </div>
        <div className="grid content-start gap-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-12" />
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-52" />
            <Skeleton className="h-52" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileView() {
  const { ready, status, account, demo } = useSession();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const mustSignIn = ready && account === null && demo === null && status === 'anonymous' && !signingOut;

  useEffect(() => {
    if (mustSignIn) router.replace(PROFILE_LOGIN_URL);
  }, [mustSignIn, router]);

  const signOut = async () => {
    setSigningOut(true);
    await authStore.signOut();
    router.replace('/');
  };

  const content = account ? (
    <SignedIn account={account} signingOut={signingOut} onSignOut={() => void signOut()} />
  ) : ready && demo && !signingOut ? (
    <DemoNote tripId={demo.tripId} />
  ) : (
    <ProfileSkeleton label={signingOut ? 'Signing you out' : mustSignIn ? 'Taking you to sign in' : 'Loading your profile'} />
  );

  return (
    <Main className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-16 sm:max-w-2xl lg:max-w-6xl lg:px-8">
      <PageHeader title="Profile" action={<NotificationBell />} />
      {content}
    </Main>
  );
}
