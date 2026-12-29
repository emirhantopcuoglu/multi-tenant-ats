import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FilterBar, FilterSelect } from '@/components/FilterBar';
import { ListFooter } from '@/components/ListFooter';
import { ListError, NoResults } from '@/components/ListStates';
import { PanelPage } from '@/components/layout/PanelPage';
import { EmptyState } from '@/components/ui';
import { fullName, useUsers } from '@/features/users/useUsers';
import { useUrlFilters } from '@/lib/useUrlFilters';
import { INTERVIEW_LIST_FILTERS } from '@/types/interview';
import { DATE_RANGES, resolveDateRange } from './dateRange';
import { useInterviews } from './useInterviews';
import { InterviewsTable, InterviewsTableSkeleton } from './components/InterviewsTable';

const PAGE_SIZE = 20;

/* Interviews are scheduled from an application, not here. */
export function InterviewsPage() {
  const { t } = useTranslation();
  const users = useUsers().data ?? [];

  const { searchParams, page, change } = useUrlFilters<'range' | 'state' | 'interviewer'>();
  const range = DATE_RANGES.find((value) => value === searchParams.get('range')) ?? '';
  const state = INTERVIEW_LIST_FILTERS.find((value) => value === searchParams.get('state')) ?? '';
  const interviewerId = searchParams.get('interviewer') ?? '';

  // The bounds hold the current time, so they are only worked out again for another range.
  const bounds = useMemo(() => resolveDateRange(range), [range]);
  const { data, isLoading, isError, refetch } = useInterviews({
    page,
    pageSize: PAGE_SIZE,
    ...bounds,
    interviewerId: interviewerId || undefined,
    filter: state || undefined,
  });

  return (
    <PanelPage title={t('nav.interviews')}>
      <FilterBar
        lead={
          <FilterSelect
            isLead
            label={t('interviews.filter.date')}
            allLabel={t('interviews.filter.allDates')}
            value={range}
            onChange={(value) => change({ range: value })}
            choices={DATE_RANGES.map((value) => ({ value, label: t(`interviews.range.${value}`) }))}
          />
        }
        activeFilterCount={[state, interviewerId].filter(Boolean).length}
      >
        <FilterSelect
          label={t('interviews.col.status')}
          value={state}
          onChange={(value) => change({ state: value })}
          choices={INTERVIEW_LIST_FILTERS.map((value) => ({ value, label: t(`interviews.state.${value}`) }))}
        />
        <FilterSelect
          label={t('interviews.filter.interviewer')}
          value={interviewerId}
          onChange={(value) => change({ interviewer: value })}
          choices={users.map((user) => ({ value: user.id, label: fullName(user) }))}
        />
      </FilterBar>

      {isLoading ? (
        <InterviewsTableSkeleton />
      ) : isError ? (
        <ListError title={t('interviews.loadError')} onRetry={() => void refetch()} />
      ) : data && data.items.length > 0 ? (
        <>
          <InterviewsTable interviews={data.items} />
          <ListFooter
            total={t('interviews.rows', { count: data.totalCount })}
            page={page}
            pageCount={data.totalPages}
            onPageChange={(nextPage) => change({ page: String(nextPage) })}
          />
        </>
      ) : range || state || interviewerId ? (
        <NoResults
          description={t('interviews.empty.filtered')}
          onClear={() => change({ range: '', state: '', interviewer: '' })}
        />
      ) : (
        <div className="sheet-padding">
          <EmptyState title={t('interviews.empty.title')} description={t('interviews.empty.body')} />
        </div>
      )}
    </PanelPage>
  );
}
