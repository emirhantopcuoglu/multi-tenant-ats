import { useTranslation } from 'react-i18next';
import { PanelPage } from '@/components/layout/PanelPage';
import { TabPanel, Tabs } from '@/components/ui';
import { useSearchInput } from '@/lib/useSearchInput';
import { ApplicationsBoardView } from './components/ApplicationsBoardView';
import { ApplicationsTableView } from './components/ApplicationsTableView';
import { useApplicationFilters } from './useApplicationFilters';

/* A table of all applications, or a board of one job's active ones. */
export function ApplicationsPage() {
  const { t } = useTranslation();
  const filters = useApplicationFilters();
  // Kept here, so the text stays when the view changes.
  const [searchInput, setSearchInput] = useSearchInput(filters.search, (search) => filters.change({ q: search }));
  const viewProps = { filters, searchInput, onSearchInputChange: setSearchInput };

  return (
    <PanelPage title={t('nav.applications')}>
      <Tabs
        isFlush
        value={filters.view}
        onValueChange={(view) => filters.change({ view: view === 'board' ? view : '' })}
        items={[
          { value: 'table', label: t('applications.view.table') },
          { value: 'board', label: t('applications.view.board') },
        ]}
      >
        <TabPanel isFlush value="table">
          <ApplicationsTableView {...viewProps} />
        </TabPanel>
        <TabPanel isFlush value="board">
          <ApplicationsBoardView {...viewProps} />
        </TabPanel>
      </Tabs>
    </PanelPage>
  );
}
