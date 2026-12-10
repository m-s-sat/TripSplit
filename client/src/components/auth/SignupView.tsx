'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { LogIn } from 'lucide-react';
import {
  OTP_LENGTH,
  PASSWORD_MAX_LENGTH,
  googleSignupSchema,
  looksLikeEmail,
  signupStartSchema,
  signupVerifySchema,
  type OtpSentDto,
} from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Card } from '@/components/ui/bits';
import { clearAuthDraft, readAuthDraft, setAuthDraft, type GoogleSignupTicket } from '@/lib/authDraft';
import { USERNAME_TAKEN_MESSAGE, expiryText, isEmailTaken, passwordHint, splitApiError, welcomeMessage } from '@/lib/authFlow';
import { issuesToFields } from '@/lib/forms';
import { authHref, safeNext } from '@/lib/nextPath';
import { api } from '@/lib/session';
import { AuthDivider, AuthIntro, AuthSkeleton, FormAlert, LiveStatus } from './AuthBits';
import { CodeField, PasswordField, ResendCode, TextButton } from './fields';
import { GOOGLE_ENABLED, GoogleButton } from './GoogleButton';
import { focusFirstInvalid, guestToken, useCountdown, useFinishSignIn, useSignedInRedirect, useUsernameCheck } from './hooks';
import { UsernameField } from './UsernameField';
import { useGoogleAuth } from './useGoogleAuth';

const NAME_MAX_LENGTH = 40;
const EMAIL_MAX_LENGTH = 254;
const DETAIL_FIELDS = ['name', 'username', 'email', 'password'] as const;
const GOOGLE_FIELDS = ['name', 'username'] as const;
const CODE_FIELDS = ['code'] as const;

export function SignupView() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const email = params.get('email') ?? '';
  const status = useSignedInRedirect(next);
  return (
    <div className="mt-2 grid gap-4">{status === 'anonymous' ? <SignupForm next={next} initialEmail={email} /> : <AuthSkeleton />}</div>
  );
}

