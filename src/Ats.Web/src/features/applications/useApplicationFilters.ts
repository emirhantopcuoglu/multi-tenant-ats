import { useUrlFilters } from '@/lib/useUrlFilters';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types/enums';

export type ApplicationsView = 'table' | 'board';

type FilterParam = 'view' | 'job' | 'stage' | 'status' | 'q';

export function useApplicationFilters() {
  const { searchParams, page, change } = useUrlFilters<FilterParam>();
  const status = APPLICATION_STATUSES.find((value) => value === searchParams.get('status'));

  return {
    view: (searchParams.get('view') === 'board' ? 'board' : 'table') as ApplicationsView,
    page,
    jobId: searchParams.get('job') ?? '',
    stageId: searchParams.get('stage') ?? '',
    status: status ?? ('' as ApplicationStatus | ''),
    search: searchParams.get('q') ?? '',
    change,
    // A stage belongs to one job's pipeline, so it can't outlive the job.
    changeJob: (jobId: string) => change({ job: jobId, stage: '' }),
    clear: () => change({ job: '', stage: '', status: '', q: '' }),
  };
}

export type ApplicationFilters = ReturnType<typeof useApplicationFilters>;
