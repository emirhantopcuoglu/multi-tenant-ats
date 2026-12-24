export type MediaKind = 'video' | 'audio';

const DEVICE_KIND: Record<MediaKind | 'speaker', MediaDeviceKind> = {
  video: 'videoinput',
  audio: 'audioinput',
  speaker: 'audiooutput',
};

export function devicesOfKind(devices: MediaDeviceInfo[], kind: MediaKind | 'speaker'): MediaDeviceInfo[] {
  // Before permission, browsers list devices with empty ids, which can't be picked.
  return devices.filter((device) => device.kind === DEVICE_KIND[kind] && device.deviceId !== '');
}
