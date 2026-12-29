import { useTranslation } from 'react-i18next';
import { PublicLayout } from '@/features/public/components/PublicLayout';
import { cn, focusRing } from '@/lib/cn';
import { MarkAllReadButton } from '../components/MarkAllReadButton';
import { NotificationsFeed } from '../components/NotificationsFeed';
import { candidateNotifications } from '../useNotifications';

export function CandidateNotificationsPage() {
  const { t } = useTranslation();
  return (
    <PublicLayout
      title={t('notifications.title')}
      description={
        <MarkAllReadButton
          hooks={candidateNotifications}
          className={cn('rounded-sm font-bold underline underline-offset-4 hover:text-text', focusRing)}
        />
      }
      isFlush
    >
      <NotificationsFeed hooks={candidateNotifications} applicationBasePath="/candidate/applications" />
    </PublicLayout>
  );
}
