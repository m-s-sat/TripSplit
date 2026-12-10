import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FormPage } from '@/components/FormPage';
import { AuthSkeleton } from '@/components/auth/AuthBits';
import { ForgotView } from '@/components/auth/ForgotView';

export const metadata: Metadata = { title: 'Reset your password' };

export default function ForgotPage() {
  return (
    <FormPage
      title="Forgot password"
      headline={
        <>
          Locked out?
          <br />
          <span className="text-saffron-bright">Back in a minute.</span>
        </>
      }
      points={[
        'We email you a 6 digit code',
        'Choose a new password and you are signed in',
        'Other devices are signed out to keep your account safe',
      ]}
    >
      <Suspense fallback={<AuthSkeleton />}>
        <ForgotView />
      </Suspense>
    </FormPage>
  );
}
