import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AccountMenu } from '@/components/AccountMenu';
import type { CompanyUser } from '@/types/auth';

/* A company user browsing the public pages gets back to the app from here. */
export function CompanyAccountMenu({ user }: { user: CompanyUser }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <AccountMenu
      firstName={user.firstName}
      lastName={user.lastName}
      email={user.email}
      items={[
        { key: 'dashboard', label: t('public.companyDashboard'), onSelect: () => navigate('/dashboard') },
        { key: 'jobs', label: t('nav.jobs'), onSelect: () => navigate('/jobs') },
      ]}
    />
  );
}
