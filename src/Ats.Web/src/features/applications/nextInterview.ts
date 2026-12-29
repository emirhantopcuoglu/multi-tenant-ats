import type { InterviewListItem } from '@/types/interview';

/* The one still ahead, or the last one if there is none. */
export function pickNextInterview(interviews: InterviewListItem[]): InterviewListItem | undefined {
  const byTime = [...interviews].sort((a, b) => a.scheduledAtUtc.localeCompare(b.scheduledAtUtc));
  return byTime.find((interview) => interview.status === 'Scheduled' && !interview.isAwaitingOutcome) ?? byTime.at(-1);
}
