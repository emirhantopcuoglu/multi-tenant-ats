import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Markdown } from '@/components/Markdown';
import { Skeleton } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';
import { ApplyBox } from './components/ApplyBox';
import { BenefitList } from './components/BenefitList';
import { CompanyCard } from './components/CompanyCard';
import { JobFactRow } from './components/JobFactRow';
import { PublicLayout } from './components/PublicLayout';
import { PublicNotFound } from './components/PublicNotFound';
import { titleClasses } from './components/titleClasses';
import { usePublicCompany } from './usePublicCompany';
import { usePublicJob } from './usePublicJobs';

function JobHeading({ slug, companyName, children }: { slug: string; companyName?: string; children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <>
      <Link to={`/${slug}`} className={cn('rounded-sm text-text-muted hover:text-text', focusRing)}>
        {companyName ? t('public.detail.allJobsAt', { name: companyName }) : t('public.detail.allJobs')}
      </Link>
      <h1 className={cn(titleClasses, 'mt-2 wrap-break-word md:mt-4')}>{children}</h1>
    </>
  );
}

/* Only the job decides the 404 state; the company card just disappears if it fails. */
export function PublicJobDetailPage() {
  const { t } = useTranslation();
  const { slug = '', jobSlug = '' } = useParams();
  const jobQuery = usePublicJob(slug, jobSlug);
  const company = usePublicCompany(slug).data;

  if (jobQuery.isLoading) {
    return (
      <PublicLayout
        heading={
          <JobHeading slug={slug} companyName={company?.companyName}>
            <Skeleton className="h-[1.25em] w-3/5" />
          </JobHeading>
        }
      >
        <div aria-busy="true" aria-label={t('common.loading')} className="space-y-6">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-64 w-full md:w-3/5" />
        </div>
      </PublicLayout>
    );
  }

  const job = jobQuery.data;
  if (!job) return <PublicNotFound />;

  return (
    <PublicLayout
      isFlush
      heading={
        <JobHeading slug={slug} companyName={company?.companyName}>
          {job.title}
        </JobHeading>
      }
    >
      <JobFactRow job={job} />
      <div className="md:grid md:grid-cols-[1.6fr_1fr] lg:grid-cols-[1.9fr_1fr]">
        {/* First in the source, so on phones the apply box comes before the long text. */}
        <aside className="min-w-0 max-md:border-b max-md:border-border md:order-last md:border-l md:border-border">
          <ApplyBox slug={slug} job={job} openJobCount={company?.openJobCount} />
          {company && <CompanyCard company={company} />}
        </aside>
        <div className="min-w-0 space-y-6.5 px-4 py-5 md:px-4.5 md:py-6.5 lg:px-7">
          <section className="max-w-[68ch]">
            <h2 className="text-xl font-extrabold tracking-tight">{t('public.detail.about')}</h2>
            <Markdown className="mt-2">{job.description}</Markdown>
          </section>
          <BenefitList benefits={job.benefits} title={t('public.detail.benefits')} />
        </div>
      </div>
    </PublicLayout>
  );
}
