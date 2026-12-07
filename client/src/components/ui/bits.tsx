import type { ReactNode } from 'react';
import { formatMoney } from '@tripsplit/shared';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/trip';

export function Avatar({
  name,
  color,
  size = 36,
  online = false,
  dimmed = false,
  className,
}: {
  name: string;
  color: string;
  size?: number;
  online?: boolean;
  dimmed?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ width: size, height: size }}>
      <span
        className={cn(
          'inline-flex size-full items-center justify-center rounded-full font-bold text-white ring-2 ring-white',
          dimmed && 'opacity-45',
        )}
        style={{ backgroundColor: color, fontSize: Math.max(10, Math.round(size * 0.36)) }}
        aria-hidden
      >
        {initials(name)}
      </span>
      {online ? (
        <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-white" aria-label="Online" />
      ) : null}
    </span>
  );
}

export function AvatarStack({
  people,
  max = 4,
  size = 28,
}: {
  people: Array<{ id: string; name: string; color: string }>;
  max?: number;
  size?: number;
}) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <span className="flex items-center -space-x-2">
      {shown.map((p) => (
        <Avatar key={p.id} name={p.name} color={p.color} size={size} />
      ))}
      {extra > 0 ? (
        <span
          className="inline-flex items-center justify-center rounded-full bg-line text-[11px] font-bold text-ink-soft ring-2 ring-white"
          style={{ width: size, height: size }}
        >
          +{extra}
        </span>
      ) : null}
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('rounded-[22px] bg-card p-4 shadow-[var(--shadow-card)]', className)}>{children}</section>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1">
      <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-muted">{children}</h2>
      {action}
    </div>
  );
}

export function Chip({
  selected,
  onClick,
  children,
  color,
  className,
  disabled,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  color?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition disabled:opacity-45',
        selected ? 'border-transparent text-white' : 'border-line bg-white text-ink-soft hover:border-ink/20',
        className,
      )}
      style={selected ? { backgroundColor: color ?? 'var(--color-ink)' } : undefined}
    >
      {children}
    </button>
  );
}

export function Money({
  minor,
  currency,
  signed = false,
  className,
}: {
  minor: number;
  currency: string;
  signed?: boolean;
  className?: string;
}) {
  const tone = !signed || minor === 0 ? '' : minor > 0 ? 'text-gets' : 'text-owes';
  return <span className={cn('tabular-nums', tone, className)}>{formatMoney(minor, currency, { signed })}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-2xl', className)} aria-hidden />;
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[22px] border border-dashed border-line bg-white/60 px-6 py-10 text-center">
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">{icon}</div>
      <h3 className="font-bold">{title}</h3>
      <p className="mt-1 max-w-xs text-sm text-muted">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'gets' | 'owes' | 'brand' | 'warn' }) {
  const tones = {
    neutral: 'bg-ink/5 text-ink-soft',
    gets: 'bg-gets-soft text-gets',
    owes: 'bg-owes-soft text-owes',
    brand: 'bg-brand-soft text-brand',
    warn: 'bg-saffron-soft text-saffron',
  };
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold', tones[tone])}>{children}</span>
  );
}

const SIDE_WIDTHS = {
  md: 'xl:grid-cols-[minmax(0,1fr)_340px]',
  lg: 'xl:grid-cols-[minmax(0,1fr)_400px]',
};

export function TwoColumn({
  main,
  side,
  sideFirst = false,
  sticky = false,
  width = 'md',
}: {
  main: ReactNode;
  side: ReactNode;
  sideFirst?: boolean;
  sticky?: boolean;
  width?: keyof typeof SIDE_WIDTHS;
}) {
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
