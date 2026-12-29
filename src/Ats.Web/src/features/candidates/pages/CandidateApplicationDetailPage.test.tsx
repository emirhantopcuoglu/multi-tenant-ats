// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import { listPublicJobs } from '@/features/public/publicJobsApi';
import {
  getCandidateApplication,
  withdrawCandidateApplication,
  type CandidateApplicationDetail,
  type CandidateInterview,
} from '../candidateApplicationsApi';
import { CandidateApplicationDetailPage } from './CandidateApplicationDetailPage';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { count?: number }) => (values?.count === undefined ? key : `${key} ${values.count}`),
    i18n: { language: 'tr' },
  }),
}));
vi.mock('@/features/public/components/PublicLayout', () => ({
  PublicLayout: ({ heading, children }: { heading?: ReactNode; children: ReactNode }) => (
    <main>
      {heading}
      {children}
    </main>
  ),
}));
vi.mock('../candidateApplicationsApi', () => ({
  getCandidateApplication: vi.fn(),
  withdrawCandidateApplication: vi.fn(),
}));
vi.mock('@/features/public/publicJobsApi', () => ({ listPublicJobs: vi.fn() }));

const MS_PER_HOUR = 3_600_000;
const hoursFromNow = (hours: number) => new Date(Date.now() + hours * MS_PER_HOUR).toISOString();

const technicalInterview: CandidateInterview = {
  id: 'interview-1',
  type: 'Technical',
  scheduledAtUtc: hoursFromNow(5),
  durationMinutes: 60,
  status: 'Scheduled',
  room: { token: 'room-1', opensAtUtc: hoursFromNow(4.8), closesAtUtc: hoursFromNow(6.2) },
};

