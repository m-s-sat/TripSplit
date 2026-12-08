import { CATEGORIES, CATEGORY_INFO, type Category, type SplitType } from '@tripsplit/shared';
import type { ChoiceOption } from '@/components/ui/bits';
import { CategoryLabel } from '../categories';
import type { SplitMode } from './draft';

export const BRAND_COLOR = 'var(--color-brand)';
export const CHIP_ROW = 'no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0';

export const CATEGORY_OPTIONS: Array<ChoiceOption<Category>> = CATEGORIES.map((category) => ({
  value: category,
  color: CATEGORY_INFO[category].color,
  label: <CategoryLabel category={category} />,
}));

export const MODE_OPTIONS: Array<{ value: SplitMode; label: string }> = [
  { value: 'ALL', label: 'Everyone there' },
  { value: 'CUSTOM', label: 'Choose people' },
];

export const SPLIT_OPTIONS: Array<ChoiceOption<SplitType>> = [
  { value: 'EQUAL', label: 'Equally', color: BRAND_COLOR },
  { value: 'SHARES', label: 'By shares', color: BRAND_COLOR },
  { value: 'EXACT', label: 'Exact amounts', color: BRAND_COLOR },
];
