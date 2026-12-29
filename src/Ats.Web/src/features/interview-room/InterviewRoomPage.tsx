import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import { Button, buttonClasses, Skeleton } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { CallScreen } from './call/CallScreen';
import { getInterviewRoom } from './interviewRoomApi';
import { Lobby } from './lobby/Lobby';
import { canUseMediaDevices } from './lobby/mediaErrors';
import { useLocalMedia } from './lobby/useLocalMedia';
import { RoomMessage } from './RoomMessage';
import { RoomShell } from './RoomShell';

// While the room is still closed, so the join button shows up when it opens.
const TOO_EARLY_REFRESH_MS = 30_000;

interface CallAttempt {
  key: number;
  isMovingHere: boolean;
}

/* The room link target and lobby: it resolves the token, says whether the room is open and, unless the
   interview is over, offers a device and connection check. Works for a candidate or company session;
   anyone else is asked to sign in and comes back here. */
export function InterviewRoomPage() {
  const { t } = useTranslation();
  const { roomToken } = useParams<{ roomToken: string }>();
  const location = useLocation();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const roomQueryKey = ['interview-room', roomToken];
  const query = useQuery({
    queryKey: roomQueryKey,
    queryFn: () => getInterviewRoom(roomToken!),
    enabled: Boolean(roomToken) && isAuthenticated,
    retry: false,
    refetchInterval: (current) => (current.state.data?.state === 'TooEarly' ? TOO_EARLY_REFRESH_MS : false),
  });
  const media = useLocalMedia();
  // Each join attempt is a new call; the key makes a rejoin start from scratch.
  const [callAttempt, setCallAttempt] = useState<CallAttempt | null>(null);
  // Devices first, so the call starts with them. Without camera access it still works for listening and watching.
  const startCall = async (attempt: CallAttempt) => {
    // Not resumed means the person went back to the lobby before the devices had opened.
    if (media.status === 'idle' && canUseMediaDevices() && !(await media.resume())) return;
    setCallAttempt(attempt);
  };
  // The interview may have changed during the call, so the lobby must not show what it knew before.
  const backToLobby = () => {
    media.stop();
    setCallAttempt(null);
    void queryClient.resetQueries({ queryKey: roomQueryKey });
  };

  // Not isLoading: with no network the request waits, and there is nothing to show yet.
  if (authLoading || (isAuthenticated && query.isPending)) {
    return (
      <RoomShell>
        <div className="sheet-padding py-6 md:py-8">
          <Skeleton className="h-40 w-full" />
        </div>
      </RoomShell>
    );
  }

  if (!isAuthenticated) {
    return (
      <RoomMessage title={t('interviewRoom.signInTitle')} description={t('interviewRoom.membersOnly')}>
        <Link to="/candidate/login" state={{ from: location }} className={buttonClasses()}>
          {t('interviewRoom.candidateSignIn')}
        </Link>
        <Link to="/login" state={{ from: location }} className={buttonClasses('secondary')}>
          {t('interviewRoom.companySignIn')}
        </Link>
      </RoomMessage>
    );
  }

  // Only when there was never an answer. The room is read again when a phone changes networks, and a failure
  // then must not take the place of a running call.
  if (query.isLoadingError) {
    const isNotFound = query.error instanceof AxiosError && query.error.response?.status === 404;
    return isNotFound ? (
      <RoomMessage title={t('interviewRoom.notFoundTitle')} description={t('interviewRoom.notFoundBody')} />
    ) : (
      <RoomMessage title={t('interviewRoom.loadError')}>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          {t('common.retry')}
        </Button>
      </RoomMessage>
    );
  }

  const room = query.data!;

  if (callAttempt !== null) {
    return (
      <CallScreen
        key={callAttempt.key}
        roomToken={roomToken!}
        room={room}
        media={media}
        isMovingHere={callAttempt.isMovingHere}
        onLeave={backToLobby}
        onRejoin={() => void startCall({ key: callAttempt.key + 1, isMovingHere: false })}
        onMoveHere={() => void startCall({ key: callAttempt.key + 1, isMovingHere: true })}
      />
    );
  }

  return (
    <Lobby
      room={room}
      roomToken={roomToken!}
      media={media}
      userName={user ? `${user.firstName} ${user.lastName}` : ''}
      onJoin={() => void startCall({ key: 0, isMovingHere: false })}
    />
  );
}
