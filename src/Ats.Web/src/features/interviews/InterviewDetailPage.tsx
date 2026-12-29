import { Link, Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { ListError } from '@/components/ListStates';
import { PanelPage } from '@/components/layout/PanelPage';
import { buttonClasses, EmptyState, Skeleton, textLinkClasses } from '@/components/ui';
import { useApplication } from '@/features/applications/useApplicationDetail';
import { ProfileColumns } from '@/features/candidates/components/profile/ProfileColumns';
import { ProfileSection } from '@/features/candidates/components/profile/ProfileSection';
import { fullName, useUserLookup } from '@/features/users/useUsers';
import { toApiError } from '@/lib/problemDetails';
import type { InterviewDetail } from '@/types/interview';
import { canManageInterviews } from './interviewPermissions';
import { useInterview } from './useInterviews';
import { FeedbackSection } from './components/FeedbackSection';
import { InterviewActions } from './components/InterviewActions';
import { InterviewBanner } from './components/InterviewBanner';

/* Wrapper so the inner view always gets an id and its hooks stay unconditional. */
export function InterviewDetailPage() {
  const { id } = useParams();
  if (!id) return <Navigate to="/interviews" replace />;
  return <InterviewLoader id={id} />;
}

function InterviewLoader({ id }: { id: string }) {
  const { t } = useTranslation();
  const { data: interview, isLoading, error, refetch } = useInterview(id);

  if (interview) return <InterviewView interview={interview} />;

  return (
    <PanelPage back={{ to: '/interviews', label: t('nav.interviews') }} title={t('interviews.detail.title')}>
      {isLoading ? (
        <div aria-busy="true" aria-label={t('common.loading')} className="sheet-padding space-y-6 py-6">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-24 w-full md:w-3/5" />
        </div>
      ) : toApiError(error).code === 'interview.not_found' ? (
        <div className="sheet-padding">
          <EmptyState
            title={t('interviews.detail.notFound')}
            action={
              <Link to="/interviews" className={buttonClasses('secondary')}>
                {t('interviews.detail.back')}
              </Link>
            }
          />
        </div>
      ) : (
        <ListError title={t('interviews.detail.loadError')} onRetry={() => void refetch()} />
      )}
    </PanelPage>
  );
}

function InterviewView({ interview }: { interview: InterviewDetail }) {
  const { t } = useTranslation();
  const { role, user } = useAuth();
  const { data: application } = useApplication(interview.applicationId);
  const canManage = canManageInterviews(role);
  const isInterviewer = user !== null && interview.interviewerUserIds.includes(user.id);

  return (
    <PanelPage
      back={{ to: '/interviews', label: t('nav.interviews') }}
      title={application?.candidateName ?? t('interviews.detail.title')}
      action={canManage && <InterviewActions interview={interview} />}
    >
      <InterviewBanner interview={interview} isInterviewer={isInterviewer} canManage={canManage} />
      <ProfileColumns
        side={
          <>
            <Interviewers ids={interview.interviewerUserIds} currentUserId={user?.id} />
            <ProfileSection title={t('interviews.detail.application')}>
              {application && <p className="wrap-break-word">{application.jobTitle}</p>}
              <Link to={`/applications/${interview.applicationId}`} className={textLinkClasses}>
                {t('interviews.detail.viewApplication')}
              </Link>
            </ProfileSection>
          </>
        }
      >
        <FeedbackSection interview={interview} isInterviewer={isInterviewer} />
        {interview.notes && (
          <ProfileSection title={t('interviews.form.notes')}>
            <p className="whitespace-pre-wrap wrap-break-word">{interview.notes}</p>
          </ProfileSection>
        )}
      </ProfileColumns>
    </PanelPage>
  );
}

function Interviewers({ ids, currentUserId }: { ids: string[]; currentUserId: string | undefined }) {
  const { t } = useTranslation();
  const users = useUserLookup();
  const interviewers = ids.flatMap((id) => users.get(id) ?? []);

  return (
    <ProfileSection title={t('interviews.col.interviewers')}>
      {interviewers.length === 0 ? (
        <p className="text-text-muted">{t('interviews.detail.noInterviewers')}</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {interviewers.map((interviewer) => (
            <li key={interviewer.id} className="flex justify-between gap-4 py-3 last:pb-0">
              <span className="min-w-0 wrap-break-word font-bold">{fullName(interviewer)}</span>
              {interviewer.id === currentUserId && (
                <span className="text-text-muted">{t('interviews.detail.you')}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </ProfileSection>
  );
}
