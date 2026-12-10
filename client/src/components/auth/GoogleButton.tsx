'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { GOOGLE_CLIENT_ID, GOOGLE_SCRIPT_URL, googleAccountsId, googleButtonWidth, type GoogleButtonText } from '@/lib/google';

const RESIZE_DEBOUNCE_MS = 150;
const WIDTH_STEP_PX = 8;

export const GOOGLE_ENABLED = GOOGLE_CLIENT_ID.length > 0;

interface GoogleButtonProps {
  text: Extract<GoogleButtonText, 'signin_with' | 'signup_with'>;
  onCredential: (credential: string) => void;
  busy?: boolean;
}

export function GoogleButton({ text, onCredential, busy = false }: GoogleButtonProps) {
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    callback.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    const element = container.current;
    const accounts = googleAccountsId();
    if (!ready || !element || !accounts || !GOOGLE_ENABLED) return;
    accounts.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (response) => callback.current(response.credential),
      ux_mode: 'popup',
      context: text === 'signup_with' ? 'signup' : 'signin',
      itp_support: true,
    });
    let width = 0;
    let timer: number | undefined;
    const render = () => {
      const next = googleButtonWidth(element.clientWidth);
      if (Math.abs(next - width) < WIDTH_STEP_PX) return;
      width = next;
      element.replaceChildren();
      accounts.renderButton(element, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text,
        logo_alignment: 'center',
        width: next,
      });
    };
    render();
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(render, RESIZE_DEBOUNCE_MS);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      accounts.cancel();
    };
  }, [ready, text]);

  if (!GOOGLE_ENABLED || failed) return null;

  return (
    <div className="relative min-h-11">
      <Script src={GOOGLE_SCRIPT_URL} strategy="afterInteractive" onReady={() => setReady(true)} onError={() => setFailed(true)} />
      <div
        ref={container}
        aria-busy={busy || undefined}
        className={cn('flex min-h-11 w-full items-center justify-center', busy && 'pointer-events-none opacity-60')}
      />
      {!ready ? <div className="skeleton absolute inset-0 rounded-full" aria-hidden /> : null}
    </div>
  );
}
