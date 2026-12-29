import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui';
import { ProfileSection } from '@/features/candidates/components/profile/ProfileSection';
import type { InterviewDetail } from '@/types/interview';
import { useInterviewFeedback } from '../useInterviews';
import { FeedbackForm } from './FeedbackForm';
import { FeedbackList } from './FeedbackList';

interface FeedbackSectionProps {
  interview: InterviewDetail;
  isInterviewer: boolean;
}

/* The interviewer's own form first, then what the others wrote. */
export function FeedbackSection({ interview, isInterviewer }: FeedbackSectionProps) {
  const { t, i18n } = useTranslation();
  const { data: summary, isLoading } = useInterviewFeedback(interview.id);

  if (!interview.canReceiveFeedback) {
    const hasEnded = interview.status !== 'Scheduled';
    return (
      <ProfileSection title={t('interviews.feedback.panelTitle')}>
        <p className="text-text-muted">
          {hasEnded
            ? t('interviews.feedback.lockedNoOutcome')
            : t(isInterviewer ? 'interviews.feedback.lockedNotYet' : 'interviews.feedback.shownLater')}
        </p>
      </ProfileSection>
    );
  }

  const average = summary?.averageRating?.toLocaleString(i18n.language, { maximumFractionDigits: 1 });

  return (
    <>
      {isInterviewer && summary && !summary.hasCallerSubmitted && (
        <ProfileSection title={t('interviews.feedback.title')}>
          <FeedbackForm interviewId={interview.id} />
        </ProfileSection>
      )}
      <ProfileSection
        title={t('interviews.feedback.panelTitle')}
        aside={average && t('interviews.feedback.average', { rating: average })}
      >
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : !summary ? (
          <p className="text-text-muted">{t('interviews.feedback.loadError')}</p>
        ) : (
          <>
            <p>
              {t('interviews.feedback.progress', { submitted: summary.submittedCount, expected: summary.expectedCount })}
            </p>
            {/* The rule is the server's: nobody reads the others' ratings before giving their own. */}
            {summary.isWithheld && <p className="mt-1.5 text-text-muted">{t('interviews.feedback.withheld')}</p>}
            {summary.items.length > 0 && <FeedbackList items={summary.items} />}
          </>
        )}
      </ProfileSection>
    </>
  );
}
