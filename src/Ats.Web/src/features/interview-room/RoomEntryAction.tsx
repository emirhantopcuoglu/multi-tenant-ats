import type { ReactNode } from 'react';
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
   open, otherwise when it opens plus a way to test devices in the lobby. */
export function RoomEntryAction({ room, status }: RoomEntryActionProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const entry = useRoomEntry(room, status);
  const goToLobby = (token: string) => navigate(`/interview-room/${token}`);

  switch (entry.kind) {
    case 'open':
      return (
        <Button onClick={() => goToLobby(entry.token)}>
          {t('interviewRoom.entry.join')}
        </Button>
      );
    case 'soon': {
      const { value, unit } = countdownParts(entry.msUntilOpen);
      const when = new Intl.RelativeTimeFormat(i18n.language).format(value, unit);
      return (
        <WaitingEntry onTestDevices={() => goToLobby(entry.token)}>
          <span role="timer" className="text-sm font-medium text-accent tabular-nums">
            {t('interviewRoom.entry.opensIn', { when })}
          </span>
        </WaitingEntry>
      );
    }
    case 'later': {
      const time = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
        .format(new Date(entry.opensAtUtc));
      return (
        <WaitingEntry onTestDevices={() => goToLobby(entry.token)}>
          <span className="text-sm text-text-muted">{t('interviewRoom.entry.opensAt', { time })}</span>
        </WaitingEntry>
      );
    }
    case 'closed':
      return <span className="text-sm text-text-disabled">{t('interviewRoom.entry.closed')}</span>;
    case 'phone':
      return <span className="text-sm font-medium text-text-muted">{t('interviewRoom.entry.phone')}</span>;
  }
}

/* Before the room opens, the lobby is still worth a visit: the device test runs there at any time. */
function WaitingEntry({ children, onTestDevices }: { children: ReactNode; onTestDevices: () => void }) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {children}
      <Button variant="secondary" onClick={onTestDevices}>
        {t('interviewRoom.entry.testDevices')}
      </Button>
    </span>
  );
}
