import { useTranslation } from 'react-i18next';
import { formatShortDay, formatTime } from '@/lib/formatDay';

/* "28 Ara 14:30". In a narrow column the time goes under the date. */
export function DateAndTime({ iso }: { iso: string }) {
  const { i18n } = useTranslation();

  return (
    <time dateTime={iso}>
      <span className="whitespace-nowrap">{formatShortDay(iso, i18n.language)}</span>{' '}
      <span className="whitespace-nowrap">{formatTime(iso, i18n.language)}</span>
    </time>
  );
}
