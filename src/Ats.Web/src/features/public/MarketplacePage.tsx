import { Navigate, useSearchParams } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { Button, EmptyState, Pagination } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';
import { HomePitch } from './components/HomePitch';
import { JobSearchForm } from './components/JobSearchForm';
import { JobTile, JobTileSkeleton, jobGridClasses } from './components/JobTile';
import { PublicLayout } from './components/PublicLayout';
import { allJobsParams, countFilters, JOB_SEARCH_PARAMS, jobSearchParams, readJobSearch, readPage } from './jobSearch';
import type { MarketplaceTotals } from './marketplaceApi';
import { useDefaultCountry } from './useDefaultCountry';
import { useMarketplaceJobs, useMarketplaceTotals } from './useMarketplaceJobs';

const SKELETON_COUNT = 6;
const paddingClasses = 'px-4 md:px-4.5 lg:px-7';

/* Holds two lines while the numbers load, so the sheet below doesn't jump. */
function HomeTitle({ totals, isLoading }: { totals: MarketplaceTotals | undefined; isLoading: boolean }) {
  const { t } = useTranslation();
  const components = { number: <span className="text-highlight" /> };

  if (!totals || totals.openJobs === 0) {
    return <span className={cn(isLoading && 'flex min-h-[2lh] items-end')}>{t('public.marketplace.jobsHeading')}</span>;
  }
  return (
    <>
      <Trans i18nKey="public.marketplace.openJobs" count={totals.openJobs} components={components} />
      <br />
      <Trans i18nKey="public.marketplace.hiringCompanies" count={totals.hiringCompanies} components={components} />
    </>
  );
}

/* Search, filters and page live in the URL so results can be shared. */
export function MarketplacePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const defaultCountry = useDefaultCountry();
  const jobSearch = readJobSearch(searchParams, defaultCountry.country);
  const page = readPage(searchParams);
  const isFiltered = Boolean(jobSearch.search) || countFilters(jobSearch) > 0;

  // Waits for the default country, so jobs from everywhere don't flash by first.
  const isCountryKnown = !defaultCountry.isLoading || searchParams.has(JOB_SEARCH_PARAMS.country);
  const jobsQuery = useMarketplaceJobs(page, jobSearch, isCountryKnown);
  const totalsQuery = useMarketplaceTotals();

  if (user?.kind === 'company') return <Navigate to="/dashboard" replace />;

  const jobs = jobsQuery.data;
  // Placeholder data is the previous search's result, so an empty one says nothing about all jobs.
  const hasNoJobsAtAll = jobs?.totalCount === 0 && !isFiltered && !jobsQuery.isPlaceholderData;

  function showAllJobs() {
    setSearchParams(allJobsParams(defaultCountry.country), { replace: true });
  }

  function handlePageChange(newPage: number) {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set('page', String(newPage));
        return next;
      },
      { replace: true },
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderJobs() {
    if (jobsQuery.isError) {
      return (
        <div className={paddingClasses}>
          <EmptyState
            title={t('public.marketplace.loadFailed')}
            description={t('public.marketplace.loadFailedHint')}
            action={<Button onClick={() => void jobsQuery.refetch()}>{t('public.marketplace.retry')}</Button>}
          />
        </div>
      );
    }
    if (!jobs) {
      return (
        <div aria-busy="true" aria-label={t('common.loading')} className={jobGridClasses}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <JobTileSkeleton key={index} />
          ))}
        </div>
      );
    }
    if (hasNoJobsAtAll) {
      return (
        <div className={paddingClasses}>
          <EmptyState title={t('public.marketplace.none')} description={t('public.marketplace.noneHint')} />
        </div>
      );
    }
    if (jobs.items.length === 0) {
      return (
        <div className={paddingClasses}>
          <EmptyState
            title={t('public.marketplace.noResults')}
            description={t('public.marketplace.noResultsHint')}
            action={<Button onClick={showAllJobs}>{t('public.marketplace.clearFilters')}</Button>}
          />
        </div>
      );
    }
    return (
      <>
        {isFiltered && (
          <div className={cn('flex justify-between gap-4 border-b border-border py-2.5 text-text-muted', paddingClasses)}>
            <p role="status">{t('public.marketplace.resultCount', { count: jobs.totalCount })}</p>
            <button
              type="button"
              onClick={showAllJobs}
              className={cn('cursor-pointer rounded-sm font-semibold text-accent hover:underline', focusRing)}
            >
              {t('public.marketplace.clearFilters')}
            </button>
          </div>
        )}
        <ul className={jobGridClasses}>
          {jobs.items.map((job) => (
            <li key={job.id} className="min-w-0">
              <JobTile job={job} />
            </li>
          ))}
        </ul>
        {jobs.totalPages > 1 && (
          <div className={cn('border-t border-border py-3.5', paddingClasses)}>
            <Pagination page={page} pageCount={jobs.totalPages} onPageChange={handlePageChange} />
          </div>
        )}
      </>
    );
  }

  return (
    <PublicLayout
      hasLargeTitle
      isFlush
      title={<HomeTitle totals={totalsQuery.data} isLoading={totalsQuery.isLoading} />}
      belowSheet={!user && <HomePitch />}
    >
      {!hasNoJobsAtAll && (
        <JobSearchForm
          jobSearch={jobSearch}
          onSubmit={(form) => setSearchParams(jobSearchParams(form, defaultCountry.country), { replace: true })}
        />
      )}
      {renderJobs()}
    </PublicLayout>
  );
}
