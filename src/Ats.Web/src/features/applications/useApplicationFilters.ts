import { useSearchParams } from 'react-router-dom';
import { APPLICATION_STATUSES, type ApplicationStatus } from '@/types/enums';

export type ApplicationsView = 'table' | 'board';

type FilterParam = 'view' | 'job' | 'stage' | 'status' | 'q' | 'page';

/* The filters, the page and the view live in the URL, so a link or a refresh brings them back. */
export function useApplicationFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  /* An empty value removes the filter. Any change but the page itself goes back to the first page. */
  const change = (changes: Partial<Record<FilterParam, string>>) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete('page');
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  };

  const pageParam = Number(searchParams.get('page'));
  const status = APPLICATION_STATUSES.find((value) => value === searchParams.get('status'));

  return {
    view: (searchParams.get('view') === 'board' ? 'board' : 'table') as ApplicationsView,
    page: Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1,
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
