import { MapPinned, Users, Wallet, type LucideIcon } from 'lucide-react';
import { Card, SectionTitle } from '@/components/ui/bits';

interface Feature {
  icon: LucideIcon;
  title: string;
  body: string;
}

const FEATURES: Feature[] = [
  {
    icon: Users,
    title: 'Fair for late joiners',
    body: 'Someone arriving on Day 4 only shares costs from Day 4. Leaving early works the same way.',
  },
  {
    icon: MapPinned,
    title: 'Route everyone can edit',
    body: 'Add stops in any order, pick a travel mode per leg and find the shortest route.',
  },
  {
    icon: Wallet,
    title: 'Fewest payments to settle',
    body: 'Balances update live for everyone, and the trip settles in the smallest number of payments.',
  },
];

export function FeatureGrid() {
  return (
    <>
      <SectionTitle>Why TripSplit</SectionTitle>
      <div className="grid gap-3 sm:grid-cols-3">
        {FEATURES.map((feature) => (
          <Card key={feature.title} className="flex gap-3.5 sm:flex-col sm:gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
              <feature.icon className="size-5" aria-hidden />
            </span>
            <div>
              <h3 className="font-bold">{feature.title}</h3>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{feature.body}</p>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
