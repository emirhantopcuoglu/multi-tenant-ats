import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router-dom';
import { useAuth } from './auth-context';
import { EmptyState } from '@/components/ui';
import type { Role } from '@/types/enums';

/* Shows an inline forbidden state instead of redirecting, which would be more confusing. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { t } = useTranslation();
  const { role } = useAuth();

  if (role === null || !roles.includes(role)) {
    return (
      <EmptyState title={t('common.noAccess.title')} description={t('common.noAccess.body')} />
    );
  }

  return <Outlet />;
}
