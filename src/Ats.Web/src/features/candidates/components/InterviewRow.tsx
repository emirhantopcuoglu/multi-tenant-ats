import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDay, formatTime, formatUpcomingDay } from '@/lib/formatDay';
import type { CandidateInterviewSummary } from '../candidateInterviewsApi';
import { CandidateInterviewStatus } from './CandidateInterviewStatus';

/* The outer columns have a fixed width, so the jobs and states line up from row to row. On phones the
   job goes under the time. */
const rowClasses =
  'sheet-padding grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 py-4.5 md:grid-cols-[12.5rem_1fr_6.5rem] md:items-center md:gap-x-5.5 md:py-5.5';

interface InterviewRowProps {
  interview: CandidateInterviewSummary;
  isAhead: boolean;
}

export function InterviewRow({ interview, isAhead }: InterviewRowProps) {
  const { t, i18n } = useTranslation();
  const formatRowDay = isAhead ? formatUpcomingDay : formatDay;

  return (
    <li className="border-b border-border last:border-0">
      <Link
        to={`/candidate/applications/${interview.applicationId}`}
        className={cn(
          rowClasses,
          'text-text-muted outline-none transition-colors hover:bg-accent-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
        )}
      >
        <div>
          <p className="text-[2.125rem]/none font-extrabold tracking-[-0.045em] text-text md:text-[2.5rem]/none">
            {formatTime(interview.scheduledAtUtc, i18n.language)}
          </p>
          <p className="mt-1">{formatRowDay(interview.scheduledAtUtc, i18n.language)}</p>
        </div>
        <div className="min-w-0 max-md:col-span-2 max-md:row-start-2">
          <h2 className="wrap-break-word text-lg/tight font-extrabold tracking-tight text-text md:text-xl/tight">
            {interview.jobTitle}
          </h2>
          <p className="wrap-break-word">
            {interview.companyName}. {t(`candidatePortal.interviewName.${interview.type}`)},{' '}
            {t('interviews.minutesShort', { count: interview.durationMinutes })}
          </p>
        </div>
        <CandidateInterviewStatus status={interview.status} isAhead={isAhead} />
      </Link>
    </li>
  );
}

export function InterviewRowSkeleton() {
  return (
    <div className={cn(rowClasses, 'border-b border-border last:border-0')}>
      <Skeleton className="h-10 w-28" />
      <div className="max-md:col-span-2">
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="mt-2.5 h-4 w-2/5" />
      </div>
    </div>
  );
}
