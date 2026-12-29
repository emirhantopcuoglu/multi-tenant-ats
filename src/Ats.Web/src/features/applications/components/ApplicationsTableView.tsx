import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { FilterBar, FilterSelect, SearchCell } from '@/components/FilterBar';
import { ListFooter } from '@/components/ListFooter';
import { ListError, NoResults } from '@/components/ListStates';
import { buttonClasses, EmptyState } from '@/components/ui';
import { stageLabel } from '@/lib/stageLabel';
import { APPLICATION_STATUSES } from '@/types/enums';
import type { ApplicationFilters } from '../useApplicationFilters';
import { useApplications, useJobOptions, useJobStages } from '../useApplications';
import { ApplicationsTable, ApplicationsTableSkeleton } from './ApplicationsTable';

const PAGE_SIZE = 20;

export interface ApplicationsViewProps {
  filters: ApplicationFilters;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
}

export function ApplicationsTableView({ filters, searchInput, onSearchInputChange }: ApplicationsViewProps) {
  const { t } = useTranslation();
  const { page, jobId, stageId, status, search } = filters;
  const jobs = useJobOptions().data?.items ?? [];
  const stages = useJobStages(jobId || undefined).data ?? [];
  const { data, isLoading, isError, refetch } = useApplications({
    page,
    pageSize: PAGE_SIZE,
    jobId: jobId || undefined,
    stageId: stageId || undefined,
    status: status || undefined,
    search: search || undefined,
  });

  return (
    <>
      <FilterBar
        lead={
          <SearchCell
            value={searchInput}
            onChange={onSearchInputChange}
            placeholder={t('applications.searchPlaceholder')}
          />
        }
        activeFilterCount={[jobId, stageId, status].filter(Boolean).length}
      >
        <FilterSelect
          label={t('applications.col.job')}
          value={jobId}
          onChange={filters.changeJob}
          choices={jobs.map((job) => ({ value: job.id, label: job.title }))}
        />
        <FilterSelect
          label={t('applications.col.stage')}
          value={stageId}
          onChange={(stage) => filters.change({ stage })}
          choices={stages.map((stage) => ({ value: stage.id, label: stageLabel(stage.name, t) }))}
          // Every job has its own stages.
          disabledLabel={jobId ? undefined : t('applications.selectJob.title')}
        />
        <FilterSelect
          label={t('applications.col.status')}
          value={status}
          onChange={(value) => filters.change({ status: value })}
          choices={APPLICATION_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))}
        />
      </FilterBar>

      {isLoading ? (
        <ApplicationsTableSkeleton />
      ) : isError ? (
        <ListError title={t('applications.loadError')} onRetry={() => void refetch()} />
      ) : data && data.items.length > 0 ? (
        <>
          <ApplicationsTable applications={data.items} />
          <ListFooter
            total={t('applications.rows', { count: data.totalCount })}
            page={page}
            pageCount={data.totalPages}
            onPageChange={(nextPage) => filters.change({ page: String(nextPage) })}
          />
        </>
      ) : jobId || stageId || status || search ? (
        <NoResults description={t('applications.empty.filtered')} onClear={filters.clear} />
      ) : (
        <NoApplications />
      )}
    </>
  );
}

function NoApplications() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div className="sheet-padding">
      <EmptyState
        title={t('applications.empty.title')}
        description={t('applications.empty.body')}
        action={
          user?.kind === 'company' && (
            <a href={`/${user.tenant.slug}`} target="_blank" rel="noreferrer" className={buttonClasses('secondary')}>
              {t('applications.empty.openCareers')}
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          )
        }
      />
    </div>
  );
}
