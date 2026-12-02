import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AccountMenu } from '@/components/AccountMenu';
import type { CandidateUser } from '@/types/auth';

/* Repeats the header links, which are hidden on phones. */
export function CandidateAccountMenu({ user }: { user: CandidateUser }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <AccountMenu
      firstName={user.firstName}
      lastName={user.lastName}
      email={user.email}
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
      ]}
    />
  );
}
