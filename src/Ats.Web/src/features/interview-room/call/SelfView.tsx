import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

interface SelfViewProps {
  track: MediaStreamTrack | null;
  isSharingScreen: boolean;
  /* Nobody gets the picture right now. */
  isPaused: boolean;
}

export function SelfView({ track, isSharingScreen, isPaused }: SelfViewProps) {
  const { t } = useTranslation();
  return (
    <div className="absolute bottom-2 right-2 aspect-video w-28 overflow-hidden rounded-md border border-frame bg-divider lg:w-44">
      {track && !isSharingScreen ? (
        <TrackVideo track={track} />
      ) : (
        <p className="flex h-full items-center justify-center px-1.5 pb-3 text-center text-xs">
          {t(isSharingScreen ? 'interviewRoom.call.ownSharing' : 'interviewRoom.lobby.cameraOff')}
        </p>
      )}
      {(track || isSharingScreen) && isPaused ? (
        <p
          role="status"
          className="absolute inset-0 flex items-center justify-center bg-warning-bg px-1.5 text-center text-xs/tight text-warning"
        >
          {t('interviewRoom.call.ownPicturePaused')}
        </p>
      ) : (
        <span className="absolute bottom-1 left-1 rounded-xs bg-frame px-1.5 text-xs/5 font-bold">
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
