import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses, EmptyState, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { CompanyAbout } from './components/CompanyAbout';
import { CompanyHeading, CompanyHeadingSkeleton } from './components/CompanyHeading';
import { CompanyJobRow } from './components/CompanyJobRow';
import { PublicLayout } from './components/PublicLayout';
import { PublicNotFound } from './components/PublicNotFound';
import { hasCompanyAbout } from './hasCompanyAbout';
import { usePublicCompany } from './usePublicCompany';
import { usePublicJobs } from './usePublicJobs';

/* Profile and jobs come from separate endpoints; both 404 on an unknown slug. */
export function PublicCareersPage() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const companyQuery = usePublicCompany(slug);
  const jobsQuery = usePublicJobs(slug);

  if (companyQuery.isError || jobsQuery.isError) {
    return <PublicNotFound />;
  }

  const company = companyQuery.data;
  const jobs = jobsQuery.data?.items;

  if (!company || !jobs) {
    return (
      <PublicLayout heading={<CompanyHeadingSkeleton />}>
        <div aria-busy="true" aria-label={t('common.loading')} className="space-y-6">
          <Skeleton className="h-20 w-full lg:w-3/5" />
          <Skeleton className="h-20 w-full lg:w-3/5" />
          <Skeleton className="h-20 w-full lg:w-3/5" />
        </div>
      </PublicLayout>
    );
  }

  const hasAbout = hasCompanyAbout(company);

  return (
    <PublicLayout heading={<CompanyHeading company={company} />} isFlush>
      <div className={cn('grid min-h-full', hasAbout && 'lg:grid-cols-[1.75fr_1fr]')}>
        <section className="min-w-0">
          {jobs.length === 0 ? (
            <div className="sheet-padding">
              <EmptyState
                title={t('public.careers.none')}
                description={t('public.careers.noneHint')}
                action={
                  <Link to="/" className={buttonClasses()}>
                    {t('public.careers.browseOthers')}
                  </Link>
                }
              />
            </div>
          ) : (
            <>
              <h2 className="sheet-padding pt-5 text-xl font-extrabold tracking-tight md:pt-6.5">
                {t('public.careers.openCount', { count: company.openJobCount })}
              </h2>
              <ul>
                {jobs.map((job) => (
                  <CompanyJobRow key={job.id} slug={slug} job={job} />
                ))}
              </ul>
            </>
          )}
        </section>
        {hasAbout && (
          <section className="sheet-padding min-w-0 border-t border-border py-5 md:py-6.5 lg:border-l lg:border-t-0">
            <CompanyAbout company={company} />
          </section>
        )}
      </div>
    </PublicLayout>
  );
}
