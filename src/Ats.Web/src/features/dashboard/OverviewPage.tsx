import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { useApplications } from '@/features/applications/useApplications';
import { canManageInterviews } from '@/features/interviews/interviewPermissions';
import { useInterviews } from '@/features/interviews/useInterviews';
import { canManageJobs } from '@/features/jobs/jobPermissions';
import { useNow } from '@/lib/useNow';
import { findNextUp } from './nextUp';
import { NextUpBox, NextUpError, NextUpSkeleton } from './NextUpBox';
import { RecentApplications } from './RecentApplications';
import { ResponseRateSection } from './ResponseRateSection';
import { SetupSteps } from './SetupSteps';
import { StatCells } from './StatCells';
import { UpcomingInterviews } from './UpcomingInterviews';
import { useDashboardStats } from './useDashboardStats';

const RECENT_APPLICATIONS = 5;
const LISTED_INTERVIEWS = 4;
/* More than are listed, so the user's own interview of the day is found on a busy one. */
const FETCHED_INTERVIEWS = 20;
const CLOCK_INTERVAL_MS = 30_000;

export function OverviewPage() {
  const { t } = useTranslation();
  const { user, role } = useAuth();
  const nowMs = useNow(CLOCK_INTERVAL_MS);

  const stats = useDashboardStats();
  const applications = useApplications({ page: 1, pageSize: RECENT_APPLICATIONS });
  // No start-time filter: Upcoming already drops ended interviews, and one in progress must stay so
  // its panel can still join.
  const upcoming = useInterviews({ page: 1, pageSize: FETCHED_INTERVIEWS, filter: 'Upcoming' });
  const awaitingOutcome = useInterviews({ page: 1, pageSize: 1, filter: 'AwaitingOutcome' });

  const canScheduleInterviews = canManageInterviews(role);
  const isNewCompany = stats.data?.openJobs === 0 && applications.data?.totalCount === 0;
  const nextUp = findNextUp({
    interviews: upcoming.data?.items ?? [],
    userId: user?.id,
    missingOutcomes: canScheduleInterviews ? (awaitingOutcome.data?.totalCount ?? 0) : 0,
    needsFirstJob: isNewCompany && canManageJobs(role),
    nowMs,
  });
  // An interview today comes first whatever the other requests answer, so it doesn't wait for them.
  const isDeciding =
    upcoming.isLoading ||
    (nextUp.kind !== 'today' && (stats.isLoading || applications.isLoading || awaitingOutcome.isLoading));

  const shownInterviewId = 'interview' in nextUp ? nextUp.interview.id : undefined;
  const otherInterviews = (upcoming.data?.items ?? [])
    .filter((interview) => interview.id !== shownInterviewId)
    .slice(0, LISTED_INTERVIEWS);

  return (
    <div className="-mt-4.5 mx-[calc(var(--sheet-padding)*-1)] md:-mt-6">
      <h1 className="sr-only">{t('nav.overview')}</h1>
      <div className="grid border-b border-border xl:grid-cols-[2fr_3fr]">
        {isDeciding ? (
          <NextUpSkeleton />
        ) : upcoming.data ? (
          <NextUpBox
            nextUp={nextUp}
            firstName={user?.firstName ?? ''}
            activeCandidates={stats.data?.activeCandidates ?? 0}
            canScheduleInterviews={canScheduleInterviews}
          />
        ) : (
          <NextUpError onRetry={() => void upcoming.refetch()} />
        )}
        <StatCells stats={stats.data} isLoading={stats.isLoading} />
      </div>

      <div className="grid lg:grid-cols-[1.75fr_1fr]">
        <div className="sheet-padding min-w-0">
          <RecentApplications query={applications} />
        </div>
        <div className="sheet-padding min-w-0 divide-y divide-border border-border max-lg:border-t lg:border-l">
          {isNewCompany && role === 'Admin' && otherInterviews.length === 0 ? (
            <SetupSteps />
          ) : (
            !upcoming.isError && <UpcomingInterviews interviews={otherInterviews} isLoading={upcoming.isLoading} />
          )}
          <ResponseRateSection />
        </div>
      </div>
    </div>
  );
}
