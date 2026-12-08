import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface SkeletonProps {
  className?: string;
}

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
  titleAs?: 'h1' | 'h2' | 'h3';
}

export function Skeleton({ className }: SkeletonProps) {
  return <div className={cn('skeleton rounded-2xl', className)} aria-hidden />;
}

export function EmptyState({ icon, title, body, action, titleAs: Title = 'h3' }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-[22px] border border-dashed border-line bg-white/60 px-6 py-10 text-center">
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">{icon}</div>
      <Title className="font-bold">{title}</Title>
      <p className="mt-1 max-w-xs text-sm text-muted">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
