interface PictureCounts {
  received: number;
  decoded: number;
}

// Long enough for a busy phone to catch up, short enough that nobody leaves and joins again over it.
export const FROZEN_SAMPLES = 3;

/* Tells when pictures keep arriving and none can be shown. A phone's decoder can get stuck like that without
   an error, and the browser asks for a new picture only when none arrives. */
export function frozenPictureWatcher(onFrozen: () => void) {
  let last: PictureCounts = { received: 0, decoded: 0 };
  let frozenSamples = 0;
  return (stats: RTCStatsReport) => {
    const next = pictureCountsOf(stats);
    if (next.decoded !== last.decoded) frozenSamples = 0;
    else if (next.received > last.received) frozenSamples += 1;
    last = next;
    if (frozenSamples < FROZEN_SAMPLES) return;
    frozenSamples = 0;
    onFrozen();
  };
}

interface ReceivedStats {
  type: string;
  kind?: string;
  framesReceived?: number;
  framesDecoded?: number;
}

function pictureCountsOf(stats: RTCStatsReport): PictureCounts {
  const counts: PictureCounts = { received: 0, decoded: 0 };
  stats.forEach(({ type, kind, framesReceived = 0, framesDecoded = 0 }: ReceivedStats) => {
    if (type !== 'inbound-rtp' || kind !== 'video') return;
    counts.received = framesReceived;
    counts.decoded = framesDecoded;
  });
  return counts;
}
