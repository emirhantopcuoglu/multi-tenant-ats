import { useEffect } from 'react';

/* A phone whose screen goes dark stops the camera, and some stop the whole page. The browser lets go of the
   lock whenever the page is hidden, so it is asked for again when the person is back. */
export function useScreenWakeLock(isActive: boolean) {
  useEffect(() => {
    if (!isActive || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let isOver = false;

    const keepScreenOn = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const granted = await navigator.wakeLock.request('screen');
        if (isOver) void granted.release();
        else lock = granted;
      } catch (error) {
        console.warn('Interview room: the screen may go dark during the call', error);
      }
    };

    void keepScreenOn();
    document.addEventListener('visibilitychange', keepScreenOn);
    return () => {
      isOver = true;
      document.removeEventListener('visibilitychange', keepScreenOn);
      void lock?.release();
    };
  }, [isActive]);
}
