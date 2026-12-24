export const RESUME_AFTER_MS = 1_000;

/* The call has no play button, so a pause by the browser or the phone would last until the person rejoins.
   Returns what stops the watching. */
export function keepPlaying(video: HTMLVideoElement): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isOver = false;

  // Not at once: whatever paused it, such as another app taking the sound, may still be busy.
  const resumeSoon = () => {
    if (isOver) return;
    clearTimeout(timer);
    timer = setTimeout(() => void video.play().catch(resumeSoon), RESUME_AFTER_MS);
  };

  video.addEventListener('pause', resumeSoon);
  return () => {
    isOver = true;
    clearTimeout(timer);
    video.removeEventListener('pause', resumeSoon);
  };
}
