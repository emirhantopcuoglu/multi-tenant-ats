import { useTranslation } from 'react-i18next';
import { useNow } from '@/lib/useNow';
import type { InterviewRoomInfo } from '../interviewRoomApi';

const MS_PER_MINUTE = 60_000;
const NO_SHOW_HINT_AFTER_MINUTES = 10;

interface WaitingNoteProps {
  room: InterviewRoomInfo;
  isConnecting: boolean;
  /* Somebody was here before, so nobody failed to show up. */
  hasMetSomeone: boolean;
}

/* Fills the room while nobody else is in it. */
export function WaitingNote({ room, isConnecting, hasMetSomeone }: WaitingNoteProps) {
  const { t } = useTranslation();
  const minutesSinceStart = Math.floor((useNow(MS_PER_MINUTE / 2) - Date.parse(room.scheduledAtUtc)) / MS_PER_MINUTE);
  const isLate = minutesSinceStart >= NO_SHOW_HINT_AFTER_MINUTES;

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 rounded-[10px] bg-accent-subtle px-4 text-center">
      <p className="text-2xl/tight font-extrabold tracking-tight md:text-[1.75rem]/tight">
        {t(isConnecting ? 'interviewRoom.call.connecting' : 'interviewRoom.call.waiting')}
      </p>
      {!isConnecting && isLate && !hasMetSomeone && room.canEndForEveryone && (
        <p className="max-w-3xl text-text-muted">{t('interviewRoom.call.noShowHint', { count: minutesSinceStart })}</p>
      )}
    </div>
  );
}
