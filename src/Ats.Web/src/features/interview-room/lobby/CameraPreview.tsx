import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { initialsOf } from '@/components/ui';
import { InitialsTile } from '../InitialsTile';

interface CameraPreviewProps {
  track: MediaStreamTrack | null;
  isStarting: boolean;
  userName: string;
}

export function CameraPreview({ track, isStarting, userName }: CameraPreviewProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = track ? new MediaStream([track]) : null;
  }, [track]);

  return (
    <div className="dark @container-[size] relative aspect-[8/5] overflow-hidden rounded-md bg-accent-subtle text-text">
      {track ? (
        // Mirrored, as people expect to see themselves; the others will see it the right way round.
        <video ref={videoRef} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
      ) : (
        <InitialsTile initials={initialsOf(userName)}>
          {isStarting ? t('interviewRoom.lobby.starting') : t('interviewRoom.lobby.cameraOff')}
        </InitialsTile>
      )}
    </div>
  );
}
