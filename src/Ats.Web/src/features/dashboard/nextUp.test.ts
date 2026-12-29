import { describe, expect, it } from 'vitest';
import type { InterviewListItem } from '@/types/interview';
import { findNextUp } from './nextUp';

const ME = 'me';
const COLLEAGUE = 'colleague';
const NOW = new Date(2026, 11, 28, 14, 0);

function interviewAt(day: number, hour: number, overrides: Partial<InterviewListItem> = {}): InterviewListItem {
  return {
    id: `${day}-${hour}`,
    applicationId: 'application-1',
    candidateName: 'Elif Karaca',
    type: 'Technical',
    scheduledAtUtc: new Date(2026, 11, day, hour).toISOString(),
    durationMinutes: 60,
    status: 'Scheduled',
    interviewerUserIds: [ME],
    isAwaitingOutcome: false,
    room: null,
    ...overrides,
  };
}

function nextUpFor(interviews: InterviewListItem[], rest: { missingOutcomes?: number; needsFirstJob?: boolean } = {}) {
  return findNextUp({
    interviews,
    userId: ME,
    missingOutcomes: 0,
    needsFirstJob: false,
    nowMs: NOW.getTime(),
    ...rest,
  });
}

describe('findNextUp', () => {
  it("should pick today's first interview and count the rest of the day", () => {
    expect(nextUpFor([interviewAt(28, 15), interviewAt(28, 17), interviewAt(29, 10)])).toMatchObject({
      kind: 'today',
      interview: { id: '28-15' },
      count: 2,
      isMine: true,
      isInProgress: false,
    });
  });

  it("should put the user's own interview before a colleague's earlier one", () => {
    const nextUp = nextUpFor([interviewAt(28, 15, { interviewerUserIds: [COLLEAGUE] }), interviewAt(28, 17)]);

    expect(nextUp).toMatchObject({ interview: { id: '28-17' }, count: 1, isMine: true });
  });

  it("should show a colleague's interview when the user has none today", () => {
    const nextUp = nextUpFor([interviewAt(28, 15, { interviewerUserIds: [COLLEAGUE] }), interviewAt(29, 10)]);

    expect(nextUp).toMatchObject({ kind: 'today', interview: { id: '28-15' }, isMine: false });
  });

  it('should keep an interview that is going on', () => {
    expect(nextUpFor([interviewAt(28, 14)])).toMatchObject({ kind: 'today', isInProgress: true });
  });

  it('should drop an interview that ended since the list was loaded', () => {
    expect(nextUpFor([interviewAt(28, 13)])).toEqual({ kind: 'nothingPlanned' });
  });

  it('should ask for missing outcomes only when there is nothing left today', () => {
    expect(nextUpFor([interviewAt(28, 15)], { missingOutcomes: 2 })).toMatchObject({ kind: 'today' });
    expect(nextUpFor([interviewAt(29, 10)], { missingOutcomes: 2 })).toEqual({ kind: 'missingOutcomes', count: 2 });
  });

  it('should name the next interview when none is today', () => {
    expect(nextUpFor([interviewAt(31, 11)])).toMatchObject({ kind: 'later', interview: { id: '31-11' } });
  });

  it('should lead a new company to its first job', () => {
    expect(nextUpFor([], { needsFirstJob: true })).toEqual({ kind: 'firstJob' });
  });
});
