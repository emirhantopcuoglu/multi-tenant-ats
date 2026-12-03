/* Built from the parts, so the time zone can't move it into the previous month. */
export function formatMonth(isoDate: string, language: string): string {
  const [year, month] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat(language, { month: 'short', year: 'numeric' }).format(new Date(year, month - 1, 1));
}

export function formatPeriod(startedOn: string, endedOn: string | null, language: string, present: string): string {
  return `${formatMonth(startedOn, language)} – ${endedOn ? formatMonth(endedOn, language) : present}`;
}

/* "January" to "December" in the given language. */
export function monthNames(language: string): string[] {
  const format = new Intl.DateTimeFormat(language, { month: 'long' });
  return Array.from({ length: 12 }, (_, index) => format.format(new Date(2000, index, 1)));
}