function SignupForm({ next, initialEmail }: { next: string; initialEmail: string }) {
  const finish = useFinishSignIn(next);
  const countdown = useCountdown();
  const [draft] = useState(() => readAuthDraft('signup'));
  const [google, setGoogle] = useState<GoogleSignupTicket | null>(draft?.google ?? null);
  const [name, setName] = useState(draft?.name ?? draft?.google?.name ?? '');
  const [username, setUsername] = useState(draft?.username ?? draft?.google?.suggestedUsername ?? '');
  const [email, setEmail] = useState(draft?.email ?? (looksLikeEmail(initialEmail) ? initialEmail.trim() : ''));
  const [password, setPassword] = useState(draft?.password ?? '');
  const [sent, setSent] = useState<OtpSentDto | null>(null);
  const [code, setCode] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [emailTaken, setEmailTaken] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const check = useUsernameCheck(username);
  const emailInput = useRef<HTMLInputElement>(null);
  const usernameInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  const loginHref = authHref('/login', next);

  useEffect(() => {
    clearAuthDraft('signup');
  }, []);

  useEffect(() => {
    if (sent) codeInput.current?.focus();
  }, [sent]);

  const enterGoogle = useCallback((ticket: GoogleSignupTicket) => {
    setGoogle(ticket);
    setName((current) => current.trim() || ticket.name);
    setUsername((current) => current.trim() || ticket.suggestedUsername);
    setEmail(ticket.email);
    setPassword('');
    setErrors({});
    setFormError(null);
    setEmailTaken(false);
    setStatus('Google account connected. Pick a username to finish signing up.');
    window.requestAnimationFrame(() => usernameInput.current?.focus());
  }, []);
  const googleAuth = useGoogleAuth(next, enterGoogle);

  const fail = (error: unknown, form: HTMLFormElement | null, visible: readonly string[]) => {
    const split = splitApiError(error, visible);
    setErrors(split.fields);
    setFormError(split.message);
    setEmailTaken(isEmailTaken(error));
    focusFirstInvalid(form);
  };

  const withUsernameCheck = (found: Record<string, string>): Record<string, string> =>
    check.status === 'taken' && !found.username ? { ...found, username: USERNAME_TAKEN_MESSAGE } : found;

  const submitGoogle = async (form: HTMLFormElement, ticket: GoogleSignupTicket) => {
    const parsed = googleSignupSchema.safeParse({ signupToken: ticket.signupToken, username, name });
    const found = withUsernameCheck(parsed.success ? {} : issuesToFields(parsed.error.issues));
    setErrors(found);
    if (!parsed.success || Object.keys(found).length > 0) {
      if (found.signupToken) setFormError('Your Google sign up expired. Start again with Google.');
      focusFirstInvalid(form);
      return;
    }
    setBusy(true);
    try {
      const session = await api.googleSignup({
        signupToken: ticket.signupToken,
        username: parsed.data.username,
        name: parsed.data.name,
        guestToken: guestToken(),
      });
      finish(session, { method: 'google', event: 'sign_up', message: welcomeMessage(session.user.name) });
    } catch (error) {
      fail(error, form, GOOGLE_FIELDS);
      setBusy(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError(null);
    setEmailTaken(false);
    if (google) {
      await submitGoogle(form, google);
      return;
    }
    const parsed = signupStartSchema.safeParse({ name, username, email, password });
    const found = withUsernameCheck(parsed.success ? {} : issuesToFields(parsed.error.issues));
    setErrors(found);
    if (!parsed.success || Object.keys(found).length > 0) {
      focusFirstInvalid(form);
      return;
    }
    setBusy(true);
    try {
      const result = await api.signupStart(parsed.data);
      setSent(result);
      setCode('');
      countdown.start(result.resendInSeconds);
      setStatus(`We emailed a ${OTP_LENGTH} digit code to ${result.email}`);
    } catch (error) {
      fail(error, form, DETAIL_FIELDS);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sent) return;
    const form = event.currentTarget;
    setFormError(null);
    const parsed = signupVerifySchema.safeParse({ email: sent.email, code });
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const session = await api.signupVerify({ email: sent.email, code: parsed.data.code, guestToken: guestToken() });
      finish(session, { method: 'password', event: 'sign_up', message: welcomeMessage(session.user.name) });
    } catch (error) {
      fail(error, form, CODE_FIELDS);
      setBusy(false);
    }
  };

  const resend = async () => {
    setFormError(null);
    setBusy(true);
    try {
      const result = await api.signupStart({ name, username, email, password });
      setSent(result);
      setCode('');
      countdown.start(result.resendInSeconds);
      setStatus(`We sent a new code to ${result.email}`);
    } catch (error) {
      setFormError(splitApiError(error, []).message);
    } finally {
      setBusy(false);
    }
  };

  const changeEmail = () => {
    setSent(null);
    setCode('');
    setErrors({});
    setFormError(null);
    setStatus('');
    window.requestAnimationFrame(() => emailInput.current?.focus());
  };

  const leaveGoogle = () => {
    setGoogle(null);
    setEmail('');
    setErrors({});
    setFormError(null);
    setStatus('');
    window.requestAnimationFrame(() => emailInput.current?.focus());
  };

  const carryToLogin = () => {
    const known = google?.email ?? email.trim();
    if (known) setAuthDraft('login', { identifier: known });
  };

  const intro = google ? (
    <AuthIntro title="Almost there">Pick a username to finish signing up with Google. Friends use it to add you to trips.</AuthIntro>
  ) : sent ? (
    <AuthIntro title="Check your email">Enter the code we sent to confirm the email is yours.</AuthIntro>
  ) : (
    <AuthIntro title="Create your account">Keep every trip, balance and settle up in one place, on any device.</AuthIntro>
  );

  return (
    <>
      <LiveStatus message={status} />
      {intro}
      <Card className="grid gap-4 p-5">
        {sent && !google ? (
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
              Create account
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TextButton onClick={changeEmail}>Change email</TextButton>
              <ResendCode remaining={countdown.remaining} busy={busy} onResend={() => void resend()} />
            </div>
          </form>
        ) : (
          <>
            {!google && GOOGLE_ENABLED ? (
              <>
                <GoogleButton text="signup_with" onCredential={(credential) => void googleAuth.handle(credential)} busy={googleAuth.busy} />
                <FormAlert message={googleAuth.error} />
                <AuthDivider label="or use your email" />
              </>
            ) : null}
            <form onSubmit={submit} noValidate className="grid gap-4">
              <TextField
                label="Your name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Aman Kapoor"
                autoComplete="name"
                maxLength={NAME_MAX_LENGTH}
                error={errors.name}
              />
              <UsernameField ref={usernameInput} value={username} onChange={setUsername} check={check} error={errors.username} />
              {google ? (
                <TextField label="Email" value={google.email} readOnly hint="From your Google account" className="bg-paper text-ink-soft" />
              ) : (
                <div className="grid gap-1.5">
                  <TextField
                    ref={emailInput}
                    label="Email"
                    type="email"
                    inputMode="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setEmailTaken(false);
                    }}
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={EMAIL_MAX_LENGTH}
                    error={errors.email}
                    hint={`We will email a ${OTP_LENGTH} digit code here to confirm it is you.`}
                  />
                  {emailTaken ? (
                    <Link
                      href={loginHref}
                      onClick={carryToLogin}
                      className="inline-flex w-fit items-center gap-1.5 rounded-lg px-1 py-1 text-[13px] font-semibold text-brand hover:underline"
                    >
                      <LogIn className="size-4" aria-hidden />
                      Sign in instead
                    </Link>
                  ) : null}
                </div>
              )}
              {!google ? (
                <PasswordField
                  label="Password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  maxLength={PASSWORD_MAX_LENGTH}
                  hint={passwordHint(password)}
                  error={errors.password}
                />
              ) : null}
              <FormAlert message={formError} />
              <Button type="submit" size="lg" block loading={busy}>
                {google ? 'Create account' : 'Continue'}
              </Button>
              {google ? (
                <div className="flex justify-center">
                  <TextButton onClick={leaveGoogle}>Sign up with email instead</TextButton>
                </div>
              ) : null}
            </form>
          </>
        )}
      </Card>
      <p className="text-center text-[14px] text-muted">
        Already have an account?{' '}
        <Link href={loginHref} onClick={carryToLogin} className="rounded-md font-semibold text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
