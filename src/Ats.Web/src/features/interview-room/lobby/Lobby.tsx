import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { ProgressBanner } from '@/features/candidates/components/ProgressBanner';
import { formatDayAndTime, formatTime } from '@/lib/formatDay';
import type { InterviewRoomInfo } from '../interviewRoomApi';
import { RoomShell } from '../RoomShell';
import { LobbyChecks } from './LobbyChecks';
import type { LocalMedia } from './useLocalMedia';

interface LobbyProps {
  room: InterviewRoomInfo;
  roomToken: string;
  media: LocalMedia;
  /* The caller's own name, for the preview. */
  userName: string;
  onJoin: () => void;
}

/* When the call is, the button to join it, and a device and connection check until then. */
export function Lobby({ room, roomToken, media, userName, onJoin }: LobbyProps) {
  const { t, i18n } = useTranslation();
  const { state } = room;
  const startsAt = formatDayAndTime(room.scheduledAtUtc, i18n.language);
  const canTest = state === 'TooEarly' || state === 'Open';

  return (
    <RoomShell title={t(`candidatePortal.interviewName.${room.type}`)}>
      {canTest ? (
        <ProgressBanner
          kicker={room.jobTitle}
          title={startsAt}
          isHighlighted={state === 'Open'}
          action={
            state === 'Open' && (
              <Button variant="onHighlight" onClick={onJoin}>
                {t('interviewRoom.join')}
              </Button>
            )
          }
        >
          {state === 'Open'
            ? t('candidatePortal.tracking.roomOpen')
            : t('interviewRoom.tooEarly', { time: formatTime(room.opensAtUtc, i18n.language) })}
        </ProgressBanner>
      ) : (
        <ProgressBanner kicker={`${room.jobTitle}, ${startsAt}`} title={t(`interviewRoom.over.${state}`)} />
      )}
      {canTest && <LobbyChecks media={media} roomToken={roomToken} userName={userName} />}
    </RoomShell>
  );
}
