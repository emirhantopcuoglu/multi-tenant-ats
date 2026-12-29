import { Briefcase, CalendarDays, FileText, House, SlidersHorizontal, UsersRound, type LucideIcon } from 'lucide-react';
import type { Role } from '@/types/enums';

/* Limited to real nav.* keys so it works with the type-safe t(); a new item needs a translation. */
export type NavLabelKey =
  | 'nav.overview'
  | 'nav.jobs'
  | 'nav.applications'
  | 'nav.interviews'
  | 'nav.candidates'
  | 'nav.settings';

export interface NavItem {
  path: string;
  labelKey: NavLabelKey;
  Icon: LucideIcon;
  /* Undefined means every authenticated user sees it. */
  roles?: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { path: '/dashboard', labelKey: 'nav.overview', Icon: House },
  { path: '/jobs', labelKey: 'nav.jobs', Icon: Briefcase },
  { path: '/applications', labelKey: 'nav.applications', Icon: FileText },
  { path: '/interviews', labelKey: 'nav.interviews', Icon: CalendarDays },
  { path: '/candidates', labelKey: 'nav.candidates', Icon: UsersRound },
  { path: '/settings', labelKey: 'nav.settings', Icon: SlidersHorizontal, roles: ['Admin'] },
];

/* In the order they are shown. */
export function navItemsFor(role: Role | null): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.roles || (role !== null && item.roles.includes(role)));
}
