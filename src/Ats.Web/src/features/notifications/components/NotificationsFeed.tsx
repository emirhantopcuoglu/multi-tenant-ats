import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, Pagination, Skeleton } from '@/components/ui';
import { daysFromToday } from '@/lib/formatDay';
import type { NotificationItem } from '../notificationsApi';
import type { NotificationHooks } from '../useNotifications';
import { NotificationRow } from './NotificationRow';

const PAGE_SIZE = 10;

interface NotificationsFeedProps {
  hooks: NotificationHooks;
  /* e.g. "/candidate/applications" or "/applications". */
  applicationBasePath: string;
}

/* Shared by the candidate and company notification pages. Reaches the edges of the sheet. */
export function NotificationsFeed({ hooks, applicationBasePath }: NotificationsFeedProps) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const query = hooks.useNotifications(page, PAGE_SIZE);
  const markRead = hooks.useMarkNotificationRead();

  if (query.isLoading) {
    return (
      <div className="sheet-padding space-y-6 py-6" aria-busy="true" aria-label={t('common.loading')}>
        <Skeleton className="h-5 w-3/5" />
        <Skeleton className="h-5 w-2/5" />
        <Skeleton className="h-5 w-1/2" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="sheet-padding">
        <EmptyState
          title={t('notifications.loadError')}
          action={<Button onClick={() => void query.refetch()}>{t('notifications.retry')}</Button>}
        />
      </div>
    );
  }

  const items = query.data?.items ?? [];
  const totalPages = query.data?.totalPages ?? 1;
  if (items.length === 0) {
    return (
      <div className="sheet-padding">
        <EmptyState title={t('notifications.empty')} />
      </div>
    );
  }

  const isFromToday = (item: NotificationItem) => daysFromToday(item.createdAtUtc) >= 0;
  const groups = [
    { title: t('notifications.today'), items: items.filter(isFromToday), isToday: true },
    { title: t('notifications.earlier'), items: items.filter((item) => !isFromToday(item)), isToday: false },
  ].filter((group) => group.items.length > 0);

  return (
    <>
      {groups.map((group) => (
        <section key={group.title}>
          <h2 className="sheet-padding border-b border-border bg-accent-subtle py-2.5 font-bold text-text-muted md:py-3.5">
            {group.title}
          </h2>
          <ul>
            {group.items.map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                isFromToday={group.isToday}
                applicationBasePath={applicationBasePath}
                onRead={() => markRead.mutate(item.id)}
              />
            ))}
          </ul>
        </section>
      ))}

      {totalPages > 1 && (
        <div className="sheet-padding py-3.5">
          <Pagination
            page={page}
            pageCount={totalPages}
            onPageChange={(next) => {
              setPage(next);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      )}
    </>
  );
}
