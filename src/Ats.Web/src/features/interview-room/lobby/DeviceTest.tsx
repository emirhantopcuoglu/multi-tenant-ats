import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, Field, Select } from '@/components/ui';
import { devicesOfKind, pickDeviceId, type MediaKind } from './deviceChoice';
import { canUseMediaDevices, type MediaErrorKind } from './mediaErrors';
import { canChooseSpeaker, playTestTone } from './speakerTest';
import type { LocalMedia } from './useLocalMedia';
import { useMicLevel } from './useMicLevel';

/* Runs only in the browser: no ticket, no server connection, nothing leaves the page. The page owns
   the media, so the call goes on with the devices chosen here. */
export function DeviceTest({ media }: { media: LocalMedia }) {
  const { t } = useTranslation();

  return (
    <Card className="w-full space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">{t('interviewRoom.lobby.title')}</h2>
        <p className="text-sm text-text-muted">{t('interviewRoom.lobby.intro')}</p>
      </div>
      {!canUseMediaDevices() ? (
        <p className="text-sm text-danger">{t('interviewRoom.lobby.unsupported')}</p>
      ) : media.status === 'idle' ? (
        <Button onClick={() => void media.start()}>{t('interviewRoom.lobby.start')}</Button>
      ) : (
        <DeviceControls media={media} />
      )}
    </Card>
  );
}

function DeviceControls({ media }: { media: LocalMedia }) {
  const { t } = useTranslation();
  const bothFailed = media.errors.video !== null && media.errors.audio !== null;

  return (
    <div className="space-y-4">
      <CameraPreview track={media.tracks.video} isStarting={media.status === 'starting'} />
      <MicLevel track={media.tracks.audio} />
      <DeviceError kind="video" error={media.errors.video} />
      <DeviceError kind="audio" error={media.errors.audio} />
      {media.status === 'ready' && bothFailed ? (
        <Button variant="secondary" onClick={() => void media.start()}>
          {t('interviewRoom.lobby.retry')}
        </Button>
      ) : (
        media.status === 'ready' && <DevicePickers media={media} />
      )}
    </div>
  );
}

function CameraPreview({ track, isStarting }: { track: MediaStreamTrack | null; isStarting: boolean }) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = track ? new MediaStream([track]) : null;
  }, [track]);

  return (
    <div className="relative aspect-video overflow-hidden rounded-xl bg-black">
      {track ? (
        // Mirrored, as people expect to see themselves; the others will see it the right way round.
        <video ref={videoRef} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
      ) : (
        <p className="flex h-full items-center justify-center text-sm text-white/70">
          {isStarting ? t('interviewRoom.lobby.starting') : t('interviewRoom.lobby.cameraOff')}
        </p>
      )}
    </div>
  );
}

function MicLevel({ track }: { track: MediaStreamTrack | null }) {
  const { t } = useTranslation();
  const level = useMicLevel(track);

  return (
    <div className="space-y-1.5">
      <div
        role="meter"
        aria-label={t('interviewRoom.lobby.micLevel')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(level * 100)}
        className="h-2 overflow-hidden rounded-full bg-divider"
      >
        <div className="h-full rounded-full bg-success transition-[width] duration-75" style={{ width: `${level * 100}%` }} />
      </div>
      <p className="text-xs text-text-muted">{t('interviewRoom.lobby.micHint')}</p>
    </div>
  );
}

function DeviceError({ kind, error }: { kind: MediaKind; error: MediaErrorKind | null }) {
  const { t } = useTranslation();
  if (error === null) return null;
  const device = kind === 'video' ? t('interviewRoom.lobby.camera') : t('interviewRoom.lobby.microphone');
  return <p className="text-sm text-danger">{t(`interviewRoom.lobby.error.${error}`, { device })}</p>;
}

function DevicePickers({ media }: { media: LocalMedia }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <KindPicker media={media} kind="video" />
      <KindPicker media={media} kind="audio" />
      {/* Without output choice the tone still checks that the default speaker works. */}
      {canChooseSpeaker() ? <SpeakerPicker devices={media.devices} /> : <ToneButton speakerId={null} />}
    </div>
  );
}

function KindPicker({ media, kind }: { media: LocalMedia; kind: MediaKind }) {
  const { t } = useTranslation();
  const isOn = media.tracks[kind] !== null;
  const options = devicesOfKind(media.devices, kind);
  const label = kind === 'video' ? t('interviewRoom.lobby.camera') : t('interviewRoom.lobby.microphone');
  const toggleLabel =
    kind === 'video'
      ? t(isOn ? 'interviewRoom.lobby.cameraTurnOff' : 'interviewRoom.lobby.cameraTurnOn')
      : t(isOn ? 'interviewRoom.lobby.micTurnOff' : 'interviewRoom.lobby.micTurnOn');

  return (
    <div className="space-y-2">
      <Field label={label}>
        {({ id }) => (
          <Select
            id={id}
            value={media.selectedIds[kind] ?? ''}
            disabled={options.length === 0}
            onChange={(event) => void media.selectDevice(kind, event.target.value)}
          >
            {options.map((device, index) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label || t('interviewRoom.lobby.unnamedDevice', { number: index + 1 })}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Button variant="secondary" className="w-full" onClick={() => void media.setEnabled(kind, !isOn)}>
        {toggleLabel}
      </Button>
    </div>
  );
}

function SpeakerPicker({ devices }: { devices: MediaDeviceInfo[] }) {
  const { t } = useTranslation();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const options = devicesOfKind(devices, 'speaker');
  const speakerId = pickDeviceId(devices, 'speaker', chosenId);

  return (
    <div className="space-y-2">
      <Field label={t('interviewRoom.lobby.speaker')}>
        {({ id }) => (
          <Select
            id={id}
            value={speakerId ?? ''}
            disabled={options.length === 0}
            onChange={(event) => setChosenId(event.target.value)}
          >
            {options.map((device, index) => (
              <option key={device.deviceId} value={device.deviceId}>
                {device.label || t('interviewRoom.lobby.unnamedDevice', { number: index + 1 })}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <ToneButton speakerId={speakerId} />
    </div>
  );
}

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
    <div className="w-full space-y-1">
      <Button variant="secondary" className="w-full" disabled={isPlaying} onClick={() => void play()}>
        {t('interviewRoom.lobby.playTone')}
      </Button>
      {hasFailed && <p className="text-xs text-danger">{t('interviewRoom.lobby.toneFailed')}</p>}
    </div>
  );
}
