/* "28 Aralık"; the year is only added when it isn't this year. */
export function formatDay(isoDate: string, language: string, now = new Date()): string {
  const date = new Date(isoDate);
  const isThisYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'long',
    year: isThisYear ? undefined : 'numeric',
  }).format(date);
}
