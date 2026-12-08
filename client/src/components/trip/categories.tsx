import { BedDouble, Bus, ReceiptText, ShoppingBag, Ticket, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { CATEGORY_INFO, type Category } from '@tripsplit/shared';

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  STAY: BedDouble,
  FOOD: UtensilsCrossed,
  TRANSPORT: Bus,
  ACTIVITIES: Ticket,
  SHOPPING: ShoppingBag,
  OTHER: ReceiptText,
};

export function CategoryLabel({ category }: { category: Category }) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <>
      <Icon className="size-3.5" aria-hidden />
      {CATEGORY_INFO[category].label}
    </>
  );
}

export function CategoryBadge({ category, size = 40 }: { category: Category; size?: number }) {
  const Icon = CATEGORY_ICONS[category];
  const color = CATEGORY_INFO[category].color;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-2xl"
      style={{ width: size, height: size, backgroundColor: `${color}14`, color }}
      aria-hidden
    >
      <Icon className="size-[45%]" />
    </span>
  );
}
