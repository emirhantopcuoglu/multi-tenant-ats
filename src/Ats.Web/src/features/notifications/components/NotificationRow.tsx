import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import { formatShortDay, formatTime } from '@/lib/formatDay';
import type { NotificationItem } from '../notificationsApi';
import { renderNotification } from '../notificationText';

interface NotificationRowProps {
  item: NotificationItem;
  isFromToday: boolean;
  applicationBasePath: string;
  onRead: () => void;
}

export function NotificationRow({ item, isFromToday, applicationBasePath, onRead }: NotificationRowProps) {
  const { t, i18n } = useTranslation();
  const { text, applicationId } = renderNotification(item, t, i18n.language);
  const isUnread = item.readAtUtc === null;
  const formatWhen = isFromToday ? formatTime : formatShortDay;

  const className = cn(
    'sheet-padding flex w-full items-center justify-between gap-5 py-4 text-left outline-none transition-colors hover:bg-accent-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent md:py-5.5',
    isUnread && 'font-bold',
  );
  // Fire-and-forget: opening the application doesn't wait for the read receipt.
  const handleClick = isUnread ? onRead : undefined;
  const content = (
    <>
      <span className="min-w-0 wrap-break-word">
        {isUnread && <span className="sr-only">{t('notifications.unread')}: </span>}
        {text}
      </span>
      <time dateTime={item.createdAtUtc} className="shrink-0 text-text-muted">
        {formatWhen(item.createdAtUtc, i18n.language)}
      </time>
    </>
  );

  return (
    <li className="relative border-b border-border">
      {isUnread && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[5px] bg-highlight" />}
      {applicationId ? (
        <Link to={`${applicationBasePath}/${applicationId}`} onClick={handleClick} className={className}>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={handleClick} className={className}>
          {content}
        </button>
      )}
    </li>
  );
}
