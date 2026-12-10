'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  OTP_LENGTH,
  PASSWORD_MAX_LENGTH,
  otpRequestSchema,
  resetPasswordSchema,
  resetVerifySchema,
  type OtpSentDto,
  type PasswordResetTicketDto,
} from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { Card } from '@/components/ui/bits';
import { useToast } from '@/components/ui/Toast';
import { clearAuthDraft, readAuthDraft, setAuthDraft } from '@/lib/authDraft';
import { NO_ACCOUNT_MESSAGE, expiryText, isAccountMissing, passwordHint, splitApiError } from '@/lib/authFlow';
import { issuesToFields } from '@/lib/forms';
import { authHref, safeNext } from '@/lib/nextPath';
import { api } from '@/lib/session';
import { AuthIntro, AuthSkeleton, FormAlert, LiveStatus } from './AuthBits';
import { CodeField, PasswordField, ResendCode, TextButton } from './fields';
import { focusFirstInvalid, useCountdown, useFinishSignIn, useSignedInRedirect } from './hooks';

type Step = 'email' | 'code' | 'password';

const EMAIL_FIELDS = ['email'] as const;
const CODE_FIELDS = ['code'] as const;
const PASSWORD_FIELDS = ['password'] as const;

const INTRO: Record<Step, { title: string; body: string }> = {
  email: { title: 'Reset your password', body: `Enter the email on your account and we will send you a ${OTP_LENGTH} digit code.` },
  code: { title: 'Check your email', body: 'Enter the code we sent to confirm it is you.' },
  password: { title: 'Choose a new password', body: 'Other devices will be signed out, and you will be signed in here.' },
};

export function ForgotView() {
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const email = params.get('email') ?? '';
  const status = useSignedInRedirect(next);
  return (
    <div className="mt-2 grid gap-4">{status === 'anonymous' ? <ForgotForm next={next} initialEmail={email} /> : <AuthSkeleton />}</div>
  );
}

function ForgotForm({ next, initialEmail }: { next: string; initialEmail: string }) {
  const router = useRouter();
  const toast = useToast();
  const finish = useFinishSignIn(next);
  const countdown = useCountdown();
  const [draft] = useState(() => readAuthDraft('forgot'));
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(draft?.email ?? initialEmail);
  const [sent, setSent] = useState<OtpSentDto | null>(null);
  const [code, setCode] = useState('');
  const [ticket, setTicket] = useState<PasswordResetTicketDto | null>(null);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const loginHref = authHref('/login', next);

  useEffect(() => {
    clearAuthDraft('forgot');
  }, []);

  useEffect(() => {
    if (step === 'code') codeInput.current?.focus();
    if (step === 'password') passwordInput.current?.focus();
  }, [step]);

  const fail = (error: unknown, form: HTMLFormElement | null, visible: readonly string[]) => {
    const split = splitApiError(error, visible);
    setErrors(split.fields);
    setFormError(split.message);
    focusFirstInvalid(form);
  };

  const sendCode = async (form: HTMLFormElement | null) => {
    setFormError(null);
    const parsed = otpRequestSchema.safeParse({ email, purpose: 'RESET' });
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
      setStep('code');
      countdown.start(result.resendInSeconds);
      setStatus(`We emailed a ${OTP_LENGTH} digit code to ${result.email}`);
    } catch (error) {
      if (isAccountMissing(error)) {
        setAuthDraft('signup', { email: parsed.data.email });
        toast.info(NO_ACCOUNT_MESSAGE);
        router.push(authHref('/signup', next));
        return;
      }
      fail(error, form, step === 'email' ? EMAIL_FIELDS : []);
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
    const parsed = resetVerifySchema.safeParse({ email: sent.email, code });
    if (!parsed.success) {
      setErrors(issuesToFields(parsed.error.issues));
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const result = await api.verifyReset({ email: sent.email, code: parsed.data.code });
      setTicket(result);
      setStep('password');
      setStatus('Code accepted. Choose a new password.');
    } catch (error) {
      fail(error, form, CODE_FIELDS);
    } finally {
      setBusy(false);
    }
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ticket) return;
    const form = event.currentTarget;
    setFormError(null);
    const parsed = resetPasswordSchema.safeParse({ resetToken: ticket.resetToken, password });
    if (!parsed.success) {
      const found = issuesToFields(parsed.error.issues);
      setErrors(found);
      if (found.resetToken) setFormError('This reset link expired. Start again to get a new code.');
      focusFirstInvalid(form);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const session = await api.resetPassword({ resetToken: ticket.resetToken, password: parsed.data.password });
      finish(session, { method: 'password_reset', message: 'Password updated. You are signed in.' });
    } catch (error) {
      fail(error, form, PASSWORD_FIELDS);
      setBusy(false);
    }
  };

  const startOver = () => {
    setStep('email');
    setSent(null);
    setTicket(null);
    setCode('');
    setPassword('');
    setErrors({});
    setFormError(null);
    setStatus('');
    window.requestAnimationFrame(() => emailInput.current?.focus());
  };

  const intro = INTRO[step];

  return (
    <>
      <LiveStatus message={status} />
      <AuthIntro title={intro.title}>{intro.body}</AuthIntro>
      <Card className="grid gap-4 p-5">
        {step === 'email' ? (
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
            />
            <FormAlert message={formError} />
            <Button type="submit" size="lg" block loading={busy}>
              Email me a code
            </Button>
          </form>
        ) : step === 'code' && sent ? (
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
              Continue
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TextButton onClick={startOver}>Use a different email</TextButton>
              <ResendCode remaining={countdown.remaining} busy={busy} onResend={() => void sendCode(null)} />
            </div>
          </form>
        ) : (
          <form onSubmit={save} noValidate className="grid gap-4">
            <input type="hidden" name="username" autoComplete="username" value={sent?.email ?? email} readOnly />
            <PasswordField
              ref={passwordInput}
              label="New password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              maxLength={PASSWORD_MAX_LENGTH}
              hint={passwordHint(password)}
              error={errors.password}
            />
            <FormAlert message={formError} />
            <Button type="submit" size="lg" block loading={busy}>
              Save and sign in
            </Button>
            {formError ? (
              <div className="flex justify-center">
                <TextButton onClick={startOver}>Start again</TextButton>
              </div>
            ) : null}
          </form>
        )}
      </Card>
      <p className="text-center text-[14px] text-muted">
        Remembered it?{' '}
        <Link href={loginHref} className="rounded-md font-semibold text-brand hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
