import { useCallback, useEffect, useRef, useState } from 'react';
import { devicesOfKind, type MediaKind } from './deviceChoice';
import { mediaErrorKind, type MediaErrorKind } from './mediaErrors';

type PerKind<T> = Record<MediaKind, T>;
const KINDS: MediaKind[] = ['video', 'audio'];

export interface LocalMedia {
  status: 'idle' | 'starting' | 'ready';
  tracks: PerKind<MediaStreamTrack | null>;
  errors: PerKind<MediaErrorKind | null>;
  selectedIds: PerKind<string | null>;
  // Null is the system's default output.
  speakerId: string | null;
  devices: MediaDeviceInfo[];
  // Opens both, to test them.
  start: () => Promise<void>;
  // Opens what the person had not turned off, on the devices they chose. False if it was stopped meanwhile.
  resume: () => Promise<boolean>;
  stop: () => void;
  setEnabled: (kind: MediaKind, enabled: boolean) => Promise<void>;
  selectDevice: (kind: MediaKind, deviceId: string) => Promise<void>;
  selectSpeaker: (deviceId: string) => void;
  dismissError: (kind: MediaKind) => void;
}

// Not `exact`: if that device was unplugged since, another one will do.
function preferring(deviceId: string | null): MediaTrackConstraints | true {
  return deviceId === null ? true : { deviceId: { ideal: deviceId } };
}

async function openTrack(kind: MediaKind, constraint: MediaTrackConstraints | true): Promise<MediaStreamTrack> {
  const stream = await navigator.mediaDevices.getUserMedia({ [kind]: constraint });
  return stream.getTracks()[0];
}

/* One prompt for all of them. If that fails because one device is missing or busy, each is tried alone
   so the other still works. A refusal isn't retried: it would only ask the user again. */
async function openTogether(kinds: MediaKind[], preferredIds: PerKind<string | null>) {
  const opened: Partial<PerKind<MediaStreamTrack | MediaErrorKind>> = {};
  // The browser rejects a request for nothing.
  if (kinds.length === 0) return opened;
  try {
    const constraints = Object.fromEntries(kinds.map((kind) => [kind, preferring(preferredIds[kind])]));
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    for (const track of stream.getTracks()) opened[track.kind as MediaKind] = track;
  } catch (error) {
    const reason = mediaErrorKind(error);
    const isRefused = reason === 'denied' || reason === 'unknown';
    for (const kind of kinds) {
      opened[kind] = isRefused ? reason : await openTrack(kind, preferring(preferredIds[kind])).catch(mediaErrorKind);
    }
  }
  return opened;
}

/* The person's camera and microphone, opened only when asked, and the speaker they chose. Every track
   that is replaced, turned off or left behind on unmount is stopped, so the camera light goes out. */
