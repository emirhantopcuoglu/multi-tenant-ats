import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PanelPage } from '@/components/layout/PanelPage';
import { buttonClasses, EmptyState, Skeleton, useToast } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { isConcurrencyConflict } from '@/lib/problemDetails';
import { canManageJobs } from './jobPermissions';
import { useJob, useJobActions, useJobForm } from './useJobs';
import { JobForm } from './components/JobForm';
import {
  emptyJobValues,
  jobToValues,
  valuesToRequest,
  type JobFormValues,
} from './jobFormSchema';

/* Non-managers who open the URL are sent back to the list. Edit waits for the job before mounting
   the form so the defaults are right. */
export function JobFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { role } = useAuth();

  const { data: job, isLoading } = useJob(id);
  const { create, update } = useJobForm();
  const { publish } = useJobActions();

  // Kept from the first load: a later refetch must not let a stale form save over newer changes.
  const [openedVersion, setOpenedVersion] = useState<number>();
  if (job && openedVersion === undefined) setOpenedVersion(job.version);

  if (!canManageJobs(role)) return <Navigate to="/jobs" replace />;

  const title = t(isEdit ? 'jobForm.editTitle' : 'jobForm.createTitle');

  if (isEdit && !job) {
    return (
      <PanelPage title={title} back={{ to: '/jobs', label: t('nav.jobs') }}>
        <div className="sheet-padding py-5 md:py-7">
          {isLoading ? <Skeleton className="h-72 w-full" /> : <JobNotLoaded />}
        </div>
      </PanelPage>
    );
  }

  const tryPublish = async (jobId: string): Promise<boolean> => {
    try {
      await publish.mutateAsync(jobId);
      return true;
    } catch {
      return false;
    }
  };

  const handleSubmit = async (values: JobFormValues, doPublish: boolean) => {
    const body = valuesToRequest(values);
    let jobId: string;
    try {
      jobId = isEdit ? (id as string) : await create.mutateAsync(body);
      if (isEdit) await update.mutateAsync({ id: jobId, body, version: openedVersion as number });
    } catch (error) {
      const message = isConcurrencyConflict(error) ? 'common.editConflict' : 'jobs.toast.error';
      toast({ title: t(message), tone: 'danger' });
      return;
    }

    if (!doPublish) {
      toast({ title: t('jobForm.savedToast'), tone: 'success' });
    } else if (await tryPublish(jobId)) {
      toast({ title: t('jobForm.publishedToast'), tone: 'success' });
    } else {
      toast({ title: t('jobForm.savedNotPublished'), tone: 'danger' });
    }
    // Also when publishing failed: sending the form again would create a second draft.
    navigate('/jobs');
  };

  return (
    <JobForm
      title={title}
      defaultValues={job ? jobToValues(job) : emptyJobValues()}
      isDraft={!job || job.status === 'Draft'}
      submitting={create.isPending || update.isPending || publish.isPending}
      onSubmit={handleSubmit}
    />
  );
}

function JobNotLoaded() {
  const { t } = useTranslation();
  return (
    <EmptyState
      title={t('jobForm.loadError')}
      description={t('common.errorRetry')}
      action={
        <Link to="/jobs" className={buttonClasses('secondary')}>
          {t('jobForm.backToJobs')}
        </Link>
      }
    />
  );
}
