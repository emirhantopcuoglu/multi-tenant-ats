// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { JobListItem } from '@/types/job';
import { JobsTable } from './JobsTable';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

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
  createdAtUtc: '2026-11-01T09:00:00Z',
  expiresAtUtc: '2026-12-01T09:00:00Z',
  closeReason: null,
  canBeRepublished: false,
  applicationCount: 7,
};

function CurrentUrl() {
  const location = useLocation();
  return <p>{location.pathname + location.search}</p>;
}

function renderTable(onAction = vi.fn(), job = publishedJob) {
  render(
    <MemoryRouter initialEntries={['/jobs']}>
      <Routes>
        <Route path="/jobs" element={<JobsTable jobs={[job]} canManage onAction={onAction} />} />
        <Route path="/applications" element={<CurrentUrl />} />
      </Routes>
    </MemoryRouter>,
  );
  return onAction;
}

describe('JobsTable', () => {
  it('should show how many applications the job has', () => {
    renderTable();

    expect(screen.getByText('7')).toBeInTheDocument();
  });

  it('should say why a job is not open', () => {
    renderTable(vi.fn(), { ...publishedJob, status: 'Closed', closeReason: 'Filled' });

    expect(screen.getByText('jobs.closeReason.Filled')).toBeInTheDocument();
  });

  it('should say that a draft is not published yet', () => {
    renderTable(vi.fn(), { ...publishedJob, status: 'Draft', expiresAtUtc: null });

    expect(screen.getByText('jobs.notPublished')).toBeInTheDocument();
  });

  it("should open the job's applications when the row is clicked", async () => {
    renderTable();

    await userEvent.setup().click(screen.getByText(/^Ankara/));

    expect(screen.getByText('/applications?job=job-1')).toBeInTheDocument();
  });

  it('should stay on the page when a row menu item is chosen', async () => {
    const onAction = renderTable();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'jobs.rowActions' }));
    await user.click(screen.getByRole('menuitem', { name: 'jobs.action.close' }));

    expect(onAction).toHaveBeenCalledWith(publishedJob, 'close');
    expect(screen.getByText(/^Ankara/)).toBeInTheDocument();
  });
});
