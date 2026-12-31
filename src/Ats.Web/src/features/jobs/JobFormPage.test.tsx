// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import type { JobDetail } from '@/types/job';
import { JobFormPage } from './JobFormPage';
import { createJob, getJob, publishJob, updateJob } from './jobsApi';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => ({ role: 'Recruiter' }) }));
vi.mock('./jobsApi');

const draft: JobDetail = {
  id: 'job-1',
  title: 'Veri Analisti',
  description: 'Raporları hazırlar.',
  department: 'Data',
  city: 'Ankara',
  country: 'Türkiye',
  employmentType: 'FullTime',
  experienceLevel: 'Mid',
  workArrangement: 'OnSite',
  status: 'Draft',
  slug: 'veri-analisti-1a2b3c4d',
  createdAtUtc: '2026-12-01T09:00:00Z',
  publishedAtUtc: null,
  expiresAtUtc: null,
  closeReason: null,
  canBeRepublished: false,
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: null,
  benefits: [],
  version: 7,
};

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/jobs" element={<p>jobs list</p>} />
            <Route path="/jobs/new" element={<JobFormPage />} />
            <Route path="/jobs/:id/edit" element={<JobFormPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

async function fillNewJob() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('jobForm.title'), draft.title);
  await user.type(screen.getByRole('textbox', { name: 'jobForm.description' }), draft.description);
  await user.selectOptions(screen.getByLabelText('jobForm.country'), 'Türkiye');
  await user.selectOptions(screen.getByLabelText('jobForm.city'), 'Ankara');
}

const clickPublish = async () =>
  userEvent.setup().click(await screen.findByRole('button', { name: 'jobForm.publish' }));

describe('JobFormPage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getJob).mockResolvedValue(draft);
    vi.mocked(createJob).mockResolvedValue('job-1');
  });

  it('should go to the list with the draft when a new job is saved but not published', async () => {
    vi.mocked(publishJob).mockRejectedValue(new Error('network'));
    renderAt('/jobs/new');
    await fillNewJob();

    await clickPublish();

    expect(await screen.findByText('jobs list')).toBeInTheDocument();
    expect(screen.getByText('jobForm.savedNotPublished')).toBeInTheDocument();
    expect(createJob).toHaveBeenCalledTimes(1);
  });

  it('should do the same for a saved draft, whose version is out of date by then', async () => {
    vi.mocked(publishJob).mockRejectedValue(new Error('network'));
    renderAt('/jobs/job-1/edit');

    await clickPublish();

    expect(await screen.findByText('jobs list')).toBeInTheDocument();
    expect(screen.getByText('jobForm.savedNotPublished')).toBeInTheDocument();
    expect(updateJob).toHaveBeenCalledTimes(1);
  });

  it('should keep the form open when nothing was saved', async () => {
    vi.mocked(createJob).mockRejectedValue(new Error('network'));
    renderAt('/jobs/new');
    await fillNewJob();

    await clickPublish();

    expect(await screen.findByText('jobs.toast.error')).toBeInTheDocument();
    expect(screen.getByLabelText('jobForm.title')).toHaveValue(draft.title);
    expect(publishJob).not.toHaveBeenCalled();
  });

  it('should publish a new job', async () => {
    renderAt('/jobs/new');
    await fillNewJob();

    await clickPublish();

    expect(await screen.findByText('jobForm.publishedToast')).toBeInTheDocument();
    await waitFor(() => expect(vi.mocked(publishJob).mock.calls[0][0]).toBe('job-1'));
  });
});
