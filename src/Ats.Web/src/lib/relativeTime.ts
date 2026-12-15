/* Relative time for recent items, a plain date after that. */
export function formatRelativeTime(isoUtc: string, locale: string): string {
  const MS_PER_MINUTE = 60_000;
  const MINUTES_PER_HOUR = 60;
  const HOURS_PER_DAY = 24;
  const RELATIVE_CUTOFF_DAYS = 7;

  const date = new Date(isoUtc);
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const elapsedMinutes = Math.round((Date.now() - date.getTime()) / MS_PER_MINUTE);

  if (elapsedMinutes < MINUTES_PER_HOUR) {
    return relative.format(-Math.max(elapsedMinutes, 0), 'minute');
  }

  const elapsedHours = Math.round(elapsedMinutes / MINUTES_PER_HOUR);
  if (elapsedHours < HOURS_PER_DAY) {
    return relative.format(-elapsedHours, 'hour');
  }

  const elapsedDays = Math.round(elapsedHours / HOURS_PER_DAY);
  if (elapsedDays < RELATIVE_CUTOFF_DAYS) {
    return relative.format(-elapsedDays, 'day');
  }

  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}
