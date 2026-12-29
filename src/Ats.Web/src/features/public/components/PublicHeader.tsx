import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { useAuth } from '@/app/auth/auth-context';
import { cn, focusRing } from '@/lib/cn';
import { CandidateNotificationBell } from '@/features/notifications/components/CandidateNotificationBell';
import { CandidateAccountMenu } from '@/features/candidates/components/CandidateAccountMenu';
import { CompanyAccountMenu } from './CompanyAccountMenu';

const linkClasses = cn('whitespace-nowrap rounded-sm font-medium text-text-muted hover:text-text', focusRing);

function CandidateNav() {
  const { t } = useTranslation();
  const links = [
    { to: '/', label: t('nav.jobs') },
    { to: '/candidate/applications', label: t('candidateAuth.myApplications') },
    { to: '/candidate/interviews', label: t('candidateAuth.myInterviews') },
  ];

  return (
    <nav aria-label={t('common.mainMenu')} className="flex gap-6.5 max-md:hidden">
      {links.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            cn(linkClasses, 'py-1.5', isActive && 'text-text! shadow-[inset_0_-3px_0_var(--highlight)]')
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export function PublicHeader() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <header className="flex h-16 items-center gap-1 px-4 md:h-20 md:gap-6 md:px-7 lg:px-11">
      <Link to="/" className={cn('rounded-sm font-display text-[1.625rem] font-black tracking-tight', focusRing)}>
        {t('common.appName')}
      </Link>
      {user?.kind === 'candidate' && <CandidateNav />}

      <div className="ml-auto flex items-center gap-1 md:gap-5">
        {user?.kind === 'company' && (
          <Link to="/dashboard" className={cn(linkClasses, 'max-md:hidden')}>
            {t('public.companyDashboard')}
          </Link>
        )}
        {!user && (
          <>
            <Link to="/login" className={cn(linkClasses, 'max-md:hidden')}>
              {t('public.forCompanies')}
            </Link>
            <Link to="/candidate/login" className={cn(linkClasses, 'max-md:px-1 max-md:text-sm')}>
              {t('candidateAuth.publicSignIn')}
            </Link>
          </>
        )}
        <div className="flex items-center md:gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
          {user?.kind === 'candidate' && <CandidateNotificationBell />}
        </div>
        {user?.kind === 'candidate' && <CandidateAccountMenu user={user} />}
        {user?.kind === 'company' && <CompanyAccountMenu user={user} />}
        {!user && (
          <Link to="/candidate/register" className={cn(buttonClasses('primary', 'sm'), 'md:min-h-11 md:px-4.5 md:text-base')}>
            {t('candidateAuth.publicRegister')}
          </Link>
        )}
      </div>
    </header>
  );
}
