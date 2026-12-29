import { useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { IconButton, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatRelativeTime } from '@/lib/relativeTime';
import type { NotificationItem } from '../notificationsApi';
import { renderNotification } from '../notificationText';
import type { candidateNotifications, companyNotifications } from '../useNotifications';

const DROPDOWN_PAGE_SIZE = 5;
const MAX_BADGE_COUNT = 9;

interface NotificationBellProps {
  hooks: typeof candidateNotifications | typeof companyNotifications;
  /* e.g. "/candidate/applications" or "/applications". */
  applicationBasePath: string;
  notificationsPath: string;
}

/* Shared by the candidate and company headers. Built on Radix DropdownMenu directly because the
   <Dropdown> wrapper is for action menus. The list only loads while open, so the bell itself costs
   one polled count. */
export function NotificationBell({ hooks, applicationBasePath, notificationsPath }: NotificationBellProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  const unreadQuery = hooks.useUnreadNotificationCount();
  const listQuery = hooks.useNotifications(1, DROPDOWN_PAGE_SIZE, isOpen);
  const markRead = hooks.useMarkNotificationRead();
  const markAllRead = hooks.useMarkAllNotificationsRead();

  const unreadCount = unreadQuery.data ?? 0;
  const badgeText =
    unreadCount > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : String(unreadCount);
  const items = listQuery.data?.items ?? [];

  const openNotification = (item: NotificationItem) => {
    // Fire-and-forget: navigation doesn't wait for the read receipt.
    if (!item.readAtUtc) {
      markRead.mutate(item.id);
    }
    const { applicationId } = renderNotification(item, t, i18n.language);
    navigate(applicationId ? `${applicationBasePath}/${applicationId}` : notificationsPath);
  };

  return (
    <DropdownMenu.Root open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenu.Trigger asChild>
        <IconButton
          aria-label={t('notifications.bellLabel')}
          className="relative"
          icon={
            <>
              <Bell size={20} aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-[3px] bg-highlight px-0.5 text-[11px] font-bold leading-none text-highlight-fg">
                  {badgeText}
                </span>
              )}
            </>
          }
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 w-80 max-w-[calc(100vw-1rem)] rounded-lg border border-border bg-elevated p-1.5 shadow-card"
        >
          <div className="px-2.5 py-2 font-bold text-text">
            {t('notifications.title')}
          </div>
          <DropdownMenu.Separator className="my-1.5 h-px bg-divider" />

          {listQuery.isLoading ? (
            <div className="space-y-2 px-2.5 py-2" aria-busy="true">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : listQuery.isError ? (
            <p className="px-2.5 py-2 text-sm text-text-muted">{t('notifications.loadError')}</p>
          ) : items.length === 0 ? (
            <p className="px-2.5 py-2 text-sm text-text-muted">{t('notifications.empty')}</p>
          ) : (
            items.map((item) => {
              const isUnread = item.readAtUtc === null;
              return (
                <DropdownMenu.Item
                  key={item.id}
                  onSelect={() => openNotification(item)}
                  className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 outline-none transition-colors data-[highlighted]:bg-accent-subtle"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                      isUnread ? 'bg-accent' : 'bg-transparent',
                    )}
                  />
                  <span className="min-w-0 space-y-0.5">
                    <span
                      className={cn(
                        'block text-sm leading-snug',
                        isUnread ? 'font-medium text-text' : 'text-text-muted',
                      )}
                    >
                      {renderNotification(item, t, i18n.language).text}
                    </span>
                    <span className="block text-xs text-text-muted">
                      {formatRelativeTime(item.createdAtUtc, i18n.language)}
                    </span>
                  </span>
                </DropdownMenu.Item>
              );
            })
          )}

          <DropdownMenu.Separator className="my-1.5 h-px bg-divider" />
          {unreadCount > 0 && (
            <DropdownMenu.Item
              // Keeps the menu open so the unread dots visibly clear.
              onSelect={(event) => {
                event.preventDefault();
                markAllRead.mutate();
              }}
              className="cursor-pointer rounded-lg px-2.5 py-2 text-sm text-text outline-none transition-colors data-[highlighted]:bg-accent-subtle"
            >
              {t('notifications.markAllRead')}
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item
            onSelect={() => navigate(notificationsPath)}
            className="cursor-pointer rounded-lg px-2.5 py-2 text-sm font-medium text-accent outline-none transition-colors data-[highlighted]:bg-accent-subtle"
          >
            {t('notifications.viewAll')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
