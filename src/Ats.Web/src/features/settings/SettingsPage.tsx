import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs, TabPanel, type TabItem } from '@/components/ui';
import { CompanyTab } from './components/CompanyTab';
import { UsersTab } from './components/UsersTab';

const TABS = { company: 'company', users: 'users' } as const;
type SettingsTab = (typeof TABS)[keyof typeof TABS];

/* Admin-only via the route guard. Each tab loads its own data. The open tab is in the URL, so other
   pages can link to it. */
export function SettingsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: SettingsTab = searchParams.get('tab') === TABS.users ? TABS.users : TABS.company;

  const items: TabItem[] = [
    { value: TABS.company, label: t('settings.tabs.company') },
    { value: TABS.users, label: t('settings.tabs.users') },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t('settings.title')} description={t('settings.subtitle')} />

      <Tabs value={tab} onValueChange={(value) => setSearchParams({ tab: value }, { replace: true })} items={items}>
        <TabPanel value={TABS.company}>
          <CompanyTab />
        </TabPanel>
        <TabPanel value={TABS.users}>
          <UsersTab />
        </TabPanel>
      </Tabs>
    </div>
  );
}
