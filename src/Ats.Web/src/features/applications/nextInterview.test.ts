import { describe, expect, it } from 'vitest';
import type { InterviewListItem } from '@/types/interview';
import { pickNextInterview } from './nextInterview';

function interview(id: string, scheduledAtUtc: string, overrides: Partial<InterviewListItem> = {}): InterviewListItem {
  return {
    id,
    applicationId: 'application-1',
    candidateName: 'Ada Lovelace',
    type: 'Technical',
    scheduledAtUtc,
    durationMinutes: 60,
    status: 'Scheduled',
    interviewerUserIds: [],
    isAwaitingOutcome: false,
    room: null,
    ...overrides,
  };
}

describe('pickNextInterview', () => {
  it('should pick the earliest one still ahead', () => {
    const interviews = [
      interview('later', '2027-01-08T10:00:00Z'),
      interview('soon', '2027-01-04T10:00:00Z'),
      interview('past', '2026-12-20T10:00:00Z', { isAwaitingOutcome: true }),
      interview('cancelled', '2027-01-02T10:00:00Z', { status: 'Cancelled' }),
    ];

    expect(pickNextInterview(interviews)?.id).toBe('soon');
  });

  it('should fall back to the last one', () => {
    const interviews = [
      interview('second', '2026-12-22T10:00:00Z', { status: 'Completed' }),
      interview('first', '2026-12-20T10:00:00Z', { status: 'Completed' }),
    ];

    expect(pickNextInterview(interviews)?.id).toBe('second');
  });

  it('should return nothing without interviews', () => {
    expect(pickNextInterview([])).toBeUndefined();
  });
});
