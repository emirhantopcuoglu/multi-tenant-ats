import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Notice } from '@/components/ui';
import { CameraPreview } from './CameraPreview';
import type { MediaKind } from './deviceChoice';
import { DeviceErrorNotice } from './DeviceErrorNotice';
import { DevicePickers } from './DevicePickers';
import { canUseMediaDevices } from './mediaErrors';
import { NetworkTest } from './NetworkTest';
import { playTestTone } from './speakerTest';
import type { LocalMedia } from './useLocalMedia';
import { useMicLevel } from './useMicLevel';

const KINDS: MediaKind[] = ['video', 'audio'];

function haveBothFailed({ errors }: LocalMedia): boolean {
  return errors.video !== null && errors.audio !== null;
}

interface LobbyChecksProps {
  media: LocalMedia;
  roomToken: string;
  userName: string;
}

/* The devices are tried only in the browser: no ticket, no server connection, nothing leaves the page.
   The page owns the media, so the call goes on with the devices chosen here. */
export function LobbyChecks({ media, roomToken, userName }: LobbyChecksProps) {
  const { t } = useTranslation();

  return (
    <div className="grid md:grid-cols-2">
      <CheckSection title={t('interviewRoom.lobby.camera')}>
        <CameraPreview track={media.tracks.video} isStarting={media.status === 'starting'} userName={userName} />
        <p className="text-text-muted">{t('interviewRoom.lobby.private')}</p>
        {media.status === 'ready' && !haveBothFailed(media) && (
          <div className="flex flex-wrap gap-2.5">
            <ToggleButton media={media} kind="video" />
            <ToggleButton media={media} kind="audio" />
          </div>
        )}
      </CheckSection>
      <CheckSection title={t('interviewRoom.lobby.devices')}>
        <DeviceChecks media={media} />
        <div className="flex flex-wrap gap-2.5">
          {media.status === 'idle' && canUseMediaDevices() && (
            <Button onClick={() => void media.start()}>{t('interviewRoom.lobby.start')}</Button>
          )}
          {media.status === 'ready' && <ToneButton speakerId={media.speakerId} />}
          <NetworkTest roomToken={roomToken} />
        </div>
      </CheckSection>
    </div>
  );
}

function CheckSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="sheet-padding min-w-0 space-y-4 border-border py-6 not-last:max-md:border-b md:py-7.5 md:not-first:border-l">
      <h2 className="text-xl font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function DeviceChecks({ media }: { media: LocalMedia }) {
  const { t } = useTranslation();
  if (!canUseMediaDevices()) return <Notice tone="danger">{t('interviewRoom.lobby.unsupported')}</Notice>;
  if (media.status !== 'ready') return <p className="text-text-muted">{t('interviewRoom.lobby.intro')}</p>;

  return (
    <>
      {KINDS.map((kind) => {
        const error = media.errors[kind];
        return error !== null && <DeviceErrorNotice key={kind} kind={kind} error={error} />;
      })}
      {haveBothFailed(media) ? (
        <Button variant="secondary" onClick={() => void media.start()}>
          {t('common.retry')}
        </Button>
      ) : (
        <>
          <DevicePickers media={media} />
          <MicLevel track={media.tracks.audio} />
        </>
      )}
    </>
  );
}

function ToggleButton({ media, kind }: { media: LocalMedia; kind: MediaKind }) {
  const { t } = useTranslation();
  const isOn = media.tracks[kind] !== null;
  const label =
    kind === 'video'
      ? t(isOn ? 'interviewRoom.lobby.cameraTurnOff' : 'interviewRoom.lobby.cameraTurnOn')
      : t(isOn ? 'interviewRoom.lobby.micTurnOff' : 'interviewRoom.lobby.micTurnOn');
  return (
    <Button variant="secondary" onClick={() => void media.setEnabled(kind, !isOn)}>
      {label}
    </Button>
  );
}

function MicLevel({ track }: { track: MediaStreamTrack | null }) {
  const { t } = useTranslation();
  const level = useMicLevel(track);

  return (
    <div className="space-y-1.5">
      <p aria-hidden="true" className="font-bold">
        {t('interviewRoom.lobby.micLevel')}
      </p>
      <div
        role="meter"
        aria-label={t('interviewRoom.lobby.micLevel')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(level * 100)}
        className="h-2.5 overflow-hidden rounded-xs bg-divider"
      >
        <div className="h-full bg-success transition-[width] duration-75" style={{ width: `${level * 100}%` }} />
      </div>
      <p className="text-text-muted">{t('interviewRoom.lobby.micHint')}</p>
    </div>
  );
}

/* Also without a choice of speaker: it still checks that the default one works. */
function ToneButton({ speakerId }: { speakerId: string | null }) {
  const { t } = useTranslation();
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  const play = async () => {
    setIsPlaying(true);
    setHasFailed(false);
    try {
      await playTestTone(speakerId);
    } catch {
      setHasFailed(true);
    } finally {
      setIsPlaying(false);
    }
  };

  return (
    <>
      <Button variant="secondary" disabled={isPlaying} onClick={() => void play()}>
        {t('interviewRoom.lobby.playTone')}
      </Button>
      {/* Below the row of buttons it is in. */}
      {hasFailed && (
        <p role="alert" className="order-last basis-full font-bold text-danger">
          {t('interviewRoom.lobby.toneFailed')}
        </p>
      )}
    </>
  );
}
