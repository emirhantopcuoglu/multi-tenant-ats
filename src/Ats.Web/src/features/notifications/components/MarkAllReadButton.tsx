import { useTranslation } from 'react-i18next';
import type { NotificationHooks } from '../useNotifications';

interface MarkAllReadButtonProps {
  hooks: NotificationHooks;
  className: string;
}

export function MarkAllReadButton({ hooks, className }: MarkAllReadButtonProps) {
  const { t } = useTranslation();
  const unread = hooks.useUnreadNotificationCount();
  const markAllRead = hooks.useMarkAllNotificationsRead();

  if (!unread.data) return null;
  return (
    <button type="button" onClick={() => markAllRead.mutate()} className={className}>
      {t('notifications.markAllRead')}
    </button>
  );
}