function renderWith(overrides: Partial<CandidateApplicationDetail>) {
  vi.mocked(getCandidateApplication).mockResolvedValue({
    id: 'application-1',
    jobTitle: 'Veri Mühendisi',
    jobSlug: 'veri-muhendisi',
    companyName: 'Defne Yazılım',
    companySlug: 'defne',
    status: 'Active',
    appliedAtUtc: '2026-12-01T09:00:00Z',
    firstViewedAtUtc: null,
    cvDownloads: null,
    profileViews: null,
    currentStageId: 'applied',
    pipelineStages: [
      { id: 'applied', name: 'Applied', type: 'Initial', order: 1 },
      { id: 'interview', name: 'Interview', type: 'Interview', order: 2 },
    ],
    timeline: [],
    interviews: [],
    ...overrides,
  });
  return renderPage();
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <MemoryRouter initialEntries={['/candidate/applications/application-1']}>
          <Routes>
            <Route path="/candidate/applications/:id" element={<CandidateApplicationDetailPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const tracking = (key: string) => `candidatePortal.tracking.${key}`;
const loaded = () => screen.findByRole('heading', { level: 1, name: 'Veri Mühendisi' });

beforeEach(() => {
  vi.mocked(getCandidateApplication).mockReset();
  vi.mocked(withdrawCandidateApplication).mockReset().mockResolvedValue(undefined);
  vi.mocked(listPublicJobs).mockReset();
});

describe('CandidateApplicationDetailPage', () => {
  it('should put the next interview on top and list the others aside', async () => {
    renderWith({
      currentStageId: 'interview',
      interviews: [technicalInterview, { ...technicalInterview, id: 'interview-2', type: 'Final', status: 'Cancelled' }],
    });
    await loaded();

    expect(screen.getByRole('link', { name: 'interviewRoom.entry.testDevices' })).toHaveAttribute(
      'href',
      '/interview-room/room-1',
    );
    const others = screen.getByRole('heading', { name: tracking('otherInterviews') }).closest('section')!;
    expect(within(others).getAllByRole('listitem')).toHaveLength(1);
    expect(within(others).getByText('candidatePortal.interviewName.Final')).toBeInTheDocument();
  });

  it('should list the history from newest to oldest', async () => {
    renderWith({
      timeline: [
        { type: 'Submitted', stageName: null, occurredAtUtc: '2026-12-01T09:00:00Z' },
        { type: 'Viewed', stageName: null, occurredAtUtc: '2026-12-02T09:00:00Z' },
        { type: 'StageChanged', stageName: 'Interview', occurredAtUtc: '2026-12-05T09:00:00Z' },
      ],
    });
    await loaded();

    const history = screen.getByRole('heading', { name: tracking('history') }).closest('section')!;
    expect(within(history).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining(tracking('movedTo')),
      expect.stringContaining(tracking('viewed')),
      expect.stringContaining(tracking('submitted')),
    ]);
  });

  it('should list the latest profile views and say how many came before them', async () => {
    renderWith({
      profileViews: {
        totalCount: 5,
        latestAtUtc: ['2026-12-05T09:00:00Z', '2026-12-04T09:00:00Z', '2026-12-03T09:00:00Z'],
      },
      cvDownloads: { totalCount: 1, latestAtUtc: ['2026-12-05T09:05:00Z'] },
    });
    await loaded();

    const views = within(screen.getByText(tracking('interest.profileViews')).closest('li')!);
    expect(views.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringMatching(/^5 Ara \d\d:00$/),
      expect.stringMatching(/^4 Ara \d\d:00$/),
      expect.stringMatching(/^3 Ara \d\d:00$/),
      tracking('interest.earlier 2'),
    ]);
    const downloads = within(screen.getByText(tracking('interest.cvDownloads')).closest('li')!);
    expect(downloads.getAllByRole('listitem')).toHaveLength(1);
  });

  it('should say in the dialog that the interview is cancelled, then withdraw', async () => {
    const user = renderWith({ interviews: [technicalInterview] });
    await loaded();

    await user.click(screen.getByRole('button', { name: 'candidatePortal.withdraw.action' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('candidatePortal.withdraw.interviewsCancelled');
    await user.click(within(dialog).getByRole('button', { name: 'candidatePortal.withdraw.dialogConfirm' }));

    expect(withdrawCandidateApplication).toHaveBeenCalledWith('application-1');
    expect(await screen.findByText('candidatePortal.withdraw.success')).toBeInTheDocument();
  });

  it('should not mention an interview when none is planned', async () => {
    const user = renderWith({});
    await loaded();

    await user.click(screen.getByRole('button', { name: 'candidatePortal.withdraw.action' }));

    expect(screen.getByRole('dialog')).not.toHaveTextContent('candidatePortal.withdraw.interviewsCancelled');
  });

  it.each([
    [['veri-muhendisi', 'analist'], '/defne'],
    [['veri-muhendisi'], '/'],
  ])('should count only the other open jobs after a rejection (%j)', async (openJobs, target) => {
    vi.mocked(listPublicJobs).mockResolvedValue({
      items: openJobs.map((slug) => ({ slug })),
      totalCount: openJobs.length,
    } as Awaited<ReturnType<typeof listPublicJobs>>);
    renderWith({ status: 'Rejected' });
    await loaded();

    const link = await screen.findByRole('link', { name: /seeOtherJobs|exploreJobs/ });
    expect(link).toHaveAttribute('href', target);
    expect(screen.queryByRole('button', { name: 'candidatePortal.withdraw.action' })).toBeNull();
  });

  it('should leave out the side column when a withdrawn application has nothing for it', async () => {
    renderWith({ status: 'Withdrawn' });
    await loaded();

    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.getAllByRole('link', { name: tracking('viewJob') })).toHaveLength(1);
  });

  it('should offer to try again when loading fails, but not for a missing application', async () => {
    vi.mocked(getCandidateApplication).mockRejectedValueOnce(new AxiosError('offline'));
    vi.mocked(getCandidateApplication).mockRejectedValueOnce(
      new AxiosError('missing', undefined, undefined, undefined, { status: 404 } as AxiosResponse),
    );
    const user = renderPage();

    await user.click(await screen.findByRole('button', { name: 'candidatePortal.retry' }));

    expect(await screen.findByText(tracking('notFound'))).toBeInTheDocument();
  });
});
