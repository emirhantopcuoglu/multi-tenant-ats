/* What the last second says about the line that carries the picture to one other person. */
export interface LineSample {
  // How much picture the browser thinks fits; null where it doesn't say.
  pictureBps: number | null;
  lostShare: number;
  roundTripMs: number;
}

export interface PictureGuard {
  isPaused: boolean;
  crowdedSamples: number;
  // The current pause, or the last one; 0 before the first.
  pauseMs: number;
  // When the picture was last stopped or tried again.
  changedAtMs: number;
}

export const NEW_PICTURE_GUARD: PictureGuard = { isPaused: false, crowdedSamples: 0, pauseMs: 0, changedAtMs: 0 };

// Under this a picture is a blur, and it still takes the room the voice needs.
const NARROW_PICTURE_BPS = 100_000;
const CROWDED_LOST_SHARE = 0.1;
const CROWDED_ROUND_TRIP_MS = 300;
const CROWDED_SAMPLES_TO_PAUSE = 2;
export const FIRST_PAUSE_MS = 15_000;
export const LONGEST_PAUSE_MS = 120_000;
// A picture that lasted this long had a good line, so the next pause starts short again.
export const SETTLED_AFTER_MS = 30_000;
// The other side reports about once a second; an older report is from before a pause.
const OLD_REPORT_MS = 3_000;

/* Stops the picture while the line has no room for it, so the voice gets through, and tries it again
   after a while. A low bitrate alone proves nothing: a busy computer lowers it on a good line too. */
export function watchLine(guard: PictureGuard, sample: LineSample, nowMs: number): PictureGuard {
  if (guard.isPaused) {
    const isOver = nowMs - guard.changedAtMs >= guard.pauseMs;
    return isOver ? { ...guard, isPaused: false, crowdedSamples: 0, changedAtMs: nowMs } : guard;
  }
  const crowdedSamples = isCrowded(sample) ? guard.crowdedSamples + 1 : 0;
  if (crowdedSamples < CROWDED_SAMPLES_TO_PAUSE) return { ...guard, crowdedSamples };
  return { isPaused: true, crowdedSamples: 0, pauseMs: nextPauseMs(guard, nowMs), changedAtMs: nowMs };
}

function isCrowded({ pictureBps, lostShare, roundTripMs }: LineSample): boolean {
  if (pictureBps === null || pictureBps >= NARROW_PICTURE_BPS) return false;
  return lostShare >= CROWDED_LOST_SHARE || roundTripMs >= CROWDED_ROUND_TRIP_MS;
}

function nextPauseMs({ pauseMs, changedAtMs }: PictureGuard, nowMs: number): number {
  const isStillNarrow = pauseMs > 0 && nowMs - changedAtMs < SETTLED_AFTER_MS;
  return isStillNarrow ? Math.min(pauseMs * 2, LONGEST_PAUSE_MS) : FIRST_PAUSE_MS;
}

interface PictureStats {
  type: string;
  kind?: string;
  timestamp: number;
  targetBitrate?: number;
  fractionLost?: number;
  roundTripTime?: number;
}

/* What this side sends, and what the other side last said about receiving it. */
export function lineSampleOf(stats: RTCStatsReport): LineSample {
  const pictureStats: PictureStats[] = [];
  stats.forEach((entry: PictureStats) => {
    if (entry.kind === 'video') pictureStats.push(entry);
  });
  const sent = pictureStats.find(({ type }) => type === 'outbound-rtp');
  const report = pictureStats.find(({ type }) => type === 'remote-inbound-rtp');
  const isFresh = sent !== undefined && report !== undefined && sent.timestamp - report.timestamp < OLD_REPORT_MS;
  return {
    pictureBps: sent?.targetBitrate ?? null,
    lostShare: isFresh ? (report.fractionLost ?? 0) : 0,
    roundTripMs: isFresh ? (report.roundTripTime ?? 0) * 1000 : 0,
  };
}
