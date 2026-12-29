import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Status, textLinkClasses } from '@/components/ui';
import { useCompanyProfile } from '@/features/settings/useCompanyProfile';
import { useUsers } from '@/features/users/useUsers';
import { OverviewSection } from './OverviewSection';

/* For a company that has just signed up. */
export function SetupSteps() {
  const { t } = useTranslation();
  const { data: profile } = useCompanyProfile();
  const { data: users } = useUsers();

  return (
    <OverviewSection title={t('overview.setup.title')}>
      <ul className="divide-y divide-border border-t border-border">
        <Step
          label={t('overview.setup.company')}
          isDone={Boolean(profile?.logoId && profile.description)}
          to="/settings"
          action={t('overview.setup.add')}
        />
        <Step
          label={t('overview.setup.team')}
          isDone={(users?.length ?? 0) > 1}
          to="/settings?tab=users"
          action={t('overview.setup.invite')}
        />
      </ul>
    </OverviewSection>
  );
}

interface StepProps {
  label: string;
  isDone: boolean;
  to: string;
  action: string;
}

function Step({ label, isDone, to, action }: StepProps) {
  const { t } = useTranslation();
  return (
    <li className="flex items-baseline justify-between gap-4 py-3.5">
      <span className="font-bold">{label}</span>
      {isDone ? (
        <Status tone="success">{t('overview.setup.done')}</Status>
      ) : (
        <Link to={to} className={textLinkClasses}>
          {action}
        </Link>
      )}
    </li>
  );
}
