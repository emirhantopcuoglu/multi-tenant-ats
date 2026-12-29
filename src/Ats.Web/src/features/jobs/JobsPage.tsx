import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { FilterBar, FilterSelect } from '@/components/FilterBar';
import { PanelPage } from '@/components/layout/PanelPage';
import { Button, buttonClasses, EmptyState, Pagination, useToast } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { JOB_STATUSES, type JobStatus, type ManualJobCloseReason } from '@/types/enums';
import type { JobListItem } from '@/types/job';
import { canManageJobs } from './jobPermissions';
import { useJobActions, useJobs } from './useJobs';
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
  const [closingJob, setClosingJob] = useState<JobListItem | null>(null);

  const notify = (done: 'published' | 'closed' | 'republished' | 'archived', onSuccess?: () => void) => ({
    onSuccess: () => {
      onSuccess?.();
      toast({ title: t(`jobs.toast.${done}`), tone: 'success' });
    },
    onError: () => toast({ title: t('jobs.toast.error'), tone: 'danger' }),
  });

  const handleAction = (job: JobListItem, action: JobAction) => {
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

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const jobs = data?.items ?? [];
  const hasFilters = status !== '' || search !== '';
  const newJobLink = (
    <Link to="/jobs/new" className={buttonClasses()}>
      {t('jobs.newJob')}
    </Link>
  );

  return (
    <PanelPage
      title={t('nav.jobs')}
      action={
        <>
          {careersSlug && (
            <a href={`/${careersSlug}`} target="_blank" rel="noreferrer" className={buttonClasses('secondary')}>
              {t('jobs.careersPage')}
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          )}
          {canManage && newJobLink}
        </>
      }
    >
      <CloseJobDialog
        open={closingJob !== null}
        applicationCount={closingJob?.applicationCount ?? 0}
        onOpenChange={(open) => {
          if (!open) setClosingJob(null);
        }}
        onConfirm={handleClose}
        submitting={close.isPending}
      />
      <FilterBar
        search={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('jobs.searchPlaceholder')}
        activeFilterCount={status ? 1 : 0}
      >
        <FilterSelect
          label={t('jobs.col.status')}
          value={status}
          onChange={(value) => setParam('status', value)}
          choices={JOB_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))}
        />
      </FilterBar>

      {isLoading ? (
        <JobsTableSkeleton />
      ) : isError ? (
        <div className="sheet-padding">
          <EmptyState
            title={t('jobs.loadError')}
            description={t('common.errorRetry')}
            action={
              <Button variant="secondary" onClick={() => refetch()}>
                {t('jobs.retry')}
              </Button>
            }
          />
        </div>
      ) : jobs.length > 0 ? (
        <>
          <JobsTable jobs={jobs} canManage={canManage} onAction={handleAction} />
          <div className="sheet-padding flex flex-wrap items-center justify-between gap-3 border-t border-border py-3.5">
            <p className="text-text-muted">{t('jobs.rows', { count: data?.totalCount ?? 0 })}</p>
            <Pagination
              page={page}
              pageCount={data?.totalPages ?? 1}
              onPageChange={(nextPage) => setParam('page', String(nextPage))}
            />
          </div>
        </>
      ) : hasFilters ? (
        <div className="sheet-padding">
          <EmptyState
            title={t('common.filters.noResults')}
            description={t('jobs.empty.filtered')}
            action={
              <Button variant="secondary" onClick={clearFilters}>
                {t('common.filters.clear')}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="sheet-padding">
          <EmptyState
            title={t('jobs.empty.title')}
            description={t('jobs.empty.body')}
            action={canManage && newJobLink}
          />
        </div>
      )}
    </PanelPage>
  );
}
