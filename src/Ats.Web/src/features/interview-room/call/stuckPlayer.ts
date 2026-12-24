export const CHECK_EVERY_MS = 1_000;
export const STUCK_CHECKS = 3;
// The first readyState with something to show.
const HAVE_CURRENT_DATA = 2;

/* Tells when a player stands still although there is something to play. On a phone it sometimes gets stuck
   like that as a call starts, with one picture, no sound and no event to notice it by.
   Returns what stops the watching. */
export function watchPlayer(video: HTMLVideoElement, onStuck: () => void): () => void {
  let last = { frames: 0, playedTo: 0 };
  let stuckChecks = 0;

  const check = () => {
    // A phone stops the picture on purpose while the page is not on screen.
    if (document.hidden || video.readyState < HAVE_CURRENT_DATA) return;
    const next = { frames: video.getVideoPlaybackQuality().totalVideoFrames, playedTo: video.currentTime };
    // Without new pictures the time may stand still on a player that does play the voice.
    const hasToMove = video.paused || next.frames > last.frames;
    stuckChecks = hasToMove && next.playedTo === last.playedTo ? stuckChecks + 1 : 0;
    last = next;
    if (stuckChecks < STUCK_CHECKS) return;
    stuckChecks = 0;
    onStuck();
  };

  const timer = setInterval(check, CHECK_EVERY_MS);
  return () => clearInterval(timer);
}
