'use client';

import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';

export function InviteSheet({ open, onClose, code, tripName }: { open: boolean; onClose: () => void; code: string; tripName: string }) {
  const [copied, setCopied] = useState(false);
  const link = typeof window === 'undefined' ? `/j/${code}` : `${window.location.origin}/j/${code}`;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: tripName, text: `Join "${tripName}" on TripSplit`, url: link });
    } catch {
      return;
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Invite your group"
      description="Anyone with this link can join and pick the day they arrive."
    >
      <div className="rounded-[22px] bg-white p-5 text-center shadow-[var(--shadow-card)]">
        <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-muted">Invite code</p>
        <p className="mt-1 font-mono text-4xl font-extrabold tracking-[0.2em] text-ink">{code}</p>
        <p className="mt-3 break-all rounded-xl bg-paper px-3 py-2 text-[13px] text-muted">{link}</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={copy}>
          {copied ? <Check className="size-4 text-gets" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? 'Copied' : 'Copy link'}
        </Button>
        <Button onClick={share} disabled={!canShare}>
          <Share2 className="size-4" aria-hidden />
          Share
        </Button>
      </div>
    </Sheet>
  );
}
