'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { OTP_LENGTH, loginSchema, looksLikeEmail, otpLoginSchema, otpRequestSchema, type OtpSentDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Card } from '@/components/ui/bits';
import { useToast } from '@/components/ui/Toast';
import { clearAuthDraft, draftFromIdentifier, readAuthDraft, setAuthDraft, type AuthDraft, type GoogleSignupTicket } from '@/lib/authDraft';
import { NO_ACCOUNT_MESSAGE, expiryText, isAccountMissing, splitApiError } from '@/lib/authFlow';
import { issuesToFields } from '@/lib/forms';
import { authHref, safeNext } from '@/lib/nextPath';
import { api, useSession } from '@/lib/session';
import { AuthDivider, AuthIntro, AuthSkeleton, FormAlert, LiveStatus, NoticeBanner } from './AuthBits';
import { CodeField, PasswordField, ResendCode, TextButton } from './fields';
import { GOOGLE_ENABLED, GoogleButton } from './GoogleButton';
import { focusFirstInvalid, guestToken, useCountdown, useFinishSignIn, useSignedInRedirect } from './hooks';
import { useGoogleAuth } from './useGoogleAuth';

type Mode = 'password' | 'code';

const PASSWORD_FIELDS = ['identifier', 'password'] as const;
const EMAIL_FIELDS = ['email'] as const;
const CODE_FIELDS = ['code'] as const;

export function LoginView() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const email = params.get('email') ?? '';
  const status = useSignedInRedirect(next);
  const { notice } = useSession();
  return (
    <div className="mt-2 grid gap-4">
      <NoticeBanner notice={notice} />
      {status === 'anonymous' ? <LoginForm next={next} initialEmail={email} /> : <AuthSkeleton />}
    </div>
  );
}

