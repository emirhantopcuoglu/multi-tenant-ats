// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import type { JobListItem } from '@/types/job';
import { JobsPage } from './JobsPage';
import { archiveJob, listJobs } from './jobsApi';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => ({ role: 'Recruiter', user: null }) }));
vi.mock('./jobsApi');

const publishedJob: JobListItem = {
  id: 'job-1',
  title: 'Veri Mühendisi',
  department: 'Data',
  city: 'Ankara',
  country: 'Türkiye',
  employmentType: 'FullTime',
  experienceLevel: 'Mid',
  workArrangement: 'OnSite',
  status: 'Published',
  slug: 'veri-muhendisi-1a2b3c4d',
  createdAtUtc: '2026-12-01T09:00:00Z',
  expiresAtUtc: '2027-01-30T09:00:00Z',
  closeReason: null,
  canBeRepublished: false,
  applicationCount: 0,
};

async function chooseArchive() {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <MemoryRouter>
          <JobsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  await user.click(await screen.findByRole('button', { name: 'jobs.rowActions' }));
  await user.click(screen.getByRole('menuitem', { name: 'jobs.action.archive' }));
  return { user, dialog: within(await screen.findByRole('dialog')) };
}

describe('JobsPage archiving', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(listJobs).mockResolvedValue({
      items: [publishedJob], page: 1, pageSize: 20, totalCount: 1, totalPages: 1,
    });
  });

  it('should ask before archiving, since it cannot be undone', async () => {
    const { user, dialog } = await chooseArchive();
    expect(archiveJob).not.toHaveBeenCalled();

    await user.click(dialog.getByRole('button', { name: 'jobs.archiveDialog.confirm' }));

    await waitFor(() => expect(vi.mocked(archiveJob).mock.calls[0][0]).toBe('job-1'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('should leave the job alone when the user changes their mind', async () => {
    const { user, dialog } = await chooseArchive();

    await user.click(dialog.getByRole('button', { name: 'common.cancel' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(archiveJob).not.toHaveBeenCalled();
  });
});
