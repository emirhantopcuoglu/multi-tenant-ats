// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { candidateNotificationsApi, type NotificationItem } from '../notificationsApi';
import { candidateNotifications } from '../useNotifications';
import { NotificationsFeed } from './NotificationsFeed';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'tr' } }),
}));

const MS_PER_DAY = 86_400_000;

function item(type: string, overrides: Partial<NotificationItem> = {}): NotificationItem {
  return {
    id: type,
    type,
    payload: { applicationId: 'application-1', jobTitle: 'Depo Sorumlusu' },
    createdAtUtc: new Date().toISOString(),
    readAtUtc: null,
    ...overrides,
  };
}

const markRead = vi.spyOn(candidateNotificationsApi, 'markNotificationRead');

function renderWith(items: NotificationItem[]) {
  vi.spyOn(candidateNotificationsApi, 'listNotifications').mockResolvedValue({
    items,
    page: 1,
    pageSize: 10,
    totalCount: items.length,
    totalPages: 1,
  } as Awaited<ReturnType<typeof candidateNotificationsApi.listNotifications>>);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <NotificationsFeed hooks={candidateNotifications} applicationBasePath="/candidate/applications" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => markRead.mockReset().mockResolvedValue(undefined));

describe('NotificationsFeed', () => {
  it('should group by today and earlier', async () => {
    const readAt = new Date().toISOString();
    renderWith([
      item('ApplicationViewed'),
      item('ApplicationStageChanged', {
        createdAtUtc: new Date(Date.now() - 2 * MS_PER_DAY).toISOString(),
        readAtUtc: readAt,
      }),
    ]);

    const section = async (name: string) =>
      within((await screen.findByRole('heading', { name })).closest('section') as HTMLElement);
    expect((await section('notifications.today')).getByText(/applicationViewed/)).toBeInTheDocument();
    const earlier = await section('notifications.earlier');
    expect(earlier.getByText(/stageChanged/)).toBeInTheDocument();
    expect(earlier.queryByText(/notifications.unread/)).toBeNull();
  });

  it('should open the application and mark an unread one as read', async () => {
    renderWith([item('ApplicationViewed')]);

    const link = await screen.findByRole('link');
    expect(link).toHaveAttribute('href', '/candidate/applications/application-1');
    await userEvent.click(link);

    expect(markRead).toHaveBeenCalledWith('ApplicationViewed', expect.anything());
  });

  it('should not link a notification it does not know', async () => {
    renderWith([item('SomethingNew')]);

    expect(await screen.findByRole('button', { name: /generic/ })).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
