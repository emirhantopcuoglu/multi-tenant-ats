// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listCandidateInterviews, type CandidateInterviewSummary } from '../candidateInterviewsApi';
import { CandidateInterviewsPage } from './CandidateInterviewsPage';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'tr' } }),
}));
vi.mock('@/features/public/components/PublicLayout', () => ({
  PublicLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock('../candidateInterviewsApi', () => ({ listCandidateInterviews: vi.fn() }));

const NOW = new Date(2026, 11, 28, 9, 0);
const MS_PER_MINUTE = 60_000;

function interview(jobTitle: string, scheduledAt: Date, overrides: Partial<CandidateInterviewSummary> = {}) {
  const startsAtMs = scheduledAt.getTime();
  return {
    id: jobTitle,
    applicationId: `application-${jobTitle}`,
    jobTitle,
    companyName: 'Kervan Gıda',
    type: 'Technical',
    scheduledAtUtc: scheduledAt.toISOString(),
    durationMinutes: 60,
    status: 'Scheduled',
    room: {
      token: `room-${jobTitle}`,
      opensAtUtc: new Date(startsAtMs - 10 * MS_PER_MINUTE).toISOString(),
      closesAtUtc: new Date(startsAtMs + 75 * MS_PER_MINUTE).toISOString(),
    },
    ...overrides,
  } satisfies CandidateInterviewSummary;
}

const today = interview('Depo Sorumlusu', new Date(2026, 11, 28, 14, 30));
const nextWeek = interview('Operasyon Uzmanı', new Date(2027, 0, 4, 10, 0));
const lastWeek = interview('Planlama Uzmanı', new Date(2026, 11, 21, 11, 0));

function renderWith(items: CandidateInterviewSummary[]) {
  vi.mocked(listCandidateInterviews).mockResolvedValue({
    items,
    page: 1,
    pageSize: 10,
    totalCount: items.length,
    totalPages: 1,
  } as Awaited<ReturnType<typeof listCandidateInterviews>>);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <CandidateInterviewsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const key = (name: string) => `candidatePortal.interviews.${name}`;

beforeEach(() => vi.useFakeTimers({ now: NOW, toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());

describe('CandidateInterviewsPage', () => {
  it("should put today's interview on top and leave it out of the list", async () => {
    renderWith([today, nextWeek]);

    expect(await screen.findByRole('heading', { name: '14:30' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'interviewRoom.entry.testDevices' })).toHaveAttribute(
      'href',
      '/interview-room/room-Depo Sorumlusu',
    );
    expect(within(screen.getByRole('list')).queryByText('Depo Sorumlusu')).toBeNull();
  });

  it('should say there is none today and keep the next one in the list', async () => {
    renderWith([nextWeek]);

    expect(await screen.findByRole('heading', { name: key('noneToday') })).toBeInTheDocument();
    expect(within(screen.getByRole('list')).getByRole('link')).toHaveAttribute(
      'href',
      '/candidate/applications/application-Operasyon Uzmanı',
    );
  });

  it('should not show a past interview as still scheduled', async () => {
    renderWith([lastWeek]);

    expect(await screen.findByRole('heading', { name: key('empty') })).toBeInTheDocument();
    expect(screen.getByText(key('past'))).toBeInTheDocument();
    expect(screen.queryByText('status.Scheduled')).toBeNull();
  });

  it('should point to the applications when there is no interview at all', async () => {
    renderWith([]);

    expect(await screen.findByText(key('emptyHint'))).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/candidate/applications');
  });
});
