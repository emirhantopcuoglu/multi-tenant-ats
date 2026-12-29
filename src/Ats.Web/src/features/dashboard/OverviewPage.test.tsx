// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useApplications } from '@/features/applications/useApplications';
import { useInterviews } from '@/features/interviews/useInterviews';
import type { Role } from '@/types/enums';
import type { InterviewListItem } from '@/types/interview';
import { OverviewPage } from './OverviewPage';
import { useDashboardStats } from './useDashboardStats';

/* i18next is stubbed; `t` returns the key. The data hooks are canned. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
const ME = 'me';
const auth = vi.hoisted(() => ({
  user: { id: 'me', firstName: 'Ece' },
  role: 'Admin' as Role,
}));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => auth }));
vi.mock('./useDashboardStats', () => ({ useDashboardStats: vi.fn() }));
vi.mock('./useResponseRate', () => ({ useResponseRate: () => ({ isLoading: true }) }));
vi.mock('@/features/applications/useApplications', () => ({ useApplications: vi.fn() }));
vi.mock('@/features/interviews/useInterviews', () => ({ useInterviews: vi.fn() }));
vi.mock('@/features/settings/useCompanyProfile', () => ({ useCompanyProfile: () => ({}) }));
vi.mock('@/features/users/useUsers', () => ({
  useUsers: () => ({ data: [{ id: 'me' }] }),
  useUserLookup: () => new Map([['colleague', { firstName: 'Murat', lastName: 'Er' }]]),
  fullName: (user: { firstName: string; lastName: string }) => `${user.firstName} ${user.lastName}`,
}));

/* Started ten minutes ago, so its room is open now. */
function interviewInProgress(interviewerUserIds: string[]): InterviewListItem {
  const startsAt = Date.now() - 10 * 60_000;
  return {
    id: 'interview-1',
    applicationId: 'application-1',
    candidateName: 'Deniz Aksoy',
    type: 'Technical',
    scheduledAtUtc: new Date(startsAt).toISOString(),
    durationMinutes: 60,
    status: 'Scheduled',
    interviewerUserIds,
    isAwaitingOutcome: false,
    room: {
      token: 'room-token',
      opensAtUtc: new Date(startsAt - 10 * 60_000).toISOString(),
      closesAtUtc: new Date(startsAt + 75 * 60_000).toISOString(),
    },
  };
}

const page = (items: unknown[], totalCount = items.length) => ({ data: { items, totalCount } });

function given({
  interviews = page([]) as object,
  awaitingOutcome = 0,
  openJobs = 4,
  applications = 27,
}) {
  vi.mocked(useInterviews).mockImplementation(
    ({ filter }) => (filter === 'AwaitingOutcome' ? page([], awaitingOutcome) : interviews) as ReturnType<typeof useInterviews>,
  );
  vi.mocked(useApplications).mockReturnValue(page([], applications) as unknown as ReturnType<typeof useApplications>);
  vi.mocked(useDashboardStats).mockReturnValue({
    data: { openJobs, newApplicationsThisWeek: 2, upcomingInterviews: 0, activeCandidates: 27 },
  } as ReturnType<typeof useDashboardStats>);
}

function renderPage() {
  render(
    <MemoryRouter>
      <OverviewPage />
    </MemoryRouter>,
  );
}

describe('OverviewPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    auth.role = 'Admin';
  });

  it('should not filter by start time, so an interview in progress stays joinable', () => {
    given({});
    renderPage();

    const params = vi.mocked(useInterviews).mock.calls.map(([call]) => call);
    expect(params).toContainEqual(expect.objectContaining({ filter: 'Upcoming' }));
    for (const call of params) expect(call).not.toHaveProperty('fromDate');
  });

  it('should lead a panel member to the room', () => {
    given({ interviews: page([interviewInProgress([ME])]) });
    renderPage();

    expect(screen.getByRole('link', { name: 'interviewRoom.entry.join' })).toHaveAttribute(
      'href',
      '/interview-room/room-token',
    );
  });

  it('should not lead someone outside the panel to the room', () => {
    given({ interviews: page([interviewInProgress(['colleague'])]) });
    renderPage();

    expect(screen.queryByRole('link', { name: 'interviewRoom.entry.join' })).toBeNull();
    expect(screen.getByRole('link', { name: 'overview.next.viewDetails' })).toHaveAttribute('href', '/interviews/interview-1');
  });

  it('should not list the interview of the box a second time', () => {
    given({ interviews: page([interviewInProgress([ME])]) });
    renderPage();

    expect(screen.getAllByText('Deniz Aksoy')).toHaveLength(1);
    expect(screen.getByText('overview.upcoming.empty')).toBeInTheDocument();
  });

  it('should lead to the interviews without an outcome', () => {
    given({ awaitingOutcome: 2 });
    renderPage();

    expect(screen.getByRole('link', { name: 'overview.next.enterOutcomes' })).toHaveAttribute(
      'href',
      '/interviews?state=AwaitingOutcome',
    );
  });

  it('should not ask for outcomes the user cannot enter', () => {
    auth.role = 'ReadOnly';
    given({ awaitingOutcome: 2 });
    renderPage();

    expect(screen.queryByRole('link', { name: 'overview.next.enterOutcomes' })).toBeNull();
    expect(screen.getByText('overview.next.nothingPlanned')).toBeInTheDocument();
  });

  it('should show a new company what to do first', () => {
    given({ openJobs: 0, applications: 0 });
    renderPage();

    expect(screen.getByRole('link', { name: 'overview.next.createJob' })).toHaveAttribute('href', '/jobs/new');
    expect(screen.getByRole('link', { name: 'overview.setup.invite' })).toHaveAttribute('href', '/settings?tab=users');
  });

  it('should keep the rest of the page when the interviews could not be loaded', () => {
    given({ interviews: { isError: true, refetch: vi.fn() } });
    renderPage();

    expect(screen.getByText('overview.next.loadError')).toBeInTheDocument();
    const activeCandidates = screen.getByRole('link', { name: /overview\.stats\.activeCandidates/ });
    expect(within(activeCandidates).getByText('27')).toBeInTheDocument();
  });
});
