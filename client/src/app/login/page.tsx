import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FormPage } from '@/components/FormPage';
import { AuthSkeleton } from '@/components/auth/AuthBits';
import { LoginView } from '@/components/auth/LoginView';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <FormPage
      title="Sign in"
      headline={
        <>
          Welcome back.
          <br />
          <span className="text-saffron-bright">Your trips are waiting.</span>
        </>
      }
      points={[
        'Every trip you are part of, on any device',
        'Sign in with your password, an email code or Google',
        'Friends can add you to trips by your username',
      ]}
    >
      <Suspense fallback={<AuthSkeleton />}>
        <LoginView />
      </Suspense>
    </FormPage>
  );
}