function LoginForm({ next, initialEmail }: { next: string; initialEmail: string }) {
  const router = useRouter();
  const toast = useToast();
  const finish = useFinishSignIn(next);
  const countdown = useCountdown();
  const [draft] = useState(() => readAuthDraft('login'));
  const [mode, setMode] = useState<Mode>('password');
  const [identifier, setIdentifier] = useState(draft?.identifier ?? initialEmail);
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState(() => {
    const candidate = draft?.identifier ?? initialEmail;
    return looksLikeEmail(candidate) ? candidate.trim() : '';
  });
  const [sent, setSent] = useState<OtpSentDto | null>(null);
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const identifierInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  const signupHref = authHref('/signup', next);
  const forgotHref = authHref('/forgot', next);

  useEffect(() => {
    clearAuthDraft('login');
  }, []);

  useEffect(() => {
    if (sent) codeInput.current?.focus();
  }, [sent]);

  const onGoogleSignup = useCallback(
    (ticket: GoogleSignupTicket) => {
      setAuthDraft('signup', { google: ticket });
      router.push(signupHref);
    },
    [router, signupHref],
  );
  const google = useGoogleAuth(next, onGoogleSignup);

  const fail = (error: unknown, form: HTMLFormElement | null, visible: readonly string[], prefill: AuthDraft) => {
    if (isAccountMissing(error)) {
      setAuthDraft('signup', prefill);
      toast.info(NO_ACCOUNT_MESSAGE);
      router.push(signupHref);
      return;
    }
    const split = splitApiError(error, visible);
    setErrors(split.fields);
    setFormError(split.message);
    focusFirstInvalid(form);
  };

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError(null);
    const parsed = loginSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const session = await api.login({ identifier: parsed.data.identifier, password: parsed.data.password, guestToken: guestToken() });
      finish(session, { method: 'password' });
    } catch (error) {
      fail(error, form, PASSWORD_FIELDS, draftFromIdentifier(identifier, password));
      setBusy(false);
    }
  };

  const sendCode = async (form: HTMLFormElement | null) => {
    setFormError(null);
    const parsed = otpRequestSchema.safeParse({ email, purpose: 'LOGIN' });
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const result = await api.requestOtp(parsed.data);
      setSent(result);
      setCode('');
      countdown.start(result.resendInSeconds);
      setStatus(`We emailed a ${OTP_LENGTH} digit code to ${result.email}`);
    } catch (error) {
      fail(error, form, sent ? [] : EMAIL_FIELDS, { email: parsed.data.email });
    } finally {
      setBusy(false);
    }
  };

  const requestCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendCode(event.currentTarget);
  };

  const verify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sent) return;
    const form = event.currentTarget;
    setFormError(null);
    const parsed = otpLoginSchema.safeParse({ email: sent.email, code });
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const session = await api.loginWithOtp({ email: sent.email, code: parsed.data.code, guestToken: guestToken() });
      finish(session, { method: 'email_code' });
    } catch (error) {
      fail(error, form, CODE_FIELDS, { email: sent.email });
      setBusy(false);
    }
  };

  const reset = () => {
    setErrors({});
    setFormError(null);
    setStatus('');
  };

  const switchToCode = () => {
    reset();
    if (looksLikeEmail(identifier)) setEmail(identifier.trim());
    setMode('code');
    window.requestAnimationFrame(() => emailInput.current?.focus());
  };

  const switchToPassword = () => {
    reset();
    setSent(null);
    setCode('');
    if (!identifier.trim() && email.trim()) setIdentifier(email.trim());
    setMode('password');
    window.requestAnimationFrame(() => identifierInput.current?.focus());
  };

  const changeEmail = () => {
    reset();
    setSent(null);
    setCode('');
    window.requestAnimationFrame(() => emailInput.current?.focus());
  };

  const carryToSignup = () => {
    const typed = mode === 'password' ? identifier : email;
    if (typed.trim()) setAuthDraft('signup', draftFromIdentifier(typed));
  };

  const carryToForgot = () => {
    const typed = mode === 'password' ? identifier : email;
    if (looksLikeEmail(typed)) setAuthDraft('forgot', { email: typed.trim() });
  };

  return (
    <>
      <LiveStatus message={status} />
      <AuthIntro title={sent ? 'Check your email' : 'Welcome back'}>
        {sent ? 'Enter the code we sent to sign in.' : 'Sign in to see your trips, balances and settle ups on any device.'}
      </AuthIntro>
      <Card className="grid gap-4 p-5">
        {GOOGLE_ENABLED && !sent ? (
          <>
            <GoogleButton text="signin_with" onCredential={(credential) => void google.handle(credential)} busy={google.busy} />
            <FormAlert message={google.error} />
            <AuthDivider label="or" />
          </>
        ) : null}

        {mode === 'password' ? (
          <form onSubmit={signIn} noValidate className="grid gap-4">
            <TextField
              ref={identifierInput}
              label="Username or email"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={254}
              error={errors.identifier}
            />
            <div className="grid gap-1">
              <PasswordField
                label="Password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                maxLength={128}
                error={errors.password}
              />
              <Link
                href={forgotHref}
                onClick={carryToForgot}
                className="justify-self-end rounded-lg px-1 py-1 text-[13px] font-semibold text-brand hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <FormAlert message={formError} />
            <Button type="submit" size="lg" block loading={busy}>
              Sign in
            </Button>
            <div className="flex justify-center">
              <TextButton onClick={switchToCode}>Email me a code instead</TextButton>
            </div>
          </form>
        ) : sent ? (
          <form onSubmit={verify} noValidate className="grid gap-4">
            <CodeField
              ref={codeInput}
              value={code}
              onChange={setCode}
              error={errors.code}
              hint={`Sent to ${sent.email}. ${expiryText(sent.expiresInSeconds)}`}
            />
            <FormAlert message={formError} />
            <Button type="submit" size="lg" block loading={busy}>
              Sign in
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TextButton onClick={changeEmail}>Use a different email</TextButton>
              <ResendCode remaining={countdown.remaining} busy={busy} onResend={() => void sendCode(null)} />
            </div>
          </form>
        ) : (
          <form onSubmit={requestCode} noValidate className="grid gap-4">
            <TextField
              ref={emailInput}
              label="Email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              error={errors.email}
              hint={`We will email you a ${OTP_LENGTH} digit code to sign in.`}
            />
            <FormAlert message={formError} />
            <Button type="submit" size="lg" block loading={busy}>
              Email me a code
            </Button>
            <div className="flex justify-center">
              <TextButton onClick={switchToPassword}>Use my password instead</TextButton>
            </div>
          </form>
        )}
      </Card>
      <p className="text-center text-[14px] text-muted">
        New to TripSplit?{' '}
        <Link href={signupHref} onClick={carryToSignup} className="rounded-md font-semibold text-brand hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
