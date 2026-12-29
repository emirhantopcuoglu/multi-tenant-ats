import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { ListError } from '@/components/ListStates';
import { PanelPage } from '@/components/layout/PanelPage';
import { buttonClasses, EmptyState, Skeleton, TabPanel, Tabs } from '@/components/ui';
import { ProfileColumns } from '@/features/candidates/components/profile/ProfileColumns';
import { ScheduleInterviewModal } from '@/features/interviews/components/ScheduleInterviewModal';
import { canManageInterviews } from '@/features/interviews/interviewPermissions';
import { toApiError } from '@/lib/problemDetails';
import type { ApplicationDetail, PipelineStage } from '@/types/application';
import { canManageApplications } from './applicationPermissions';
import { useJobStages } from './useApplications';
import { useApplication } from './useApplicationDetail';
import { ActivityTab } from './components/ActivityTab';
import { ApplicationActions } from './components/ApplicationActions';
import { ApplicationInterviewsTab } from './components/ApplicationInterviewsTab';
import { ApplicationSide } from './components/ApplicationSide';
import { ClosedBanner } from './components/ClosedBanner';
import { CvAnalysisTab } from './components/CvAnalysisTab';
import { MissingOutcomeNotice } from './components/MissingOutcomeNotice';
import { OpenCvButton } from './components/OpenCvButton';
import { StageStrip } from './components/StageStrip';

/* Wrapper so the inner view always gets an id and its hooks stay unconditional. */
export function ApplicationDetailPage() {
  const { id } = useParams();
  if (!id) return <Navigate to="/applications" replace />;
  return <ApplicationLoader id={id} />;
}

function ApplicationLoader({ id }: { id: string }) {
  const { t } = useTranslation();
  const { data: application, isLoading, error, refetch } = useApplication(id);
  const { data: stages } = useJobStages(application?.jobId);

  if (application) return <ApplicationView application={application} stages={stages ?? []} />;

  return (
    <PanelPage back={{ to: '/applications', label: t('nav.applications') }} title={t('applicationDetail.title')}>
      {isLoading ? (
        <div aria-busy="true" aria-label={t('common.loading')} className="sheet-padding space-y-6 py-6">
          <Skeleton className="h-12 w-full md:w-3/5" />
          <Skeleton className="h-40 w-full md:w-3/5" />
        </div>
      ) : toApiError(error).code === 'application.not_found' ? (
        <div className="sheet-padding">
          <EmptyState
            title={t('applicationDetail.notFound')}
            action={
              <Link to="/applications" className={buttonClasses('secondary')}>
                {t('applicationDetail.back')}
              </Link>
            }
          />
        </div>
      ) : (
        <ListError title={t('applicationDetail.loadError')} onRetry={() => void refetch()} />
      )}
    </PanelPage>
  );
}

function ApplicationView({ application, stages }: { application: ApplicationDetail; stages: PipelineStage[] }) {
  const { t } = useTranslation();
  const { role } = useAuth();
  const [tab, setTab] = useState('cv');
  const [isScheduling, setIsScheduling] = useState(false);

  const { id, status } = application;
  const isWithdrawn = status === 'Withdrawn';
  const openStages = stages
    .filter((stage) => stage.type !== 'FinalHired' && stage.type !== 'FinalRejected')
    .sort((a, b) => a.order - b.order);

  return (
    <PanelPage
      back={{ to: '/applications', label: t('nav.applications') }}
      title={application.candidateName}
      description={<ContactLine application={application} />}
      action={
        status === 'Active' &&
        canManageApplications(role) && (
          <ApplicationActions
            application={application}
            stages={openStages}
            onScheduleInterview={() => setIsScheduling(true)}
          />
        )
      }
    >
      {status === 'Active' ? (
        <>
          <StageStrip stages={openStages} currentStageId={application.stageId} />
          <MissingOutcomeNotice applicationId={id} />
        </>
      ) : (
        <ClosedBanner status={status} rejectionReason={application.rejectionReason} />
      )}

      <Tabs
        isFlush
        value={isWithdrawn && tab === 'cv' ? 'cover' : tab}
        onValueChange={setTab}
        items={[
          // A withdrawn application no longer shows the CV, nor what was read from it.
          ...(isWithdrawn ? [] : [{ value: 'cv', label: t('applicationDetail.tabs.cv') }]),
          { value: 'cover', label: t('applicationDetail.tabs.cover') },
          ...(application.hasCv && !isWithdrawn
            ? [{ value: 'analysis', label: t('applicationDetail.tabs.analysis') }]
            : []),
          { value: 'interviews', label: t('applicationDetail.tabs.interviews') },
          { value: 'activity', label: t('applicationDetail.tabs.activity') },
        ]}
      >
        <ProfileColumns
          side={
            <ApplicationSide
              application={application}
              stages={stages}
              canSchedule={canManageInterviews(role) && canScheduleNow(application, stages)}
              onSchedule={() => setIsScheduling(true)}
              showsRecentActivity={tab !== 'activity'}
            />
          }
        >
          <TabPanel value="cv" isFlush>
            {application.hasCv ? (
              <OpenCvButton applicationId={id} />
            ) : (
              <p className="text-text-muted">{t('applicationDetail.cv.none')}</p>
            )}
          </TabPanel>
          <TabPanel value="cover" isFlush>
            {application.coverLetter ? (
              <p className="max-w-prose whitespace-pre-wrap wrap-break-word">{application.coverLetter}</p>
            ) : (
              <p className="text-text-muted">{t('applicationDetail.cover.none')}</p>
            )}
          </TabPanel>
          <TabPanel value="analysis" isFlush>
            <CvAnalysisTab applicationId={id} appliedAtUtc={application.appliedAtUtc} />
          </TabPanel>
          <TabPanel value="interviews" isFlush>
            <ApplicationInterviewsTab applicationId={id} />
          </TabPanel>
          <TabPanel value="activity" isFlush>
            <ActivityTab applicationId={id} stages={stages} />
          </TabPanel>
        </ProfileColumns>
      </Tabs>

      <ScheduleInterviewModal
        open={isScheduling}
        onOpenChange={setIsScheduling}
        applicationId={id}
        candidateName={application.candidateName}
        jobTitle={application.jobTitle}
        onScheduled={() => setTab('interviews')}
      />
    </PanelPage>
  );
}

function ContactLine({ application }: { application: ApplicationDetail }) {
  const { jobId, jobTitle, candidateEmail, phone } = application;
  return (
    <>
      {jobTitle && (
        <>
          <Link to={`/applications?job=${jobId}`} className="hover:text-text hover:underline">
            {jobTitle}
          </Link>
          {'. '}
        </>
      )}
      {candidateEmail}
      {phone && (
        <>
          , <span className="whitespace-nowrap">{phone}</span>
        </>
      )}
    </>
  );
}

/* Before the Interview stage, moving the application there is what opens the form. */
function canScheduleNow({ status, stageId }: ApplicationDetail, stages: PipelineStage[]): boolean {
  const interviewOrder = stages.find((stage) => stage.type === 'Interview')?.order;
  const currentOrder = stages.find((stage) => stage.id === stageId)?.order;
  return (
    status === 'Active' &&
    interviewOrder !== undefined &&
    currentOrder !== undefined &&
    currentOrder >= interviewOrder
  );
}
