import { describe, expect, it } from 'vitest';
import { devicesOfKind, pickDeviceId } from './deviceChoice';
import { mediaErrorKind } from './mediaErrors';
import { LEVEL_STEPS, levelFromSamples } from './micLevel';

function device(kind: MediaDeviceKind, deviceId: string): MediaDeviceInfo {
  return { kind, deviceId, label: deviceId, groupId: 'group', toJSON: () => ({}) };
}

describe('mediaErrorKind', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'notFound'],
    ['OverconstrainedError', 'notFound'],
    ['NotReadableError', 'inUse'],
    ['AbortError', 'inUse'],
    ['SomethingNew', 'unknown'],
  ])('should read %s as %s', (name, kind) => {
    expect(mediaErrorKind(new DOMException('', name))).toBe(kind);
  });

  it('should not throw on something that is not an error', () => {
    expect(mediaErrorKind('camera exploded')).toBe('unknown');
  });
});

describe('levelFromSamples', () => {
  it('should read silence as zero', () => {
    expect(levelFromSamples(new Uint8Array(512).fill(128))).toBe(0);
  });

  it('should cap a loud signal at full scale', () => {
    const loud = Uint8Array.from({ length: 512 }, (_, index) => (index % 2 === 0 ? 255 : 0));
    expect(levelFromSamples(loud)).toBe(1);
  });

  it('should make normal speech visible instead of a barely moving bar', () => {
    // About a tenth of full scale, a typical speaking level.
    const speech = Uint8Array.from({ length: 512 }, (_, index) => (index % 2 === 0 ? 141 : 115));
    expect(levelFromSamples(speech)).toBeGreaterThanOrEqual(0.4);
  });

  it('should round to a bar step, so small changes do not re-render', () => {
    const level = levelFromSamples(Uint8Array.from({ length: 512 }, (_, index) => (index % 2 === 0 ? 137 : 119)));
    expect(Number.isInteger(level * LEVEL_STEPS)).toBe(true);
  });
});

describe('device choice', () => {
  const devices = [
    device('videoinput', 'front'),
    device('videoinput', 'back'),
    device('audioinput', 'mic'),
    // Listed before permission: no id, so it can't be picked.
    device('audioinput', ''),
    device('audiooutput', 'speaker'),
  ];

  it('should list only the devices of one kind that can be picked', () => {
    expect(devicesOfKind(devices, 'audio').map((d) => d.deviceId)).toEqual(['mic']);
    expect(devicesOfKind(devices, 'speaker').map((d) => d.deviceId)).toEqual(['speaker']);
  });

  it('should keep the chosen device while it is still plugged in', () => {
    expect(pickDeviceId(devices, 'video', 'back')).toBe('back');
  });

  it('should fall back to the first device when the chosen one is gone', () => {
    expect(pickDeviceId(devices, 'video', 'unplugged')).toBe('front');
    expect(pickDeviceId([], 'video', 'unplugged')).toBeNull();
  });
});
