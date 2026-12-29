import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs, TabPanel, type TabItem } from '@/components/ui';
import { CompanyTab } from './components/CompanyTab';
import { UsersTab } from './components/UsersTab';

const TABS = { company: 'company', users: 'users' } as const;
type SettingsTab = (typeof TABS)[keyof typeof TABS];

/* Admin-only via the route guard. Each tab loads its own data. */
export function SettingsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<SettingsTab>(TABS.company);

  const items: TabItem[] = [
    { value: TABS.company, label: t('settings.tabs.company') },
    { value: TABS.users, label: t('settings.tabs.users') },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t('settings.title')} description={t('settings.subtitle')} />

      <Tabs value={tab} onValueChange={(value) => setTab(value as SettingsTab)} items={items}>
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
