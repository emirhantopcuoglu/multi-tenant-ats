// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApplicationDetail, PipelineStage } from '@/types/application';
import { ApplicationActions } from './ApplicationActions';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/components/ui/toast/toast-context', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const actions = vi.hoisted(() => {
  const mutation = () => ({ isPending: false, mutate: vi.fn() });
  return { move: mutation(), correctStage: mutation(), reject: mutation(), hire: mutation() };
});
vi.mock('../useApplicationDetail', () => ({ useApplicationActions: () => actions }));

const stages: PipelineStage[] = [
  { id: 'applied', name: 'Eski', order: 1, type: 'Initial' },
  { id: 'screening', name: 'Şimdiki', order: 2, type: 'Active' },
  { id: 'interview', name: 'Görüşme', order: 3, type: 'Interview' },
  { id: 'offer', name: 'Son', order: 4, type: 'Active' },
];

const application: ApplicationDetail = {
  id: 'application-1',
  jobId: 'job-1',
  jobTitle: 'Veri Analisti',
  candidateId: 'candidate-1',
  candidateName: 'Ada Lovelace',
  candidateEmail: 'ada@example.test',
  phone: null,
  stageId: 'screening',
  stageName: 'Şimdiki',
  status: 'Active',
  coverLetter: null,
  rejectionReason: null,
  hasCv: true,
  appliedAtUtc: '2026-11-01T09:00:00Z',
};

async function openStageMenu() {
  const user = userEvent.setup();
  const onScheduleInterview = vi.fn();
  render(<ApplicationActions application={application} stages={stages} onScheduleInterview={onScheduleInterview} />);
  await user.click(screen.getByRole('button', { name: 'applicationDetail.moveStage' }));
  return { user, onScheduleInterview };
}

describe('ApplicationActions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should only offer later stages, and going back as a correction', async () => {
    const { user } = await openStageMenu();

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Görüşme',
      'Son',
      'applicationDetail.correctStage',
    ]);

    await user.click(screen.getByRole('menuitem', { name: 'applicationDetail.correctStage' }));

    expect(screen.getByRole('option', { name: 'Eski' })).toBeInTheDocument();
  });

  it('should ask for an interview instead of moving to the Interview stage', async () => {
    const { user, onScheduleInterview } = await openStageMenu();

    await user.click(screen.getByRole('menuitem', { name: 'Görüşme' }));

    expect(onScheduleInterview).toHaveBeenCalledOnce();
    expect(actions.move.mutate).not.toHaveBeenCalled();
  });

  it('should move to another stage right away', async () => {
    const { user } = await openStageMenu();

    await user.click(screen.getByRole('menuitem', { name: 'Son' }));

    expect(actions.move.mutate).toHaveBeenCalledWith('offer', expect.anything());
  });
});
