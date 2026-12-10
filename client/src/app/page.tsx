'use client';

import { FeatureGrid } from '@/components/home/FeatureGrid';
import { HomeHeader } from '@/components/home/HomeHeader';
import { HomeHero } from '@/components/home/HomeHero';
import { HowItWorks } from '@/components/home/HowItWorks';
import { JoinCodeForm } from '@/components/home/JoinCodeForm';
import { PendingInvites } from '@/components/home/PendingInvites';
import { YourTrips } from '@/components/home/YourTrips';
import { Main } from '@/components/ui/Landmarks';
import { useSession } from '@/lib/session';

export default function HomePage() {
  const { viewer, ready } = useSession();
  const signedIn = ready && viewer !== null;

  return (
    <Main className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))] sm:max-w-2xl lg:max-w-6xl lg:px-8">
      <HomeHeader />
      <HomeHero />

      <div className="mt-4 flex flex-col lg:mt-10 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10">
        <aside className="order-first grid gap-4 lg:sticky lg:top-6 lg:order-none lg:col-start-2 lg:row-start-1">
          <JoinCodeForm />
          <HowItWorks />
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:[&>*:first-child]:mt-0">
          {signedIn ? (
            <>
              <PendingInvites />
              <YourTrips />
            </>
          ) : null}
          <FeatureGrid />
        </div>
      </div>
    </Main>
  );
}
