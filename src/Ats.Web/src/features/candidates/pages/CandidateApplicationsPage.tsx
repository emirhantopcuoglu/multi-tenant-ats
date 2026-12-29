import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses, EmptyState, Pagination } from '@/components/ui';
import { PublicLayout } from '@/features/public/components/PublicLayout';
import { ApplicationRow, ApplicationRowSkeleton } from '../components/ApplicationRow';
import { EmailVerificationBanner } from '../components/EmailVerificationBanner';
import { useAppliedJobIds } from '../useAppliedJobIds';
import { useCandidateApplications } from '../useCandidateApplications';

const PAGE_SIZE = 10;

export function CandidateApplicationsPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const applications = useCandidateApplications(page, PAGE_SIZE);
  // One active application per job, so the number of jobs is the number of active applications.
  const activeCount = useAppliedJobIds(true).data?.size;

  const handlePageChange = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const total = applications.data?.totalCount ?? 0;
  const summary =
    total > 0 &&
    [
      t('candidatePortal.applicationCount', { count: total }),
      Boolean(activeCount) && t('candidatePortal.activeCount', { count: activeCount }),
    ]
      .filter(Boolean)
      .join(', ');

  return (
    <PublicLayout title={t('candidatePortal.applicationsTitle')} description={summary} isFlush>
      <EmailVerificationBanner />

      {applications.isLoading ? (
        <div aria-busy="true" aria-label={t('common.loading')}>
          <ApplicationRowSkeleton />
          <ApplicationRowSkeleton />
          <ApplicationRowSkeleton />
        </div>
      ) : applications.isError ? (
        <div className="sheet-padding">
          <EmptyState
            title={t('candidatePortal.loadError')}
            action={<Button onClick={() => void applications.refetch()}>{t('candidatePortal.retry')}</Button>}
          />
        </div>
      ) : total === 0 ? (
        <div className="sheet-padding">
          <EmptyState
            title={t('candidatePortal.empty')}
            description={t('candidatePortal.emptyHint')}
            action={
              <Link to="/" className={buttonClasses()}>
                {t('candidatePortal.exploreJobs')}
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <ul>
            {applications.data?.items.map((application) => (
              <ApplicationRow key={application.id} application={application} />
            ))}
          </ul>
          {applications.data && applications.data.totalPages > 1 && (
            <div className="sheet-padding border-t border-border py-3.5">
              <Pagination page={page} pageCount={applications.data.totalPages} onPageChange={handlePageChange} />
            </div>
          )}
        </>
      )}
    </PublicLayout>
  );
}
