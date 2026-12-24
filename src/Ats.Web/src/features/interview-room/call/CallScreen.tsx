import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, MicOff, PhoneOff, Power, Video, VideoOff } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';
import type { MediaKind } from '../lobby/deviceChoice';
import { playThrough } from '../lobby/speakerTest';
import type { LocalMedia } from '../lobby/useLocalMedia';
import { canRejoin, type CallEnd } from './callEnd';
import type { CallPeer } from './callSession';
import { DeviceNotes } from './DeviceNotes';
import { EndForEveryoneDialog } from './EndForEveryoneDialog';
import { keepPlaying } from './keepPlaying';
import { useCall } from './useCall';
import { useScreenWakeLock } from './useScreenWakeLock';

interface CallScreenProps {
  roomToken: string;
  media: LocalMedia;
  // The person agreed to close the call in their other tab or device and carry on here.
  isMovingHere: boolean;
  canEndForEveryone: boolean;
  onLeave(): void;
  onRejoin(): void;
  onMoveHere(): void;
}

export function CallScreen({
  roomToken,
  media,
  isMovingHere,
  canEndForEveryone,
  onLeave,
  onRejoin,
  onMoveHere,
}: CallScreenProps) {
  const { t } = useTranslation();
  const call = useCall(roomToken, media.tracks, isMovingHere);
  const hasEnded = call.state.status === 'ended';
  useScreenWakeLock(!hasEnded);
  const { stop: stopMedia } = media;
  // Whatever ended the call, nobody is watching any more.
  useEffect(() => {
    if (hasEnded) stopMedia();
  }, [hasEnded, stopMedia]);
  const leave = () => {
    call.leave();
    onLeave();
  };

  if (call.state.status === 'ended') {
    return (
      <CallEnded
        reason={call.state.reason}
        onRejoin={call.state.reason === 'elsewhere' ? onMoveHere : onRejoin}
        onLeave={onLeave}
      />
    );
  }

  const peers = call.state.status === 'joined' ? call.state.peers : [];
  const isReconnecting = call.state.status === 'joined' && call.state.isReconnecting;
  const isSeenByNobody = peers.length > 0 && peers.every((peer) => peer.isOwnPicturePaused);
  const note =
    call.state.status === 'connecting'
      ? t('interviewRoom.call.connecting')
      : peers.length === 0
        ? t('interviewRoom.call.waiting')
        : null;

  return (
    <div className="flex h-dvh flex-col bg-black text-white">
      <main className="relative flex min-h-0 flex-1 p-3">
        {isReconnecting && (
          <p
            role="status"
            className="absolute inset-x-3 top-3 z-10 rounded-lg bg-warning-bg px-3 py-2 text-center text-sm text-warning"
          >
            {t('interviewRoom.call.reconnecting')}
          </p>
        )}
        {note !== null && <p className="m-auto text-sm text-white/70">{note}</p>}
        {peers.length > 0 && (
          // Side by side only on a wide screen; with three others the own picture takes the free fourth place.
          <div className={cn('grid min-h-0 flex-1 gap-3', peers.length > 1 && 'landscape:grid-cols-2')}>
            {peers.map((peer) => (
              <RemoteTile key={peer.sessionId} peer={peer} speakerId={media.speakerId} />
            ))}
          </div>
        )}
        <SelfView track={media.tracks.video} isPaused={isSeenByNobody} />
      </main>
      <CallControls media={media} roomToken={canEndForEveryone ? roomToken : null} onLeave={leave} />
    </div>
  );
}

function RemoteTile({ peer, speakerId }: { peer: CallPeer; speakerId: string | null }) {
  const { t } = useTranslation();
  const role = t(`interviewRoom.call.role.${peer.role}`);
  // Dropped is about their connection to the server: their picture may still be coming through.
  const isConnecting = peer.isConnected && peer.connectionState !== 'connected';
  const noPictureNote = !peer.isCameraOn
    ? t('interviewRoom.lobby.cameraOff')
    : peer.isPicturePaused
      ? t('interviewRoom.call.picturePaused')
      : null;
  return (
    <section
      aria-label={peer.name ? `${peer.name} (${role})` : role}
      className="relative min-h-0 overflow-hidden rounded-xl bg-neutral-900"
    >
      {/* Not muted: this element also plays the other person's voice. */}
      <StreamVideo stream={peer.stream} speakerId={speakerId} className="h-full w-full object-contain" />
      {isConnecting && (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-white/70">
          {t('interviewRoom.call.peerConnecting')}
        </p>
      )}
      {!isConnecting && noPictureNote !== null && (
        // Opaque: the video below still holds the last picture it got.
        <p className="absolute inset-0 flex items-center justify-center bg-neutral-900 px-4 text-center text-sm text-white/70">
          {noPictureNote}
        </p>
      )}
      {/* At the top, where the own picture never covers it. */}
      <div className="absolute inset-x-2 top-2 flex flex-col items-start gap-1 text-xs">
        <p className="flex max-w-full gap-1.5 rounded-md bg-black/60 px-2 py-0.5">
          {peer.name && <span className="truncate font-medium">{peer.name}</span>}
          <span className={cn('shrink-0', peer.name && 'text-white/70')}>{role}</span>
        </p>
        {!peer.isConnected && (
          <p className="rounded-md bg-black/70 px-2 py-1">{t('interviewRoom.call.peerDropped')}</p>
        )}
      </div>
    </section>
  );
}

