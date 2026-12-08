'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

const MIN_CODE_LENGTH = 4;
const MAX_CODE_LENGTH = 8;
const NON_CODE_CHARS = /[^A-Z0-9]/g;

function cleanCodeInput(value: string): string {
  return value.toUpperCase().replace(NON_CODE_CHARS, '').slice(0, MAX_CODE_LENGTH);
}

export function JoinCodeForm() {
  const router = useRouter();
  const toast = useToast();
  const [code, setCode] = useState('');

  const join = (event: FormEvent) => {
    event.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean.length < MIN_CODE_LENGTH) {
      toast.error('Enter the invite code you were sent');
      return;
    }
    router.push(`/j/${clean}`);
  };

  return (
    <form onSubmit={join} className="flex gap-2 rounded-[22px] bg-white p-2 shadow-[var(--shadow-card)] lg:flex-col lg:gap-3 lg:p-5">
      <div className="hidden lg:block">
        <p className="text-[16px] font-bold">Got an invite code?</p>
        <p className="mt-0.5 text-[13px] text-muted">Enter the code from your group to join their trip.</p>
      </div>
      <label htmlFor="join-code" className="sr-only">
        Invite code
      </label>
      <input
        id="join-code"
        value={code}
        onChange={(e) => setCode(cleanCodeInput(e.target.value))}
        placeholder="Have an invite code?"
        autoCapitalize="characters"
        autoComplete="off"
        className="h-12 min-w-0 flex-1 rounded-2xl bg-paper px-4 text-[15px] font-semibold tracking-widest placeholder:font-medium placeholder:tracking-normal placeholder:text-faint focus:outline-none focus:ring-4 focus:ring-brand/10 lg:flex-none"
      />
      <Button type="submit" variant="primary" className="h-12 px-5">
        Join
      </Button>
    </form>
  );
}
