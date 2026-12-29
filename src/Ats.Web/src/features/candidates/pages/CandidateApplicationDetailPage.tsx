import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { Button, buttonClasses, EmptyState, Skeleton, useToast } from '@/components/ui';
import { BackHeading } from '@/features/public/components/BackHeading';
import { PublicLayout } from '@/features/public/components/PublicLayout';
import { cn, focusRing } from '@/lib/cn';
import { applicationProgress } from '../applicationProgress';
import type { CandidateApplicationDetail } from '../candidateApplicationsApi';
import { ApplicationHistory } from '../components/ApplicationHistory';
import { ApplicationProgressBanner } from '../components/ApplicationProgressBanner';
import { ApplicationSidebar } from '../components/ApplicationSidebar';
import { WithdrawApplicationDialog } from '../components/WithdrawApplicationDialog';
import { useCandidateApplication } from '../useCandidateApplication';
import { useWithdrawApplication } from '../useWithdrawApplication';

const LIST_PATH = '/candidate/applications';

export function CandidateApplicationDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const query = useCandidateApplication(id);

  if (query.data) return <TrackingView detail={query.data} />;

  if (query.isLoading) {
    return (
      <PublicLayout heading={<Heading><Skeleton className="h-[1.25em] w-3/5" /></Heading>}>
        <div aria-busy="true" aria-label={t('common.loading')} className="space-y-6">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full md:w-3/5" />
        </div>
      </PublicLayout>
    );
  }

  // Someone else's application is a 404 too.
  const isMissing = isAxiosError(query.error) && query.error.response?.status === 404;
  return (
    <PublicLayout>
      <EmptyState
        title={isMissing ? t('candidatePortal.tracking.notFound') : t('candidatePortal.tracking.loadError')}
        action={
          isMissing ? (
            <Link to={LIST_PATH} className={buttonClasses()}>
              {t('candidatePortal.verifyEmail.goToApplications')}
            </Link>
          ) : (
            <Button onClick={() => void query.refetch()}>{t('candidatePortal.retry')}</Button>
          )
        }
      />
    </PublicLayout>
  );
}

function Heading({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <BackHeading to={LIST_PATH} label={t('candidatePortal.applicationsTitle')}>
      {children}
    </BackHeading>
  );
}

function TrackingView({ detail }: { detail: CandidateApplicationDetail }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [openedAtMs] = useState(Date.now);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const withdraw = useWithdrawApplication(detail.id);
  const progress = applicationProgress(detail, openedAtMs);
  const nextInterview = progress.kind === 'interview' ? progress.interview : null;

  const handleWithdraw = () => {
    withdraw.mutate(undefined, {
      onSuccess: () => toast({ title: t('candidatePortal.withdraw.success'), tone: 'success' }),
      onError: (error) => {
        // 409: closed since the page loaded. Neutral tone, no retry.
        const isAlreadyClosed = isAxiosError(error) && error.response?.status === 409;
        toast({
          title: isAlreadyClosed ? t('candidatePortal.withdraw.alreadyClosed') : t('candidatePortal.withdraw.error'),
          tone: isAlreadyClosed ? 'default' : 'danger',
        });
      },
      onSettled: () => setIsDialogOpen(false),
    });
  };

  return (
    <PublicLayout
      isFlush
      heading={
        <>
          <Heading>{detail.jobTitle}</Heading>
          <Link
            to={`/${detail.companySlug}`}
            className={cn('mt-1 inline-block rounded-sm text-text-muted hover:text-text md:text-lg', focusRing)}
          >
            {detail.companyName}
          </Link>
        </>
      }
    >
      <ApplicationProgressBanner detail={detail} progress={progress} />

      <div className="md:grid md:grid-cols-[1.3fr_1fr] lg:grid-cols-[1.75fr_1fr]">
        <section className="sheet-padding min-w-0 py-5 md:py-6.5">
          <h2 className="mb-5 text-xl font-extrabold tracking-tight">{t('candidatePortal.tracking.history')}</h2>
          <ApplicationHistory entries={detail.timeline} />
        </section>
        <ApplicationSidebar
          detail={detail}
          interviews={detail.interviews.filter((interview) => interview !== nextInterview)}
          nowMs={openedAtMs}
          onWithdraw={() => setIsDialogOpen(true)}
        />
      </div>

      <WithdrawApplicationDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleWithdraw}
        submitting={withdraw.isPending}
        jobTitle={detail.jobTitle}
        companyName={detail.companyName}
        hasPlannedInterview={nextInterview !== null}
      />
    </PublicLayout>
  );
}
