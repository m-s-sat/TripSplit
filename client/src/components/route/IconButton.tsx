'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface IconButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}

export function IconButton({ label, onClick, children, danger = false }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'rounded-lg p-2 text-faint transition',
        danger ? 'hover:bg-owes-soft hover:text-owes' : 'hover:bg-paper hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}
