import { useTranslation } from 'react-i18next';
import { countdownParts, type RoomEntry } from '@/features/interview-room/roomEntry';
import { formatTime } from '@/lib/formatDay';

/* When the room opens, or what happens instead. */
export function RoomNote({ entry }: { entry: RoomEntry }) {
  const { t, i18n } = useTranslation();

  switch (entry.kind) {
    case 'open':
      return null;
    case 'phone':
      return t('candidatePortal.tracking.phoneNote');
    case 'closed':
      return `${t('interviewRoom.entry.closed')}.`;
    case 'later':
      return t('candidatePortal.tracking.roomOpensAt', { time: formatTime(entry.opensAtUtc, i18n.language) });
    case 'soon': {
      const { value, unit } = countdownParts(entry.msUntilOpen);
      const when = new Intl.RelativeTimeFormat(i18n.language).format(value, unit);
      return (
        <span role="timer" className="tabular-nums">
          {t('interviewRoom.entry.opensIn', { when })}.
        </span>
      );
    }
  }
}
