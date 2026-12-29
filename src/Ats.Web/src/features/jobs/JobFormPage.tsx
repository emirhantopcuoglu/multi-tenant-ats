import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Card, Skeleton, useToast } from '@/components/ui';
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

  const { data: job, isLoading, isError } = useJob(id);
  const { create, update } = useJobForm();
  const { publish } = useJobActions();

  // Kept from the first load: a later refetch must not let a stale form save over newer changes.
  const [openedVersion, setOpenedVersion] = useState<number>();
  if (job && openedVersion === undefined) setOpenedVersion(job.version);

  if (!canManageJobs(role)) return <Navigate to="/jobs" replace />;

  if (isEdit && isLoading) {
    return (
      <Card className="max-w-3xl">
        <Skeleton className="h-72 w-full" />
      </Card>
    );
  }

  if (isEdit && (isError || !job)) {
    return (
      <Card className="max-w-3xl space-y-3 text-center">
        <p className="text-sm text-text-muted">{t('jobForm.loadError')}</p>
        <Button variant="secondary" onClick={() => navigate('/jobs')}>
          {t('common.cancel')}
        </Button>
      </Card>
    );
  }

  const defaultValues = isEdit && job ? jobToValues(job) : emptyJobValues();
  const showPublish = !isEdit || job?.status === 'Draft';
  const submitting = create.isPending || update.isPending || publish.isPending;

  const handleSubmit = async (values: JobFormValues, doPublish: boolean) => {
    const body = valuesToRequest(values);
    try {
      const jobId = isEdit ? (id as string) : await create.mutateAsync(body);
      if (isEdit) await update.mutateAsync({ id: jobId, body, version: openedVersion as number });
      if (doPublish) await publish.mutateAsync(jobId);
      toast({ title: t(doPublish ? 'jobForm.publishedToast' : 'jobForm.savedToast'), tone: 'success' });
      navigate('/jobs');
    } catch (error) {
      const message = isConcurrencyConflict(error) ? 'common.editConflict' : 'jobs.toast.error';
      toast({ title: t(message), tone: 'danger' });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title={t(isEdit ? 'jobForm.editTitle' : 'jobForm.createTitle')} />
      <div className="max-w-3xl">
        <JobForm
          defaultValues={defaultValues}
          mode={isEdit ? 'edit' : 'create'}
          showPublish={showPublish}
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={() => navigate('/jobs')}
        />
      </div>
    </div>
  );
}
