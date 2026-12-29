import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses, EmptyState } from '@/components/ui';
import { ResendVerificationButton } from '@/features/candidates/components/ResendVerificationButton';
import type { ApplyBlocker } from '../applyBlocker';

interface ApplyBlockedProps {
  blocker: ApplyBlocker;
  slug: string;
  jobSlug: string;
  email: string;
  hasOtherJobs: boolean;
}

/* Says why there is no form and what to do about it. */
export function ApplyBlocked({ blocker, slug, jobSlug, email, hasOtherJobs }: ApplyBlockedProps) {
  const { t } = useTranslation();

  const link = (to: string, label: string) => (
    <Link to={to} className={buttonClasses()}>
      {label}
    </Link>
  );
  const otherJobs = hasOtherJobs
    ? link(`/${slug}`, t('public.detail.seeOtherJobs'))
    : link('/', t('public.careers.browseOthers'));
  const otherJobsHint = hasOtherJobs && t('public.apply.closedBody');

  const messages: Record<ApplyBlocker, { title: string; description?: ReactNode; action: ReactNode }> = {
    closed: { title: t('public.detail.closed'), description: otherJobsHint, action: otherJobs },
    closedMeanwhile: {
      title: t('public.apply.closedMeanwhileTitle'),
      description: (
        <>
          {t('public.apply.notSent')} {otherJobsHint}
        </>
      ),
      action: otherJobs,
    },
    companyAccount: {
      title: t('public.apply.companyTitle'),
      description: t('public.detail.companyCannotApply'),
      action: link(`/${slug}/jobs/${jobSlug}`, t('public.apply.backToJob')),
    },
    pendingDeletion: {
      title: t('public.apply.pendingDeletionTitle'),
      description: t('public.apply.pendingDeletionBody'),
      action: link('/candidate/cancel-deletion', t('public.apply.pendingDeletionAction')),
    },
    frozen: {
      title: t('public.apply.frozenTitle'),
      description: t('public.apply.frozenBody'),
      action: link('/candidate/reactivate', t('public.apply.frozenAction')),
    },
    emailNotVerified: {
      title: t('candidatePortal.verifyEmail.blockedTitle'),
      description: t('candidatePortal.verifyEmail.blockedBody', { email }),
      action: (
        <div className="flex flex-wrap gap-2.5">
          <ResendVerificationButton email={email} />
          <Link to="/candidate/applications" className={buttonClasses('secondary')}>
            {t('candidatePortal.verifyEmail.goToApplications')}
          </Link>
        </div>
      ),
    },
    alreadyApplied: {
      title: t('public.apply.alreadyAppliedTitle'),
      description: t('public.detail.appliedHint'),
      action: link('/candidate/applications', t('public.detail.viewApplications')),
    },
  };

  return <EmptyState {...messages[blocker]} />;
}
