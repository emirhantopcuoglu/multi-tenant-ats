import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CompanyLogo } from '@/components/CompanyLogo';
import { Skeleton, Status } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDay } from '@/lib/formatDay';
import { formatRelativeTime } from '@/lib/relativeTime';
import { stageLabel } from '@/lib/stageLabel';
import { applicationStatusTone } from '@/lib/statusColors';
import type { CandidateApplicationItem } from '../candidateApplicationsApi';

/* The last column has a fixed width, so the stages line up from row to row. On phones the stage goes
   under the job title. */
const rowClasses =
  'sheet-padding grid grid-cols-[3rem_1fr_auto] gap-x-3.5 gap-y-1.5 py-4.5 md:grid-cols-[3rem_1.6fr_1fr_6.5rem] md:items-center md:gap-x-5.5 md:py-5.5';

export function ApplicationRow({ application }: { application: CandidateApplicationItem }) {
  const { t, i18n } = useTranslation();
  const { status, currentStageName, lastCompanyActivityAtUtc } = application;
  const lastInterest = lastCompanyActivityAtUtc
    ? t('candidatePortal.lastInterest', { time: formatRelativeTime(lastCompanyActivityAtUtc, i18n.language) })
    : t('candidatePortal.notOpenedYet');

  return (
    <li className="border-b border-border last:border-0">
      <Link
        to={`/candidate/applications/${application.id}`}
        className={cn(
          rowClasses,
          'text-text-muted outline-none transition-colors hover:bg-accent-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
        )}
      >
        <CompanyLogo
          name={application.companyName}
          slug={application.companySlug}
          logoId={application.companyLogoId}
          size="lg"
        />
        <div className="min-w-0">
          <h2 className="wrap-break-word text-lg/tight font-extrabold tracking-tight text-text md:text-xl/tight">
            {application.jobTitle}
          </h2>
          <p className="wrap-break-word">{application.companyName}</p>
        </div>
        <div className="min-w-0 max-md:col-span-2 max-md:col-start-2 max-md:row-start-2">
          {currentStageName && (
            <p className="wrap-break-word font-bold text-text">{stageLabel(currentStageName, t)}</p>
          )}
          <p>
            {status === 'Active'
              ? lastInterest
              : t('candidatePortal.appliedOn', { date: formatDay(application.appliedAtUtc, i18n.language) })}
          </p>
        </div>
        <Status tone={applicationStatusTone[status]}>{t(`status.${status}`)}</Status>
      </Link>
    </li>
  );
}

export function ApplicationRowSkeleton() {
  return (
    <div className={cn(rowClasses, 'border-b border-border last:border-0')}>
      <Skeleton className="h-12 w-12" />
      <div className="max-md:col-span-2">
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="mt-2.5 h-4 w-2/5" />
      </div>
    </div>
  );
}
