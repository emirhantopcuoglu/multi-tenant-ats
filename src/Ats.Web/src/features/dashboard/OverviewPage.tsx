import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Status, Tag, Card, Skeleton, StatCard } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { applicationStatusTone } from '@/lib/statusColors';
import { useApplications } from '@/features/applications/useApplications';
import { useInterviews } from '@/features/interviews/useInterviews';
import { RoomEntryAction } from '@/features/interview-room/RoomEntryAction';
import { ResponseRateCard } from './ResponseRateCard';
import { useDashboardStats } from './useDashboardStats';

const PREVIEW_PAGE_SIZE = 5;

export function OverviewPage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const statsQuery = useDashboardStats();
  const recentApplications = useApplications({ page: 1, pageSize: PREVIEW_PAGE_SIZE });
  // No start-time filter: Upcoming already drops ended interviews, and one in progress must stay so
  // its panel can still join.
  const upcomingInterviews = useInterviews({ page: 1, pageSize: PREVIEW_PAGE_SIZE, filter: 'Upcoming' });

  const stats = statsQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[1.75rem]/tight font-extrabold tracking-[-0.035em] md:text-4xl/tight">
          {t('overview.greeting', { name: user?.firstName ?? '' })}
        </h1>
        <p className="text-sm text-text-muted">{t('overview.summary')}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={t('overview.openJobs')}
          value={statsQuery.isLoading ? <Skeleton className="h-7 w-10" /> : (stats?.openJobs ?? '—')}
        />
        <StatCard
          label={t('overview.newApps')}
          hint={t('overview.thisWeek')}
          value={statsQuery.isLoading ? <Skeleton className="h-7 w-10" /> : (stats?.newApplicationsThisWeek ?? '—')}
        />
        <StatCard
          label={t('overview.upcomingInterviews')}
          value={statsQuery.isLoading ? <Skeleton className="h-7 w-10" /> : (stats?.upcomingInterviews ?? '—')}
        />
        <StatCard
          label={t('overview.activeCandidates')}
          value={statsQuery.isLoading ? <Skeleton className="h-7 w-10" /> : (stats?.activeCandidates ?? '—')}
        />
      </div>

      <ResponseRateCard />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RecentApplications query={recentApplications} />
        <UpcomingInterviews query={upcomingInterviews} />
      </div>
    </div>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="space-y-3">
      <h2 className="text-sm font-semibold text-text">{title}</h2>
      {children}
    </Card>
  );
}

function RecentApplications({ query }: { query: ReturnType<typeof useApplications> }) {
  const { t, i18n } = useTranslation();
  const dateFormatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });
  const applications = query.data?.items ?? [];

  return (
    <SectionCard title={t('overview.recentApps')}>
      {query.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : applications.length === 0 ? (
        <p className="py-2 text-text-muted">{t('overview.noApps')}</p>
      ) : (
        <ul className="divide-y divide-divider">
          {applications.map((application) => (
            <li key={application.id}>
              <Link
                to={`/applications/${application.id}`}
                className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:text-accent"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text">{application.candidateName}</p>
                  <p className="text-xs text-text-muted">
                    {dateFormatter.format(new Date(application.appliedAtUtc))}
                  </p>
                </div>
                <Status tone={applicationStatusTone[application.status]}>
                  {t(`status.${application.status}`)}
                </Status>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

function UpcomingInterviews({ query }: { query: ReturnType<typeof useInterviews> }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const dateTimeFormatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  const interviews = query.data?.items ?? [];

  return (
    <SectionCard title={t('overview.upcomingInt')}>
      {query.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : interviews.length === 0 ? (
        <p className="py-2 text-text-muted">{t('overview.noInterviews')}</p>
      ) : (
        <ul className="divide-y divide-divider">
          {interviews.map((interview) => (
            // The entry sits beside the link, not inside it: a button inside a link is invalid HTML.
            <li key={interview.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
              <Link
                to={`/interviews/${interview.id}`}
                className="flex min-w-0 flex-auto items-center justify-between gap-3 transition-colors hover:text-accent"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text">{interview.candidateName || '—'}</p>
                  <p className="text-xs text-text-muted">
                    {dateTimeFormatter.format(new Date(interview.scheduledAtUtc))}
                  </p>
                </div>
                <Tag>{t(`interviewType.${interview.type}`)}</Tag>
              </Link>
              {interview.room && user && interview.interviewerUserIds.includes(user.id) && (
                <RoomEntryAction room={interview.room} status={interview.status} />
              )}
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
