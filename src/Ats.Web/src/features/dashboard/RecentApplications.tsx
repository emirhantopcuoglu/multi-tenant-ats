import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Skeleton, Status } from '@/components/ui';
import type { useApplications } from '@/features/applications/useApplications';
import { formatShortDay } from '@/lib/formatDay';
import { applicationStatusTone } from '@/lib/statusColors';
import type { ApplicationListItem } from '@/types/application';
import { OverviewSection } from './OverviewSection';

export function RecentApplications({ query }: { query: ReturnType<typeof useApplications> }) {
  const { t } = useTranslation();

  return (
    <OverviewSection title={t('overview.recentApplications.title')}>
      {query.isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : !query.data ? (
        <div className="space-y-3">
          <p className="text-text-muted">{t('overview.recentApplications.loadError')}</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            {t('interviews.retry')}
          </Button>
        </div>
      ) : query.data.items.length === 0 ? (
        <p className="text-text-muted">{t('overview.recentApplications.empty')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {query.data.items.map((application) => (
            <ApplicationRow key={application.id} application={application} />
          ))}
        </ul>
      )}
    </OverviewSection>
  );
}

/* The last columns have a fixed width, so the jobs line up from row to row. On phones the job goes
   under the name. */
function ApplicationRow({ application }: { application: ApplicationListItem }) {
  const { t, i18n } = useTranslation();

  return (
    <li>
      <Link
        to={`/applications/${application.id}`}
        className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 rounded-sm py-3.5 outline-none transition-colors hover:bg-accent-subtle focus-visible:ring-2 focus-visible:ring-accent md:grid-cols-[1fr_1.3fr_4rem_6.5rem]"
      >
        <span className="min-w-0 wrap-break-word font-bold">{application.candidateName}</span>
        <span className="min-w-0 wrap-break-word max-md:col-span-2 max-md:row-start-2 max-md:text-text-muted">
          {application.jobTitle}
        </span>
        <span className="text-text-muted max-md:hidden">{formatShortDay(application.appliedAtUtc, i18n.language)}</span>
        <span className="text-right">
          <Status tone={applicationStatusTone[application.status]}>{t(`status.${application.status}`)}</Status>
        </span>
      </Link>
    </li>
  );
}
