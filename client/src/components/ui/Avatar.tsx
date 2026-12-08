import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/trip';

const DEFAULT_SIZE = 36;
const DEFAULT_STACK_SIZE = 28;
const DEFAULT_STACK_MAX = 4;
const MIN_INITIALS_PX = 10;
const INITIALS_SCALE = 0.36;
const DIMMED_OUTLINE_PX = 2;
const RING_PX = 2;

interface AvatarProps {
  name: string;
  color: string;
  size?: number;
  online?: boolean;
  dimmed?: boolean;
  className?: string;
}

interface StackPerson {
  id: string;
  name: string;
  color: string;
}

interface AvatarStackProps {
  people: StackPerson[];
  max?: number;
  size?: number;
}

function faceStyle(color: string, size: number, dimmed: boolean): CSSProperties {
  const fontSize = Math.max(MIN_INITIALS_PX, Math.round(size * INITIALS_SCALE));
  if (!dimmed) return { backgroundColor: color, fontSize };
  return { boxShadow: `inset 0 0 0 ${DIMMED_OUTLINE_PX}px ${color}, 0 0 0 ${RING_PX}px white`, fontSize };
}

export function Avatar({ name, color, size = DEFAULT_SIZE, online = false, dimmed = false, className }: AvatarProps) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)} style={{ width: size, height: size }}>
      <span
        className={cn(
          'inline-flex size-full items-center justify-center rounded-full font-bold',
          dimmed ? 'bg-line text-muted' : 'text-white',
          'ring-2 ring-white',
        )}
        style={faceStyle(color, size, dimmed)}
        aria-hidden
      >
        {initials(name)}
      </span>
      {online ? (
        <span
          role="img"
          aria-label="Online"
          className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-white"
        />
      ) : null}
    </span>
  );
}

export function AvatarStack({ people, max = DEFAULT_STACK_MAX, size = DEFAULT_STACK_SIZE }: AvatarStackProps) {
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
