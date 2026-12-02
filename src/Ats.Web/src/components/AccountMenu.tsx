import { useTranslation } from 'react-i18next';
import { Avatar, Dropdown, type DropdownAction } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';

function ChevronDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-text-muted">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

interface AccountMenuProps {
  firstName: string;
  lastName: string;
  email: string;
  /* Sign out is added last. */
  items: DropdownAction[];
}

/* The public header's account menu; the name shows next to the avatar from sm up. */
export function AccountMenu({ firstName, lastName, email, items }: AccountMenuProps) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const fullName = `${firstName} ${lastName}`;

  return (
    <Dropdown
      align="end"
      header={
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-text">{fullName}</p>
          <p className="text-xs text-text-muted">{email}</p>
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
        <button
          type="button"
          aria-label={t('common.accountMenu')}
          className="flex items-center gap-1.5 rounded-lg px-1 py-1 transition-colors hover:bg-divider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Avatar name={fullName} size="sm" />
          <span className="hidden text-sm font-medium text-text sm:inline">{firstName}</span>
          <ChevronDownIcon />
        </button>
      }
    />
  );
}
