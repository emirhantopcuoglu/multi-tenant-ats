// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { Job } from '@/types/job';
import { JobsTable } from './JobsTable';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

const publishedJob: Job = {
  id: 'job-1',
  title: 'Veri Mühendisi',
  department: 'Data',
  city: 'Ankara',
  country: 'Turkey',
  employmentType: 'FullTime',
  experienceLevel: 'Mid',
  workArrangement: 'OnSite',
  status: 'Published',
  slug: 'veri-muhendisi-1a2b3c4d',
  createdAtUtc: '2026-11-01T09:00:00Z',
  expiresAtUtc: '2026-12-01T09:00:00Z',
  closeReason: null,
  canBeRepublished: false,
};

function CurrentUrl() {
  const location = useLocation();
  return <p>{location.pathname + location.search}</p>;
}

function renderTable(onAction = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/jobs']}>
      <Routes>
        <Route path="/jobs" element={<JobsTable jobs={[publishedJob]} canManage onAction={onAction} />} />
        <Route path="/applications" element={<CurrentUrl />} />
      </Routes>
    </MemoryRouter>,
  );
  return onAction;
}

describe('JobsTable', () => {
  it("should open the job's applications when the row is clicked", async () => {
    renderTable();

    await userEvent.setup().click(screen.getByText('Data'));

    expect(screen.getByText('/applications?job=job-1')).toBeInTheDocument();
  });

  it('should stay on the page when a row menu item is chosen', async () => {
    const onAction = renderTable();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'jobs.rowActions' }));
    await user.click(screen.getByRole('menuitem', { name: 'jobs.action.close' }));

    expect(onAction).toHaveBeenCalledWith(publishedJob, 'close');
    expect(screen.getByText('Data')).toBeInTheDocument();
  });
});
