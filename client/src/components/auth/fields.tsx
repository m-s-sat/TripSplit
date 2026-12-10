'use client';

import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { OTP_LENGTH } from '@tripsplit/shared';
import { TextField } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import { formatCountdown } from '@/lib/authFlow';

const CONTROL =
  'h-12 w-full rounded-2xl border border-line bg-white pl-4 pr-12 text-[15px] text-ink placeholder:text-faint transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 disabled:bg-paper';
const NON_DIGITS = /\D/g;

export interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  hint?: ReactNode;
  error?: string;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  { label, hint, error, id, className, ...rest },
  ref,
) {
  const auto = useId();
  const fieldId = id ?? auto;
  const [visible, setVisible] = useState(false);
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-[13px] font-semibold text-ink-soft">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={fieldId}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={cn(CONTROL, error && 'border-owes', className)}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          aria-controls={fieldId}
          aria-label="Show password"
          className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl text-muted transition hover:bg-ink/5 hover:text-ink"
        >
          {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
      {error ? (
        <p id={`${fieldId}-error`} className="text-[13px] font-medium text-owes">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export interface CodeFieldProps {
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  error?: string;
}

export const CodeField = forwardRef<HTMLInputElement, CodeFieldProps>(function CodeField({ value, onChange, hint, error }, ref) {
  return (
    <TextField
      ref={ref}
      label={`${OTP_LENGTH} digit code`}
      value={value}
      onChange={(event) => onChange(event.target.value.replace(NON_DIGITS, '').slice(0, OTP_LENGTH))}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]*"
      maxLength={OTP_LENGTH}
      hint={hint}
      error={error}
      className="text-center text-xl font-bold tracking-[0.4em]"
    />
  );
});

export interface ResendCodeProps {
  remaining: number;
  busy: boolean;
  onResend: () => void;
}

export function ResendCode({ remaining, busy, onResend }: ResendCodeProps) {
  const waiting = remaining > 0;
  return (
    <button
      type="button"
      onClick={onResend}
      disabled={waiting || busy}
      className="rounded-lg px-1 py-1 text-[13px] font-semibold text-brand hover:underline disabled:text-muted disabled:no-underline"
    >
      {waiting ? `Resend code in ${formatCountdown(remaining)}` : 'Resend code'}
    </button>
  );
}

export function TextButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-lg px-1 py-1 text-[13px] font-semibold text-brand hover:underline">
      {children}
    </button>
  );
}
