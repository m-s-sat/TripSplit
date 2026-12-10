import { Card } from '@/components/ui/bits';

const STEPS = [
  'Create a free account and start a trip with the stops on your route.',
  'Invite friends by username, email or code. They can join from any day.',
  'Log expenses as you go. Balances update live.',
  'Settle in the fewest payments, with one tap UPI.',
];

export function HowItWorks() {
  return (
    <Card className="hidden lg:block">
      <p className="text-[16px] font-bold">How it works</p>
      <ol className="mt-3 grid gap-3">
        {STEPS.map((step, i) => (
          <li key={step} className="flex items-start gap-3 text-[14px] text-ink-soft">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[12px] font-bold text-brand">
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
    </Card>
  );
}
