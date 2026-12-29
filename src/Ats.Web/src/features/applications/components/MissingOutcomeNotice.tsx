import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses, Notice } from '@/components/ui';
import { useApplicationInterviews } from '../useApplicationDetail';

/* A slot passed with nothing recorded, which matters before a decision. */
export function MissingOutcomeNotice({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation();
  const { data } = useApplicationInterviews(applicationId);
  const waiting = data?.items.filter((interview) => interview.isAwaitingOutcome) ?? [];

  if (waiting.length === 0) return null;

  return (
    <Notice
      tone="warning"
      isFlush
      title={t('applicationDetail.missingOutcome.title', { count: waiting.length })}
      action={
        <Link to={`/interviews/${waiting[0].id}`} className={buttonClasses('secondary', 'sm')}>
          {t('applicationDetail.missingOutcome.open')}
        </Link>
      }
    >
      {t('applicationDetail.missingOutcome.body')}
    </Notice>
  );
}
