import { daysFromToday } from '@/lib/formatDay';
import type { InterviewListItem } from '@/types/interview';

const MS_PER_MINUTE = 60_000;

/* What the box at the top of the overview shows. */
export type NextUp =
  | { kind: 'today'; interview: InterviewListItem; count: number; isMine: boolean; isInProgress: boolean }
  | { kind: 'firstJob' }
  | { kind: 'missingOutcomes'; count: number }
  | { kind: 'later'; interview: InterviewListItem }
  | { kind: 'nothingPlanned' };

interface NextUpInput {
  /* Soonest first. */
  interviews: InterviewListItem[];
  userId: string | undefined;
  /* Interviews that are over without a result the user could enter. */
  missingOutcomes: number;
  needsFirstJob: boolean;
  nowMs: number;
}

export function isPanelMember(interview: InterviewListItem, userId: string | undefined): boolean {
  return userId !== undefined && interview.interviewerUserIds.includes(userId);
}

/* The user's own interviews of the day come before their colleagues'. */
export function findNextUp({ interviews, userId, missingOutcomes, needsFirstJob, nowMs }: NextUpInput): NextUp {
  const ahead = interviews.filter((interview) => endsAtMs(interview) > nowMs);
  const today = ahead.filter((interview) => daysFromToday(interview.scheduledAtUtc, new Date(nowMs)) <= 0);
  const mine = today.filter((interview) => isPanelMember(interview, userId));
  const isMine = mine.length > 0;
  const group = isMine ? mine : today;

  if (group.length > 0) {
    const isInProgress = Date.parse(group[0].scheduledAtUtc) <= nowMs;
    return { kind: 'today', interview: group[0], count: group.length, isMine, isInProgress };
  }
  if (needsFirstJob) return { kind: 'firstJob' };
  if (missingOutcomes > 0) return { kind: 'missingOutcomes', count: missingOutcomes };
  if (ahead.length > 0) return { kind: 'later', interview: ahead[0] };
  return { kind: 'nothingPlanned' };
}

function endsAtMs({ scheduledAtUtc, durationMinutes }: InterviewListItem): number {
  return Date.parse(scheduledAtUtc) + durationMinutes * MS_PER_MINUTE;
}
