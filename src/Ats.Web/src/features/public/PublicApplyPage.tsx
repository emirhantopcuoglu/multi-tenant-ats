import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses, EmptyState, Skeleton } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { useAppliedJobIds } from '@/features/candidates/useAppliedJobIds';
import { useCandidateProfile } from '@/features/candidates/useCandidateProfile';
import { blockerFromError, findApplyBlocker } from './applyBlocker';
import { ApplyBlocked } from './components/ApplyBlocked';
import { ApplyForm } from './components/ApplyForm';
import { ApplySummary } from './components/ApplySummary';
import { BackHeading } from './components/BackHeading';
import { PublicLayout } from './components/PublicLayout';
import { PublicNotFound } from './components/PublicNotFound';
import { useApplyToJob } from './useApplyToJob';
import { usePublicCompany } from './usePublicCompany';
import { usePublicJob } from './usePublicJobs';

export function PublicApplyPage() {
  const { t } = useTranslation();
  const { slug = '', jobSlug = '' } = useParams();
  const location = useLocation();
  const { user, isLoading: isAuthLoading } = useAuth();
  const isCandidate = user?.kind === 'candidate';
  const jobQuery = usePublicJob(slug, jobSlug);
  const company = usePublicCompany(slug).data;
  const appliedJobIds = useAppliedJobIds(isCandidate);
  const profileQuery = useCandidateProfile(isCandidate);
  const apply = useApplyToJob(slug, jobSlug);

  const backToJob = { to: `/${slug}/jobs/${jobSlug}`, label: t('public.apply.backToJob') };

  // Disabled queries aren't loading, so only candidates wait for the last two.
  if (isAuthLoading || jobQuery.isLoading || appliedJobIds.isLoading || profileQuery.isLoading) {
    return (
      <PublicLayout heading={<BackHeading {...backToJob}>{t('public.apply.title')}</BackHeading>}>
        <div aria-busy="true" aria-label={t('common.loading')} className="max-w-xl space-y-6">
          <Skeleton className="h-18 w-full" />
          <Skeleton className="h-18 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </PublicLayout>
    );
  }

  const job = jobQuery.data;
  if (!job) return <PublicNotFound />;

  // First, because the job counts as applied right after this.
  if (apply.data) {
    return (
      <PublicLayout title={t('public.apply.successTitle')}>
        <EmptyState
          title={company ? `${job.title}, ${company.companyName}` : job.title}
          description={t('public.apply.successBody')}
          action={
            <div className="flex flex-wrap gap-2.5">
              <Link to={`/candidate/applications/${apply.data.id}`} className={buttonClasses()}>
                {t('public.apply.viewApplication')}
              </Link>
              <Link to="/" className={buttonClasses('secondary')}>
                {t('public.apply.browseOthers')}
              </Link>
            </div>
          }
        />
      </PublicLayout>
    );
  }

  const blocker =
    blockerFromError(apply.error) ?? findApplyBlocker(job, user, appliedJobIds.data?.has(job.id) ?? false);
  if (blocker) {
    return (
      <PublicLayout heading={<BackHeading {...backToJob}>{job.title}</BackHeading>}>
        <ApplyBlocked
          blocker={blocker}
          slug={slug}
          jobSlug={jobSlug}
          email={user?.email ?? ''}
          hasOtherJobs={Boolean(company?.openJobCount)}
        />
      </PublicLayout>
    );
  }

  if (user?.kind !== 'candidate') {
    return <Navigate to="/candidate/login" replace state={{ from: location }} />;
  }

  return (
    <PublicLayout isFlush heading={<BackHeading {...backToJob}>{t('public.apply.title')}</BackHeading>}>
      <div className="h-full md:grid md:grid-cols-[1.6fr_1fr] lg:grid-cols-[1.9fr_1fr]">
        {/* First in the source, so on phones it comes before the form. */}
        <aside className="min-w-0 md:order-last md:border-l md:border-border">
          <ApplySummary job={job} company={company} />
        </aside>
        <div className="min-w-0">
          <ApplyForm user={user} profile={profileQuery.data} apply={apply} />
        </div>
      </div>
    </PublicLayout>
  );
}
