import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui';
import { formatDayAndTime } from '@/lib/formatDay';
import type { InterviewListItem } from '@/types/interview';
import { OverviewSection } from './OverviewSection';
import { useInterviewName } from './useInterviewName';

interface UpcomingInterviewsProps {
  interviews: InterviewListItem[];
  isLoading: boolean;
}

/* The ones after the interview in the box at the top. */
export function UpcomingInterviews({ interviews, isLoading }: UpcomingInterviewsProps) {
  const { t, i18n } = useTranslation();
  const interviewName = useInterviewName();

  return (
    <OverviewSection title={t('overview.upcoming.title')}>
      {isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : interviews.length === 0 ? (
        <p className="text-text-muted">{t('overview.upcoming.empty')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {interviews.map((interview) => (
            <li key={interview.id}>
              <Link
                to={`/interviews/${interview.id}`}
                className="block rounded-sm py-3 outline-none transition-colors hover:bg-accent-subtle focus-visible:ring-2 focus-visible:ring-accent"
              >
                <p className="font-bold">{formatDayAndTime(interview.scheduledAtUtc, i18n.language)}</p>
                <p className="wrap-break-word text-text-muted">
                  {interview.candidateName}, {interviewName(interview.type)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </OverviewSection>
  );
}
