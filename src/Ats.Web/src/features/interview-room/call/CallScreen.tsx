import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Mic, MicOff, MonitorUp, MonitorX, PhoneOff, Power, SignalHigh, Video, VideoOff } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { cn, focusRing } from '@/lib/cn';
import type { MediaKind } from '../lobby/deviceChoice';
import { playThrough } from '../lobby/speakerTest';
import type { LocalMedia } from '../lobby/useLocalMedia';
import { canRejoin, type CallEnd } from './callEnd';
import type { CallPeer } from './callSession';
import { CallNote } from './CallNote';
import { ChatPanel } from './ChatPanel';
import { DeviceNotes } from './DeviceNotes';
import { EndForEveryoneDialog } from './EndForEveryoneDialog';
import { keepPlaying } from './keepPlaying';
import { watchPlayer } from './stuckPlayer';
import { useCall } from './useCall';
import { useChatPanel, type ChatPanelState } from './useChatPanel';
import { useScreenShare, type ScreenShare } from './useScreenShare';
import { useScreenWakeLock } from './useScreenWakeLock';

// A shared screen is shown large, with up to two others below it or, on a wide screen, beside it. The third
// place there stays empty for the own picture.
const GRID_AROUND_SCREEN = cn(
  'portrait:grid-cols-[repeat(2,minmax(0,1fr))_8rem] portrait:grid-rows-[minmax(0,1fr)_5rem]',
  'portrait:lg:grid-cols-[repeat(2,minmax(0,1fr))_12rem] portrait:lg:grid-rows-[minmax(0,1fr)_7.5rem]',
  'landscape:grid-cols-[minmax(0,1fr)_8rem] landscape:grid-rows-3 landscape:lg:grid-cols-[minmax(0,1fr)_12rem]',
);
const SHARED_SCREEN = 'order-first portrait:col-span-3 landscape:row-span-3';

const MOST_UNREAD_SHOWN = 9;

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
  const screenShare = useScreenShare();
  const call = useCall(roomToken, media.tracks, screenShare.track, isMovingHere);
  const messages = call.state.status === 'joined' ? call.state.messages : [];
  const chat = useChatPanel(messages);
  const hasEnded = call.state.status === 'ended';
  useScreenWakeLock(!hasEnded);
  const { stop: stopMedia } = media;
  const { stop: stopSharing } = screenShare;
  // Whatever ended the call, nobody is watching any more.
  useEffect(() => {
    if (!hasEnded) return;
    stopMedia();
    stopSharing();
  }, [hasEnded, stopMedia, stopSharing]);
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
  const sharingPeer = peers.find((peer) => peer.isSharingScreen);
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
      <div className="relative flex min-h-0 flex-1">
        <main className="relative flex min-w-0 flex-1 p-3">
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
            <div
              className={cn(
                'grid min-h-0 flex-1 gap-3',
                sharingPeer ? GRID_AROUND_SCREEN : peers.length > 1 && 'landscape:grid-cols-2',
              )}
            >
              {peers.map((peer) => (
                // Moved with CSS alone: a tile that is made anew would cut the person's voice.
                <RemoteTile
                  key={peer.sessionId}
                  peer={peer}
                  speakerId={media.speakerId}
                  className={peer === sharingPeer ? SHARED_SCREEN : undefined}
                />
              ))}
            </div>
          )}
          <SelfView track={media.tracks.video} isSharingScreen={screenShare.track !== null} isPaused={isSeenByNobody} />
        </main>
        {chat.isOpen && (
          <ChatPanel
            messages={messages}
            draft={chat.draft}
            isAlone={peers.length === 0}
            onDraftChange={chat.setDraft}
            onSend={call.sendChat}
          />
        )}
      </div>
      <CallControls
        media={media}
        screenShare={screenShare}
        chat={chat}
        isOtherSharing={sharingPeer !== undefined}
        roomToken={canEndForEveryone ? roomToken : null}
        onLeave={leave}
      />
    </div>
  );
}

interface RemoteTileProps {
  peer: CallPeer;
  speakerId: string | null;
  className?: string;
}

