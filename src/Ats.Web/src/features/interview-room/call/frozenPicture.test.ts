import { describe, expect, it, vi } from 'vitest';
import { frozenPictureWatcher, FROZEN_SAMPLES } from './frozenPicture';

const pictures = (framesReceived: number, framesDecoded: number) =>
  new Map<string, object>([
    ['picture', { type: 'inbound-rtp', kind: 'video', framesReceived, framesDecoded }],
    ['voice', { type: 'inbound-rtp', kind: 'audio' }],
  ]) as unknown as RTCStatsReport;

function watch(samples: [received: number, decoded: number][]) {
  const onFrozen = vi.fn();
  const look = frozenPictureWatcher(onFrozen);
  for (const [received, decoded] of samples) look(pictures(received, decoded));
  return onFrozen;
}

const seconds = (count: number) => Array.from({ length: count }, (_, second) => second + 1);

describe('frozenPictureWatcher', () => {
  it('should tell when pictures keep coming and none is decoded', () => {
    const frozen = seconds(FROZEN_SAMPLES).map((second): [number, number] => [20 + second * 20, 20]);

    expect(watch([[20, 20], ...frozen.slice(0, -1)])).not.toHaveBeenCalled();
    expect(watch([[20, 20], ...frozen])).toHaveBeenCalledOnce();
  });

  it('should tell when not even the first picture is decoded', () => {
    expect(watch(seconds(FROZEN_SAMPLES).map((second) => [second * 20, 0]))).toHaveBeenCalledOnce();
  });

  it('should leave a slow device alone while it decodes some of them', () => {
    expect(watch(seconds(20).map((second) => [second * 20, second]))).not.toHaveBeenCalled();
  });

  it('should start counting again once a picture was decoded', () => {
    expect(watch([[20, 20], [40, 20], [60, 20], [80, 21], [100, 21], [120, 21]])).not.toHaveBeenCalled();
  });

  // The camera is off, or the line has no room for the picture.
  it('should not take a picture that is not sent for a frozen one', () => {
    expect(watch(seconds(20).map(() => [20, 20]))).not.toHaveBeenCalled();
    expect(watch(seconds(20).map(() => [20, 19]))).not.toHaveBeenCalled();
  });

  it('should tell again when a restart did not help', () => {
    expect(watch(seconds(2 * FROZEN_SAMPLES).map((second) => [second * 20, 0]))).toHaveBeenCalledTimes(2);
  });

  it('should stay quiet before there is anything to look at', () => {
    const onFrozen = vi.fn();
    const look = frozenPictureWatcher(onFrozen);

    for (const _ of seconds(20)) look(new Map() as unknown as RTCStatsReport);

    expect(onFrozen).not.toHaveBeenCalled();
  });
});
