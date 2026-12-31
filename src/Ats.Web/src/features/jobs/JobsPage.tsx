import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { FilterBar, FilterSelect, SearchCell } from '@/components/FilterBar';
import { ListFooter } from '@/components/ListFooter';
import { ListError, NoResults } from '@/components/ListStates';
import { PanelPage } from '@/components/layout/PanelPage';
import { buttonClasses, EmptyState, useToast } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { useSearchInput } from '@/lib/useSearchInput';
import { useUrlFilters } from '@/lib/useUrlFilters';
import { JOB_STATUSES, type JobStatus, type ManualJobCloseReason } from '@/types/enums';
import type { JobListItem } from '@/types/job';
import { canManageJobs } from './jobPermissions';
import { useJobActions, useJobs } from './useJobs';
import { JobsTable, JobsTableSkeleton } from './components/JobsTable';
import type { JobAction } from './components/JobRowActions';
import { ArchiveJobDialog } from './components/ArchiveJobDialog';
import { CloseJobDialog } from './components/CloseJobDialog';

const PAGE_SIZE = 20;

/* Filters and page live in the URL; search is debounced into it. */
export function JobsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { role, user } = useAuth();
  const canManage = canManageJobs(role);
  const careersSlug = user?.kind === 'company' ? user.tenant.slug : undefined;

  const { searchParams, page, change } = useUrlFilters<'status' | 'q'>();
  const status: JobStatus | '' = JOB_STATUSES.find((value) => value === searchParams.get('status')) ?? '';
  const search = searchParams.get('q') ?? '';

  const [searchInput, setSearchInput] = useSearchInput(search, (value) => change({ q: value }));

  const { data, isLoading, isError, refetch } = useJobs({
    page,
    pageSize: PAGE_SIZE,
    status: status || undefined,
    search: search || undefined,
  });

  const { publish, close, republish, archive } = useJobActions();
  const [closingJob, setClosingJob] = useState<JobListItem | null>(null);
  const [archivingJob, setArchivingJob] = useState<JobListItem | null>(null);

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
        setArchivingJob(job);
    }
  };

  const handleClose = (reason: ManualJobCloseReason) => {
    if (!closingJob) return;
    close.mutate({ id: closingJob.id, reason }, notify('closed', () => setClosingJob(null)));
  };

  const handleArchive = () => {
    if (!archivingJob) return;
    archive.mutate(archivingJob.id, notify('archived', () => setArchivingJob(null)));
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
      <ArchiveJobDialog
        job={archivingJob}
        onClose={() => setArchivingJob(null)}
        onConfirm={handleArchive}
        submitting={archive.isPending}
      />
      <FilterBar
        lead={<SearchCell value={searchInput} onChange={setSearchInput} placeholder={t('jobs.searchPlaceholder')} />}
        activeFilterCount={status ? 1 : 0}
      >
        <FilterSelect
          label={t('jobs.col.status')}
          value={status}
          onChange={(value) => change({ status: value })}
          choices={JOB_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))}
        />
      </FilterBar>

      {isLoading ? (
        <JobsTableSkeleton />
      ) : isError ? (
        <ListError title={t('jobs.loadError')} onRetry={() => void refetch()} />
      ) : jobs.length > 0 ? (
        <>
          <JobsTable jobs={jobs} canManage={canManage} onAction={handleAction} />
          <ListFooter
            total={t('jobs.rows', { count: data?.totalCount ?? 0 })}
            page={page}
            pageCount={data?.totalPages ?? 1}
            onPageChange={(nextPage) => change({ page: String(nextPage) })}
          />
        </>
      ) : hasFilters ? (
        <NoResults description={t('jobs.empty.filtered')} onClear={() => change({ status: '', q: '' })} />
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
