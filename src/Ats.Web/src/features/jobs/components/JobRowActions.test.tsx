// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Job } from '@/types/job';
import { JobRowActions } from './JobRowActions';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const closedJob = (overrides: Partial<Job>): Job => ({
  id: 'job-1',
  title: 'Veri Mühendisi',
  department: 'Data',
  city: 'Ankara',
  country: 'Türkiye',
  employmentType: 'FullTime',
  experienceLevel: 'Mid',
  workArrangement: 'OnSite',
  status: 'Closed',
  slug: 'veri-muhendisi-1a2b3c4d',
  createdAtUtc: '2026-11-01T09:00:00Z',
  expiresAtUtc: null,
  closeReason: 'Expired',
  canBeRepublished: true,
  ...overrides,
});

async function openMenu() {
  await userEvent.setup().click(screen.getByRole('button', { name: 'jobs.rowActions' }));
}

describe('JobRowActions', () => {
  it('offers to publish an expired job again', async () => {
    render(<JobRowActions job={closedJob({})} canManage onAction={() => {}} />);

    await openMenu();

    expect(screen.getByRole('menuitem', { name: 'jobs.action.republish' })).toBeInTheDocument();
  });

  it('does not offer it once the job may not be published again', async () => {
    render(
      <JobRowActions
        job={closedJob({ closeReason: 'Filled', canBeRepublished: false })}
        canManage
        onAction={() => {}}
      />,
    );

    await openMenu();

    expect(screen.queryByRole('menuitem', { name: 'jobs.action.republish' })).toBeNull();
  });

  it('offers only the public page to a role that cannot manage jobs', async () => {
    const publishedJob = closedJob({ status: 'Published', closeReason: null, canBeRepublished: false });
    render(<JobRowActions job={publishedJob} canManage={false} onAction={() => {}} />);

    await openMenu();

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['jobs.action.view']);
  });
});
