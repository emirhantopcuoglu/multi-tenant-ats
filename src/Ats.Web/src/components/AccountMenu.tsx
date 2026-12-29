import { useTranslation } from 'react-i18next';
import { Avatar, Dropdown, type DropdownAction } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { cn, focusRing } from '@/lib/cn';

interface AccountMenuProps {
  firstName: string;
  lastName: string;
  email: string;
  /* Sign out is added last. */
  items: DropdownAction[];
}

/* The public header's account menu. */
export function AccountMenu({ firstName, lastName, email, items }: AccountMenuProps) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const fullName = `${firstName} ${lastName}`;

  return (
    <Dropdown
      align="end"
      header={
        <div className="space-y-0.5">
          <p className="font-bold text-text">{fullName}</p>
          <p className="text-sm text-text-muted">{email}</p>
        </div>
      }
      items={[
        ...items,
        {
          key: 'logout',
          label: t('common.signOut'),
          tone: 'danger',
          separatorBefore: true,
          onSelect: () => void logout(),
        },
      ]}
      trigger={
        <button type="button" aria-label={t('common.accountMenu')} className={cn('rounded-md', focusRing)}>
          <Avatar name={fullName} size="lg" />
        </button>
      }
    />
  );
}
