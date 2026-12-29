import type {
  ApplicationStatus,
  CvJobFitRating,
  FeedbackRecommendation,
  InterviewStatus,
  JobStatus,
  ResponseBadgeState,
} from '@/types/enums';

export type StatusTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

/* Exhaustive Records, so a new enum value fails to compile until it has a colour. */

export const jobStatusTone: Record<JobStatus, StatusTone> = {
  Draft: 'neutral',
  Published: 'success',
  Closed: 'neutral',
  Archived: 'neutral',
};

export const applicationStatusTone: Record<ApplicationStatus, StatusTone> = {
  Active: 'accent',
  Hired: 'success',
  Rejected: 'danger',
  Withdrawn: 'neutral',
  Expired: 'neutral',
};

export const responseBadgeStateTone: Record<ResponseBadgeState, StatusTone> = {
  NotEnoughApplications: 'neutral',
  BelowTarget: 'warning',
  Earned: 'success',
};

export const interviewStatusTone: Record<InterviewStatus, StatusTone> = {
  Scheduled: 'accent',
  Completed: 'success',
  Cancelled: 'danger',
  NoShow: 'warning',
};

/* An elapsed interview with no outcome is still Scheduled in the database but shown as awaiting
   outcome. Warning, because someone needs to act. */
export type InterviewDisplayStatus = InterviewStatus | 'AwaitingOutcome';

export const interviewDisplayStatusTone: Record<InterviewDisplayStatus, StatusTone> = {
  ...interviewStatusTone,
  AwaitingOutcome: 'warning',
};

export function interviewDisplayStatus(interview: {
  status: InterviewStatus;
  isAwaitingOutcome: boolean;
}): InterviewDisplayStatus {
  return interview.isAwaitingOutcome ? 'AwaitingOutcome' : interview.status;
}

export const recommendationTone: Record<FeedbackRecommendation, StatusTone> = {
  StrongNoHire: 'danger',
  NoHire: 'danger',
  Hire: 'success',
  StrongHire: 'success',
};

export const cvJobFitRatingTone: Record<CvJobFitRating, StatusTone> = {
  Weak: 'danger',
  Moderate: 'warning',
  Strong: 'success',
};
