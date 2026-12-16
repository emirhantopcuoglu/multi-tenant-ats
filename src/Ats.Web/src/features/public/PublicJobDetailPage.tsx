import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogoWithResponseMark, ResponseBadgeChip } from '@/components/ResponseBadge';
import { Badge, Button, Card, Skeleton } from '@/components/ui';
import { Markdown } from '@/components/Markdown';
import { useAuth } from '@/app/auth/auth-context';
import { canManageJobs } from '@/features/jobs/jobPermissions';
import { useAppliedJobIds } from '@/features/candidates/useAppliedJobIds';
import type { Job } from '@/types/job';
import type { PublicCompanyProfile } from './publicCompanyApi';
import { BenefitList } from './components/BenefitList';
import { PublicLayout } from './components/PublicLayout';
import { PublicNotFound } from './components/PublicNotFound';
import { usePublicCompany } from './usePublicCompany';
import { usePublicJob, usePublicJobs } from './usePublicJobs';

const OTHER_JOBS_LIMIT = 3;

/* Only the job decides the 404 state; the company and other-roles sections just disappear if they
   fail. */
export function PublicJobDetailPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { slug = '', jobSlug = '' } = useParams();
  const { user, role } = useAuth();
  const jobQuery = usePublicJob(slug, jobSlug);
  const companyQuery = usePublicCompany(slug);
  const jobsQuery = usePublicJobs(slug);
  const appliedJobIds = useAppliedJobIds(user?.kind === 'candidate');

  if (jobQuery.isLoading) {
    return (
      <PublicLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-64 w-full" />
        </div>
      </PublicLayout>
    );
  }

  if (jobQuery.isError || !jobQuery.data) {
    return <PublicNotFound />;
  }

  const job = jobQuery.data;
  const isOpen = job.status === 'Published';
  // A company account can't apply anywhere; on its own job it gets the way back to the app instead.
  const isOwnJob = user?.kind === 'company' && user.tenant.slug === slug;
  const company = companyQuery.data;
  const salary = formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryCurrency, i18n.language);
  const postedOn = job.publishedAtUtc
    ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(
        new Date(job.publishedAtUtc),
      )
    : null;
  const otherJobs = (jobsQuery.data?.items ?? [])
    .filter((item) => item.id !== job.id)
    .slice(0, OTHER_JOBS_LIMIT);

  return (
    <PublicLayout>
      <div className="space-y-6">
        <Link to={`/${slug}`} className="text-sm text-text-muted transition-colors hover:text-accent">
          {t('public.detail.back')}
        </Link>

        <div className="space-y-2">
          {company && (
            <Link
              to={`/${slug}`}
              className="text-sm font-medium text-text-muted transition-colors hover:text-accent"
            >
              {company.companyName}
            </Link>
          )}
          <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
            <span>{job.department}</span>
            <span aria-hidden="true">·</span>
            <span>{job.country ? `${job.city}, ${job.country}` : job.city}</span>
            {postedOn && (
              <>
                <span aria-hidden="true">·</span>
                <span>{t('public.detail.postedOn', { date: postedOn })}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>
              {job.applicationCount === 0
                ? t('public.detail.noApplicants')
                : t('public.detail.applicants', { count: job.applicationCount })}
            </span>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge tone="neutral">{t(`employmentType.${job.employmentType}`)}</Badge>
            <Badge tone="neutral">{t(`experienceLevel.${job.experienceLevel}`)}</Badge>
            {salary && <Badge tone="accent">{salary}</Badge>}
          </div>
        </div>

        {!isOpen && (
          <p role="status" className="rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-text">
            {t('public.detail.closed')}
          </p>
        )}

        <Card>
          <Markdown>{job.description}</Markdown>
        </Card>

        <BenefitList benefits={job.benefits} title={t('public.detail.benefits')} />

        <div className="flex justify-center">
          {appliedJobIds.data?.has(job.id) ? (
            <div className="flex flex-col items-center gap-2">
              <Badge tone="success" dot>
                {t('public.detail.applied')}
              </Badge>
              <Link
                to="/candidate/applications"
                className="text-sm font-medium text-accent hover:underline"
              >
                {t('public.detail.viewApplications')}
              </Link>
            </div>
          ) : isOwnJob ? (
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => navigate(`/applications?job=${job.id}`)}>
                {t('public.detail.ownJobApplications')}
              </Button>
              {canManageJobs(role) && (
                <Button variant="secondary" onClick={() => navigate(`/jobs/${job.id}/edit`)}>
                  {t('public.detail.editJob')}
                </Button>
              )}
            </div>
          ) : user?.kind === 'company' ? (
            isOpen && <p className="text-center text-sm text-text-muted">{t('public.detail.companyCannotApply')}</p>
          ) : isOpen ? (
            <Button onClick={() => navigate(`/${slug}/jobs/${jobSlug}/apply`)}>
              {t('public.detail.apply')}
            </Button>
          ) : null}
        </div>

        {company && <CompanyCard slug={slug} company={company} />}

        {otherJobs.length > 0 && (
          <section className="space-y-3" aria-labelledby="other-jobs-heading">
            <h2 id="other-jobs-heading" className="text-lg font-semibold tracking-tight">
              {company
                ? t('public.detail.otherJobsAt', { name: company.companyName })
                : t('public.detail.otherJobs')}
            </h2>
            <ul className="space-y-3">
              {otherJobs.map((item) => (
                <OtherJobRow key={item.id} slug={slug} job={item} />
              ))}
            </ul>
            <Link
              to={`/${slug}`}
              className="inline-block text-sm font-medium text-accent hover:underline"
            >
              {t('public.detail.allJobs')}
            </Link>
          </section>
        )}
      </div>
    </PublicLayout>
  );
}

