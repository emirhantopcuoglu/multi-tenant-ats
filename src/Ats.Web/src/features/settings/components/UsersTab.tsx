import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { ListError } from '@/components/ListStates';
import { Status, Table, TableSkeletonRows, THead, TBody, TR, TH, TD, useToast } from '@/components/ui';
import { useChangeUserRole, useDeactivateUser, useReactivateUser } from '@/features/users/useUserManagement';
import { fullName, useUsers } from '@/features/users/useUsers';
import { toApiError } from '@/lib/problemDetails';
import type { TenantUser } from '@/types/user';
import { UserRowActions, type UserAction } from './UserRowActions';

/* Refused when another admin changed the team a moment earlier. */
const LAST_ADMIN_CODE = 'user_management.last_admin';

type SuccessKey = 'settings.users.roleChanged' | 'settings.users.deactivated' | 'settings.users.reactivated';

function useUserActions() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const changeRole = useChangeUserRole();
  const deactivate = useDeactivateUser();
  const reactivate = useReactivateUser();

  const notify = (successKey: SuccessKey) => ({
    onSuccess: () => toast({ title: t(successKey), tone: 'success' as const }),
    onError: (error: unknown) =>
      toApiError(error).code === LAST_ADMIN_CODE
        ? toast({
            title: t('settings.users.lastAdmin'),
            description: t('settings.users.lastAdminHint'),
            tone: 'danger',
          })
        : toast({ title: t('settings.users.actionError'), tone: 'danger' }),
  });

  return (user: TenantUser, action: UserAction) => {
    if (action.kind === 'role') {
      changeRole.mutate({ userId: user.id, role: action.role }, notify('settings.users.roleChanged'));
    } else if (action.kind === 'deactivate') {
      deactivate.mutate(user.id, notify('settings.users.deactivated'));
    } else {
      reactivate.mutate(user.id, notify('settings.users.reactivated'));
    }
  };
}

export function UsersTab() {
  const { t } = useTranslation();
  const { user: currentUser } = useAuth();
  const { data: users, isLoading, refetch } = useUsers();
  const handleAction = useUserActions();

  if (!isLoading && !users) {
    return <ListError title={t('settings.users.loadError')} onRetry={() => void refetch()} />;
  }

  return (
    <Table isFlush>
      <THead>
        <TR>
          <TH>{t('settings.users.name')}</TH>
          <TH>{t('settings.users.email')}</TH>
          <TH>{t('settings.users.role')}</TH>
          <TH>{t('settings.users.status')}</TH>
          <TH className="sr-only">{t('settings.users.actions')}</TH>
        </TR>
      </THead>
      <TBody>
        {users ? (
          users.map((user) => (
            <TR key={user.id}>
              <TD place="title" className="wrap-anywhere">
                {user.id === currentUser?.id ? t('settings.users.you', { name: fullName(user) }) : fullName(user)}
              </TD>
              <TD className="wrap-anywhere">{user.email}</TD>
              <TD className="md:whitespace-nowrap">{t(`role.${user.role}`)}</TD>
              <TD place="corner">
                <Status tone={user.isActive ? 'accent' : 'neutral'}>
                  {t(user.isActive ? 'settings.users.active' : 'settings.users.inactive')}
                </Status>
              </TD>
              <TD place="action" className="text-right">
                <UserRowActions user={user} currentUserId={currentUser?.id} onAction={handleAction} />
              </TD>
            </TR>
          ))
        ) : (
          <TableSkeletonRows places={['title', 'line', 'hidden', 'corner', 'hidden']} />
        )}
      </TBody>
    </Table>
  );
}
