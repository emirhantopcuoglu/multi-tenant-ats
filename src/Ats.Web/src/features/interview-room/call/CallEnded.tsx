import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses } from '@/components/ui';
import type { InterviewRoomInfo } from '../interviewRoomApi';
import { RoomMessage } from '../RoomMessage';
import { canRejoin, type CallEnd } from './callEnd';

interface CallEndedProps {
  room: InterviewRoomInfo;
  reason: CallEnd;
  onRejoin(): void;
  onLeave(): void;
}

/* Why the call is over for this person and what they can do next. */
export function CallEnded({ room, reason, onRejoin, onLeave }: CallEndedProps) {
  const { t } = useTranslation();
  if (reason === 'ended') return <InterviewEnded room={room} />;

  return (
    <RoomMessage
      title={t(`interviewRoom.call.ended.${reason}.title`)}
      description={t(`interviewRoom.call.ended.${reason}.body`)}
    >
      {canRejoin(reason) && (
        <Button onClick={onRejoin}>
          {t(reason === 'elsewhere' ? 'interviewRoom.call.moveHere' : 'interviewRoom.call.rejoin')}
        </Button>
      )}
      <Button variant="secondary" onClick={onLeave}>
        {t('interviewRoom.call.backToLobby')}
      </Button>
    </RoomMessage>
  );
}

function InterviewEnded({ room }: { room: InterviewRoomInfo }) {
  const { t } = useTranslation();
  // Only interviewers may end a call.
  const isInterviewer = room.canEndForEveryone;
  return (
    <RoomMessage
      title={t('interviewRoom.call.ended.ended.title')}
      description={t(isInterviewer ? 'interviewRoom.call.ended.ended.interviewer' : 'interviewRoom.call.ended.ended.candidate')}
    >
      {isInterviewer ? (
        <Link to={`/interviews/${room.interviewId}`} className={buttonClasses()}>
          {t('interviewRoom.call.writeFeedback')}
        </Link>
      ) : (
        <Link to="/candidate/applications" className={buttonClasses()}>
          {t('interviewRoom.call.viewApplications')}
        </Link>
      )}
    </RoomMessage>
  );
}
