import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CompanyLogo } from '@/components/CompanyLogo';
import { ResponseBadgeLabel } from '@/components/ResponseBadge';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDay } from '@/lib/formatDay';
import type { MarketplaceJob } from '@/types/marketplace';
import { JobFacts } from './JobFacts';

/* The sheet cuts off the last column's and row's lines, hence the -1px margins. */
export const jobGridClasses = '-mb-px grid md:-mr-px md:grid-cols-2 lg:grid-cols-3';

/* On phones the logo stands left of the text; on wider screens it is above it, with the date on the right. */
const tileClasses =
  'grid h-full grid-cols-[3rem_1fr] content-start gap-x-3.5 border-b border-border px-4 py-4.5 md:min-h-62 md:border-r md:px-4.5 md:py-6 lg:px-7';

export function JobTile({ job }: { job: MarketplaceJob }) {
  const { i18n } = useTranslation();

  return (
    <Link
      to={`/${job.companySlug}/jobs/${job.slug}`}
      className={cn(
        tileClasses,
        'group text-text-muted outline-none transition-colors hover:bg-highlight hover:text-highlight-fg focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
        'md:grid-rows-[auto_auto_auto_auto_1fr]',
      )}
    >
      <CompanyLogo
        name={job.companyName}
        slug={job.companySlug}
        logoId={job.companyLogoId}
        size="lg"
        className="max-md:row-span-6"
      />
      <h2 className="min-w-0 wrap-break-word text-xl/tight font-extrabold tracking-tight text-text group-hover:text-highlight-fg md:col-span-2 md:mt-4.5 md:text-[1.4375rem]/tight">
        {job.title}
      </h2>
      <p className="col-start-2 min-w-0 wrap-break-word font-semibold text-text group-hover:text-highlight-fg md:col-span-2 md:col-start-1">
        {job.companyName}
      </p>
      <p className="col-start-2 md:col-span-2 md:col-start-1 md:mt-3">
        <JobFacts {...job} />
      </p>
      {job.publishedAtUtc && (
        <p className="col-start-2 md:row-start-1 md:text-right">{formatDay(job.publishedAtUtc, i18n.language)}</p>
      )}
      {job.companyHasResponseBadge && (
        <ResponseBadgeLabel className="col-start-2 mt-1 group-hover:text-highlight-fg md:col-span-2 md:col-start-1 md:mt-2.5 md:self-end" />
      )}
    </Link>
  );
}

export function JobTileSkeleton() {
  return (
    <div className={tileClasses}>
      <Skeleton className="h-12 w-12 max-md:row-span-4" />
      <Skeleton className="h-6 w-4/5 md:col-span-2 md:mt-4.5" />
      <Skeleton className="col-start-2 mt-2.5 h-4 w-1/2 md:col-span-2 md:col-start-1" />
      <Skeleton className="col-start-2 mt-2.5 h-4 w-3/5 md:col-span-2 md:col-start-1" />
    </div>
  );
}
