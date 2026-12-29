import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Card, EmptyState, Pagination, useToast } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { JOB_STATUSES, type JobStatus, type ManualJobCloseReason } from '@/types/enums';
import type { Job } from '@/types/job';
import { canManageJobs } from './jobPermissions';
import { useJobActions, useJobs } from './useJobs';
import { JobsToolbar } from './components/JobsToolbar';
import { JobsTable, JobsTableSkeleton } from './components/JobsTable';
import type { JobAction } from './components/JobRowActions';
import { CloseJobDialog } from './components/CloseJobDialog';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 350;

/* Filters and page live in the URL; search is debounced into it. */
export function JobsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { role, user } = useAuth();
  const canManage = canManageJobs(role);
  const careersSlug = user?.kind === 'company' ? user.tenant.slug : undefined;

  const [searchParams, setSearchParams] = useSearchParams();
  const pageParam = Number(searchParams.get('page'));
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const statusParam = searchParams.get('status');
  const status: JobStatus | '' = JOB_STATUSES.includes(statusParam as JobStatus)
    ? (statusParam as JobStatus)
    : '';
  const search = searchParams.get('q') ?? '';

  const setParam = (key: 'page' | 'status' | 'q', value: string) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'page') next.delete('page');
        return next;
      },
      { replace: true },
    );
  };

  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchInput.trim() !== search) setParam('q', searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [searchInput, search]);

  const { data, isLoading, isError, refetch } = useJobs({
    page,
    pageSize: PAGE_SIZE,
    status: status || undefined,
    search: search || undefined,
  });

  const { publish, close, republish, archive } = useJobActions();
  const [closingJob, setClosingJob] = useState<Job | null>(null);

  const notify = (done: 'published' | 'closed' | 'republished' | 'archived', onSuccess?: () => void) => ({
    onSuccess: () => {
      onSuccess?.();
      toast({ title: t(`jobs.toast.${done}`), tone: 'success' });
    },
    onError: () => toast({ title: t('jobs.toast.error'), tone: 'danger' }),
  });

  const handleAction = (job: Job, action: JobAction) => {
    switch (action) {
      case 'view':
        if (careersSlug) window.open(`/${careersSlug}/jobs/${job.slug}`, '_blank', 'noopener');
        return;
      case 'edit':
        navigate(`/jobs/${job.id}/edit`);
        return;
      case 'close':
        setClosingJob(job);
        return;
      case 'publish':
        publish.mutate(job.id, notify('published'));
        return;
      case 'republish':
        republish.mutate(job.id, notify('republished'));
        return;
      case 'archive':
        archive.mutate(job.id, notify('archived'));
    }
  };

  const handleClose = (reason: ManualJobCloseReason) => {
    if (!closingJob) return;
    close.mutate({ id: closingJob.id, reason }, notify('closed', () => setClosingJob(null)));
  };

  const jobs = data?.items ?? [];
  const hasFilters = status !== '' || search.trim() !== '';

  return (
    <div className="space-y-5">
      <PageHeader title={t('nav.jobs')} />
      <CloseJobDialog
        open={closingJob !== null}
        onOpenChange={(open) => {
          if (!open) setClosingJob(null);
        }}
        onConfirm={handleClose}
        submitting={close.isPending}
      />
      <JobsToolbar
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        status={status}
        onStatusChange={(value) => setParam('status', value)}
        canManage={canManage}
        onNewJob={() => navigate('/jobs/new')}
        careersSlug={careersSlug}
      />

      {isLoading ? (
        <JobsTableSkeleton />
      ) : isError ? (
        <Card>
          <EmptyState
            title={t('jobs.loadError')}
            action={
              <Button variant="secondary" onClick={() => refetch()}>
                {t('jobs.retry')}
              </Button>
            }
          />
        </Card>
      ) : jobs.length === 0 ? (
        <Card>
          <EmptyState
            title={t(hasFilters ? 'jobs.empty.filtered' : 'jobs.empty.title')}
            description={hasFilters ? undefined : t('jobs.empty.body')}
            action={
              canManage && !hasFilters ? (
                <Button onClick={() => navigate('/jobs/new')}>{t('jobs.newJob')}</Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          <JobsTable jobs={jobs} canManage={canManage} onAction={handleAction} />
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-sm text-text-muted">
              {t('jobs.rows', { count: data?.totalCount ?? 0 })}
            </p>
            <Pagination
              page={page}
              pageCount={data?.totalPages ?? 1}
              onPageChange={(nextPage) => setParam('page', String(nextPage))}
            />
          </div>
        </div>
      )}
    </div>
  );
}
