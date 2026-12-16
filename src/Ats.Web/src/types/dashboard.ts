import type { ResponseBadgeState } from './enums';

export interface DashboardStats {
  openJobs: number;
  newApplicationsThisWeek: number;
  upcomingInterviews: number;
  activeCandidates: number;
}

/* The company's own figures; candidates only ever see whether the badge is earned. RatePercent is
   rounded down and null while nothing is counted. The rule's numbers come from the server. */
export interface ResponseRate {
  state: ResponseBadgeState;
  countedApplications: number;
  answeredApplications: number;
  ratePercent: number | null;
  minimumApplications: number;
  requiredPercent: number;
  windowMonths: number;
  countedAfterDays: number;
}
