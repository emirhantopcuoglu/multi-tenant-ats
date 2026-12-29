import { describe, expect, it } from 'vitest';
import { applicationProgress } from './applicationProgress';
import type {
  CandidateApplicationDetail,
  CandidateInterview,
  CandidatePipelineStage,
} from './candidateApplicationsApi';

const NOW = Date.parse('2026-12-22T10:00:00Z');

const stages: CandidatePipelineStage[] = [
  { id: 'applied', name: 'Applied', type: 'Initial', order: 1 },
  { id: 'screening', name: 'Screening', type: 'Active', order: 2 },
  { id: 'interview', name: 'Interview', type: 'Interview', order: 3 },
];

function detailOf(overrides: Partial<CandidateApplicationDetail>): CandidateApplicationDetail {
  return {
    id: 'application-1',
    jobTitle: 'Staff Engineer',
    jobSlug: 'staff-engineer',
    companyName: 'Acme',
    companySlug: 'acme',
    status: 'Active',
    appliedAtUtc: '2026-12-01T09:00:00Z',
    firstViewedAtUtc: null,
    cvDownloads: null,
    profileViews: null,
    currentStageId: 'applied',
    pipelineStages: stages,
    timeline: [],
    interviews: [],
    ...overrides,
  };
}

function interviewOf(overrides: Partial<CandidateInterview>): CandidateInterview {
  return {
    id: 'interview-1',
    type: 'PhoneScreen',
    scheduledAtUtc: '2026-12-22T14:30:00Z',
    durationMinutes: 30,
    status: 'Scheduled',
    room: null,
    ...overrides,
  };
}

const progressOf = (overrides: Partial<CandidateApplicationDetail>) => applicationProgress(detailOf(overrides), NOW);

describe('applicationProgress', () => {
  it.each([
    [null, 'submitted'],
    ['2026-12-02T09:00:00Z', 'viewed'],
  ])('should tell in the first stage whether the company has looked (%s)', (firstViewedAtUtc, kind) => {
    expect(progressOf({ firstViewedAtUtc })).toEqual({ kind });
  });

  it('should name the stage once the application has moved', () => {
    expect(progressOf({ currentStageId: 'screening' })).toEqual({
      kind: 'stage',
      stageName: 'Screening',
      isWaitingForInterview: false,
    });
  });

  it.each([
    [[], true],
    [[interviewOf({ status: 'Completed' })], false],
  ])('should wait for an interview only until there has been one (%#)', (interviews, isWaitingForInterview) => {
    expect(progressOf({ currentStageId: 'interview', interviews })).toMatchObject({ kind: 'stage', isWaitingForInterview });
  });

  it('should show the earliest interview still ahead', () => {
    const interviews = [
      interviewOf({ id: 'later', scheduledAtUtc: '2027-01-04T10:00:00Z' }),
      interviewOf({ id: 'next' }),
      interviewOf({ id: 'cancelled', scheduledAtUtc: '2026-12-22T11:00:00Z', status: 'Cancelled' }),
      interviewOf({ id: 'past', scheduledAtUtc: '2026-12-20T10:00:00Z' }),
    ];

    expect(progressOf({ currentStageId: 'interview', interviews })).toMatchObject({
      kind: 'interview',
      interview: { id: 'next' },
      stageName: 'Interview',
    });
  });

  it.each([
    ['phone call', interviewOf({ scheduledAtUtc: '2026-12-22T09:45:00Z' })],
    [
      'room still open after the planned time',
      interviewOf({
        scheduledAtUtc: '2026-12-22T09:00:00Z',
        room: { token: 'room', opensAtUtc: '2026-12-22T08:50:00Z', closesAtUtc: '2026-12-22T10:15:00Z' },
      }),
    ],
  ])('should keep an interview that is going on: %s', (_, interview) => {
    expect(progressOf({ interviews: [interview] }).kind).toBe('interview');
  });

  it('should show how a closed application ended, not an interview left behind', () => {
    expect(progressOf({ status: 'Rejected', interviews: [interviewOf({})] })).toEqual({ kind: 'rejected' });
  });

  it('should not break on a stage that is not in the pipeline', () => {
    expect(progressOf({ currentStageId: 'missing' })).toEqual({ kind: 'submitted' });
  });
});
