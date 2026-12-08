import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { moveRadioFocus, rovingTabIndex } from './radio';

interface ChipProps {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  color?: string;
  className?: string;
  disabled?: boolean;
  role?: 'radio';
  tabIndex?: number;
}

export interface ChoiceOption<T extends string> {
  value: T;
  label: ReactNode;
  color?: string;
}

interface ChoiceChipsProps<T extends string> {
  value: T;
  options: Array<ChoiceOption<T>>;
  onChange: (value: T) => void;
  label?: string;
  labelledBy?: string;
  className?: string;
}

export function Chip({ selected, onClick, children, color, className, disabled, role, tabIndex }: ChipProps) {
  const state = role === 'radio' ? { role, 'aria-checked': selected, tabIndex, onKeyDown: moveRadioFocus } : { 'aria-pressed': selected };
  return (
    <button
      type="button"
      {...state}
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

export function ChoiceChips<T extends string>({ value, options, onChange, label, labelledBy, className }: ChoiceChipsProps<T>) {
  const anyChecked = options.some((option) => option.value === value);
  return (
    <div role="radiogroup" aria-label={label} aria-labelledby={labelledBy} className={className}>
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <Chip
            key={option.value}
            role="radio"
            selected={checked}
            tabIndex={rovingTabIndex(checked, index, anyChecked)}
            color={option.color}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Chip>
        );
      })}
    </div>
  );
}
