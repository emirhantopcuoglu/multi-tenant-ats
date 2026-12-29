import { useTranslation } from 'react-i18next';
import { SignalHigh } from 'lucide-react';
import { initialsOf } from '@/components/ui';
import { cn } from '@/lib/cn';
import { InitialsTile } from '../InitialsTile';
import type { CallPeer } from './callSession';
import { StreamVideo } from './StreamVideo';
import { TileNote } from './TileNote';

interface RemoteTileProps {
  peer: CallPeer;
  speakerId: string | null;
  /* The own picture may lie over the bottom right corner. */
  isUnderSelfView: boolean;
  className?: string;
}

export function RemoteTile({ peer, speakerId, isUnderSelfView, className }: RemoteTileProps) {
  const { t } = useTranslation();
  const role = t(`interviewRoom.call.role.${peer.role}`);
  // Dropped is about their connection to the server: their picture may still be coming through.
  const isConnecting = peer.isConnected && peer.connectionState !== 'connected';
  const noPictureNote =
    !peer.isCameraOn && !peer.isSharingScreen
      ? t('interviewRoom.lobby.cameraOff')
      : peer.isPicturePaused
        ? t('interviewRoom.call.picturePaused')
        : null;

  return (
    <section
      aria-label={peer.name ? `${peer.name} (${role})` : role}
      className={cn('@container-[size] relative min-h-0 overflow-hidden rounded-[10px] bg-accent-subtle', className)}
    >
      {/* Not muted: this element also plays the other person's voice. */}
      <StreamVideo stream={peer.stream} speakerId={speakerId} className="h-full w-full object-contain" />
      {isConnecting ? (
        <div className="absolute inset-0 flex items-center justify-center">
          <TileNote>{t('interviewRoom.call.peerConnecting')}</TileNote>
        </div>
      ) : (
        noPictureNote !== null && <InitialsTile initials={initialsOf(peer.name)}>{noPictureNote}</InitialsTile>
      )}
      <TileNotes peer={peer} />
      <p
        className={cn(
          'absolute bottom-2 left-2 flex items-center gap-x-2 rounded-sm bg-frame px-2.5 py-1 text-sm/5 md:bottom-3 md:left-3',
          isUnderSelfView ? 'max-w-[calc(100%-8.5rem)] lg:max-w-[calc(100%-13rem)]' : 'max-w-[calc(100%-1rem)]',
        )}
      >
        {peer.name && <span className="truncate font-bold">{peer.name}</span>}
        <span className={cn('shrink-0', peer.name && 'text-text-muted @max-[13rem]:sr-only')}>{role}</span>
        {peer.connectionState === 'connected' && peer.quality === 'good' && <GoodConnection />}
      </p>
    </section>
  );
}

function GoodConnection() {
  const { t } = useTranslation();
  const label = t('interviewRoom.call.quality.good');
  return (
    <span role="img" aria-label={label} title={label} className="shrink-0 @max-[13rem]:hidden">
      <SignalHigh size={16} />
    </span>
  );
}

/* What to know about this person's connection and screen, at the top of their tile. */
function TileNotes({ peer }: { peer: CallPeer }) {
  const { t } = useTranslation();
  // Without a link there is nothing to judge, and the tile already says so.
  const quality = peer.connectionState === 'connected' ? peer.quality : null;

  return (
    <div className="absolute inset-x-2 top-2 flex flex-wrap items-start gap-1.5 md:inset-x-3 md:top-3">
      {(quality === 'weak' || quality === 'bad') && (
        <TileNote tone={quality === 'weak' ? 'warning' : 'danger'}>{t(`interviewRoom.call.quality.${quality}`)}</TileNote>
      )}
      {peer.isSharingScreen && <TileNote>{t('interviewRoom.call.peerSharing')}</TileNote>}
      {!peer.isConnected && <TileNote tone="warning">{t('interviewRoom.call.peerDropped')}</TileNote>}
    </div>
  );
}
