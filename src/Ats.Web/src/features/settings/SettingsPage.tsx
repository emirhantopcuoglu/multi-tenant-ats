import { useState } from 'react';
import { useIsMutating } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PanelPage } from '@/components/layout/PanelPage';
import { Button, Tabs, TabPanel, type TabItem } from '@/components/ui';
import { CompanyTab } from './components/CompanyTab';
import { InviteUserModal } from './components/InviteUserModal';
import { UsersTab } from './components/UsersTab';
import { companyProfileKey, useCompanyProfile } from './useCompanyProfile';

const TABS = { company: 'company', users: 'users' } as const;
type SettingsTab = (typeof TABS)[keyof typeof TABS];

const COMPANY_FORM_ID = 'company-profile';

/* Admin-only via the route guard. The open tab is in the URL, so other pages can link to it. */
export function SettingsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: SettingsTab = searchParams.get('tab') === TABS.users ? TABS.users : TABS.company;
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  const items: TabItem[] = [
    { value: TABS.company, label: t('settings.tabs.company') },
    { value: TABS.users, label: t('settings.tabs.users') },
  ];

  return (
    <PanelPage
      title={t('settings.title')}
      isActionSticky
      action={
        tab === TABS.company ? (
          <SaveCompanyButton />
        ) : (
          <Button onClick={() => setIsInviteOpen(true)}>{t('settings.users.invite')}</Button>
        )
      }
    >
      <Tabs
        isFlush
        value={tab}
        onValueChange={(value) => setSearchParams({ tab: value }, { replace: true })}
        items={items}
      >
        <TabPanel isFlush value={TABS.company}>
          <CompanyTab formId={COMPANY_FORM_ID} />
        </TabPanel>
        <TabPanel isFlush value={TABS.users}>
          <UsersTab />
        </TabPanel>
      </Tabs>
      <InviteUserModal open={isInviteOpen} onOpenChange={setIsInviteOpen} />
    </PanelPage>
  );
}

/* Sits in the page heading, outside the form it submits. Hidden until there is a form. */
function SaveCompanyButton() {
  const { t } = useTranslation();
  const { data: profile } = useCompanyProfile();
  const isSaving = useIsMutating({ mutationKey: companyProfileKey }) > 0;

  if (!profile) return null;
  return (
    <Button type="submit" form={COMPANY_FORM_ID} disabled={isSaving}>
      {t('common.save')}
    </Button>
  );
}
