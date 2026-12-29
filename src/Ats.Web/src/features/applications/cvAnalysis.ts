const ANALYSIS_TIMEOUT_MS = 60 * 60_000;

/* The API answers "not parsed" both while the analysis runs and after it failed. It takes minutes, so past
   an hour it isn't coming. */
export function hasAnalysisTimedOut(appliedAtUtc: string, now = Date.now()): boolean {
  return now - new Date(appliedAtUtc).getTime() > ANALYSIS_TIMEOUT_MS;
}
