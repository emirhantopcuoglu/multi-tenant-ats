import { useCallback, useEffect, useRef, useState } from 'react';
import { mediaErrorKind } from '../lobby/mediaErrors';

export interface ScreenShare {
  // Phones don't let a page show the screen.
  isSupported: boolean;
  track: MediaStreamTrack | null;
  hasFailed: boolean;
  start: () => Promise<void>;
  stop: () => void;
  dismissError: () => void;
}

// More pixels or frames would only be squeezed out again by what one person may upload.
const SCREEN: DisplayMediaStreamOptions = {
  video: { width: { max: 1920 }, height: { max: 1080 }, frameRate: { max: 15 } },
  audio: false,
};

/* The screen, window or tab the person picks in the browser's own dialog. It stops with the button, from
   the browser's bar, or with the call. */
export function useScreenShare(): ScreenShare {
  const [track, setTrack] = useState<MediaStreamTrack | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const isPickingRef = useRef(false);
  // Aborted on every stop, so a screen picked after the call ended is let go again.
  const shutdownRef = useRef(new AbortController());

  const adopt = useCallback((next: MediaStreamTrack | null) => {
    trackRef.current = next;
    setTrack(next);
  }, []);

  const start = useCallback(async () => {
    if (isPickingRef.current) return;
    const { signal } = shutdownRef.current;
    isPickingRef.current = true;
    setHasFailed(false);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia(SCREEN);
      const [picked] = stream.getVideoTracks();
      if (signal.aborted) {
        picked.stop();
        return;
      }
      // On a weak line fewer frames, but letters stay readable.
      picked.contentHint = 'detail';
      picked.addEventListener('ended', () => {
        if (trackRef.current === picked) adopt(null);
      });
      adopt(picked);
    } catch (error) {
      // Closing the dialog without a choice also counts as a refusal, and needs no message.
      if (mediaErrorKind(error) !== 'denied') setHasFailed(true);
    } finally {
      isPickingRef.current = false;
    }
  }, [adopt]);

  const stop = useCallback(() => {
    shutdownRef.current.abort();
    shutdownRef.current = new AbortController();
    trackRef.current?.stop();
    adopt(null);
  }, [adopt]);

  useEffect(() => stop, [stop]);

  return {
    isSupported: typeof navigator.mediaDevices?.getDisplayMedia === 'function',
    track,
    hasFailed,
    start,
    stop,
    dismissError: () => setHasFailed(false),
  };
}
