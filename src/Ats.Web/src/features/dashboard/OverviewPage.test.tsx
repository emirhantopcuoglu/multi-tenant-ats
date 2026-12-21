// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useInterviews } from '@/features/interviews/useInterviews';
import type { InterviewListItem } from '@/types/interview';
import { OverviewPage } from './OverviewPage';

/* i18next is stubbed; `t` returns the key. The other data hooks stay loading. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
const auth = vi.hoisted(() => ({ user: null as { id: string; firstName: string } | null }));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => auth }));
vi.mock('./useDashboardStats', () => ({ useDashboardStats: () => ({ isLoading: true }) }));
vi.mock('./useResponseRate', () => ({ useResponseRate: () => ({ isLoading: true }) }));
vi.mock('@/features/applications/useApplications', () => ({
  useApplications: () => ({ isLoading: true }),
}));
vi.mock('@/features/interviews/useInterviews', () => ({
  useInterviews: vi.fn(() => ({ isLoading: true })),
}));

const PANEL_MEMBER_ID = 'panel-member';

/* Started ten minutes ago, so its room is open now. */
function inProgressInterview(): InterviewListItem {
  const startsAt = Date.now() - 10 * 60_000;
  return {
    id: 'interview-1',
    applicationId: 'application-1',
    candidateName: 'Deniz Aksoy',
    type: 'Technical',
    scheduledAtUtc: new Date(startsAt).toISOString(),
    durationMinutes: 60,
    status: 'Scheduled',
    interviewerUserIds: [PANEL_MEMBER_ID],
    isAwaitingOutcome: false,
    room: {
      token: 'room-token',
      opensAtUtc: new Date(startsAt - 10 * 60_000).toISOString(),
      closesAtUtc: new Date(startsAt + 75 * 60_000).toISOString(),
    },
  };
}

function renderWithInterviews(items: InterviewListItem[]) {
  vi.mocked(useInterviews).mockReturnValue({
    isLoading: false,
    data: { items, page: 1, pageSize: 5, totalCount: items.length },
  } as unknown as ReturnType<typeof useInterviews>);
  render(
    <MemoryRouter>
      <OverviewPage />
    </MemoryRouter>,
  );
}

describe('OverviewPage', () => {
  beforeEach(() => {
    auth.user = null;
    vi.mocked(useInterviews).mockReturnValue({ isLoading: true } as ReturnType<typeof useInterviews>);
  });

  it('should ask only for interviews that are still scheduled', () => {
    render(
      <MemoryRouter>
        <OverviewPage />
      </MemoryRouter>,
    );

    expect(useInterviews).toHaveBeenCalledWith(expect.objectContaining({ filter: 'Upcoming' }));
  });

  it('should not filter by start time, so an interview in progress stays joinable', () => {
    render(
      <MemoryRouter>
        <OverviewPage />
      </MemoryRouter>,
    );

    expect(vi.mocked(useInterviews).mock.lastCall?.[0]).not.toHaveProperty('fromDate');
  });

  it('should offer the join button to a panel member', () => {
    auth.user = { id: PANEL_MEMBER_ID, firstName: 'Ece' };

    renderWithInterviews([inProgressInterview()]);

    expect(screen.getByRole('button', { name: 'interviewRoom.entry.join' })).toBeInTheDocument();
  });

  it('should not offer the join button to someone outside the panel', () => {
    auth.user = { id: 'someone-else', firstName: 'Ece' };

    renderWithInterviews([inProgressInterview()]);

    expect(screen.queryByRole('button', { name: 'interviewRoom.entry.join' })).toBeNull();
  });
});
