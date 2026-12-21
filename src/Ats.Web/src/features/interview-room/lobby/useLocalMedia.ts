import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaKind } from './deviceChoice';
import { mediaErrorKind, type MediaErrorKind } from './mediaErrors';

type PerKind<T> = Record<MediaKind, T>;
const KINDS: MediaKind[] = ['video', 'audio'];

export interface LocalMedia {
  status: 'idle' | 'starting' | 'ready';
  tracks: PerKind<MediaStreamTrack | null>;
  errors: PerKind<MediaErrorKind | null>;
  selectedIds: PerKind<string | null>;
  devices: MediaDeviceInfo[];
  start: () => Promise<void>;
  setEnabled: (kind: MediaKind, enabled: boolean) => Promise<void>;
  selectDevice: (kind: MediaKind, deviceId: string) => Promise<void>;
}

async function openTrack(kind: MediaKind, deviceId: string | null): Promise<MediaStreamTrack> {
  const constraint = deviceId === null ? true : { deviceId: { exact: deviceId } };
  const stream = await navigator.mediaDevices.getUserMedia({ [kind]: constraint });
  return stream.getTracks()[0];
}

/* One prompt for both. If that fails because one device is missing or busy, each is tried alone so
   the other still works. A refusal isn't retried: it would only ask the user again. */
async function openBoth(): Promise<PerKind<MediaStreamTrack | MediaErrorKind>> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    return { video: stream.getVideoTracks()[0], audio: stream.getAudioTracks()[0] };
  } catch (error) {
    const kind = mediaErrorKind(error);
    if (kind === 'denied' || kind === 'unknown') return { video: kind, audio: kind };
    const [video, audio] = await Promise.allSettled([openTrack('video', null), openTrack('audio', null)]);
    return {
      video: video.status === 'fulfilled' ? video.value : mediaErrorKind(video.reason),
      audio: audio.status === 'fulfilled' ? audio.value : mediaErrorKind(audio.reason),
    };
  }
}

/* The lobby's camera and microphone, opened only when asked. Every track that is replaced, turned
   off or left behind on unmount is stopped, so the camera light goes out. */
export function useLocalMedia(): LocalMedia {
  const [status, setStatus] = useState<LocalMedia['status']>('idle');
  const [tracks, setTracks] = useState<PerKind<MediaStreamTrack | null>>({ video: null, audio: null });
  const [errors, setErrors] = useState<PerKind<MediaErrorKind | null>>({ video: null, audio: null });
  const [selectedIds, setSelectedIds] = useState<PerKind<string | null>>({ video: null, audio: null });
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const tracksRef = useRef(tracks);
  const isMountedRef = useRef(true);

  const adopt = useCallback((kind: MediaKind, track: MediaStreamTrack | null) => {
    tracksRef.current[kind]?.stop();
    if (!isMountedRef.current) {
      track?.stop();
      return;
    }
    tracksRef.current = { ...tracksRef.current, [kind]: track };
    setTracks(tracksRef.current);
    if (track === null) return;
    setSelectedIds((ids) => ({ ...ids, [kind]: track.getSettings().deviceId ?? ids[kind] }));
    // An unplugged device ends its track; the page then shows it as missing.
    track.addEventListener('ended', () => {
      if (tracksRef.current[kind] !== track) return;
      tracksRef.current = { ...tracksRef.current, [kind]: null };
      setTracks(tracksRef.current);
      setErrors((current) => ({ ...current, [kind]: 'notFound' }));
    });
  }, []);

  const refreshDevices = useCallback(async () => {
    const listed = await navigator.mediaDevices.enumerateDevices();
    if (isMountedRef.current) setDevices(listed);
  }, []);

  const start = useCallback(async () => {
    setStatus('starting');
    const opened = await openBoth();
    for (const kind of KINDS) {
      const result = opened[kind];
      adopt(kind, typeof result === 'string' ? null : result);
      setErrors((current) => ({ ...current, [kind]: typeof result === 'string' ? result : null }));
    }
    await refreshDevices();
    if (isMountedRef.current) setStatus('ready');
  }, [adopt, refreshDevices]);

  const reopen = useCallback(
    async (kind: MediaKind, deviceId: string | null) => {
      // Stopped first: some phones refuse to open a second camera while one is still running.
      adopt(kind, null);
      try {
        adopt(kind, await openTrack(kind, deviceId));
        setErrors((current) => ({ ...current, [kind]: null }));
      } catch (error) {
        if (isMountedRef.current) setErrors((current) => ({ ...current, [kind]: mediaErrorKind(error) }));
      }
    },
    [adopt],
  );

  const setEnabled = useCallback(
    async (kind: MediaKind, enabled: boolean) => {
      if (enabled) await reopen(kind, selectedIds[kind]);
      else adopt(kind, null);
    },
    [adopt, reopen, selectedIds],
  );

  const selectDevice = useCallback(
    async (kind: MediaKind, deviceId: string) => {
      setSelectedIds((ids) => ({ ...ids, [kind]: deviceId }));
      if (tracksRef.current[kind] !== null) await reopen(kind, deviceId);
    },
    [reopen],
  );

  useEffect(() => {
    if (status !== 'ready') return;
    const mediaDevices = navigator.mediaDevices;
    const onDeviceChange = () => void refreshDevices();
    mediaDevices.addEventListener('devicechange', onDeviceChange);
    return () => mediaDevices.removeEventListener('devicechange', onDeviceChange);
  }, [status, refreshDevices]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      for (const kind of KINDS) tracksRef.current[kind]?.stop();
    };
  }, []);

  return { status, tracks, errors, selectedIds, devices, start, setEnabled, selectDevice };
}
