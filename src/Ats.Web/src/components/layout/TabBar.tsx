import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

const itemClasses = (isActive: boolean) =>
  cn(
    'flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
    isActive ? 'text-highlight' : 'text-text-muted',
  );

interface TabBarItem {
  to: string;
  label: string;
  Icon: LucideIcon;
}

/* The main pages at the bottom of the screen on phones; the frame around it is dark in both themes. */
export function TabBar({ items, children }: { items: TabBarItem[]; children?: ReactNode }) {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t('common.mainMenu')}
      className="fixed inset-x-0 bottom-0 z-20 bg-frame pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="dark flex border-t border-border">
        {items.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => itemClasses(isActive)}>
            <Icon size={20} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
        {children}
      </div>
    </nav>
  );
}

interface TabBarButtonProps {
  label: string;
  Icon: LucideIcon;
  isActive: boolean;
  onClick: () => void;
}

export function TabBarButton({ label, Icon, isActive, onClick }: TabBarButtonProps) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={onClick} className={itemClasses(isActive)}>
      <Icon size={20} aria-hidden="true" />
      {label}
    </button>
  );
}
