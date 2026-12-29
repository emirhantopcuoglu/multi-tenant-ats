/* The year is only added when it isn't this year. */
function formatDate(date: Date, language: string, now: Date, month: 'long' | 'short'): string {
  const isThisYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month,
    year: isThisYear ? undefined : 'numeric',
  }).format(date);
}

/* "28 Aralık" */
export function formatDay(isoDate: string, language: string, now = new Date()): string {
  return formatDate(new Date(isoDate), language, now, 'long');
}

/* "28 Ara", for narrow columns. */
export function formatShortDay(isoDate: string, language: string, now = new Date()): string {
  return formatDate(new Date(isoDate), language, now, 'short');
}

export function formatTime(isoDate: string, language: string): string {
  return new Intl.DateTimeFormat(language, { timeStyle: 'short' }).format(new Date(isoDate));
}

/* "Bugün 14:30", "Dün 11:00", "4 Ocak 10:00" */
export function formatDayAndTime(isoDate: string, language: string, now = new Date()): string {
  const day = nearDay(isoDate, language, now) ?? formatDay(isoDate, language, now);
  return `${day} ${formatTime(isoDate, language)}`;
}

/* "Bugün", "Yarın", "4 Ocak Pazartesi" */
export function formatUpcomingDay(isoDate: string, language: string, now = new Date()): string {
  return nearDay(isoDate, language, now) ?? formatDayAndWeekday(isoDate, language);
}

/* The same in the middle of a line: "bugün", "4 Ocak Pazartesi" */
export function formatDayInline(isoDate: string, language: string, now = new Date()): string {
  return relativeDay(isoDate, language, now) ?? formatDayAndWeekday(isoDate, language);
}

/* "28 Aralık Pazartesi" */
export function formatDayAndWeekday(isoDate: string, language: string): string {
  return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', weekday: 'long' }).format(new Date(isoDate));
}

/* Calendar days, negative for the past. UTC on purpose: a day with a clock change isn't 24 hours long
   in local time. */
export function daysFromToday(isoDate: string, now = new Date()): number {
  const MS_PER_DAY = 86_400_000;
  const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
  return dayNumber(new Date(isoDate)) - dayNumber(now);
}

/* Yesterday, today and tomorrow. */
function relativeDay(isoDate: string, language: string, now: Date): string | null {
  const daysAhead = daysFromToday(isoDate, now);
  if (Math.abs(daysAhead) > 1) return null;
  return new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(daysAhead, 'day');
}

function nearDay(isoDate: string, language: string, now: Date): string | null {
  const day = relativeDay(isoDate, language, now);
  return day && capitalize(day, language);
}

function capitalize(text: string, language: string): string {
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}
