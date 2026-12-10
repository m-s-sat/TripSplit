'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { AccountRealtime } from './auth/AccountRealtime';
import { AuthBridge } from './auth/AuthBridge';
import { ToastProvider } from './ui/Toast';

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15_000, refetchOnWindowFocus: true },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <AuthBridge />
        <AccountRealtime />
        {children}
      </ToastProvider>
    </QueryClientProvider>
  );
}
