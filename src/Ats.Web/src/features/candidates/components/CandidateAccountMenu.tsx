import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Avatar, Dropdown } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import type { CandidateUser } from '@/types/auth';

function ChevronDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-text-muted">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/* Repeats the header links, which are hidden on phones. */
export function CandidateAccountMenu({ user }: { user: CandidateUser }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const fullName = `${user.firstName} ${user.lastName}`;

  return (
    <Dropdown
      align="end"
      header={
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-text">{fullName}</p>
          <p className="text-xs text-text-muted">{user.email}</p>
        </div>
      }
      items={[
        {
          key: 'applications',
          label: t('candidateAuth.myApplications'),
          onSelect: () => navigate('/candidate/applications'),
        },
        {
          key: 'interviews',
          label: t('candidateAuth.myInterviews'),
          onSelect: () => navigate('/candidate/interviews'),
        },
        {
          key: 'settings',
          label: t('candidateSettings.title'),
          onSelect: () => navigate('/candidate/settings'),
        },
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
          <span className="hidden text-sm font-medium text-text sm:inline">{user.firstName}</span>
          <ChevronDownIcon />
        </button>
      }
    />
  );
}
