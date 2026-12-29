// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { ApplicationListItem, PipelineStage } from '@/types/application';
import { ApplicationsBoard } from './ApplicationsBoard';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

const stages: PipelineStage[] = [
  { id: 'applied', name: 'Applied', order: 1, type: 'Initial' },
  { id: 'offer', name: 'Offer', order: 2, type: 'Active' },
  { id: 'hired', name: 'Hired', order: 3, type: 'FinalHired' },
];

const application: ApplicationListItem = {
  id: 'application-1',
  candidateName: 'Ada Lovelace',
  candidateEmail: 'ada@example.test',
  jobId: 'job-1',
  jobTitle: 'Veri Analisti',
  stageId: 'applied',
  stageName: 'Applied',
  status: 'Active',
  appliedAtUtc: '2026-11-01T09:00:00Z',
};

function renderBoard() {
  render(
    <MemoryRouter>
      <ApplicationsBoard
        stages={stages}
        applications={[application]}
        canManage
        onMove={() => {}}
        onScheduleInterview={() => {}}
      />
    </MemoryRouter>,
  );
}

const column = (name: string) => screen.getByRole('heading', { name }).closest('section') as HTMLElement;

describe('ApplicationsBoard', () => {
  it('should show each candidate in their stage, linked to the application', () => {
    renderBoard();

    const card = within(column('stage.Applied')).getByRole('link', { name: /Ada Lovelace/ });
    expect(card).toHaveAttribute('href', '/applications/application-1');
  });

  it('should say when a stage has no candidates', () => {
    renderBoard();

    expect(within(column('stage.Offer')).getByText('applications.emptyStage')).toBeInTheDocument();
    expect(within(column('stage.Applied')).queryByText('applications.emptyStage')).toBeNull();
  });

  it('should leave out the stages only a decision can lead to', () => {
    renderBoard();

    expect(screen.queryByRole('heading', { name: 'stage.Hired' })).toBeNull();
  });
});
