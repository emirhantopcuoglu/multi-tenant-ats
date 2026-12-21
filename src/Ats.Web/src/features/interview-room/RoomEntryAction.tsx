import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import type { InterviewStatus } from '@/types/enums';
import type { InterviewRoomWindow } from '@/types/interview';
import { countdownParts } from './roomEntry';
import { useRoomEntry } from './useRoomEntry';

interface RoomEntryActionProps {
  room: InterviewRoomWindow | null;
  status: InterviewStatus;
}

/* The one way into a room, for candidates and interviewers alike: a join button while the room is
   open, otherwise when it opens. */
export function RoomEntryAction({ room, status }: RoomEntryActionProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const entry = useRoomEntry(room, status);

  switch (entry.kind) {
    case 'open':
      return (
        <Button onClick={() => navigate(`/interview-room/${entry.token}`)}>
          {t('interviewRoom.entry.join')}
        </Button>
      );
    case 'soon': {
      const { value, unit } = countdownParts(entry.msUntilOpen);
      const when = new Intl.RelativeTimeFormat(i18n.language).format(value, unit);
      return (
        <span role="timer" className="text-sm font-medium text-accent tabular-nums">
          {t('interviewRoom.entry.opensIn', { when })}
        </span>
      );
    }
    case 'later': {
      const time = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
        .format(new Date(entry.opensAtUtc));
      return <span className="text-sm text-text-muted">{t('interviewRoom.entry.opensAt', { time })}</span>;
    }
    case 'closed':
      return <span className="text-sm text-text-disabled">{t('interviewRoom.entry.closed')}</span>;
    case 'phone':
      return <span className="text-sm font-medium text-text-muted">{t('interviewRoom.entry.phone')}</span>;
  }
}
