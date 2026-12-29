import { useTranslation } from 'react-i18next';
import { Status } from '@/components/ui';
import { recommendationTone } from '@/lib/statusColors';
import { FEEDBACK_RECOMMENDATIONS } from '@/types/enums';
import type { ApplicationInterviewOutcome } from '@/types/interview';

const MAX_RATING = 5;

/* Feedback across the application's interviews. Nothing until there is an interview to rate. */
export function InterviewOutcomeSummary({ outcome }: { outcome: ApplicationInterviewOutcome }) {
  const { t, i18n } = useTranslation();
  const { averageRating, expectedFeedbackCount, feedbackCount, recommendationCounts } = outcome;

  if (expectedFeedbackCount === 0) return null;

  return (
    <section className="mb-5 border-b border-border pb-5 md:mb-6.5 md:pb-6.5">
      {averageRating !== null && (
        <h2 className="mb-3.5">
          <span className="block text-sm text-text-muted">{t('applicationDetail.outcome.average')}</span>
          <span className="mt-1 block text-[2.5rem]/none font-extrabold tracking-[-0.03em]">
            {averageRating.toLocaleString(i18n.language, { maximumFractionDigits: 1 })}
            <span className="text-xl font-semibold tracking-normal text-text-muted"> / {MAX_RATING}</span>
          </span>
        </h2>
      )}
      <p className="text-text-muted">
        {t('applicationDetail.outcome.progress', { submitted: feedbackCount, expected: expectedFeedbackCount })}
      </p>
      {feedbackCount > 0 && (
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
          {/* Enum order, most negative first. */}
          {FEEDBACK_RECOMMENDATIONS.filter((value) => recommendationCounts[value]).map((value) => (
            <li key={value}>
              <Status tone={recommendationTone[value]}>
                {t(`recommendation.${value}`)}: {recommendationCounts[value]}
              </Status>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
