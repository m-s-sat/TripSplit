import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

const SIDE_WIDTHS = {
  md: 'xl:grid-cols-[minmax(0,1fr)_340px]',
  lg: 'xl:grid-cols-[minmax(0,1fr)_400px]',
};

interface CardProps {
  children: ReactNode;
  className?: string;
}

interface SectionTitleProps {
  children: ReactNode;
  action?: ReactNode;
}

interface TwoColumnProps {
  main: ReactNode;
  side: ReactNode;
  sideFirst?: boolean;
  sticky?: boolean;
  width?: keyof typeof SIDE_WIDTHS;
}

export function Card({ children, className }: CardProps) {
  return <section className={cn('rounded-[22px] bg-card p-4 shadow-[var(--shadow-card)]', className)}>{children}</section>;
}

export function SectionTitle({ children, action }: SectionTitleProps) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1">
      <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-muted">{children}</h2>
      {action}
    </div>
  );
}

export function TwoColumn({ main, side, sideFirst = false, sticky = false, width = 'md' }: TwoColumnProps) {
  return (
    <div className={cn('flex flex-col xl:grid xl:items-start xl:gap-8', SIDE_WIDTHS[width])}>
      <div className="min-w-0 xl:col-start-1 xl:row-start-1 xl:[&>*:first-child]:mt-0">{main}</div>
      <aside
        className={cn(
          'min-w-0 xl:col-start-2 xl:row-start-1 xl:[&>*:first-child]:mt-0',
          sideFirst && 'order-first',
          sticky && 'xl:sticky xl:top-8',
        )}
      >
        {side}
      </aside>
    </div>
  );
}
