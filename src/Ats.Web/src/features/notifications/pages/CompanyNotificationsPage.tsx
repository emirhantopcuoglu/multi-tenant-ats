import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui';
import { cn } from '@/lib/cn';
import { MarkAllReadButton } from '../components/MarkAllReadButton';
import { NotificationsFeed } from '../components/NotificationsFeed';
import { companyNotifications } from '../useNotifications';

// AppShell supplies the layout, so this page has none.
export function CompanyNotificationsPage() {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
        <h1 className="text-[1.75rem]/tight font-extrabold tracking-[-0.035em] md:text-4xl/tight">
          {t('notifications.title')}
        </h1>
        <MarkAllReadButton hooks={companyNotifications} className={cn(buttonClasses('secondary'), 'max-md:w-full')} />
      </div>
      <div className="mx-[calc(var(--sheet-padding)*-1)] mt-4.5 border-t border-border md:mt-6">
        <NotificationsFeed hooks={companyNotifications} applicationBasePath="/applications" />
      </div>
    </>
  );
}
