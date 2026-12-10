'use client';

import { useCallback, useState } from 'react';
import { errorMessage } from '@/lib/api';
import type { GoogleSignupTicket } from '@/lib/authDraft';
import { api } from '@/lib/session';
import { guestToken, useFinishSignIn } from './hooks';

export interface GoogleAuthState {
  handle: (credential: string) => Promise<void>;
  busy: boolean;
  error: string | null;
}

export function useGoogleAuth(next: string, onSignup: (ticket: GoogleSignupTicket) => void): GoogleAuthState {
  const finish = useFinishSignIn(next);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handle = useCallback(
    async (credential: string) => {
      setBusy(true);
      setError(null);
      try {
        const result = await api.google({ credential, guestToken: guestToken() });
        if (result.kind === 'SESSION') {
          finish(result.session, { method: 'google', linked: result.linked });
          return;
        }
        onSignup({ signupToken: result.signupToken, email: result.email, name: result.name, suggestedUsername: result.suggestedUsername });
      } catch (caught) {
        setError(errorMessage(caught));
      } finally {
        setBusy(false);
      }
    },
    [finish, onSignup],
  );

  return { handle, busy, error };
}
