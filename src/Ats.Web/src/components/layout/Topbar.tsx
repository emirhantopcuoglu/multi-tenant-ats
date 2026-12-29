import { useTranslation } from 'react-i18next';
import { AccountMenu } from '@/components/AccountMenu';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useAuth } from '@/app/auth/auth-context';
import { CompanyNotificationBell } from '@/features/notifications/components/CompanyNotificationBell';

export function Topbar() {
  const { t } = useTranslation();
  const { user } = useAuth();
  if (user?.kind !== 'company') return null;

  return (
    <header className="flex items-center gap-1 border-b border-border px-4 py-2 md:px-7.5 md:py-3">
      <p className="mr-auto truncate font-bold">{user.tenant.companyName}</p>
      <LanguageSwitcher />
      <ThemeToggle />
      <CompanyNotificationBell />
      <div className="ml-2 flex">
        <AccountMenu
          firstName={user.firstName}
          lastName={user.lastName}
          email={user.email}
          detail={t(`role.${user.role}`)}
          items={[]}
        />
      </div>
    </header>
  );
}
