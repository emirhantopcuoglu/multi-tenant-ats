import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import type { InterviewRoomInfo } from '../interviewRoomApi';
import type { LocalMedia } from '../lobby/useLocalMedia';
import { CallControls } from './CallControls';
import { CallEnded } from './CallEnded';
import { CallHeader } from './CallHeader';
import { ChatPanel } from './ChatPanel';
import { RemoteTile } from './RemoteTile';
import { SelfView } from './SelfView';
import { useCall } from './useCall';
import { useChatPanel } from './useChatPanel';
import { useScreenShare } from './useScreenShare';
import { useScreenWakeLock } from './useScreenWakeLock';
import { WaitingNote } from './WaitingNote';

// A shared screen is shown large, with up to two others below it or, on a wide screen, beside it. The third
// place there stays empty for the own picture.
const GRID_AROUND_SCREEN = cn(
  'portrait:grid-cols-[repeat(2,minmax(0,1fr))_8rem] portrait:grid-rows-[minmax(0,1fr)_5rem]',
  'portrait:lg:grid-cols-[repeat(2,minmax(0,1fr))_12rem] portrait:lg:grid-rows-[minmax(0,1fr)_7.5rem]',
  'landscape:grid-cols-[minmax(0,1fr)_8rem] landscape:grid-rows-3 landscape:lg:grid-cols-[minmax(0,1fr)_12rem]',
);
const SHARED_SCREEN = 'order-first portrait:col-span-3 landscape:row-span-3';

interface CallScreenProps {
  roomToken: string;
  room: InterviewRoomInfo;
  media: LocalMedia;
  // The person agreed to close the call in their other tab or device and carry on here.
  isMovingHere: boolean;
  onLeave(): void;
  onRejoin(): void;
  onMoveHere(): void;
}

export function CallScreen({ roomToken, room, media, isMovingHere, onLeave, onRejoin, onMoveHere }: CallScreenProps) {
  const { t } = useTranslation();
  const screenShare = useScreenShare();
  const { state, leave, sendChat } = useCall(roomToken, media.tracks, screenShare.track, isMovingHere);
  const messages = state.status === 'joined' ? state.messages : [];
  const chat = useChatPanel(messages);
  const [hasMetSomeone, setHasMetSomeone] = useState(false);
  const hasEnded = state.status === 'ended';
  useScreenWakeLock(!hasEnded);
  const { stop: stopMedia } = media;
  const { stop: stopSharing } = screenShare;
  // Whatever ended the call, nobody is watching any more.
  useEffect(() => {
    if (!hasEnded) return;
    stopMedia();
    stopSharing();
  }, [hasEnded, stopMedia, stopSharing]);

  if (state.status === 'ended') {
    const { reason } = state;
    return (
      <CallEnded
        room={room}
        reason={reason}
        onRejoin={reason === 'elsewhere' ? onMoveHere : onRejoin}
        onLeave={onLeave}
      />
    );
  }

  const peers = state.status === 'joined' ? state.peers : [];
  if (peers.length > 0 && !hasMetSomeone) setHasMetSomeone(true);
  const sharingPeer = peers.find((peer) => peer.isSharingScreen);
  const isReconnecting = state.status === 'joined' && state.isReconnecting;
  const isSeenByNobody = peers.length > 0 && peers.every((peer) => peer.isOwnPicturePaused);

  return (
    <div className="flex h-dvh flex-col bg-frame">
      <div className="dark text-text">
        <CallHeader room={room} />
      </div>
      <div className="relative flex min-h-0 flex-1 gap-2.5 px-1.5 max-md:mt-1.5 md:px-4 md:mt-2.5 tall:mt-0!">
        <main className="dark relative flex min-w-0 flex-1 text-text">
          {isReconnecting && (
            <p
              role="status"
              className="absolute inset-x-2 top-2 z-10 rounded-sm bg-warning-bg px-3 py-2 text-center font-semibold text-warning"
            >
              {t('interviewRoom.call.reconnecting')}
            </p>
          )}
          {peers.length === 0 && (
            <WaitingNote room={room} isConnecting={state.status === 'connecting'} hasMetSomeone={hasMetSomeone} />
          )}
          {peers.length > 0 && (
            // Side by side only on a wide screen; with three others the own picture takes the free fourth place.
            <div
              className={cn(
                'grid min-h-0 flex-1 auto-rows-fr gap-1.5 md:gap-2.5',
                sharingPeer ? GRID_AROUND_SCREEN : peers.length > 1 && 'landscape:grid-cols-2',
              )}
            >
              {peers.map((peer) => (
                // Moved with CSS alone: a tile that is made anew would cut the person's voice.
                <RemoteTile
                  key={peer.sessionId}
                  peer={peer}
                  speakerId={media.speakerId}
                  isUnderSelfView={sharingPeer === undefined}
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
            onSend={sendChat}
            onClose={chat.toggle}
          />
        )}
      </div>
      <div className="dark text-text">
        <CallControls
          media={media}
          screenShare={screenShare}
          chat={chat}
          isOtherSharing={sharingPeer !== undefined}
          roomToken={room.canEndForEveryone ? roomToken : null}
          onLeave={() => {
            leave();
            onLeave();
          }}
        />
      </div>
    </div>
  );
}
