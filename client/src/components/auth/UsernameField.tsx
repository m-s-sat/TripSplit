'use client';

import { forwardRef, useId } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { USERNAME_MAX_LENGTH } from '@tripsplit/shared';
import { TextField } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import type { UsernameCheck } from './hooks';

const STATUS_TONE: Record<UsernameCheck['status'], string> = {
  idle: 'text-muted',
  invalid: 'text-owes',
  checking: 'text-muted',
  available: 'text-gets',
  taken: 'text-owes',
  unknown: 'text-muted',
};

const IDLE_HINT = 'Friends can find and add you with it. Letters, numbers, dots and underscores.';

interface UsernameFieldProps {
  value: string;
  onChange: (value: string) => void;
  check: UsernameCheck;
  error?: string;
}

function StatusIcon({ status }: { status: UsernameCheck['status'] }) {
  if (status === 'checking') return <Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin" aria-hidden />;
  if (status === 'available') return <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden />;
  if (status === 'invalid' || status === 'taken') return <XCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />;
  return null;
}

export const UsernameField = forwardRef<HTMLInputElement, UsernameFieldProps>(function UsernameField(
  { value, onChange, check, error },
  ref,
) {
  const fieldId = useId();
  const statusId = `${fieldId}-status`;
  const blocked = check.status === 'invalid' || check.status === 'taken';
  const describedBy = [error ? `${fieldId}-error` : null, statusId].filter(Boolean).join(' ');
  const message = check.status === 'idle' ? IDLE_HINT : check.message;

  return (
    <div className="flex flex-col gap-1.5">
      <TextField
        ref={ref}
        id={fieldId}
        label="Username"
        value={value}
        onChange={(event) => onChange(event.target.value.toLowerCase())}
        placeholder="aman.k"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={USERNAME_MAX_LENGTH + 1}
        error={error}
        aria-invalid={error || blocked ? true : undefined}
        aria-describedby={describedBy}
      />
      <p id={statusId} role="status" aria-live="polite" className={cn('flex items-start gap-1.5 text-[13px]', STATUS_TONE[check.status])}>
        <StatusIcon status={check.status} />
        <span>{message}</span>
      </p>
      {check.suggestions.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Available usernames">
          {check.suggestions.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                onClick={() => onChange(suggestion)}
                className="inline-flex h-9 items-center rounded-full border border-line bg-white px-3 text-[13px] font-semibold text-ink-soft transition hover:border-brand hover:text-brand"
              >
                <span className="sr-only">Use </span>@{suggestion}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
});
