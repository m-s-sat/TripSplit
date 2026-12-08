'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/api';
import { api, sessionStore } from '@/lib/session';

export interface StartDemoState {
  start: () => Promise<void>;
  starting: boolean;
}

export function useStartDemo(): StartDemoState {
  const router = useRouter();
  const toast = useToast();
  const [starting, setStarting] = useState(false);

  const start = async () => {
    setStarting(true);
    try {
      const result = await api.startDemo();
      sessionStore.startDemo(result);
      router.push(`/t/${result.tripId}`);
    } catch (error) {
      toast.error(errorMessage(error));
      setStarting(false);
    }
  };

  return { start, starting };
}
