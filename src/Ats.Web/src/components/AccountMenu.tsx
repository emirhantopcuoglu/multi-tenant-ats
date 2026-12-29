import { useTranslation } from 'react-i18next';
import { Avatar, Dropdown, type DropdownAction } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { cn, focusRing } from '@/lib/cn';

interface AccountMenuProps {
  firstName: string;
  lastName: string;
  email: string;
  /* e.g. the role in the company. */
  detail?: string;
  /* Sign out is added last. */
  items: DropdownAction[];
}

/* The account menu of both headers. */
export function AccountMenu({ firstName, lastName, email, detail, items }: AccountMenuProps) {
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
          {detail && <p className="text-sm text-text-muted">{detail}</p>}
        </div>
      }
      items={[
        ...items,
        {
          key: 'logout',
          label: t('common.signOut'),
          tone: 'danger',
          separatorBefore: items.length > 0,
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
