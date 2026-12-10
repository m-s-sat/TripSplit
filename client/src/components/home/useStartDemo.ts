'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { trackEvent } from '@/lib/analytics';
import { errorMessage } from '@/lib/api';
import { api, demoStore } from '@/lib/session';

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
      demoStore.start(result);
      trackEvent('demo_start');
      router.push(`/t/${result.tripId}`);
    } catch (error) {
      toast.error(errorMessage(error));
      setStarting(false);
    }
  };

  return { start, starting };
}
