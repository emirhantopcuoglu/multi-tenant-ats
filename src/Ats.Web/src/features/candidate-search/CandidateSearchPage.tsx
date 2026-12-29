import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ListFooter } from '@/components/ListFooter';
import { ListError } from '@/components/ListStates';
import { PanelPage } from '@/components/layout/PanelPage';
import { EmptyState } from '@/components/ui';
import { useUrlFilters } from '@/lib/useUrlFilters';
import { CandidateSearchForm } from './components/CandidateSearchForm';
import { CandidateSearchTable, CandidateSearchTableSkeleton } from './components/CandidateSearchTable';
import { useCandidateSearch } from './useCandidateSearch';

const PAGE_SIZE = 20;

/* Searches everyone who applied to the company. */
export function CandidateSearchPage() {
  const { t } = useTranslation();
  const { searchParams, page, change } = useUrlFilters<'q'>();
  const term = searchParams.get('q') ?? '';

  // The box follows the URL when something else changes it, such as the menu link.
  const [input, setInput] = useState(term);
  const [lastTerm, setLastTerm] = useState(term);
  if (lastTerm !== term) {
    setLastTerm(term);
    setInput(term);
  }

  const { data, isPending, isError, refetch } = useCandidateSearch(term, page, PAGE_SIZE);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    change({ q: input.trim() });
  };

  return (
    <PanelPage title={t('candidateSearch.title')}>
      <CandidateSearchForm value={input} onChange={setInput} onSubmit={handleSubmit} />

      {/* The API needs a term, so an empty box has its own message. */}
      {!term ? (
        <div className="sheet-padding">
          <EmptyState title={t('candidateSearch.prompt.title')} description={t('candidateSearch.prompt.body')} />
        </div>
      ) : isPending ? (
        <CandidateSearchTableSkeleton />
      ) : isError ? (
        <ListError title={t('candidateSearch.loadError')} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <div className="sheet-padding">
          <EmptyState
            title={t('common.filters.noResults')}
            description={<span className="wrap-anywhere">{t('candidateSearch.noResults', { term })}</span>}
          />
        </div>
      ) : (
        <>
          <CandidateSearchTable candidates={data.items} />
          <ListFooter
            total={t('candidateSearch.rows', { count: data.totalCount })}
            page={page}
            pageCount={data.totalPages}
            onPageChange={(nextPage) => change({ page: String(nextPage) })}
          />
        </>
      )}
    </PanelPage>
  );
}
