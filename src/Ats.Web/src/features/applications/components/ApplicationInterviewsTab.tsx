import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui';
import { InterviewStatusBadge } from '@/features/interviews/components/InterviewStatusBadge';
import { useApplicationInterviewOutcome } from '@/features/interviews/useInterviews';
import { cn, focusRing } from '@/lib/cn';
import { useApplicationInterviews } from '../useApplicationDetail';
import { InterviewLines } from './InterviewLines';
import { InterviewOutcomeSummary } from './InterviewOutcomeSummary';

export function ApplicationInterviewsTab({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation();
  const { data, isLoading } = useApplicationInterviews(applicationId);
  const { data: outcome } = useApplicationInterviewOutcome(applicationId);

  if (isLoading) return <Skeleton className="h-32 w-full" />;
  if (!data) return <p className="text-text-muted">{t('applicationDetail.interviews.error')}</p>;
  if (data.items.length === 0) return <p className="text-text-muted">{t('applicationDetail.interviews.empty')}</p>;

  return (
    <>
      {outcome && <InterviewOutcomeSummary outcome={outcome} />}
      <ul className="divide-y divide-border">
        {data.items.map((interview) => (
          <li key={interview.id} className="first:*:pt-0">
            <Link
              to={`/interviews/${interview.id}`}
              className={cn(
                'block justify-between gap-5 rounded-sm py-3.5 transition-colors hover:bg-accent-subtle lg:flex lg:items-center',
                focusRing,
              )}
            >
              <InterviewLines interview={interview} />
              <div className="shrink-0 max-lg:mt-1">
                <InterviewStatusBadge interview={interview} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
