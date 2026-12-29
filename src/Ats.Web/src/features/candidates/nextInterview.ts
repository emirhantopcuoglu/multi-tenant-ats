import type { InterviewStatus } from '@/types/enums';
import type { InterviewRoomWindow } from '@/types/interview';

const MS_PER_MINUTE = 60_000;

interface PlannedInterview {
  status: InterviewStatus;
  scheduledAtUtc: string;
  durationMinutes: number;
  room: InterviewRoomWindow | null;
}

/* One that is going on still counts. */
export function isAhead(interview: PlannedInterview, nowMs: number): boolean {
  return interview.status === 'Scheduled' && endsAtMs(interview) > nowMs;
}

export function findNextInterview<T extends PlannedInterview>(interviews: T[], nowMs: number): T | null {
  const ahead = interviews
    .filter((interview) => isAhead(interview, nowMs))
    .sort((a, b) => Date.parse(a.scheduledAtUtc) - Date.parse(b.scheduledAtUtc));
  return ahead[0] ?? null;
}

/* The room stays open a little longer than the planned time. */
function endsAtMs({ room, scheduledAtUtc, durationMinutes }: PlannedInterview): number {
  return room ? Date.parse(room.closesAtUtc) : Date.parse(scheduledAtUtc) + durationMinutes * MS_PER_MINUTE;
}
