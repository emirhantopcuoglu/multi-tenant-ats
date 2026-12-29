import type { CandidateApplicationDetail, CandidateInterview } from './candidateApplicationsApi';

const MS_PER_MINUTE = 60_000;

/* What the box at the top of the tracking page talks about. */
export type ApplicationProgress =
  | { kind: 'hired' | 'rejected' | 'withdrawn' | 'expired' }
  | { kind: 'interview'; interview: CandidateInterview; stageName: string | null }
  /* Still in the first stage. */
  | { kind: 'submitted' | 'viewed' }
  | { kind: 'stage'; stageName: string; isWaitingForInterview: boolean };

export function applicationProgress(detail: CandidateApplicationDetail, nowMs: number): ApplicationProgress {
  switch (detail.status) {
    case 'Hired':
      return { kind: 'hired' };
    case 'Rejected':
      return { kind: 'rejected' };
    case 'Withdrawn':
      return { kind: 'withdrawn' };
    case 'Expired':
      return { kind: 'expired' };
    case 'Active':
      return activeProgress(detail, nowMs);
  }
}

function activeProgress(detail: CandidateApplicationDetail, nowMs: number): ApplicationProgress {
  const stage = detail.pipelineStages.find(({ id }) => id === detail.currentStageId);
  const movedStageName = stage && stage.type !== 'Initial' ? stage.name : null;

  const interview = findNextInterview(detail.interviews, nowMs);
  if (interview) return { kind: 'interview', interview, stageName: movedStageName };

  if (!movedStageName) return { kind: detail.firstViewedAtUtc ? 'viewed' : 'submitted' };

  return {
    kind: 'stage',
    stageName: movedStageName,
    isWaitingForInterview: stage?.type === 'Interview' && detail.interviews.length === 0,
  };
}

/* One that is going on still counts. */
function findNextInterview(interviews: CandidateInterview[], nowMs: number): CandidateInterview | null {
  const ahead = interviews
    .filter((interview) => interview.status === 'Scheduled' && endsAtMs(interview) > nowMs)
    .sort((a, b) => Date.parse(a.scheduledAtUtc) - Date.parse(b.scheduledAtUtc));
  return ahead[0] ?? null;
}

/* The room stays open a little longer than the planned time. */
function endsAtMs({ room, scheduledAtUtc, durationMinutes }: CandidateInterview): number {
  return room ? Date.parse(room.closesAtUtc) : Date.parse(scheduledAtUtc) + durationMinutes * MS_PER_MINUTE;
}
