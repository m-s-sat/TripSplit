import { BarChart3, Home, MapPinned, ReceiptText, Scale, Users, type LucideIcon } from 'lucide-react';

export const ACTIVE_STROKE = 2.4;
export const IDLE_STROKE = 2;

export interface NavItem {
  href: string;
  label: string;
  title: string;
  icon: LucideIcon;
}

export interface TabItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { href: '', label: 'Overview', title: 'Overview', icon: Home },
  { href: '/route', label: 'Route', title: 'Route plan', icon: MapPinned },
  { href: '/expenses', label: 'Expenses', title: 'All expenses', icon: ReceiptText },
  { href: '/balances', label: 'Balances', title: 'Balances', icon: Scale },
  { href: '/report', label: 'Report', title: 'Trip report', icon: BarChart3 },
  { href: '/people', label: 'People', title: 'People', icon: Users },
];

export const TABS: TabItem[] = [
  { href: '', label: 'Trip', icon: Home },
  { href: '/route', label: 'Route', icon: MapPinned },
  { href: '/balances', label: 'Balances', icon: Scale },
  { href: '/report', label: 'Report', icon: BarChart3 },
];

export function currentNavItem(pathname: string, base: string): NavItem {
  return NAV.find((item) => pathname === `${base}${item.href}`) ?? NAV[0];
}
