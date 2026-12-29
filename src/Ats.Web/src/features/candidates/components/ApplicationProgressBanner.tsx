import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui';
import { usePublicJobs } from '@/features/public/usePublicJobs';
import { stageLabel } from '@/lib/stageLabel';
import type { ApplicationProgress } from '../applicationProgress';
import type { CandidateApplicationDetail } from '../candidateApplicationsApi';
import { NextInterviewBanner } from './NextInterviewBanner';
import { ProgressBanner } from '@/components/ProgressBanner';

interface ApplicationProgressBannerProps {
  detail: CandidateApplicationDetail;
  progress: ApplicationProgress;
}

export function ApplicationProgressBanner({ detail, progress }: ApplicationProgressBannerProps) {
  const { t } = useTranslation();

  switch (progress.kind) {
    case 'interview':
      return <NextInterviewBanner interview={progress.interview} stageName={progress.stageName} />;
    case 'submitted':
      return (
        <ProgressBanner title={t('candidatePortal.tracking.submitted')}>
          {t('candidatePortal.tracking.submittedNote')}
        </ProgressBanner>
      );
    case 'viewed':
      return (
        <ProgressBanner title={t('candidatePortal.tracking.viewedTitle')}>
          {t('candidatePortal.tracking.viewedNote')}
        </ProgressBanner>
      );
    case 'stage':
      return (
        <ProgressBanner title={t('candidatePortal.tracking.inStage', { stage: stageLabel(progress.stageName, t) })}>
          {progress.isWaitingForInterview
            ? t('candidatePortal.tracking.waitingForInterview')
            : t('candidatePortal.tracking.stageNote')}
        </ProgressBanner>
      );
    case 'hired':
      return (
        <ProgressBanner title={t('candidatePortal.tracking.hired')} isHighlighted>
          {t('candidatePortal.tracking.hiredNote', { company: detail.companyName })}
        </ProgressBanner>
      );
    case 'rejected':
      return <RejectedBanner detail={detail} />;
    case 'withdrawn':
      return (
        <ProgressBanner
          title={t('candidatePortal.tracking.withdrawn')}
          action={
            <Link to={`/${detail.companySlug}/jobs/${detail.jobSlug}`} className={buttonClasses('secondary')}>
              {t('candidatePortal.tracking.viewJob')}
            </Link>
          }
        >
          {t('candidatePortal.tracking.withdrawnNote')}
        </ProgressBanner>
      );
    case 'expired':
      return (
        <ProgressBanner title={t('candidatePortal.tracking.expired')}>
          {t('candidatePortal.tracking.expiredNote')}
        </ProgressBanner>
      );
  }
}

/* Points to what the company still has open, or to the other companies. */
function RejectedBanner({ detail }: { detail: CandidateApplicationDetail }) {
  const { t } = useTranslation();
  const jobs = usePublicJobs(detail.companySlug);
  const isThisJobOpen = jobs.data?.items.some(({ slug }) => slug === detail.jobSlug);
  const otherJobCount = (jobs.data?.totalCount ?? 0) - (isThisJobOpen ? 1 : 0);

  return (
    <ProgressBanner
      title={t('candidatePortal.tracking.rejected')}
      action={
        !jobs.isLoading && (
          <Link to={otherJobCount > 0 ? `/${detail.companySlug}` : '/'} className={buttonClasses('secondary')}>
            {otherJobCount > 0 ? t('public.detail.seeOtherJobs') : t('candidatePortal.exploreJobs')}
          </Link>
        )
      }
    >
      {otherJobCount > 0 && t('public.detail.otherJobCount', { count: otherJobCount })}
    </ProgressBanner>
  );
}
