import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AccountMenu } from '@/components/AccountMenu';
import type { CandidateUser } from '@/types/auth';

/* What the header links and the phone tab bar leave out, plus the profile. */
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
          key: 'profile',
          label: t('candidateProfile.title'),
          onSelect: () => navigate('/candidate/profile'),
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
