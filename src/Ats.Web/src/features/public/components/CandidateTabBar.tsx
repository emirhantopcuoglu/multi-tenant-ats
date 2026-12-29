import { Briefcase, CalendarDays, FileText, UserRound } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

/* The candidate's main pages on phones, where the header has no room for them. */
export function CandidateTabBar() {
  const { t } = useTranslation();
  const tabs = [
    { to: '/', label: t('nav.jobs'), Icon: Briefcase },
    { to: '/candidate/applications', label: t('candidateAuth.myApplications'), Icon: FileText },
    { to: '/candidate/interviews', label: t('candidateAuth.myInterviews'), Icon: CalendarDays },
    { to: '/candidate/profile', label: t('candidateProfile.title'), Icon: UserRound },
  ];

  return (
    <nav
      aria-label={t('common.mainMenu')}
      className="fixed inset-x-0 bottom-0 z-20 bg-frame pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="dark flex border-t border-border">
        {tabs.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
                isActive ? 'text-highlight' : 'text-text-muted',
              )
            }
          >
            <Icon size={20} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
