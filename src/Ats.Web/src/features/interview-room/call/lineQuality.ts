/* How well two people hear each other. */
export type LineQuality = 'good' | 'weak' | 'bad';

export interface VoiceSample {
  // Counted since the call began: sound that came too late or never, so the browser made it up.
  madeUp: number;
  played: number;
  // What the other side last said about the voice it gets from here.
  lostOnTheWay: number;
  roundTripMs: number;
}

// A sample a second. Shorter, and turning a microphone off would look like a weak line.
const SECONDS_WATCHED = 5;
// Measured: on a line that loses 2% of everything this stays under 5%, at 20% it is about 17%.
const WEAK_MISSING_SHARE = 0.05;
const BAD_MISSING_SHARE = 0.15;
// ITU-T G.114: talk stays natural up to 150 ms one way, and breaks down over 400 ms.
const WEAK_ROUND_TRIP_MS = 300;
const BAD_ROUND_TRIP_MS = 800;
// The other side reports on a voice about every five seconds, and stops when the microphone here is off.
const OLD_REPORT_MS = 10_000;

export function keepRecent(samples: VoiceSample[], next: VoiceSample): VoiceSample[] {
  return [...samples, next].slice(-(SECONDS_WATCHED + 1));
}

/* Null until there is enough to judge by. */
export function qualityOf(samples: VoiceSample[]): LineQuality | null {
  if (samples.length <= SECONDS_WATCHED) return null;
  const first = samples[0];
  const last = samples[samples.length - 1];
  const played = last.played - first.played;
  const madeUpShare = played > 0 ? (last.madeUp - first.madeUp) / played : 0;
  const missingShare = Math.max(madeUpShare, last.lostOnTheWay);
  if (missingShare >= BAD_MISSING_SHARE || last.roundTripMs >= BAD_ROUND_TRIP_MS) return 'bad';
  if (missingShare >= WEAK_MISSING_SHARE || last.roundTripMs >= WEAK_ROUND_TRIP_MS) return 'weak';
  return 'good';
}

interface VoiceStats {
  type: string;
  kind?: string;
  timestamp: number;
  concealedSamples?: number;
  silentConcealedSamples?: number;
  totalSamplesReceived?: number;
  fractionLost?: number;
  roundTripTime?: number;
}

export function voiceSampleOf(stats: RTCStatsReport): VoiceSample {
  const voiceStats: VoiceStats[] = [];
  stats.forEach((entry: VoiceStats) => {
    if (entry.kind === 'audio') voiceStats.push(entry);
  });
  const heard = voiceStats.find(({ type }) => type === 'inbound-rtp');
  const report = voiceStats.find(({ type }) => type === 'remote-inbound-rtp');
  const isFresh = heard !== undefined && report !== undefined && heard.timestamp - report.timestamp < OLD_REPORT_MS;
  return {
    // Silence is what a microphone that is off sounds like.
    madeUp: (heard?.concealedSamples ?? 0) - (heard?.silentConcealedSamples ?? 0),
    played: heard?.totalSamplesReceived ?? 0,
    lostOnTheWay: isFresh ? (report.fractionLost ?? 0) : 0,
    roundTripMs: isFresh ? (report.roundTripTime ?? 0) * 1000 : 0,
  };
}
