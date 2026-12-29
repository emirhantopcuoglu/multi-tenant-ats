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

/* "Bugün 14:30", "Yarın 10:00", "4 Ocak 10:00" */
export function formatDayAndTime(isoDate: string, language: string, now = new Date()): string {
  const daysAhead = calendarDaysBetween(now, new Date(isoDate));
  const day =
    daysAhead === 0 || daysAhead === 1
      ? capitalize(new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(daysAhead, 'day'), language)
      : formatDay(isoDate, language, now);
  return `${day} ${formatTime(isoDate, language)}`;
}

/* UTC on purpose: a day with a clock change isn't 24 hours long in local time. */
function calendarDaysBetween(from: Date, to: Date): number {
  const MS_PER_DAY = 86_400_000;
  const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
  return dayNumber(to) - dayNumber(from);
}

function capitalize(text: string, language: string): string {
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}
