import { describe, expect, it } from 'vitest';
import { keepRecent, qualityOf, voiceSampleOf, type VoiceSample } from './lineQuality';

const SAMPLES_PER_SECOND = 48_000;

/* One sample a second, from the share of the voice that was missing in each. */
function heard(missingShares: number[], report: Partial<VoiceSample> = {}): VoiceSample[] {
  let samples: VoiceSample[] = [{ madeUp: 0, played: 0, lostOnTheWay: 0, roundTripMs: 10, ...report }];
  for (const share of missingShares) {
    const { madeUp, played } = samples[samples.length - 1];
    samples = keepRecent(samples, {
      ...samples[0],
      madeUp: madeUp + share * SAMPLES_PER_SECOND,
      played: played + SAMPLES_PER_SECOND,
    });
  }
  return samples;
}
const NOTHING_MISSING = [0, 0, 0, 0, 0];

/* Measured with two browsers and a relay, on lines made bad on purpose. */
describe('qualityOf on measured lines', () => {
  it.each<[string, number[], 'good' | 'weak' | 'bad']>([
    ['loses 2% of everything', [0, 0.03, 0.06, 0, 0], 'good'],
    ['loses 10%', [0.07, 0.16, 0.07, 0.09, 0.03], 'weak'],
    ['loses 20%', [0.24, 0.3, 0.22, 0.19, 0.18], 'bad'],
    ['has room for little more than a voice', [0, 0.1, 0.46, 0.54, 0.16], 'bad'],
    ['belongs to someone who turned the microphone off', [0, 0, 0.15, 0, 0], 'good'],
  ])('should judge a line that %s', (_, missingShares, quality) => {
    expect(qualityOf(heard(missingShares))).toBe(quality);
  });
});

describe('qualityOf', () => {
  it('should say nothing until it has watched for five seconds', () => {
    expect(qualityOf(heard([0.5, 0.5, 0.5, 0.5]))).toBeNull();
    expect(qualityOf(heard([0.5, 0.5, 0.5, 0.5, 0.5]))).toBe('bad');
  });

  it('should forget a bad moment after five good seconds', () => {
    expect(qualityOf(heard([1, 1, 0, 0, 0, 0]))).toBe('bad');
    expect(qualityOf(heard([1, 1, ...NOTHING_MISSING]))).toBe('good');
  });

  it.each([
    [299, 'good'],
    [300, 'weak'],
    [799, 'weak'],
    [800, 'bad'],
  ])('should judge a voice that is whole but takes %i ms there and back', (roundTripMs, quality) => {
    expect(qualityOf(heard(NOTHING_MISSING, { roundTripMs }))).toBe(quality);
  });

  // The person on a bad line hears the others well, and would never know.
  it.each([
    [0.04, 'good'],
    [0.05, 'weak'],
    [0.15, 'bad'],
  ])('should count what the other side misses of the voice from here (%f)', (lostOnTheWay, quality) => {
    expect(qualityOf(heard(NOTHING_MISSING, { lostOnTheWay }))).toBe(quality);
  });

  it('should not call a line bad on which nothing has played yet', () => {
    const silence: VoiceSample = { madeUp: 0, played: 0, lostOnTheWay: 0, roundTripMs: 0 };

    expect(qualityOf(Array.from({ length: 6 }, () => silence))).toBe('good');
  });
});

describe('voiceSampleOf', () => {
  const NOW = 1_766_500_000_000;
  const statsWith = (reportAgeMs: number) =>
    new Map<string, object>([
      ['picture', { type: 'inbound-rtp', kind: 'video', timestamp: NOW }],
      ['pictureReport', { type: 'remote-inbound-rtp', kind: 'video', timestamp: NOW, fractionLost: 0.9, roundTripTime: 9 }],
      ['voice', {
        type: 'inbound-rtp', kind: 'audio', timestamp: NOW,
        totalSamplesReceived: 96_000, concealedSamples: 10_000, silentConcealedSamples: 8_000,
      }],
      ['report', {
        type: 'remote-inbound-rtp', kind: 'audio', timestamp: NOW - reportAgeMs, fractionLost: 0.1, roundTripTime: 0.4,
      }],
    ]) as unknown as RTCStatsReport;

  it('should read the voice, not the picture, and leave silence out', () => {
    expect(voiceSampleOf(statsWith(5_000))).toEqual({
      madeUp: 2_000,
      played: 96_000,
      lostOnTheWay: 0.1,
      roundTripMs: 400,
    });
  });

  it('should ignore an old report, as when the microphone here was turned off since', () => {
    expect(voiceSampleOf(statsWith(10_000))).toMatchObject({ lostOnTheWay: 0, roundTripMs: 0 });
  });

  it('should read nothing from a link that has not started', () => {
    expect(voiceSampleOf(new Map() as unknown as RTCStatsReport)).toEqual({
      madeUp: 0,
      played: 0,
      lostOnTheWay: 0,
      roundTripMs: 0,
    });
  });
});
