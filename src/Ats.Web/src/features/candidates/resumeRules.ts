import type { TFunction } from 'i18next';
import { z } from 'zod';

/* Mirrors ResumeEntryRules and the CandidateAccount limits on the server; keep them in sync. */
export const RESUME_TEXT_MIN_LENGTH = 2;
export const RESUME_TEXT_MAX_LENGTH = 100;
export const SCHOOL_MAX_LENGTH = 150;
export const MAX_YEARS_BACK = 70;
export const RESUME_LIMITS = { educations: 10, experiences: 20, certificates: 30 } as const;

/* Letters, digits, spaces and . , ' ’ & ( ) / + # : - (’ because phone keyboards turn ' into it). */
const ALLOWED_CHARACTERS = /^[\p{L}\p{M}\p{Nd} .,'’&()/+#:-]+$/u;
const LETTER = /\p{L}/u;

/* What the server stores: trimmed, inner runs of spaces collapsed. */
export function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function resumeTextError(value: string, maxLength: number, t: TFunction): string | null {
  const text = cleanText(value);
  if (text === '') return t('validation.required');
  if (text.length < RESUME_TEXT_MIN_LENGTH) return t('validation.minLength', { count: RESUME_TEXT_MIN_LENGTH });
  if (text.length > maxLength) return t('validation.maxLength', { count: maxLength });
  if (!ALLOWED_CHARACTERS.test(text)) return t('validation.resumeCharacters');
  if (!LETTER.test(text)) return t('validation.needsLetter');
  return null;
}

/* What a month/year picker holds. Both parts are '' until picked; month is "1" to "12". */
export interface MonthYear {
  month: string;
  year: string;
}

export const EMPTY_MONTH_YEAR: MonthYear = { month: '', year: '' };
export const monthYearSchema = z.object({ month: z.string(), year: z.string() });

/* In the candidate's time zone, which is what they mean by "this month". */
export function currentMonth(now = new Date()): { year: number; month: number } {
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

/* Newest first, back to the oldest year the server accepts. */
export function selectableYears(now = new Date()): number[] {
  const { year } = currentMonth(now);
  return Array.from({ length: MAX_YEARS_BACK + 1 }, (_, index) => year - index);
}

/* A month number that grows with time, so two months compare with < and >. */
function monthNumber(year: number, month: number): number {
  return year * 12 + month;
}

export function monthYearError(value: MonthYear, t: TFunction, now = new Date()): string | null {
  if (!value.month || !value.year) return t('validation.monthYearRequired');

  const current = currentMonth(now);
  const picked = monthNumber(Number(value.year), Number(value.month));
  const latest = monthNumber(current.year, current.month);
  if (picked > latest) return t('validation.futureMonth');
  if (picked < latest - MAX_YEARS_BACK * 12) return t('validation.tooOld', { count: MAX_YEARS_BACK });
  return null;
}

export function toIsoMonth({ month, year }: MonthYear): string {
  return `${year}-${month.padStart(2, '0')}-01`;
}

export function fromIsoMonth(isoDate: string | null): MonthYear {
  if (!isoDate) return EMPTY_MONTH_YEAR;
  const [year, month] = isoDate.split('-');
  return { year, month: String(Number(month)) };
}

export interface PeriodValues {
  startedOn: MonthYear;
  endedOn: MonthYear;
  isOngoing: boolean;
}

/* The end is checked only when the entry has ended, and against the start only when both are valid. */
export function addPeriodIssues(values: PeriodValues, ctx: z.RefinementCtx, t: TFunction): void {
  const startError = monthYearError(values.startedOn, t);
  if (startError) ctx.addIssue({ code: 'custom', path: ['startedOn'], message: startError });
  if (values.isOngoing) return;

  const endError = monthYearError(values.endedOn, t);
  if (endError) {
    ctx.addIssue({ code: 'custom', path: ['endedOn'], message: endError });
  } else if (!startError && toIsoMonth(values.endedOn) < toIsoMonth(values.startedOn)) {
    ctx.addIssue({ code: 'custom', path: ['endedOn'], message: t('validation.endBeforeStart') });
  }
}

export function addTextIssue(
  ctx: z.RefinementCtx,
  path: string,
  value: string,
  maxLength: number,
  t: TFunction,
): void {
  const error = resumeTextError(value, maxLength, t);
  if (error) ctx.addIssue({ code: 'custom', path: [path], message: error });
}
