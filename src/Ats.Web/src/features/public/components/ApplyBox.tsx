import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { buttonClasses, Skeleton, type ButtonVariant } from '@/components/ui';
import { useAppliedJobIds } from '@/features/candidates/useAppliedJobIds';
import { canManageJobs } from '@/features/jobs/jobPermissions';
import { cn } from '@/lib/cn';
import { formatDay } from '@/lib/formatDay';
import type { PublicJobDetail } from '@/types/job';

const boxClasses = 'grid gap-3.5 px-4 py-5 md:px-4.5 md:py-6.5 lg:px-7';

interface BoxProps {
  title: string;
  children?: ReactNode;
  links?: { to: string; label: string; variant?: ButtonVariant }[];
  /* Lilac is only for the visitor who can apply right now. */
  isHighlighted?: boolean;
  /* Announced, because it explains why there is no apply button. */
  isNotice?: boolean;
}

function Box({ title, children, links = [], isHighlighted = false, isNotice = false }: BoxProps) {
  return (
    <div
      role={isNotice ? 'status' : undefined}
      className={cn(boxClasses, isHighlighted ? 'bg-highlight text-highlight-fg' : 'bg-accent-subtle')}
    >
      <h2 className="text-2xl/tight font-extrabold tracking-tight lg:text-[1.625rem]/tight">{title}</h2>
      {children && <p>{children}</p>}
      {links.map(({ to, label, variant }) => (
        <Link key={to} to={to} className={cn(buttonClasses(variant), 'w-full')}>
          {label}
        </Link>
      ))}
    </div>
  );
}

interface ApplyBoxProps {
  slug: string;
  job: PublicJobDetail;
  /* Undefined until the company loads. */
  openJobCount: number | undefined;
}

/* Always in the same place; what it says depends on the visitor and the job. */
export function ApplyBox({ slug, job, openJobCount }: ApplyBoxProps) {
  const { t, i18n } = useTranslation();
  const { user, role } = useAuth();
  const appliedJobIds = useAppliedJobIds(user?.kind === 'candidate');

  const isOpen = job.status === 'Published';
  const applicants =
    job.applicationCount === 0
      ? t('public.detail.noApplicants')
      : t('public.detail.applicants', { count: job.applicationCount });

  if (appliedJobIds.isLoading) {
    return (
      <div aria-busy="true" aria-label={t('common.loading')} className={cn(boxClasses, 'bg-accent-subtle')}>
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-11 w-full" />
      </div>
    );
  }

  if (appliedJobIds.data?.has(job.id)) {
    return (
      <Box
        title={t('public.detail.applied')}
        links={[{ to: '/candidate/applications', label: t('public.detail.viewApplications') }]}
      >
        {t('public.detail.appliedHint')} {!isOpen && t('public.detail.closedNote')}
      </Box>
    );
  }

  if (user?.kind === 'company' && user.tenant.slug === slug) {
    return (
      <Box
        title={t('public.detail.ownJob')}
        links={[
          { to: `/applications?job=${job.id}`, label: t('public.detail.ownJobApplications') },
          ...(canManageJobs(role)
            ? [{ to: `/jobs/${job.id}/edit`, label: t('public.detail.editJob'), variant: 'secondary' as const }]
            : []),
        ]}
      >
        {applicants} {!isOpen && t('public.detail.closedNote')}
      </Box>
    );
  }

  if (!isOpen) {
    const hasOtherJobs = Boolean(openJobCount);
    return (
      <Box
        title={t('public.detail.closed')}
        links={[
          hasOtherJobs
            ? { to: `/${slug}`, label: t('public.detail.seeOtherJobs'), variant: 'secondary' }
            : { to: '/', label: t('public.careers.browseOthers'), variant: 'secondary' },
        ]}
        isNotice
      >
        {hasOtherJobs && t('public.detail.otherJobCount', { count: openJobCount })}
      </Box>
    );
  }

  if (user?.kind === 'company') {
    return <Box title={t('public.apply.companyTitle')}>{t('public.detail.companyCannotApply')}</Box>;
  }

  if (user?.status === 'Frozen') {
    return (
      <Box
        title={t('public.apply.frozenTitle')}
        links={[{ to: '/candidate/reactivate', label: t('public.apply.frozenAction') }]}
      >
        {t('public.apply.frozenBody')}
      </Box>
    );
  }

  if (user?.status === 'PendingDeletion') {
    return (
      <Box
        title={t('public.apply.pendingDeletionTitle')}
        links={[{ to: '/candidate/cancel-deletion', label: t('public.apply.pendingDeletionAction') }]}
      >
        {t('public.apply.pendingDeletionBody')}
      </Box>
    );
  }

  return (
    <Box
      title={t('public.detail.applyTitle')}
      links={[{ to: `/${slug}/jobs/${job.slug}/apply`, label: t('public.detail.apply'), variant: 'onHighlight' }]}
      isHighlighted
    >
      {applicants}{' '}
      {job.publishedAtUtc && t('public.detail.postedOn', { date: formatDay(job.publishedAtUtc, i18n.language) })}
    </Box>
  );
}
