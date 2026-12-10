'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface ToastAction {
  label: string;
  run: () => void;
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
  action?: ToastAction;
}

interface ToastApi {
  show: (message: string, action?: ToastAction) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => setItems((list) => list.filter((item) => item.id !== id)), []);

  const push = useCallback(
    (item: Omit<ToastItem, 'id'>) => {
      counter.current += 1;
      const id = counter.current;
      setItems((list) => (list.some((shown) => shown.message === item.message) ? list : [...list.slice(-2), { ...item, id }]));
      window.setTimeout(() => dismiss(id), item.action ? 6000 : 3500);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show: (message, action) => push({ message, tone: 'success', action }),
      error: (message) => push({ message, tone: 'error' }),
      info: (message) => push({ message, tone: 'info' }),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-8 lg:left-auto lg:right-8 lg:items-end"
        aria-live="polite"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role={item.tone === 'error' ? 'alert' : 'status'}
            className="toast-in pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white shadow-lg"
          >
            {item.tone === 'error' ? (
              <AlertCircle className="size-4 shrink-0 text-red-300" aria-hidden />
            ) : (
              <CheckCircle2
                className={cn('size-4 shrink-0', item.tone === 'success' ? 'text-emerald-300' : 'text-indigo-200')}
                aria-hidden
              />
            )}
            <span className="flex-1">{item.message}</span>
            {item.action ? (
              <button
                type="button"
                className="rounded-lg px-2 py-1 font-semibold text-amber-300 hover:bg-white/10"
                onClick={() => {
                  item.action?.run();
                  dismiss(item.id);
                }}
              >
                {item.action.label}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Dismiss"
              className="rounded-md p-1 text-white/60 hover:text-white"
              onClick={() => dismiss(item.id)}
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