function RemoteTile({ peer, speakerId, className }: RemoteTileProps) {
  const { t } = useTranslation();
  const role = t(`interviewRoom.call.role.${peer.role}`);
  // Dropped is about their connection to the server: their picture may still be coming through.
  const isConnecting = peer.isConnected && peer.connectionState !== 'connected';
  // Without a link there is nothing to judge, and the tile already says so.
  const quality = peer.connectionState === 'connected' ? peer.quality : null;
  const noPictureNote = !peer.isCameraOn && !peer.isSharingScreen
    ? t('interviewRoom.lobby.cameraOff')
    : peer.isPicturePaused
      ? t('interviewRoom.call.picturePaused')
      : null;
  return (
    <section
      aria-label={peer.name ? `${peer.name} (${role})` : role}
      className={cn('relative min-h-0 overflow-hidden rounded-xl bg-neutral-900', className)}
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
      <div className="absolute inset-x-2 top-2 flex flex-wrap items-start gap-1 text-xs">
        <p className="flex max-w-full flex-wrap gap-x-1.5 rounded-md bg-black/60 px-2 py-0.5">
          {peer.name && <span className="max-w-full truncate font-medium">{peer.name}</span>}
          <span className={cn('shrink-0', peer.name && 'text-white/70')}>{role}</span>
          {quality === 'good' && (
            <span role="img" aria-label={t('interviewRoom.call.quality.good')} title={t('interviewRoom.call.quality.good')}>
              <SignalHigh size={14} />
            </span>
          )}
        </p>
        {(quality === 'weak' || quality === 'bad') && (
          <p
            className={cn(
              'rounded-md px-2 py-0.5 leading-tight',
              quality === 'weak' ? 'bg-warning-bg text-warning' : 'bg-danger text-status-fg',
            )}
          >
            {t(`interviewRoom.call.quality.${quality}`)}
          </p>
        )}
        {peer.isSharingScreen && (
          <p className="rounded-md bg-black/60 px-2 py-0.5">{t('interviewRoom.call.peerSharing')}</p>
        )}
        {!peer.isConnected && (
          <p className="rounded-md bg-black/70 px-2 py-1">{t('interviewRoom.call.peerDropped')}</p>
        )}
      </div>
    </section>
  );
}

interface SelfViewProps {
  track: MediaStreamTrack | null;
  isSharingScreen: boolean;
  isPaused: boolean;
}

