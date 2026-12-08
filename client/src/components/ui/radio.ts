import type { KeyboardEvent } from 'react';

const RADIO_STEPS = new Map<string, number>([
  ['ArrowRight', 1],
  ['ArrowDown', 1],
  ['ArrowLeft', -1],
  ['ArrowUp', -1],
]);

export function moveRadioFocus(event: KeyboardEvent<HTMLElement>, select = true): void {
  const step = RADIO_STEPS.get(event.key);
  const group = event.currentTarget.closest('[role="radiogroup"]');
  if (step === undefined || !group) return;
  const radios = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]:not(:disabled)'));
  const index = radios.indexOf(event.currentTarget);
  if (index === -1) return;
  event.preventDefault();
  const next = radios[(index + step + radios.length) % radios.length];
  next.focus();
  if (select) next.click();
}

export function rovingTabIndex(checked: boolean, index: number, anyChecked: boolean): 0 | -1 {
  return checked || (!anyChecked && index === 0) ? 0 : -1;
}
