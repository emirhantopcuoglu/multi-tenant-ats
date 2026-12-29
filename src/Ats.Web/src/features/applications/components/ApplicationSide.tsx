import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses, Skeleton, textLinkClasses } from '@/components/ui';
import { ProfileSection } from '@/features/candidates/components/profile/ProfileSection';
import { InterviewStatusBadge } from '@/features/interviews/components/InterviewStatusBadge';
import type { ApplicationDetail, PipelineStage } from '@/types/application';
import { pickNextInterview } from '../nextInterview';
import { useApplicationActivities, useApplicationInterviews } from '../useApplicationDetail';
import { ActivityTimeline } from './ActivityTimeline';
import { InterviewLines } from './InterviewLines';

const RECENT_ACTIVITY_COUNT = 4;

interface ApplicationSideProps {
  application: ApplicationDetail;
  stages: PipelineStage[];
  canSchedule: boolean;
  onSchedule: () => void;
  /* Off while the whole list is open next to it. */
  showsRecentActivity: boolean;
}

/* Beside every tab: the next interview and what happened last. */
export function ApplicationSide({
  application,
  stages,
  canSchedule,
  onSchedule,
  showsRecentActivity,
}: ApplicationSideProps) {
  const { t } = useTranslation();
  const { data: activities } = useApplicationActivities(application.id, 1, RECENT_ACTIVITY_COUNT);
  // The API doesn't share the profile of a withdrawn or erased application.
  const hasProfile = application.status !== 'Withdrawn' && application.hasCv;

  return (
    <>
      <ProfileSection title={t('applicationDetail.interviews.next')}>
        <NextInterview applicationId={application.id} />
        <div className="mt-3.5 flex flex-wrap gap-2.5 empty:hidden">
          {canSchedule && (
            <Button variant="secondary" size="sm" onClick={onSchedule}>
              {t('interviews.schedule')}
            </Button>
          )}
          {hasProfile && (
            <Link to={`/applications/${application.id}/profile`} className={buttonClasses('secondary', 'sm')}>
              {t('applicationDetail.viewProfile')}
            </Link>
          )}
        </div>
      </ProfileSection>
      {showsRecentActivity && activities && activities.items.length > 0 && (
        <ProfileSection title={t('applicationDetail.activity.recent')}>
          <ActivityTimeline activities={activities.items} stages={stages} />
        </ProfileSection>
      )}
    </>
  );
}

function NextInterview({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation();
  const { data, isLoading } = useApplicationInterviews(applicationId);

  if (isLoading) return <Skeleton className="h-16 w-full" />;
  if (!data) return <p className="text-text-muted">{t('applicationDetail.interviews.error')}</p>;

  const interview = pickNextInterview(data.items);
  if (!interview) return <p className="text-text-muted">{t('applicationDetail.interviews.empty')}</p>;

  const isAhead = interview.status === 'Scheduled' && !interview.isAwaitingOutcome;

  return (
    <div className="flex items-center justify-between gap-4 border-t border-border pt-3.5">
      <div className="min-w-0">
        <InterviewLines interview={interview} />
        {!isAhead && <InterviewStatusBadge interview={interview} />}
      </div>
      <Link to={`/interviews/${interview.id}`} className={textLinkClasses}>
        {t('applicationDetail.interviews.view')}
      </Link>
    </div>
  );
}