function SelfView({ track, isSharingScreen, isPaused }: SelfViewProps) {
  const { t } = useTranslation();
  return (
    <div className="absolute right-5 bottom-5 aspect-video w-28 overflow-hidden rounded-lg border border-white/20 bg-neutral-800 lg:w-48">
      {track && !isSharingScreen ? (
        <TrackVideo track={track} />
      ) : (
        <p className="flex h-full items-center justify-center px-1.5 text-center text-xs text-white/70">
          {t(isSharingScreen ? 'interviewRoom.call.ownSharing' : 'interviewRoom.lobby.cameraOff')}
        </p>
      )}
      {(track || isSharingScreen) && isPaused ? (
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

function StreamVideo(props: StreamVideoProps) {
  const [rebuilds, setRebuilds] = useState(0);
  const rebuild = useCallback(() => {
    console.warn('Interview room: a player got stuck and is built anew');
    setRebuilds((count) => count + 1);
  }, []);
  return <StreamPlayer key={rebuilds} {...props} onStuck={rebuild} />;
}

function StreamPlayer({ stream, speakerId, className, onStuck }: StreamVideoProps & { onStuck(): void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);
  useEffect(() => keepPlaying(videoRef.current!), []);
  useEffect(() => watchPlayer(videoRef.current!, onStuck), [onStuck]);
  useEffect(() => {
    playThrough(videoRef.current!, speakerId).catch((error) =>
      console.warn('Interview room: the chosen speaker could not be used', error),
    );
  }, [speakerId]);
  return <video ref={videoRef} autoPlay playsInline className={className} />;
}

interface CallControlsProps {
  media: LocalMedia;
  screenShare: ScreenShare;
  chat: ChatPanelState;
  isOtherSharing: boolean;
  // Set only for someone allowed to end the call for everyone.
  roomToken: string | null;
  onLeave(): void;
}

function CallControls({ media, screenShare, chat, isOtherSharing, roomToken, onLeave }: CallControlsProps) {
  const { t } = useTranslation();
  const [isConfirmingEnd, setIsConfirmingEnd] = useState(false);
  const toggle = (kind: MediaKind) => void media.setEnabled(kind, media.tracks[kind] === null);
  const isMicOn = media.tracks.audio !== null;
  const isCameraOn = media.tracks.video !== null;

  return (
    <footer className="space-y-3 p-4">
      <DeviceNotes media={media} />
      {screenShare.hasFailed && (
        <CallNote onClose={screenShare.dismissError}>{t('interviewRoom.call.shareFailed')}</CallNote>
      )}
      <div className="flex justify-center gap-3">
        <ControlButton
          label={t(isMicOn ? 'interviewRoom.lobby.micTurnOff' : 'interviewRoom.lobby.micTurnOn')}
          isMarked={!isMicOn}
          onClick={() => toggle('audio')}
        >
          {isMicOn ? <Mic size={20} /> : <MicOff size={20} />}
        </ControlButton>
        <ControlButton
          label={t(isCameraOn ? 'interviewRoom.lobby.cameraTurnOff' : 'interviewRoom.lobby.cameraTurnOn')}
          isMarked={!isCameraOn}
          onClick={() => toggle('video')}
        >
          {isCameraOn ? <Video size={20} /> : <VideoOff size={20} />}
        </ControlButton>
        {screenShare.isSupported && <ShareButton screenShare={screenShare} isOtherSharing={isOtherSharing} />}
        <ChatButton chat={chat} />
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

/* One screen at a time: only one of them can be shown large. */
function ShareButton({ screenShare, isOtherSharing }: { screenShare: ScreenShare; isOtherSharing: boolean }) {
  const { t } = useTranslation();
  if (screenShare.track !== null) {
    return (
      <ControlButton label={t('interviewRoom.call.stopSharing')} isMarked onClick={screenShare.stop}>
        <MonitorX size={20} />
      </ControlButton>
    );
  }
  return (
    <ControlButton
      label={t(isOtherSharing ? 'interviewRoom.call.otherSharing' : 'interviewRoom.call.share')}
      isDisabled={isOtherSharing}
      onClick={() => void screenShare.start()}
    >
      <MonitorUp size={20} />
    </ControlButton>
  );
}

function ChatButton({ chat }: { chat: ChatPanelState }) {
  const { t } = useTranslation();
  const label = chat.isOpen
    ? t('interviewRoom.call.chat.close')
    : chat.unread > 0
      ? t('interviewRoom.call.chat.openUnread', { count: chat.unread })
      : t('interviewRoom.call.chat.open');
  return (
    <ControlButton label={label} isMarked={chat.isOpen} onClick={chat.toggle}>
      <span className="relative">
        <MessageSquare size={20} />
        {chat.unread > 0 && (
          <span className="absolute -top-3 -right-3.5 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-medium text-status-fg">
            {chat.unread > MOST_UNREAD_SHOWN ? `${MOST_UNREAD_SHOWN}+` : chat.unread}
          </span>
        )}
      </span>
    </ControlButton>
  );
}

interface ControlButtonProps {
  label: string;
  // White, to stand out from the rest.
  isMarked?: boolean;
  isDanger?: boolean;
  isDisabled?: boolean;
  onClick(): void;
  children: ReactNode;
}

function ControlButton({
  label,
  isMarked = false,
  isDanger = false,
  isDisabled = false,
  onClick,
  children,
}: ControlButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={isDisabled}
      onClick={onClick}
      className={cn(
        'inline-flex h-12 w-12 items-center justify-center rounded-full transition-colors disabled:opacity-40',
        isDanger ? 'bg-danger text-status-fg hover:opacity-90' : isMarked ? 'bg-white text-black' : 'bg-white/15 enabled:hover:bg-white/25',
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
