// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ApplicationsTable } from './ApplicationsTable';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

describe('ApplicationsTable', () => {
  it('should show the translated stage name', () => {
    render(
      <ApplicationsTable
        applications={[
          {
            id: 'application-1',
            candidateName: 'Ada Lovelace',
            candidateEmail: 'ada@example.test',
            jobId: 'job-1',
            jobTitle: 'Backend Developer',
            stageId: 'stage-1',
            stageName: 'Screening',
            status: 'Active',
            appliedAtUtc: '2026-11-01T09:00:00Z',
          },
        ]}
      />,
      { wrapper: MemoryRouter },
    );

    expect(screen.getByText('stage.Screening')).toBeInTheDocument();
  });

  it('should show the job title from the server and link to the application', () => {
    render(
      <ApplicationsTable
        applications={[
          {
            id: 'application-1',
            candidateName: 'Ada Lovelace',
            candidateEmail: 'ada@example.test',
            jobId: 'job-1',
            jobTitle: 'Veri Analisti',
            stageId: 'stage-1',
            stageName: 'Applied',
            status: 'Active',
            appliedAtUtc: '2026-11-01T09:00:00Z',
          },
        ]}
      />,
      { wrapper: MemoryRouter },
    );

    expect(screen.getByText('Veri Analisti')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ada Lovelace' })).toHaveAttribute('href', '/applications/application-1');
  });
});