/* Everything except the name is optional. */
function CompanyCard({ slug, company }: { slug: string; company: PublicCompanyProfile }) {
  const { t } = useTranslation();

  return (
    <Card className="space-y-3">
      <div className="flex items-center gap-3">
        <LogoWithResponseMark
          name={company.companyName}
          slug={slug}
          logoId={company.logoId}
          size="lg"
          hasResponseBadge={company.hasResponseBadge}
        />
        <div className="min-w-0">
          <Link
            to={`/${slug}`}
            className="block truncate text-base font-semibold text-text transition-colors hover:text-accent"
          >
            {company.companyName}
          </Link>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">
            {company.location && <span>{company.location}</span>}
            {company.location && company.website && <span aria-hidden="true">·</span>}
            {company.website && (
              <a
                href={company.website}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline"
              >
                {t('public.careers.website')}
              </a>
            )}
          </div>
        </div>
      </div>
      {company.hasResponseBadge && <ResponseBadgeChip />}
      {company.description && (
        <p className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-text-muted">
          {company.description}
        </p>
      )}
      <Link to={`/${slug}`} className="inline-block text-sm font-medium text-accent hover:underline">
        {company.openJobCount > 0
          ? t('public.careers.openCount', { count: company.openJobCount })
          : t('public.detail.viewCompany')}
      </Link>
    </Card>
  );
}

/* Same shape as the careers page cards. */
function OtherJobRow({ slug, job }: { slug: string; job: Job }) {
  const { t } = useTranslation();

  return (
    <li>
      <Link to={`/${slug}/jobs/${job.slug}`} className="block">
        <Card className="space-y-2 transition-colors hover:border-accent">
          <h3 className="text-base font-semibold text-text">{job.title}</h3>
          <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
            <span>{job.department}</span>
            <span aria-hidden="true">·</span>
            <span>{job.country ? `${job.city}, ${job.country}` : job.city}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="neutral">{t(`employmentType.${job.employmentType}`)}</Badge>
            <Badge tone="neutral">{t(`experienceLevel.${job.experienceLevel}`)}</Badge>
          </div>
        </Card>
      </Link>
    </li>
  );
}

/* Intl throws on an unknown currency code, so fall back to plain text. */
function formatSalaryRange(
  min: number | null,
  max: number | null,
  currency: string | null,
  locale: string,
): string | null {
  if (min === null || max === null || !currency) return null;

  try {
    const formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    });
    return `${formatter.format(min)} – ${formatter.format(max)}`;
  } catch {
    return `${min.toLocaleString(locale)} – ${max.toLocaleString(locale)} ${currency}`;
  }
}