function SelfView({ track, isPaused }: { track: MediaStreamTrack | null; isPaused: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="absolute right-5 bottom-5 aspect-video w-28 overflow-hidden rounded-lg border border-white/20 bg-neutral-800 lg:w-48">
      {track ? (
        <TrackVideo track={track} />
      ) : (
        <p className="flex h-full items-center justify-center text-xs text-white/70">
          {t('interviewRoom.lobby.cameraOff')}
        </p>
      )}
      {track && isPaused ? (
        <p
          role="status"
          className="absolute inset-0 flex items-center justify-center bg-black/75 px-1.5 text-center text-[11px] leading-tight lg:text-xs"
        >
          {t('interviewRoom.call.ownPicturePaused')}
        </p>
      ) : (
        <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-[11px]">
          {t('interviewRoom.call.you')}
        </span>
      )}
    </div>
  );
}

function TrackVideo({ track }: { track: MediaStreamTrack }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = new MediaStream([track]);
  }, [track]);
  // Mirrored, as people expect to see themselves; the others see it the right way round.
  return <video ref={videoRef} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />;
}

interface StreamVideoProps {
  stream: MediaStream | null;
  speakerId: string | null;
  className: string;
}

function StreamVideo({ stream, speakerId, className }: StreamVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);
  useEffect(() => keepPlaying(videoRef.current!), []);
  useEffect(() => {
    playThrough(videoRef.current!, speakerId).catch((error) =>
      console.warn('Interview room: the chosen speaker could not be used', error),
    );
  }, [speakerId]);
  return <video ref={videoRef} autoPlay playsInline className={className} />;
}

interface CallControlsProps {
  media: LocalMedia;
  // Set only for someone allowed to end the call for everyone.
  roomToken: string | null;
  onLeave(): void;
}

function CallControls({ media, roomToken, onLeave }: CallControlsProps) {
  const { t } = useTranslation();
  const [isConfirmingEnd, setIsConfirmingEnd] = useState(false);
  const toggle = (kind: MediaKind) => void media.setEnabled(kind, media.tracks[kind] === null);
  const isMicOn = media.tracks.audio !== null;
  const isCameraOn = media.tracks.video !== null;

  return (
    <footer className="space-y-3 p-4">
      <DeviceNotes media={media} />
      <div className="flex justify-center gap-3">
        <ControlButton
          label={t(isMicOn ? 'interviewRoom.lobby.micTurnOff' : 'interviewRoom.lobby.micTurnOn')}
          isOff={!isMicOn}
          onClick={() => toggle('audio')}
        >
          {isMicOn ? <Mic size={20} /> : <MicOff size={20} />}
        </ControlButton>
        <ControlButton
          label={t(isCameraOn ? 'interviewRoom.lobby.cameraTurnOff' : 'interviewRoom.lobby.cameraTurnOn')}
          isOff={!isCameraOn}
          onClick={() => toggle('video')}
        >
          {isCameraOn ? <Video size={20} /> : <VideoOff size={20} />}
        </ControlButton>
        <ControlButton label={t('interviewRoom.call.leave')} isDanger onClick={onLeave}>
          <PhoneOff size={20} />
        </ControlButton>
        {roomToken !== null && (
          <>
            <ControlButton
              label={t('interviewRoom.call.endForEveryone')}
              isDanger
              onClick={() => setIsConfirmingEnd(true)}
            >
              <Power size={20} />
            </ControlButton>
            <EndForEveryoneDialog roomToken={roomToken} open={isConfirmingEnd} onOpenChange={setIsConfirmingEnd} />
          </>
        )}
      </div>
    </footer>
  );
}

interface ControlButtonProps {
  label: string;
  isOff?: boolean;
  isDanger?: boolean;
  onClick(): void;
  children: ReactNode;
}

function ControlButton({ label, isOff = false, isDanger = false, onClick, children }: ControlButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'inline-flex h-12 w-12 items-center justify-center rounded-full transition-colors',
        isDanger ? 'bg-danger text-white hover:opacity-90' : isOff ? 'bg-white text-black' : 'bg-white/15 hover:bg-white/25',
        focusRing,
      )}
    >
      {children}
    </button>
  );
}

function CallEnded({ reason, onRejoin, onLeave }: { reason: CallEnd; onRejoin(): void; onLeave(): void }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-4 text-text">
      <Card className="w-full max-w-md space-y-4 text-center">
        <p className="text-sm">{t(`interviewRoom.call.ended.${reason}`)}</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          {canRejoin(reason) && (
            <Button onClick={onRejoin}>
              {t(reason === 'elsewhere' ? 'interviewRoom.call.moveHere' : 'interviewRoom.call.rejoin')}
            </Button>
          )}
          <Button variant="secondary" onClick={onLeave}>
            {t('interviewRoom.call.backToLobby')}
          </Button>
        </div>
      </Card>
    </div>
  );
}
