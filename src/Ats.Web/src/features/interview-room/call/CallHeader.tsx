import { useTranslation } from 'react-i18next';
import { formatTime } from '@/lib/formatDay';
import { useNow } from '@/lib/useNow';
import type { InterviewRoomInfo } from '../interviewRoomApi';

const CLOCK_REFRESH_MS = 5_000;

/* The brand is not a link here: one wrong tap would end the call. */
export function CallHeader({ room }: { room: InterviewRoomInfo }) {
  const { t, i18n } = useTranslation();
  const interviewName = t(`candidatePortal.interviewName.${room.type}`).toLocaleLowerCase(i18n.language);
  const now = new Date(useNow(CLOCK_REFRESH_MS)).toISOString();

  return (
    <header className="hidden h-14 shrink-0 items-center gap-4 px-3.5 md:h-16.5 md:px-5.5 tall:flex">
      <span className="font-display text-[1.625rem] font-black tracking-tight">{t('common.appName')}</span>
      <p className="min-w-0 flex-1 truncate text-text-muted">
        {room.jobTitle}
        <span className="max-md:hidden">, {interviewName}</span>
      </p>
      <time className="font-bold tabular-nums">{formatTime(now, i18n.language)}</time>
    </header>
  );
}