export function useLocalMedia(): LocalMedia {
  const [status, setStatus] = useState<LocalMedia['status']>('idle');
  const [tracks, setTracks] = useState<PerKind<MediaStreamTrack | null>>({ video: null, audio: null });
  const [errors, setErrors] = useState<PerKind<MediaErrorKind | null>>({ video: null, audio: null });
  const [selectedIds, setSelectedIds] = useState<PerKind<string | null>>({ video: null, audio: null });
  const [chosenSpeakerId, setChosenSpeakerId] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const tracksRef = useRef(tracks);
  // What the person turned off stays off when the devices open again.
  const isWantedRef = useRef<PerKind<boolean>>({ video: true, audio: true });
  // Aborted when everything is turned off, so a device that opens after that is closed again.
  const shutdownRef = useRef(new AbortController());

  const close = useCallback((kind: MediaKind) => {
    tracksRef.current[kind]?.stop();
    tracksRef.current = { ...tracksRef.current, [kind]: null };
    setTracks(tracksRef.current);
  }, []);

  const adopt = useCallback(
    (kind: MediaKind, track: MediaStreamTrack, shutdown: AbortSignal) => {
      if (shutdown.aborted) {
        track.stop();
        return;
      }
      close(kind);
      tracksRef.current = { ...tracksRef.current, [kind]: track };
      setTracks(tracksRef.current);
      setSelectedIds((ids) => ({ ...ids, [kind]: track.getSettings().deviceId ?? ids[kind] }));
      // An unplugged device ends its track; the page then shows it as missing.
      track.addEventListener('ended', () => {
        if (tracksRef.current[kind] !== track) return;
        close(kind);
        setErrors((current) => ({ ...current, [kind]: 'notFound' }));
      });
    },
    [close],
  );

  const refreshDevices = useCallback(async () => {
    setDevices(await navigator.mediaDevices.enumerateDevices());
  }, []);

  const open = useCallback(
    async (kinds: MediaKind[]) => {
      const { signal } = shutdownRef.current;
      setStatus('starting');
      const opened = await openTogether(kinds, selectedIds);
      for (const kind of KINDS) {
        const result = opened[kind];
        if (typeof result === 'object') adopt(kind, result, signal);
        setErrors((current) => ({ ...current, [kind]: typeof result === 'string' ? result : null }));
      }
      await refreshDevices();
      if (!signal.aborted) setStatus('ready');
      return !signal.aborted;
    },
    [adopt, refreshDevices, selectedIds],
  );

  const start = useCallback(async () => {
    isWantedRef.current = { video: true, audio: true };
    await open(KINDS);
  }, [open]);

  const resume = useCallback(() => open(KINDS.filter((kind) => isWantedRef.current[kind])), [open]);

  // Always the same function, so an effect that calls it doesn't run again once the devices reopen.
  const stop = useCallback(() => {
    shutdownRef.current.abort();
    shutdownRef.current = new AbortController();
    for (const kind of KINDS) close(kind);
    setStatus('idle');
  }, [close]);

  const reopen = useCallback(
    async (kind: MediaKind, constraint: MediaTrackConstraints | true) => {
      const { signal } = shutdownRef.current;
      // Stopped first: some phones refuse to open a second camera while one is still running.
      close(kind);
      try {
        adopt(kind, await openTrack(kind, constraint), signal);
        setErrors((current) => ({ ...current, [kind]: null }));
      } catch (error) {
        setErrors((current) => ({ ...current, [kind]: mediaErrorKind(error) }));
      }
    },
    [adopt, close],
  );

  const setEnabled = useCallback(
    async (kind: MediaKind, enabled: boolean) => {
      isWantedRef.current = { ...isWantedRef.current, [kind]: enabled };
      if (enabled) await reopen(kind, preferring(selectedIds[kind]));
      else close(kind);
    },
    [close, reopen, selectedIds],
  );

  const selectDevice = useCallback(
    async (kind: MediaKind, deviceId: string) => {
      setSelectedIds((ids) => ({ ...ids, [kind]: deviceId }));
      if (tracksRef.current[kind] !== null) await reopen(kind, { deviceId: { exact: deviceId } });
    },
    [reopen],
  );

  const dismissError = useCallback((kind: MediaKind) => {
    setErrors((current) => ({ ...current, [kind]: null }));
  }, []);

  // A browser goes silent, rather than back to the default, when the chosen speaker is unplugged.
  const isSpeakerPluggedIn = devicesOfKind(devices, 'speaker').some((device) => device.deviceId === chosenSpeakerId);
  const speakerId = isSpeakerPluggedIn ? chosenSpeakerId : null;

  useEffect(() => {
    if (status !== 'ready') return;
    const mediaDevices = navigator.mediaDevices;
    const onDeviceChange = () => void refreshDevices();
    mediaDevices.addEventListener('devicechange', onDeviceChange);
    return () => mediaDevices.removeEventListener('devicechange', onDeviceChange);
  }, [status, refreshDevices]);

  useEffect(() => stop, [stop]);

  return {
    status,
    tracks,
    errors,
    selectedIds,
    speakerId,
    devices,
    start,
    resume,
    stop,
    setEnabled,
    selectDevice,
    selectSpeaker: setChosenSpeakerId,
    dismissError,
  };
}
