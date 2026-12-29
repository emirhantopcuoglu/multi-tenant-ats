// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterviewDetail, InterviewFeedbackSummary } from '@/types/interview';
import { InterviewDetailPage } from './InterviewDetailPage';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('@/components/ui/toast/toast-context', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => ({ role: 'Recruiter', user: { id: 'me' } }) }));
vi.mock('@/features/users/useUsers', () => ({ useUserLookup: () => new Map(), fullName: () => '' }));
vi.mock('@/features/applications/useApplicationDetail', () => ({
  useApplication: () => ({ data: { candidateName: 'Ada Lovelace', jobTitle: 'Veri Analisti' } }),
}));

const mocks = vi.hoisted(() => {
  const mutation = () => ({ isPending: false, mutate: vi.fn() });
  return {
    interview: vi.fn(),
    feedback: vi.fn(),
    submit: mutation(),
    actions: {
      cancel: mutation(),
      reschedule: mutation(),
      reassign: mutation(),
      complete: mutation(),
      noShow: mutation(),
    },
  };
});
vi.mock('./useInterviews', () => ({
  useInterview: () => ({ data: mocks.interview(), isLoading: false }),
  useInterviewFeedback: () => ({ data: mocks.feedback(), isLoading: false }),
  useInterviewActions: () => mocks.actions,
  useSubmitFeedback: () => mocks.submit,
}));

const upcoming: InterviewDetail = {
  id: 'interview-1',
  applicationId: 'application-1',
  type: 'Technical',
  scheduledAtUtc: '2099-01-04T10:00:00Z',
  durationMinutes: 60,
  status: 'Scheduled',
  notes: null,
  interviewerUserIds: ['me', 'other'],
  room: { token: 'room-token', opensAtUtc: '2099-01-04T09:50:00Z', closesAtUtc: '2099-01-04T11:15:00Z' },
  isAwaitingOutcome: false,
  canReschedule: true,
  canCancel: true,
  canComplete: false,
  canMarkNoShow: false,
  canReassignInterviewers: true,
  canReceiveFeedback: false,
  cancellationReason: null,
  cancellationNote: null,
  noShowParty: null,
};

const elapsed: InterviewDetail = {
  ...upcoming,
  scheduledAtUtc: '2026-12-01T10:00:00Z',
  room: null,
  isAwaitingOutcome: true,
  canReschedule: false,
  canCancel: false,
  canReassignInterviewers: false,
  canComplete: true,
  canMarkNoShow: true,
  canReceiveFeedback: true,
};

const noFeedback: InterviewFeedbackSummary = {
  items: [],
  submittedCount: 0,
  expectedCount: 2,
  averageRating: null,
  isWithheld: true,
  hasCallerSubmitted: false,
};

function renderPage(interview: InterviewDetail, feedback = noFeedback) {
  mocks.interview.mockReturnValue(interview);
  mocks.feedback.mockReturnValue(feedback);
  render(
    <MemoryRouter initialEntries={['/interviews/interview-1']}>
      <Routes>
        <Route path="/interviews/:id" element={<InterviewDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const button = (name: string) => screen.queryByRole('button', { name });

describe('InterviewDetailPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('should offer changes and the room, but no outcome, before the interview', () => {
    renderPage(upcoming);

    expect(button('interviews.action.reschedule')).toBeInTheDocument();
    expect(button('interviews.action.complete')).toBeNull();
    expect(screen.getByRole('link', { name: 'interviewRoom.entry.testDevices' })).toBeInTheDocument();
  });

  it('should not show the room to someone who is not an interviewer', () => {
    renderPage({ ...upcoming, interviewerUserIds: ['other'] });

    expect(screen.queryByRole('link', { name: 'interviewRoom.entry.testDevices' })).toBeNull();
  });

  it('should ask who did not attend before saving a no-show', async () => {
    const user = renderPage(elapsed);
    await user.click(button('interviews.action.noShow')!);

    await user.click(button('common.save')!);
    expect(screen.getByText('interviews.noShow.partyRequired')).toBeInTheDocument();
    expect(mocks.actions.noShow.mutate).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: 'interviews.noShow.party.Interviewer' }));
    await user.click(button('common.save')!);
    expect(mocks.actions.noShow.mutate).toHaveBeenCalledWith({ party: 'Interviewer' }, expect.anything());
  });

  it('should send an evaluation only with a rating and a recommendation', async () => {
    const user = renderPage(elapsed);

    await user.click(screen.getByRole('radio', { name: '4' }));
    await user.click(button('interviews.feedback.submit')!);
    expect(screen.getByText('interviews.feedback.recommendationRequired')).toBeInTheDocument();
    expect(mocks.submit.mutate).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: 'recommendation.Hire' }));
    await user.click(button('interviews.feedback.submit')!);
    expect(mocks.submit.mutate).toHaveBeenCalledWith(
      { rating: 4, recommendation: 'Hire', comments: undefined },
      expect.anything(),
    );
  });

  it('should hide the form once the evaluation is in', () => {
    renderPage(elapsed, { ...noFeedback, submittedCount: 1, hasCallerSubmitted: true, isWithheld: false });

    expect(button('interviews.feedback.submit')).toBeNull();
  });
});
