import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FormPage } from '@/components/FormPage';
import { AuthSkeleton } from '@/components/auth/AuthBits';
import { SignupView } from '@/components/auth/SignupView';

export const metadata: Metadata = { title: 'Create your account' };

export default function SignupPage() {
  return (
    <FormPage
      title="Sign up"
      headline={
        <>
          One account.
          <br />
          <span className="text-saffron-bright">Every trip together.</span>
        </>
      }
      points={[
        'Start trips and join your group with a code or a link',
        'Friends can find you by username or email',
        'Trips you started on this device move into your account',
      ]}
    >
      <Suspense fallback={<AuthSkeleton />}>
        <SignupView />
      </Suspense>
    </FormPage>
  );
}
