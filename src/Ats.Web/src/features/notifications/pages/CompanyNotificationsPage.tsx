import { useTranslation } from 'react-i18next';
import { PanelPage } from '@/components/layout/PanelPage';
import { buttonClasses } from '@/components/ui';
import { cn } from '@/lib/cn';
import { MarkAllReadButton } from '../components/MarkAllReadButton';
import { NotificationsFeed } from '../components/NotificationsFeed';
import { companyNotifications } from '../useNotifications';

export function CompanyNotificationsPage() {
  const { t } = useTranslation();
  return (
    <PanelPage
      title={t('notifications.title')}
      action={
        <MarkAllReadButton hooks={companyNotifications} className={cn(buttonClasses('secondary'), 'max-md:w-full')} />
      }
    >
      <NotificationsFeed hooks={companyNotifications} applicationBasePath="/applications" />
    </PanelPage>
  );
}
