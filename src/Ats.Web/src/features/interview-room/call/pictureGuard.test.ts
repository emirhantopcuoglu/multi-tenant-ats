import { describe, expect, it } from 'vitest';
import {
  FIRST_PAUSE_MS,
  lineSampleOf,
  LONGEST_PAUSE_MS,
  NEW_PICTURE_GUARD,
  SETTLED_AFTER_MS,
  watchLine,
  type LineSample,
  type PictureGuard,
} from './pictureGuard';

type Second = [kbps: number | null, lostShare: number, roundTripMs: number];

const SECOND = 1_000;
const sampleOf = ([kbps, lostShare, roundTripMs]: Second): LineSample => ({
  pictureBps: kbps === null ? null : kbps * 1_000,
  lostShare,
  roundTripMs,
});
const GOOD: Second = [1200, 0, 50];
const CROWDED: Second = [30, 0.6, 450];

/* One sample a second from startMs on; returns the guard after the last one. */
function watch(seconds: Second[], startMs = 0, guard: PictureGuard = NEW_PICTURE_GUARD): PictureGuard {
  return seconds.reduce((current, second, index) => watchLine(current, sampleOf(second), startMs + index * SECOND), guard);
}

/* Measured with two browsers and a relay, on lines slowed down on purpose. */
describe('watchLine on measured lines', () => {
  it.each<[string, Second[]]>([
    ['100 kbps', [[2500, 0, 60], [100, 0.6, 58], [30, 0.6, 58], [30, 0.96, 449]]],
    ['150 kbps', [[2500, 0, 64], [118, 0.01, 59], [30, 0, 443], [30, 0, 443]]],
    ['300 kbps', [[2500, 0, 57], [126, 0.2, 450], [44, 0.87, 453], [44, 0, 443]]],
  ])('should stop the picture within seconds when the line narrows to %s', (_, seconds) => {
    expect(watch(seconds).isPaused).toBe(true);
  });

  it.each<[string, Second[]]>([
    ['loses 15% of everything at random', [[417, 0.07, 6], [310, 0.3, 41], [131, 0.24, 36], [130, 0.16, 9], [208, 0.27, 7]]],
    ['is slow but keeps up', [[87, 0, 21], [72, 0, 29], [87, 0, 14], [62, 0, 11], [73, 0, 24]]],
    ['went silent for a moment', [[850, 0, 4], [800, 0, 4], [634, 0, 4], [502, 0, 4], [396, 0, 4]]],
  ])('should keep the picture on a line that %s', (_, seconds) => {
    expect(watch(seconds).isPaused).toBe(false);
  });
});

describe('watchLine', () => {
  it('should not stop the picture for a single bad second', () => {
    expect(watch([CROWDED, GOOD, CROWDED]).isPaused).toBe(false);
  });

  it('should never stop the picture in a browser that does not say how much fits', () => {
    expect(watch([[null, 0.6, 450], [null, 0.6, 450], [null, 0.6, 450]]).isPaused).toBe(false);
  });

  it('should try the picture again once the pause is over, not before', () => {
    const paused = watch([CROWDED, CROWDED]);

    expect(watchLine(paused, sampleOf(GOOD), SECOND + FIRST_PAUSE_MS - 1).isPaused).toBe(true);
    expect(watchLine(paused, sampleOf(GOOD), SECOND + FIRST_PAUSE_MS).isPaused).toBe(false);
  });

  it('should wait longer each time the line is still too narrow, up to a limit', () => {
    let guard = watch([CROWDED, CROWDED]);
    let now = SECOND;
    const pauses = [guard.pauseMs];

    for (let attempt = 0; attempt < 4; attempt++) {
      now += guard.pauseMs;
      guard = watch([CROWDED, CROWDED, CROWDED], now, guard);
      now += 2 * SECOND;
      pauses.push(guard.pauseMs);
    }

    expect(pauses).toEqual([FIRST_PAUSE_MS, 30_000, 60_000, LONGEST_PAUSE_MS, LONGEST_PAUSE_MS]);
  });

  it('should start with a short pause again after the picture has held for a while', () => {
    const paused: PictureGuard = { ...NEW_PICTURE_GUARD, isPaused: true, pauseMs: 60_000 };
    const back = watchLine(paused, sampleOf(GOOD), 60_000);

    const again = watch([CROWDED, CROWDED], 60_000 + SETTLED_AFTER_MS, back);

    expect(again).toMatchObject({ isPaused: true, pauseMs: FIRST_PAUSE_MS });
  });
});

describe('lineSampleOf', () => {
  const NOW = 1_766_500_000_000;
  const statsWith = (report: object) =>
    new Map<string, object>([
      ['sound', { type: 'remote-inbound-rtp', kind: 'audio', timestamp: NOW, fractionLost: 0.9, roundTripTime: 9 }],
      ['picture', { type: 'outbound-rtp', kind: 'video', timestamp: NOW, targetBitrate: 30_000 }],
      ['report', { type: 'remote-inbound-rtp', kind: 'video', fractionLost: 0.6, roundTripTime: 0.45, ...report }],
    ]) as unknown as RTCStatsReport;

  it('should read the picture numbers, not the voice ones', () => {
    expect(lineSampleOf(statsWith({ timestamp: NOW - 900 }))).toEqual({
      pictureBps: 30_000,
      lostShare: 0.6,
      roundTripMs: 450,
    });
  });

  it('should ignore a report from before the pause', () => {
    expect(lineSampleOf(statsWith({ timestamp: NOW - FIRST_PAUSE_MS }))).toEqual({
      pictureBps: 30_000,
      lostShare: 0,
      roundTripMs: 0,
    });
  });

  it('should say nothing about a picture that is not being sent', () => {
    expect(lineSampleOf(new Map() as unknown as RTCStatsReport)).toEqual({
      pictureBps: null,
      lostShare: 0,
      roundTripMs: 0,
    });
  });
});
