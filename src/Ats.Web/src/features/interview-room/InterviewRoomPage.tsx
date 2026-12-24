import { useState, type ReactNode } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AxiosError } from 'axios';
import { Badge, Button, Card, Skeleton } from '@/components/ui';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { useAuth } from '@/app/auth/auth-context';
import { getInterviewRoom, type InterviewRoomState } from './interviewRoomApi';
import { CallScreen } from './call/CallScreen';
import { DeviceTest } from './lobby/DeviceTest';
import { NetworkTest } from './lobby/NetworkTest';
import { canUseMediaDevices } from './lobby/mediaErrors';
import { useLocalMedia } from './lobby/useLocalMedia';

// While the room is still closed, so the join button shows up when it opens.
const TOO_EARLY_REFRESH_MS = 30_000;

const STATE_TONE: Record<InterviewRoomState, 'success' | 'warning' | 'neutral'> = {
  Open: 'success',
  TooEarly: 'warning',
  Ended: 'neutral',
  Unavailable: 'neutral',
};

interface CallAttempt {
  key: number;
  isMovingHere: boolean;
}

function RoomShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <span className="font-semibold">{t('common.appName')}</span>
        <div className="flex items-center gap-3">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-4 px-4 py-10 sm:px-6">
        {children}
      </main>
    </div>
  );
}

/* The room link target and lobby: it resolves the token, says whether the room is open and, unless the
   interview is over, offers a device and connection check. Works for a candidate or company session;
   anyone else is asked to sign in and comes back here. */
export function InterviewRoomPage() {
  const { t, i18n } = useTranslation();
  const { roomToken } = useParams<{ roomToken: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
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

  const dateFormatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long', timeStyle: 'short' });

  if (authLoading) {
    return (
      <RoomShell>
        <Skeleton className="h-40 w-full" />
      </RoomShell>
    );
  }

  if (!isAuthenticated) {
    return (
      <RoomShell>
        <Card className="w-full space-y-4 text-center">
          <h1 className="text-lg font-semibold">{t('interviewRoom.signInTitle')}</h1>
          <p className="text-sm text-text-muted">{t('interviewRoom.signInBody')}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => navigate('/candidate/login', { state: { from: location } })}
            >
              {t('candidateAuth.publicSignIn')}
            </Button>
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => navigate('/login', { state: { from: location } })}
            >
              {t('public.forCompanies')}
            </Button>
          </div>
        </Card>
      </RoomShell>
    );
  }

  // Not isLoading: with no network the request waits, and there is nothing to show yet.
  if (query.isPending) {
    return (
      <RoomShell>
        <Skeleton className="h-40 w-full" />
      </RoomShell>
    );
  }

  // Only when there was never an answer. The room is read again when a phone changes networks, and a failure
  // then must not take the place of a running call.
  if (query.isLoadingError) {
    const notFound = query.error instanceof AxiosError && query.error.response?.status === 404;
    return (
      <RoomShell>
        <Card className="w-full space-y-2 text-center">
          <h1 className="text-lg font-semibold">
            {notFound ? t('interviewRoom.notFoundTitle') : t('interviewRoom.errorTitle')}
          </h1>
          <p className="text-sm text-text-muted">
            {notFound ? t('interviewRoom.notFoundBody') : t('interviewRoom.errorBody')}
          </p>
        </Card>
      </RoomShell>
    );
  }

  const room = query.data!;

  if (callAttempt !== null) {
    return (
      <CallScreen
        key={callAttempt.key}
        roomToken={roomToken!}
        media={media}
        isMovingHere={callAttempt.isMovingHere}
        canEndForEveryone={room.canEndForEveryone}
        onLeave={backToLobby}
        onRejoin={() => void startCall({ key: callAttempt.key + 1, isMovingHere: false })}
        onMoveHere={() => void startCall({ key: callAttempt.key + 1, isMovingHere: true })}
      />
    );
  }

  return (
    <RoomShell>
      <Card className="w-full space-y-4 text-center">
        <Badge tone={STATE_TONE[room.state]} dot>
          {t(`interviewRoom.state.${room.state}`)}
        </Badge>
        <div className="space-y-1">
          <h1 className="text-lg font-semibold">{room.jobTitle}</h1>
          <p className="text-sm text-text-muted">{t(`interviewType.${room.type}`)}</p>
          <p className="text-sm text-text-muted">{dateFormatter.format(new Date(room.scheduledAtUtc))}</p>
        </div>

        {room.state === 'Open' ? (
          <>
            <p className="text-sm text-text-muted">{t('interviewRoom.openBody')}</p>
            <Button className="w-full sm:w-auto" onClick={() => void startCall({ key: 0, isMovingHere: false })}>
              {t('interviewRoom.join')}
            </Button>
          </>
        ) : room.state === 'TooEarly' ? (
          <p className="text-sm text-text-muted">
            {t('interviewRoom.tooEarlyBody', { time: dateFormatter.format(new Date(room.opensAtUtc)) })}
          </p>
        ) : room.state === 'Ended' ? (
          <p className="text-sm text-text-muted">{t('interviewRoom.endedBody')}</p>
        ) : (
          <p className="text-sm text-text-muted">{t('interviewRoom.unavailableBody')}</p>
        )}
      </Card>
      {(room.state === 'TooEarly' || room.state === 'Open') && (
        <>
          <DeviceTest media={media} />
          <NetworkTest roomToken={roomToken!} />
        </>
      )}
    </RoomShell>
  );
}
