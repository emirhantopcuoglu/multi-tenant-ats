/* Shared by the interview forms. MINIMUM_LEAD_MINUTES mirrors Interview.DefaultMinimumLeadMinutes and
   MAX_INTERVIEWERS mirrors Interview.MaxInterviewers; change both sides together. The backend still
   checks them. */
export const MINIMUM_LEAD_MINUTES = 15;
export const MAX_INTERVIEWERS = 3;

/* Null when either input is missing or invalid. */
export function toScheduledAt(date: string, time: string): Date | null {
  if (!date || !time) return null;
  const parsed = new Date(`${date}T${time}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/* Local YYYY-MM-DD and HH:mm for the native inputs. */
export function toLocalParts(moment: Date): { date: string; time: string } {
  const local = new Date(moment.getTime() - moment.getTimezoneOffset() * 60_000);
  const [date, time] = local.toISOString().split('T');
  return { date, time: time.slice(0, 5) };
}

export function isSlotTooSoon(scheduledAt: Date, now: number = Date.now()): boolean {
  return scheduledAt.getTime() < now + MINIMUM_LEAD_MINUTES * 60_000;
}
