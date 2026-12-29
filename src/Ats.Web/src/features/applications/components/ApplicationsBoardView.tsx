import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { FilterBar, FilterSelect, SearchCell } from '@/components/FilterBar';
import { ListError } from '@/components/ListStates';
import { EmptyState, Skeleton } from '@/components/ui';
import { ScheduleInterviewModal } from '@/features/interviews/components/ScheduleInterviewModal';
import type { ApplicationListItem } from '@/types/application';
import { canManageApplications } from '../applicationPermissions';
import { useJobOptions } from '../useApplications';
import { useApplicationsBoard } from '../useApplicationsBoard';
import { ApplicationsBoard } from './ApplicationsBoard';
import type { ApplicationsViewProps } from './ApplicationsTableView';

export function ApplicationsBoardView({ filters, searchInput, onSearchInputChange }: ApplicationsViewProps) {
  const { t } = useTranslation();
  const { jobId, search } = filters;
  const jobs = useJobOptions().data?.items ?? [];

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
        activeFilterCount={jobId ? 1 : 0}
        // The board needs a job, so the choice isn't hidden behind the button on phones.
        startsExpanded={!jobId}
      >
        <FilterSelect
          label={t('applications.col.job')}
          value={jobId}
          onChange={filters.changeJob}
          choices={jobs.map((job) => ({ value: job.id, label: job.title }))}
          allLabel={t('applications.selectJob.title')}
        />
      </FilterBar>

      {jobId ? (
        <JobBoard jobId={jobId} search={search} />
      ) : (
        <div className="sheet-padding">
          <EmptyState title={t('applications.selectJob.title')} description={t('applications.selectJob.body')} />
        </div>
      )}
    </>
  );
}

function JobBoard({ jobId, search }: { jobId: string; search: string }) {
  const { t } = useTranslation();
  const { role } = useAuth();
  const { applicationsQuery, stagesQuery, move } = useApplicationsBoard(jobId, search);
  // Dropping a card on the Interview column opens the scheduling dialog; the server moves the card once
  // an interview is scheduled.
  const [interviewPrompt, setInterviewPrompt] = useState<ApplicationListItem | null>(null);

  if (applicationsQuery.isLoading || stagesQuery.isLoading) {
    return (
      <div className="sheet-padding py-5 md:py-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!applicationsQuery.data || !stagesQuery.data) {
    const retry = () => {
      void applicationsQuery.refetch();
      void stagesQuery.refetch();
    };
    return <ListError title={t('applications.loadError')} onRetry={retry} />;
  }

  const { items, totalCount } = applicationsQuery.data;

  return (
    <>
      <ApplicationsBoard
        stages={stagesQuery.data}
        applications={items}
        canManage={canManageApplications(role)}
        onMove={(id, targetStageId) => move.mutate({ id, targetStageId })}
        onScheduleInterview={setInterviewPrompt}
      />
      {totalCount > items.length && (
        <p className="sheet-padding border-t border-border py-3.5 text-text-muted">
          {t('applications.boardLimit', { shown: items.length, total: totalCount })}
        </p>
      )}
      {interviewPrompt && (
        <ScheduleInterviewModal
          open
          onOpenChange={(open) => {
            if (!open) setInterviewPrompt(null);
          }}
          applicationId={interviewPrompt.id}
          candidateName={interviewPrompt.candidateName}
          jobTitle={interviewPrompt.jobTitle}
        />
      )}
    </>
  );
}
