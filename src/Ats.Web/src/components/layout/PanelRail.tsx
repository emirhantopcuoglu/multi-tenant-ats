import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { cn, focusRing } from '@/lib/cn';
import { navItemsFor } from './navItems';

export function PanelRail() {
  const { t } = useTranslation();
  const { role } = useAuth();

  return (
    <div className="dark sticky top-0 flex h-dvh w-26 shrink-0 flex-col items-center overflow-y-auto py-6 text-text max-md:hidden">
      <Link to="/dashboard" className={cn('mb-5.5 rounded-sm font-display text-[1.625rem] font-black tracking-tight', focusRing)}>
        {t('common.appName')}
      </Link>
      <nav aria-label={t('common.mainMenu')} className="space-y-1">
        {navItemsFor(role).map(({ path, labelKey, Icon }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              cn(
                'flex w-22 flex-col items-center gap-1.5 rounded-md py-2.5 text-[0.8125rem]/5 font-semibold transition-colors',
                isActive ? 'bg-highlight text-highlight-fg' : 'text-text-muted hover:text-text',
                focusRing,
              )
            }
          >
            <Icon size={20} aria-hidden="true" />
            {t(labelKey)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
